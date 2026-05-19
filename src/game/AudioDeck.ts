import type { GameTheme } from "../themes";

export class AudioDeck {
  private readonly theme: GameTheme;
  private readonly sounds = new Map<string, HTMLAudioElement>();
  private music?: HTMLAudioElement;
  private muted = false;

  constructor(theme: GameTheme) {
    this.theme = theme;
    this.preload();
  }

  get isMuted() {
    return this.muted;
  }

  setMuted(muted: boolean) {
    this.muted = muted;

    if (this.music) {
      this.music.muted = muted;
      if (muted) {
        this.music.pause();
      } else {
        void this.music.play().catch(() => undefined);
      }
    }
  }

  toggleMuted() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  play(path: string | undefined, volume = 0.55) {
    if (!path || this.muted) {
      return;
    }

    const source = this.sounds.get(path) ?? this.createAudio(path);
    if (!source) {
      return;
    }

    const sound = source.cloneNode(true) as HTMLAudioElement;
    sound.volume = volume;
    sound.muted = this.muted;
    void sound.play().catch(() => undefined);
  }

  startMusic() {
    if (this.muted || this.music) {
      return;
    }

    const musicPath = this.theme.audio.music.nursery_loop;
    if (!musicPath) {
      return;
    }

    const music = this.createAudio(musicPath);
    if (!music) {
      return;
    }

    music.loop = true;
    music.volume = 0.18;
    music.muted = this.muted;
    this.music = music;
    void music.play().catch(() => undefined);
  }

  dispose() {
    this.sounds.clear();
    if (this.music) {
      this.music.pause();
      this.music.src = "";
      this.music = undefined;
    }
  }

  private preload() {
    const paths = [
      ...Object.values(this.theme.audio.sfx),
      ...Object.values(this.theme.audio.music)
    ];

    for (const path of paths) {
      this.createAudio(path);
    }
  }

  private createAudio(path: string) {
    const url = this.theme.resolveAsset(path);
    if (!url) {
      return undefined;
    }

    const audio = new Audio(url);
    audio.preload = "auto";
    this.sounds.set(path, audio);
    return audio;
  }
}
