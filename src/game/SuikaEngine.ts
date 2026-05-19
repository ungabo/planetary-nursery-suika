import Matter from "matter-js";
import { AudioDeck } from "./AudioDeck";
import type { GameSnapshot } from "./types";
import type { GameTheme, MergeLevelDefinition, Rect } from "../themes";

type GameBody = Matter.Body & {
  plugin: {
    kind: "piece";
    level: number;
    id: string;
    radius: number;
    sprite: string;
    createdAt: number;
    mergeCooldownUntil: number;
    merging: boolean;
  };
};

interface MergeBurst {
  x: number;
  y: number;
  radius: number;
  startedAt: number;
}

interface WallSet {
  floor: Matter.Body;
  left: Matter.Body;
  right: Matter.Body;
}

interface RenderViewport {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface SpriteCrop {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

const DROP_DELAY_MS = 520;
const MERGE_COOLDOWN_MS = 220;
const PHYSICS_STEP_MS = 1000 / 60;
const SPRITE_EDGE_ALPHA_THRESHOLD = 42;
const SPRITE_CROP_PAD_PX = 1;
const MERGE_CONTACT_BASE_TOLERANCE_PX = 12;
const MERGE_CONTACT_RADIUS_TOLERANCE_RATIO = 0.08;
const MERGE_CONTACT_MAX_TOLERANCE_PX = 20;
const REFERENCE_DROP_CLOUD_WIDTH = 190;
const REFERENCE_DROP_CLOUD_HEIGHT = 132;

const isPieceBody = (body: Matter.Body): body is GameBody =>
  (body as GameBody).plugin?.kind === "piece";

export class SuikaEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly theme: GameTheme;
  private readonly audio: AudioDeck;
  private readonly onSnapshot: (snapshot: GameSnapshot) => void;
  private readonly engine = Matter.Engine.create();
  private readonly renderViewport: RenderViewport;
  private readonly imageCache = new Map<string, HTMLImageElement>();
  private readonly spriteCropCache = new Map<string, SpriteCrop>();
  private readonly highScoreKey: string;
  private frameRequest = 0;
  private lastFrameAt = 0;
  private physicsAccumulator = 0;
  private walls?: WallSet;
  private bursts: MergeBurst[] = [];
  private score = 0;
  private highScore = 0;
  private currentLevel: MergeLevelDefinition;
  private nextLevel: MergeLevelDefinition;
  private largestLevel: MergeLevelDefinition;
  private dropX = 0;
  private lastDropAt = 0;
  private gameOverTimer = 0;
  private paused = false;
  private gameOver = false;
  private lastSnapshotKey = "";

  constructor(
    canvas: HTMLCanvasElement,
    theme: GameTheme,
    onSnapshot: (snapshot: GameSnapshot) => void
  ) {
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("2D canvas context is not available.");
    }

    this.canvas = canvas;
    this.ctx = context;
    this.theme = theme;
    this.audio = new AudioDeck(theme);
    this.onSnapshot = onSnapshot;
    this.renderViewport = this.createRenderViewport();
    this.highScoreKey = `suika:${theme.id}:high-score`;
    this.highScore = Number(localStorage.getItem(this.highScoreKey) ?? 0);
    this.currentLevel = this.pickSpawnLevel();
    this.nextLevel = this.pickSpawnLevel();
    this.largestLevel = theme.physics.merge_chain[0];
    const inner = this.getBoardInnerRect();
    this.dropX = inner.x + inner.width / 2;

    Matter.Events.on(this.engine, "collisionStart", this.handleCollision);
    this.setupCanvas();
    this.preloadImages();
    this.reset();
  }

  start() {
    this.frameRequest = window.requestAnimationFrame(this.loop);
  }

  dispose() {
    window.cancelAnimationFrame(this.frameRequest);
    Matter.Events.off(this.engine, "collisionStart", this.handleCollision);
    Matter.Composite.clear(this.engine.world, false, true);
    Matter.Engine.clear(this.engine);
    this.audio.dispose();
  }

  reset() {
    Matter.Composite.clear(this.engine.world, false, true);
    this.walls = undefined;
    this.bursts = [];
    this.score = 0;
    this.currentLevel = this.pickSpawnLevel();
    this.nextLevel = this.pickSpawnLevel();
    this.largestLevel = this.theme.physics.merge_chain[0];
    this.gameOverTimer = 0;
    this.gameOver = false;
    this.paused = false;
    this.physicsAccumulator = 0;
    this.lastDropAt = 0;
    this.setupPhysics();
    this.constrainDropX();
    this.emitSnapshot(true);
  }

  setDropXFromClient(clientX: number) {
    const rect = this.canvas.getBoundingClientRect();
    this.dropX =
      this.renderViewport.x + ((clientX - rect.left) / rect.width) * this.renderViewport.width;
    this.constrainDropX();
  }

  nudgeDropX(delta: number) {
    this.dropX += delta;
    this.constrainDropX();
  }

  dropCurrent() {
    const now = performance.now();
    if (this.paused || this.gameOver || now - this.lastDropAt < DROP_DELAY_MS) {
      return;
    }

    this.audio.startMusic();
    const level = this.currentLevel;
    const radius = level.radius_px_at_1080p;
    const spawnY = this.getBoardInnerRect().y - radius - 6;
    const body = this.createPiece(level, this.dropX, spawnY, now);
    Matter.Composite.add(this.engine.world, body);

    this.audio.play(
      level.sound_spawn ?? this.theme.audio.sfx.object_drop,
      level.level <= 1 ? 0.42 : 0.52
    );
    this.currentLevel = this.nextLevel;
    this.nextLevel = this.pickSpawnLevel();
    this.lastDropAt = now;
    this.constrainDropX();
    this.emitSnapshot(true);
  }

  togglePause() {
    this.paused = !this.paused;
    this.emitSnapshot(true);
    return this.paused;
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    this.emitSnapshot(true);
  }

  toggleMuted() {
    const muted = this.audio.toggleMuted();
    this.emitSnapshot(true);
    return muted;
  }

  setMuted(muted: boolean) {
    this.audio.setMuted(muted);
    this.emitSnapshot(true);
  }

  private setupCanvas() {
    this.canvas.width = this.renderViewport.width;
    this.canvas.height = this.renderViewport.height;
  }

  private setupPhysics() {
    const inner = this.getBoardInnerRect();
    const bottom = inner.y + inner.height;
    const centerY = inner.y + inner.height / 2;

    this.engine.gravity.y = this.theme.physics.gravity;
    this.engine.gravity.scale = 0.00105;

    this.walls = {
      floor: Matter.Bodies.rectangle(
        inner.x + inner.width / 2,
        bottom + 42,
        inner.width + 110,
        84,
        { isStatic: true, label: "floor" }
      ),
      left: Matter.Bodies.rectangle(inner.x - 38, centerY, 76, inner.height + 320, {
        isStatic: true,
        label: "left-wall"
      }),
      right: Matter.Bodies.rectangle(
        inner.x + inner.width + 38,
        centerY,
        76,
        inner.height + 320,
        { isStatic: true, label: "right-wall" }
      )
    };

    Matter.Composite.add(this.engine.world, [
      this.walls.floor,
      this.walls.left,
      this.walls.right
    ]);
  }

  private createPiece(
    level: MergeLevelDefinition,
    x: number,
    y: number,
    now: number
  ): GameBody {
    const radius = level.radius_px_at_1080p;
    const body = Matter.Bodies.circle(x, y, radius, {
      restitution: this.theme.physics.global_restitution,
      friction: this.theme.physics.global_friction,
      frictionAir: 0.012,
      slop: 0.01,
      label: `piece:${level.id}`
    }) as GameBody;

    Matter.Body.setMass(body, level.mass);
    body.plugin = {
      kind: "piece",
      level: level.level,
      id: level.id,
      radius,
      sprite: level.sprite,
      createdAt: now,
      mergeCooldownUntil: now + MERGE_COOLDOWN_MS,
      merging: false
    };

    Matter.Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.035);
    return body;
  }

  private handleCollision = (event: Matter.IEventCollision<Matter.Engine>) => {
    if (this.gameOver) {
      return;
    }

    for (const pair of event.pairs) {
      const bodyA = pair.bodyA;
      const bodyB = pair.bodyB;

      if (!isPieceBody(bodyA) || !isPieceBody(bodyB)) {
        continue;
      }

      if (
        bodyA.plugin.level !== bodyB.plugin.level ||
        bodyA.plugin.merging ||
        bodyB.plugin.merging
      ) {
        continue;
      }

      const now = performance.now();
      if (
        bodyA.plugin.mergeCooldownUntil > now ||
        bodyB.plugin.mergeCooldownUntil > now
      ) {
        continue;
      }

      const nextLevel = this.theme.physics.merge_chain[bodyA.plugin.level + 1];
      if (!nextLevel) {
        continue;
      }

      this.mergePair(bodyA, bodyB, nextLevel, now);
    }
  };

  private mergePair(
    bodyA: GameBody,
    bodyB: GameBody,
    nextLevel: MergeLevelDefinition,
    now: number
  ) {
    bodyA.plugin.merging = true;
    bodyB.plugin.merging = true;

    const x = (bodyA.position.x + bodyB.position.x) / 2;
    const y = (bodyA.position.y + bodyB.position.y) / 2;
    const velocity = {
      x: (bodyA.velocity.x + bodyB.velocity.x) / 2,
      y: Math.min((bodyA.velocity.y + bodyB.velocity.y) / 2, 3.5)
    };
    Matter.Composite.remove(this.engine.world, bodyA, true);
    Matter.Composite.remove(this.engine.world, bodyB, true);

    const mergedBody = this.createPiece(nextLevel, x, y, now);
    Matter.Body.setVelocity(mergedBody, velocity);
    Matter.Body.setAngularVelocity(
      mergedBody,
      (bodyA.angularVelocity + bodyB.angularVelocity) / 2
    );
    Matter.Composite.add(this.engine.world, mergedBody);

    this.bursts.push({ x, y, radius: nextLevel.radius_px_at_1080p * 1.75, startedAt: now });
    this.score += nextLevel.score;
    this.highScore = Math.max(this.highScore, this.score);
    localStorage.setItem(this.highScoreKey, String(this.highScore));

    if (nextLevel.level >= this.largestLevel.level) {
      this.largestLevel = nextLevel;
    }

    const mergeSound =
      nextLevel.level >= 5 ? this.theme.audio.sfx.merge_big : this.theme.audio.sfx.merge_small;
    this.audio.play(mergeSound, nextLevel.level >= 5 ? 0.62 : 0.48);
    this.emitSnapshot(true);
  }

  private scanForMergeCandidates(now: number) {
    const pieces = Matter.Composite.allBodies(this.engine.world).filter(isPieceBody);

    for (let i = 0; i < pieces.length; i += 1) {
      const bodyA = pieces[i];
      if (!this.canMergeBody(bodyA, now)) {
        continue;
      }

      for (let j = i + 1; j < pieces.length; j += 1) {
        const bodyB = pieces[j];
        if (
          bodyA.plugin.level !== bodyB.plugin.level ||
          !this.canMergeBody(bodyB, now)
        ) {
          continue;
        }

        const dx = bodyA.position.x - bodyB.position.x;
        const dy = bodyA.position.y - bodyB.position.y;
        const contactDistance = this.getMergeContactDistance(bodyA, bodyB);
        if (dx * dx + dy * dy > contactDistance * contactDistance) {
          continue;
        }

        const nextLevel = this.theme.physics.merge_chain[bodyA.plugin.level + 1];
        if (!nextLevel) {
          continue;
        }

        this.mergePair(bodyA, bodyB, nextLevel, now);
        return;
      }
    }
  }

  private canMergeBody(body: GameBody, now: number) {
    return !body.plugin.merging && body.plugin.mergeCooldownUntil <= now;
  }

  private getMergeContactDistance(bodyA: GameBody, bodyB: GameBody) {
    const smallerRadius = Math.min(bodyA.plugin.radius, bodyB.plugin.radius);
    const tolerance = Math.min(
      MERGE_CONTACT_MAX_TOLERANCE_PX,
      Math.max(
        MERGE_CONTACT_BASE_TOLERANCE_PX,
        smallerRadius * MERGE_CONTACT_RADIUS_TOLERANCE_RATIO
      )
    );
    return bodyA.plugin.radius + bodyB.plugin.radius + tolerance;
  }

  private loop = (timestamp: number) => {
    if (!this.lastFrameAt) {
      this.lastFrameAt = timestamp;
    }

    const delta = Math.min(timestamp - this.lastFrameAt, 80);
    this.lastFrameAt = timestamp;

    if (!this.paused && !this.gameOver) {
      this.physicsAccumulator += delta;
      while (this.physicsAccumulator >= PHYSICS_STEP_MS) {
        Matter.Engine.update(this.engine, PHYSICS_STEP_MS);
        this.scanForMergeCandidates(performance.now());
        this.checkGameOver(PHYSICS_STEP_MS);
        this.physicsAccumulator -= PHYSICS_STEP_MS;
      }
    } else {
      this.physicsAccumulator = 0;
    }

    this.draw(timestamp);
    this.frameRequest = window.requestAnimationFrame(this.loop);
  };

  private checkGameOver(delta: number) {
    const dangerY = this.getDangerLineY();
    const now = performance.now();
    const hasDangerBody = Matter.Composite.allBodies(this.engine.world).some((body) => {
      if (!isPieceBody(body) || body.plugin.merging) {
        return false;
      }

      const oldEnough = now - body.plugin.createdAt > 1200;
      return oldEnough && body.position.y - body.plugin.radius < dangerY;
    });

    if (hasDangerBody) {
      this.gameOverTimer += delta / 1000;
    } else {
      this.gameOverTimer = Math.max(0, this.gameOverTimer - (delta / 1000) * 1.7);
    }

    if (
      this.gameOverTimer >= this.theme.physics.game_over_hold_seconds &&
      !this.gameOver
    ) {
      this.gameOver = true;
      this.audio.play(this.theme.audio.sfx.game_over, 0.72);
      this.emitSnapshot(true);
      return;
    }

    this.emitSnapshot();
  }

  private draw(timestamp: number) {
    const ctx = this.ctx;
    const inner = this.getBoardInnerRect();
    ctx.clearRect(0, 0, this.renderViewport.width, this.renderViewport.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    ctx.save();
    ctx.translate(-this.renderViewport.x, -this.renderViewport.y);

    if (!this.usesReferenceScene()) {
      this.drawImagePath(
        this.theme.ui.woodBase,
        this.theme.layout.wood_base.position.x,
        this.theme.layout.wood_base.position.y,
        this.theme.layout.wood_base.size.w,
        this.theme.layout.wood_base.size.h
      );
      this.drawImagePath(
        this.theme.ui.boardFrame,
        this.theme.layout.game_board_frame.position.x,
        this.theme.layout.game_board_frame.position.y,
        this.theme.layout.game_board_frame.size.w,
        this.theme.layout.game_board_frame.size.h
      );
    }

    if (!this.usesReferenceScene() || this.gameOverTimer > 0) {
      this.drawDangerLine();
    }
    this.drawDropGuide();

    ctx.save();
    ctx.beginPath();
    ctx.rect(inner.x - 46, inner.y - 34, inner.width + 92, inner.height + 58);
    ctx.clip();
    this.drawBodies();
    this.drawBursts(timestamp);
    ctx.restore();

    this.drawCurrentPreview();
    if (!this.usesReferenceScene()) {
      this.drawImagePath(
        this.theme.ui.boardFrame,
        this.theme.layout.game_board_frame.position.x,
        this.theme.layout.game_board_frame.position.y,
        this.theme.layout.game_board_frame.size.w,
        this.theme.layout.game_board_frame.size.h
      );
    }

    if (this.paused && !this.gameOver) {
      this.drawPauseVeil();
    }

    ctx.restore();
  }

  private drawBodies() {
    const bodies = Matter.Composite.allBodies(this.engine.world).filter(isPieceBody);
    for (const body of bodies) {
      const { radius, sprite, id } = body.plugin;
      const image = this.imageCache.get(sprite);
      if (!image?.complete) {
        continue;
      }

      const size = radius * this.getSpriteDiameterScale(id);
      this.ctx.save();
      this.ctx.translate(body.position.x, body.position.y);
      this.ctx.rotate(body.angle);
      this.drawTrimmedImage(sprite, image, -size / 2, -size / 2, size, size);
      this.ctx.restore();
    }
  }

  private drawBursts(timestamp: number) {
    const animation = this.theme.animations.merge_burst;
    const frameDuration = 1000 / animation.fps;
    this.bursts = this.bursts.filter((burst) => {
      const frameIndex = Math.floor((timestamp - burst.startedAt) / frameDuration);
      const framePath = animation.frames[frameIndex];
      if (!framePath) {
        return false;
      }

      const image = this.imageCache.get(framePath);
      if (image?.complete) {
        const size = burst.radius * 2;
        this.ctx.save();
        this.ctx.globalAlpha = 0.9;
        this.ctx.drawImage(image, burst.x - size / 2, burst.y - size / 2, size, size);
        this.ctx.restore();
      }

      return true;
    });
  }

  private drawDangerLine() {
    const ctx = this.ctx;
    const inner = this.getBoardInnerRect();
    const dangerY = this.getDangerLineY();
    ctx.save();
    ctx.strokeStyle = this.theme.colors.danger;
    ctx.lineWidth = 5;
    ctx.globalAlpha = 0.52 + this.gameOverTimer * 0.12;
    ctx.setLineDash([26, 22]);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(inner.x + 26, dangerY);
    ctx.lineTo(inner.x + inner.width - 26, dangerY);
    ctx.stroke();
    ctx.restore();
  }

  private drawDropGuide() {
    const inner = this.getBoardInnerRect();
    const guide = this.imageCache.get(this.theme.ui.dropGuide);
    const y = this.usesReferenceScene()
      ? inner.y - REFERENCE_DROP_CLOUD_HEIGHT - 12
      : inner.y + 4;
    const height = this.usesReferenceScene()
      ? inner.height + REFERENCE_DROP_CLOUD_HEIGHT - 72
      : inner.height - 88;
    if (guide?.complete) {
      this.ctx.save();
      this.ctx.globalAlpha = this.paused || this.gameOver ? 0.24 : 0.78;
      this.ctx.drawImage(guide, this.dropX - 18, y, 36, height);
      this.ctx.restore();
      return;
    }

    this.ctx.save();
    this.ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    this.ctx.lineWidth = 4;
    this.ctx.setLineDash([18, 22]);
    this.ctx.beginPath();
    this.ctx.moveTo(this.dropX, y);
    this.ctx.lineTo(this.dropX, y + height);
    this.ctx.stroke();
    this.ctx.restore();
  }

  private drawCurrentPreview() {
    if (this.gameOver) {
      return;
    }

    if (this.usesReferenceScene() && this.theme.ui.dropPreviewCloud) {
      const cloudImage = this.imageCache.get(this.theme.ui.dropPreviewCloud);
      const previewImage = this.imageCache.get(this.currentLevel.sprite);
      if (cloudImage?.complete && previewImage?.complete) {
        this.drawCloudDropPreview(previewImage, cloudImage);
        return;
      }
    }

    const image = this.imageCache.get(this.currentLevel.sprite);
    if (!image?.complete) {
      return;
    }

    const radius = this.currentLevel.radius_px_at_1080p;
    const inner = this.getBoardInnerRect();
    const y = this.usesReferenceScene()
      ? inner.y + radius + 10
      : inner.y - radius - 28;
    const size = radius * this.getSpriteDiameterScale(this.currentLevel.id);

    this.ctx.save();
    this.ctx.globalAlpha = this.paused ? 0.42 : 0.96;
    this.ctx.shadowColor = "rgba(157, 231, 255, 0.65)";
    this.ctx.shadowBlur = 22;
    this.drawTrimmedImage(
      this.currentLevel.sprite,
      image,
      this.dropX - size / 2,
      y - size / 2,
      size,
      size
    );
    this.ctx.restore();
  }

  private drawCloudDropPreview(spriteImage: HTMLImageElement, cloudImage: HTMLImageElement) {
    const cloudPath = this.theme.ui.dropPreviewCloud;
    if (!cloudPath) {
      return;
    }

    const inner = this.getBoardInnerRect();
    const cloudWidth = REFERENCE_DROP_CLOUD_WIDTH;
    const cloudHeight = REFERENCE_DROP_CLOUD_HEIGHT;
    const cloudTop = inner.y - cloudHeight - 22;
    const cloudLeft = this.dropX - cloudWidth / 2;
    const holeY = cloudTop + cloudHeight * 0.77;
    const previewSize = Math.min(
      92,
      Math.max(50, this.currentLevel.radius_px_at_1080p * 1.36)
    );
    const alpha = this.paused ? 0.46 : 0.97;

    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.shadowColor = "rgba(183, 105, 255, 0.62)";
    this.ctx.shadowBlur = 20;
    this.drawTrimmedImage(cloudPath, cloudImage, cloudLeft, cloudTop, cloudWidth, cloudHeight);
    this.ctx.restore();

    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.beginPath();
    this.ctx.ellipse(
      this.dropX,
      holeY,
      cloudWidth * 0.15,
      cloudHeight * 0.17,
      0,
      0,
      Math.PI * 2
    );
    this.ctx.clip();
    this.ctx.shadowColor = "rgba(255, 209, 115, 0.72)";
    this.ctx.shadowBlur = 16;
    this.drawTrimmedImage(
      this.currentLevel.sprite,
      spriteImage,
      this.dropX - previewSize / 2,
      holeY - previewSize * 0.34,
      previewSize,
      previewSize
    );
    this.ctx.restore();
  }

  private drawPauseVeil() {
    const inner = this.getBoardInnerRect();
    this.ctx.save();
    this.ctx.fillStyle = "rgba(9, 7, 30, 0.34)";
    this.ctx.fillRect(inner.x, inner.y, inner.width, inner.height);
    this.ctx.restore();
  }

  private drawImagePath(path: string, x: number, y: number, width: number, height: number) {
    const image = this.imageCache.get(path);
    if (image?.complete) {
      this.ctx.drawImage(image, x, y, width, height);
    }
  }

  private drawTrimmedImage(
    path: string,
    image: HTMLImageElement,
    x: number,
    y: number,
    width: number,
    height: number
  ) {
    const crop = this.getSpriteCrop(path, image);
    this.ctx.drawImage(
      image,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      x,
      y,
      width,
      height
    );
  }

  private getSpriteCrop(path: string, image: HTMLImageElement): SpriteCrop {
    const cachedCrop = this.spriteCropCache.get(path);
    if (cachedCrop) {
      return cachedCrop;
    }

    const width = image.naturalWidth;
    const height = image.naturalHeight;
    const fallback = { sx: 0, sy: 0, sw: width, sh: height };
    if (!width || !height) {
      return fallback;
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) {
      return fallback;
    }

    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, width, height).data;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;

    for (let py = 0; py < height; py += 1) {
      for (let px = 0; px < width; px += 1) {
        const alpha = pixels[(py * width + px) * 4 + 3];
        if (alpha <= SPRITE_EDGE_ALPHA_THRESHOLD) {
          continue;
        }

        minX = Math.min(minX, px);
        minY = Math.min(minY, py);
        maxX = Math.max(maxX, px);
        maxY = Math.max(maxY, py);
      }
    }

    if (minX > maxX || minY > maxY) {
      return fallback;
    }

    const pad = SPRITE_CROP_PAD_PX;
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const ex = Math.min(width, maxX + pad + 1);
    const ey = Math.min(height, maxY + pad + 1);
    const crop = {
      sx,
      sy,
      sw: ex - sx,
      sh: ey - sy
    };
    this.spriteCropCache.set(path, crop);
    return crop;
  }

  private preloadImages() {
    const paths = new Set<string>([
      this.theme.ui.boardFrame,
      this.theme.ui.woodBase,
      this.theme.ui.dropGuide,
      ...this.theme.animations.merge_burst.frames,
      ...this.theme.animations.pop_puff.frames,
      ...this.theme.physics.merge_chain.flatMap((level) => [level.sprite, level.icon])
    ]);
    if (this.theme.ui.dropPreviewCloud) {
      paths.add(this.theme.ui.dropPreviewCloud);
    }

    for (const path of paths) {
      const url = this.theme.resolveAsset(path);
      if (!url || this.imageCache.has(path)) {
        continue;
      }

      const image = new Image();
      image.decoding = "async";
      image.src = url;
      this.imageCache.set(path, image);
    }
  }

  private pickSpawnLevel() {
    const entries = Object.entries(this.theme.physics.spawn_distribution);
    const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = Math.random() * total;

    for (const [id, weight] of entries) {
      roll -= weight;
      if (roll <= 0) {
        return this.findLevel(id);
      }
    }

    return this.theme.physics.merge_chain[0];
  }

  private findLevel(id: string) {
    return (
      this.theme.physics.merge_chain.find((level) => level.id === id) ??
      this.theme.physics.merge_chain[0]
    );
  }

  private constrainDropX() {
    const inner = this.getBoardInnerRect();
    const radius = this.currentLevel.radius_px_at_1080p;
    this.dropX = Math.max(inner.x + radius, Math.min(inner.x + inner.width - radius, this.dropX));
  }

  private getBoardInnerRect(): Rect {
    const inner = this.theme.physics.board_inner_rect_portrait;
    if (!this.usesReferenceScene()) {
      return inner;
    }

    if (this.theme.ui.referenceScene?.boardInnerRect) {
      return this.theme.ui.referenceScene.boardInnerRect;
    }

    const frame = this.theme.layout.game_board_frame;
    return {
      x: frame.position.x + 44,
      y: frame.position.y + 56,
      width: frame.size.w - 88,
      height: frame.size.h - 116
    };
  }

  private getSpriteDiameterScale(_id: string) {
    return 2;
  }

  private getDangerLineY() {
    return this.theme.ui.referenceScene?.dangerLineY ?? this.theme.physics.danger_line_y;
  }

  private usesReferenceScene() {
    return Boolean(this.theme.ui.sceneBackdrop);
  }

  private createRenderViewport(): RenderViewport {
    if (this.usesReferenceScene() && this.theme.ui.referenceScene?.renderViewport) {
      return this.theme.ui.referenceScene.renderViewport;
    }

    const frame = this.theme.layout.game_board_frame;
    const referenceSceneHeight = frame.size.h + 100;
    return {
      x: frame.position.x,
      y: frame.position.y - 120,
      width: frame.size.w,
      height: this.usesReferenceScene() ? referenceSceneHeight : frame.size.h + 280
    };
  }

  private emitSnapshot(force = false) {
    const progress = Math.min(
      1,
      this.gameOverTimer / this.theme.physics.game_over_hold_seconds
    );
    const snapshot: GameSnapshot = {
      score: this.score,
      highScore: this.highScore,
      currentLevelId: this.currentLevel.id,
      nextLevelId: this.nextLevel.id,
      largestLevelId: this.largestLevel.id,
      paused: this.paused,
      muted: this.audio.isMuted,
      gameOver: this.gameOver,
      gameOverProgress: Number(progress.toFixed(2)),
      canDrop: performance.now() - this.lastDropAt >= DROP_DELAY_MS && !this.gameOver
    };
    const key = JSON.stringify(snapshot);
    if (force || key !== this.lastSnapshotKey) {
      this.lastSnapshotKey = key;
      this.onSnapshot(snapshot);
    }
  }
}
