from __future__ import annotations

import math
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageOps


ROOT = Path(__file__).resolve().parents[1]
PACK = ROOT / "resources" / "planetary_nursery_asset_pack"

REFERENCE_DIR = PACK / "references"
BACKGROUND_DIR = PACK / "backgrounds"
SPRITE_DIR = PACK / "sprites" / "merge_levels"
CONCEPT_CROP_DIR = SPRITE_DIR / "concept_crops"
OUT_SPRITES = SPRITE_DIR / "v2"
OUT_ICONS = PACK / "ui" / "icons" / "v2"
OUT_OVERLAYS = PACK / "ui" / "overlays"
GENERATED_SOURCE_DIR = PACK / "source" / "generated"

SIZE = (1536, 1152)

SOURCE_CANDIDATES = [
    REFERENCE_DIR / "concept_art_planetary_nursery_v2_source.png",
    REFERENCE_DIR / "concept_art_alt_planetary_nursery.png",
    REFERENCE_DIR / "concept_art_planetary_nursery.png",
]

LEVELS = [
    "dust_cloud",
    "pebble",
    "asteroid",
    "moon",
    "rocky_planet",
    "gas_giant",
    "star",
    "black_hole",
]


def source_concept_path() -> Path:
    for candidate in SOURCE_CANDIDATES:
        if candidate.exists():
            return candidate
    raise FileNotFoundError("No Planetary Nursery concept image was found.")


def fit_source(path: Path) -> Image.Image:
    source = Image.open(path).convert("RGBA")
    if source.size == SIZE:
        return source
    return ImageOps.fit(source, SIZE, method=Image.Resampling.LANCZOS)


def trim_alpha(image: Image.Image, threshold: int = 28, pad: int = 4) -> Image.Image:
    image = image.convert("RGBA")
    alpha = image.getchannel("A").point(lambda value: 255 if value > threshold else 0)
    bbox = alpha.getbbox()
    if not bbox:
        return image
    left, top, right, bottom = bbox
    return image.crop(
        (
            max(0, left - pad),
            max(0, top - pad),
            min(image.width, right + pad),
            min(image.height, bottom + pad),
        )
    )


def clean_sprite_halo(image: Image.Image) -> Image.Image:
    image = trim_alpha(image, threshold=8, pad=2).convert("RGBA")
    pixels = image.load()
    for y in range(image.height):
        for x in range(image.width):
            r, g, b, a = pixels[x, y]
            if a == 0:
                continue

            luminance = (r + g + b) / 3
            max_channel = max(r, g, b)
            min_channel = min(r, g, b)
            saturation = 0 if max_channel == 0 else (max_channel - min_channel) / max_channel

            # The concept crops include a low-alpha navy patch from the original scene.
            # Remove that patch aggressively while preserving colored glow around objects.
            if a < 70 and luminance < 74:
                a = 0
            elif a < 150 and luminance < 38 and saturation < 0.48:
                a = int(a * 0.12)
            elif a < 185 and luminance < 30:
                a = int(a * 0.22)
            elif a < 160 and luminance < 54 and saturation < 0.35:
                a = int(a * 0.38)

            pixels[x, y] = (r, g, b, a)

    return trim_alpha(image, threshold=26, pad=2)


def remove_small_alpha_components(image: Image.Image, keep_largest_only: bool = False) -> Image.Image:
    image = image.convert("RGBA")
    alpha = image.getchannel("A")
    mask = alpha.point(lambda value: 255 if value > 24 else 0)
    pixels = mask.load()
    width, height = mask.size
    seen: set[tuple[int, int]] = set()
    components: list[list[tuple[int, int]]] = []

    for y in range(height):
        for x in range(width):
            if pixels[x, y] == 0 or (x, y) in seen:
                continue

            stack = [(x, y)]
            seen.add((x, y))
            component: list[tuple[int, int]] = []
            while stack:
                cx, cy = stack.pop()
                component.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if (
                        0 <= nx < width
                        and 0 <= ny < height
                        and pixels[nx, ny] != 0
                        and (nx, ny) not in seen
                    ):
                        seen.add((nx, ny))
                        stack.append((nx, ny))
            components.append(component)

    if not components:
        return image

    largest = max(len(component) for component in components)
    min_area = largest if keep_largest_only else max(48, int(largest * 0.012))
    cleaned_alpha = Image.new("L", image.size, 0)
    cleaned_pixels = cleaned_alpha.load()
    source_alpha = alpha.load()
    for component in components:
        if len(component) < min_area:
            continue
        for x, y in component:
            cleaned_pixels[x, y] = source_alpha[x, y]

    image.putalpha(cleaned_alpha)
    return trim_alpha(image, threshold=24, pad=2)


def fill_mask_holes(mask: Image.Image) -> Image.Image:
    mask = mask.convert("L").point(lambda value: 255 if value > 0 else 0)
    width, height = mask.size
    outside = Image.new("L", mask.size, 0)
    outside_pixels = outside.load()
    mask_pixels = mask.load()
    stack: list[tuple[int, int]] = []

    for x in range(width):
        stack.extend([(x, 0), (x, height - 1)])
    for y in range(height):
        stack.extend([(0, y), (width - 1, y)])

    while stack:
        x, y = stack.pop()
        if not (0 <= x < width and 0 <= y < height):
            continue
        if outside_pixels[x, y] or mask_pixels[x, y]:
            continue
        outside_pixels[x, y] = 255
        stack.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))

    filled = Image.new("L", mask.size, 255)
    filled.paste(0, mask=outside)
    return filled


def solidify_interior(image: Image.Image, name: str) -> Image.Image:
    image = image.convert("RGBA")
    alpha = image.getchannel("A")
    solid = alpha.point(lambda value: 255 if value > 34 else 0)
    solid = solid.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
    solid = fill_mask_holes(solid)

    if name in {"pebble", "moon", "rocky_planet", "gas_giant"}:
        bbox = alpha.point(lambda value: 255 if value > 84 else 0).getbbox() or alpha.getbbox()
        if bbox:
            ellipse = Image.new("L", image.size, 0)
            draw = ImageDraw.Draw(ellipse)
            draw.ellipse(bbox, fill=255)
            solid = ImageChops.lighter(solid, ellipse)

    pixels = image.load()
    solid_pixels = solid.load()
    width, height = image.size
    for y in range(height):
        for x in range(width):
            if solid_pixels[x, y] == 0:
                continue
            r, g, b, a = pixels[x, y]
            if a >= 245:
                continue

            if a <= 8 or (r + g + b) < 24:
                if name == "star":
                    r, g, b = 238, 108, 11
                elif name == "gas_giant":
                    r, g, b = 138, 61, 65
                elif name == "moon":
                    r, g, b = 72, 61, 65
                elif name == "pebble":
                    r, g, b = 55, 50, 60
                elif name in {"rocky_planet", "asteroid"}:
                    r, g, b = 18, 10, 12
                else:
                    r, g, b = 8, 6, 12

            pixels[x, y] = (r, g, b, 255)

    return trim_alpha(image, threshold=20, pad=2)


def fill_black_hole_center(image: Image.Image) -> Image.Image:
    image = image.convert("RGBA")
    alpha_bbox = image.getchannel("A").point(lambda value: 255 if value > 42 else 0).getbbox()
    if not alpha_bbox:
        return image

    left, top, right, bottom = alpha_bbox
    width = right - left
    height = bottom - top
    draw = ImageDraw.Draw(image, "RGBA")
    draw.ellipse(
        (
            left + width * 0.18,
            top + height * 0.34,
            left + width * 0.56,
            top + height * 0.75,
        ),
        fill=(0, 0, 0, 255),
    )
    return trim_alpha(image, threshold=20, pad=2)


def sprite_source(name: str) -> Path:
    crop = CONCEPT_CROP_DIR / f"{name}_concept_crop.png"
    if crop.exists():
        return crop
    return SPRITE_DIR / f"{name}.png"


def largest_component_mask(mask: Image.Image) -> Image.Image:
    mask = mask.convert("L").point(lambda value: 255 if value > 0 else 0)
    pixels = mask.load()
    width, height = mask.size
    seen: set[tuple[int, int]] = set()
    largest: list[tuple[int, int]] = []

    for y in range(height):
        for x in range(width):
            if pixels[x, y] == 0 or (x, y) in seen:
                continue

            stack = [(x, y)]
            seen.add((x, y))
            component: list[tuple[int, int]] = []
            while stack:
                cx, cy = stack.pop()
                component.append((cx, cy))
                for nx in (cx - 1, cx, cx + 1):
                    for ny in (cy - 1, cy, cy + 1):
                        if (
                            0 <= nx < width
                            and 0 <= ny < height
                            and pixels[nx, ny] != 0
                            and (nx, ny) not in seen
                        ):
                            seen.add((nx, ny))
                            stack.append((nx, ny))

            if len(component) > len(largest):
                largest = component

    component_mask = Image.new("L", mask.size, 0)
    component_pixels = component_mask.load()
    for x, y in largest:
        component_pixels[x, y] = 255
    return component_mask


def make_legend_star(source: Image.Image) -> Image.Image:
    # The gameplay star should be the right-panel legend star, not a cleaned-up
    # crop from the crowded tank pile.
    crop = source.crop((1248, 790, 1380, 922)).convert("RGBA")
    pixels = crop.load()
    mask = Image.new("L", crop.size, 0)
    mask_pixels = mask.load()

    for y in range(crop.height):
        for x in range(crop.width):
            r, g, b, _a = pixels[x, y]
            if r > 115 and g > 46 and r > b * 1.16 and g > b * 0.52:
                mask_pixels[x, y] = 255

    star_mask = largest_component_mask(mask)
    star_bbox = star_mask.getbbox() or (0, 0, crop.width, crop.height)
    left, top, right, bottom = star_bbox
    center_x = (left + right) / 2
    center_y = (top + bottom) / 2
    radius_x = max(1, (right - left) * 0.55)
    radius_y = max(1, (bottom - top) * 0.56)
    glow_mask = star_mask.filter(ImageFilter.MaxFilter(25)).filter(ImageFilter.GaussianBlur(4.5))
    core_mask = star_mask.filter(ImageFilter.MaxFilter(7))

    out = crop.copy()
    out_pixels = out.load()
    glow_pixels = glow_mask.load()
    core_pixels = core_mask.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, _a = out_pixels[x, y]
            color_score = int((r * 1.04 + g * 0.62 - b * 0.58 - 76) * 2.35)
            color_score = max(0, min(255, color_score))
            alpha = 0
            if glow_pixels[x, y] > 0 and color_score > 8:
                alpha = max(color_score, int(glow_pixels[x, y] * 0.72))
            if core_pixels[x, y] > 0:
                alpha = max(alpha, min(255, color_score + 42))
            distance = ((x - center_x) / radius_x) ** 2 + ((y - center_y) / radius_y) ** 2
            distance = distance ** 0.5
            radial_fade = max(0, min(1, (1.06 - distance) / 0.12))
            alpha = int(alpha * radial_fade)
            out_pixels[x, y] = (r, g, b, min(255, alpha))

    return trim_alpha(out, threshold=14, pad=3)


def make_drop_cloud_preview(source: Image.Image) -> Image.Image:
    crop = source.crop((724, 102, 936, 262)).convert("RGBA")
    width, height = crop.size

    alpha = Image.new("L", crop.size, 0)
    draw = ImageDraw.Draw(alpha)
    for box in [
        (52, 34, 124, 104),
        (80, 14, 152, 82),
        (112, 32, 184, 106),
        (14, 62, 88, 130),
        (44, 76, 132, 150),
        (112, 76, 202, 146),
        (8, 44, 72, 112),
    ]:
        draw.ellipse(box, fill=255)
    alpha = alpha.filter(ImageFilter.GaussianBlur(2.0))

    hole = Image.new("L", crop.size, 0)
    hole_draw = ImageDraw.Draw(hole)
    hole_draw.ellipse(
        (
            width * 0.39,
            height * 0.65,
            width * 0.58,
            height * 0.9,
        ),
        fill=255,
    )
    hole = hole.filter(ImageFilter.GaussianBlur(3.2))
    alpha = ImageChops.subtract(alpha, hole.point(lambda value: int(value * 0.92)))

    out = crop.copy()
    out.putalpha(alpha)
    return trim_alpha(out, threshold=16, pad=5)


def create_ui_overlays(source: Image.Image) -> None:
    OUT_OVERLAYS.mkdir(parents=True, exist_ok=True)
    make_drop_cloud_preview(source).save(OUT_OVERLAYS / "drop_cloud_preview_v2.png")


def square_sprite(image: Image.Image, size: int) -> Image.Image:
    sprite = clean_sprite_halo(image)
    scale = min(size * 0.985 / sprite.width, size * 0.985 / sprite.height)
    resized = sprite.resize(
        (
            max(1, int(sprite.width * scale)),
            max(1, int(sprite.height * scale)),
        ),
        Image.Resampling.LANCZOS,
    )
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.alpha_composite(
        resized,
        ((size - resized.width) // 2, (size - resized.height) // 2),
    )
    return canvas


def make_ringed_planet() -> Image.Image:
    base = square_sprite(Image.open(sprite_source("gas_giant")).convert("RGBA"), 512)
    planet = ImageEnhance.Color(base).enhance(0.76)
    planet = ImageEnhance.Brightness(planet).enhance(1.04)
    tint = Image.new("RGBA", planet.size, (104, 88, 255, 70))
    planet = Image.alpha_composite(planet, tint)

    behind = Image.new("RGBA", planet.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(behind, "RGBA")
    draw.ellipse((24, 198, 488, 322), outline=(255, 214, 247, 224), width=18)
    draw.ellipse((42, 208, 470, 312), outline=(159, 118, 255, 158), width=10)
    behind = behind.rotate(-12, resample=Image.Resampling.BICUBIC)

    front = Image.new("RGBA", planet.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(front, "RGBA")
    draw.arc((28, 200, 484, 318), 8, 174, fill=(255, 222, 250, 230), width=15)
    front = front.rotate(-12, resample=Image.Resampling.BICUBIC)

    return trim_alpha(Image.alpha_composite(Image.alpha_composite(behind, planet), front), 20, 4)


def make_big_bang() -> Image.Image:
    generated_source = GENERATED_SOURCE_DIR / "big_bang_photorealistic_source.png"
    if generated_source.exists():
        return trim_alpha(Image.open(generated_source).convert("RGBA"), threshold=10, pad=34)

    rng = random.Random(137)
    size = 1024
    center = size / 2
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))

    rays = Image.new("RGBA", image.size, (0, 0, 0, 0))
    ray_draw = ImageDraw.Draw(rays, "RGBA")
    for index in range(84):
        angle = (math.tau * index / 84) + rng.uniform(-0.035, 0.035)
        width = rng.uniform(0.018, 0.052)
        inner = rng.uniform(42, 110)
        outer = rng.uniform(380, 500)
        color = rng.choice(
            [
                (255, 244, 169, 190),
                (255, 166, 68, 168),
                (255, 105, 194, 132),
                (150, 102, 255, 118),
                (110, 232, 255, 120),
            ]
        )
        points = [
            (
                center + math.cos(angle - width) * inner,
                center + math.sin(angle - width) * inner,
            ),
            (
                center + math.cos(angle + width) * inner,
                center + math.sin(angle + width) * inner,
            ),
            (
                center + math.cos(angle + width * 0.34) * outer,
                center + math.sin(angle + width * 0.34) * outer,
            ),
            (
                center + math.cos(angle - width * 0.34) * outer,
                center + math.sin(angle - width * 0.34) * outer,
            ),
        ]
        ray_draw.polygon(points, fill=color)
    rays = rays.filter(ImageFilter.GaussianBlur(3.0))
    image.alpha_composite(rays)

    draw = ImageDraw.Draw(image, "RGBA")
    rings = [
        (430, (118, 238, 255, 90), 12),
        (372, (178, 100, 255, 132), 18),
        (302, (255, 88, 205, 164), 22),
        (236, (255, 166, 58, 188), 26),
    ]
    for radius, color, width in rings:
        bbox = (
            center - radius,
            center - radius * 0.66,
            center + radius,
            center + radius * 0.66,
        )
        draw.ellipse(bbox, outline=color, width=width)

    bloom = Image.new("RGBA", image.size, (0, 0, 0, 0))
    bloom_draw = ImageDraw.Draw(bloom, "RGBA")
    for radius, color in [
        (282, (255, 116, 224, 54)),
        (220, (255, 164, 58, 94)),
        (164, (255, 224, 92, 138)),
        (104, (255, 249, 211, 220)),
    ]:
        bloom_draw.ellipse(
            (center - radius, center - radius, center + radius, center + radius),
            fill=color,
        )
    bloom = bloom.filter(ImageFilter.GaussianBlur(24))
    image.alpha_composite(bloom)

    draw = ImageDraw.Draw(image, "RGBA")
    for radius, color in [
        (124, (255, 157, 33, 255)),
        (90, (255, 218, 73, 255)),
        (55, (255, 250, 220, 255)),
    ]:
        draw.ellipse(
            (center - radius, center - radius, center + radius, center + radius),
            fill=color,
        )

    for index in range(190):
        angle = rng.random() * math.tau
        radius = rng.triangular(110, 486, 310)
        x = center + math.cos(angle) * radius
        y = center + math.sin(angle) * radius * rng.uniform(0.76, 1.04)
        particle_size = rng.uniform(2.0, 8.5)
        color = rng.choice(
            [
                (255, 244, 174, 230),
                (255, 164, 66, 218),
                (252, 94, 205, 190),
                (158, 120, 255, 178),
                (125, 228, 255, 178),
            ]
        )
        draw.ellipse(
            (
                x - particle_size,
                y - particle_size,
                x + particle_size,
                y + particle_size,
            ),
            fill=color,
        )

    sparkle = Image.new("RGBA", image.size, (0, 0, 0, 0))
    sparkle_draw = ImageDraw.Draw(sparkle, "RGBA")
    for index in range(40):
        angle = rng.random() * math.tau
        radius = rng.uniform(130, 470)
        x = center + math.cos(angle) * radius
        y = center + math.sin(angle) * radius
        length = rng.uniform(8, 24)
        alpha = rng.randint(120, 230)
        sparkle_draw.line((x - length, y, x + length, y), fill=(255, 248, 211, alpha), width=2)
        sparkle_draw.line((x, y - length, x, y + length), fill=(255, 248, 211, alpha), width=2)
    sparkle = sparkle.filter(ImageFilter.GaussianBlur(0.45))
    image.alpha_composite(sparkle)

    image = image.resize((512, 512), Image.Resampling.LANCZOS)
    return trim_alpha(image, threshold=14, pad=2)


def create_sprites() -> None:
    OUT_SPRITES.mkdir(parents=True, exist_ok=True)
    OUT_ICONS.mkdir(parents=True, exist_ok=True)
    concept_source = fit_source(source_concept_path())

    for name in LEVELS:
        if name == "star":
            cleaned = make_legend_star(concept_source)
        else:
            source = Image.open(sprite_source(name)).convert("RGBA")
            cleaned = clean_sprite_halo(source)
            cleaned = remove_small_alpha_components(cleaned, keep_largest_only=name == "black_hole")
            if name != "dust_cloud":
                cleaned = solidify_interior(cleaned, name)
            if name == "black_hole":
                cleaned = fill_black_hole_center(cleaned)
        sprite = square_sprite(cleaned, 512)
        if name not in {"dust_cloud", "star"}:
            sprite = solidify_interior(sprite, name)
        if name == "black_hole":
            sprite = fill_black_hole_center(sprite)
        sprite.save(OUT_SPRITES / f"{name}.png")
        square_sprite(sprite, 128).save(OUT_ICONS / f"{name}_icon_128.png")

    ringed = square_sprite(make_ringed_planet(), 512)
    ringed.save(OUT_SPRITES / "ringed_planet_scene.png")
    square_sprite(ringed, 128).save(OUT_ICONS / "ringed_planet_scene_icon_128.png")

    big_bang = square_sprite(make_big_bang(), 512)
    big_bang.save(OUT_SPRITES / "big_bang.png")
    square_sprite(big_bang, 128).save(OUT_ICONS / "big_bang_icon_128.png")


def tank_clear_mask() -> Image.Image:
    mask = Image.new("L", SIZE, 0)
    draw = ImageDraw.Draw(mask)
    draw.polygon(
        [
            (510, 294),
            (1092, 294),
            (1180, 340),
            (1182, 1008),
            (1122, 1034),
            (492, 1034),
            (446, 1008),
            (498, 340),
        ],
        fill=255,
    )
    return mask.filter(ImageFilter.GaussianBlur(2.2))


def tank_interior_mask() -> Image.Image:
    mask = Image.new("L", SIZE, 0)
    draw = ImageDraw.Draw(mask)
    draw.polygon(
        [
            (560, 332),
            (1098, 332),
            (1156, 374),
            (1166, 932),
            (1120, 976),
            (518, 976),
            (492, 932),
            (526, 374),
        ],
        fill=255,
    )
    return mask.filter(ImageFilter.GaussianBlur(2.0))


def tank_edge_restore_mask() -> Image.Image:
    mask = Image.new("L", SIZE, 0)
    draw = ImageDraw.Draw(mask)

    outer = [
        (548, 276),
        (1108, 276),
        (1190, 340),
        (1202, 946),
        (1152, 1012),
        (504, 1012),
        (468, 946),
        (530, 340),
        (548, 276),
    ]
    inner_lip = [
        (584, 320),
        (1094, 320),
        (1142, 356),
        (1160, 918),
        (1112, 966),
        (536, 966),
        (504, 918),
        (540, 356),
    ]

    draw.line(outer[:4], fill=255, width=26, joint="curve")
    draw.line([outer[5], outer[6], outer[7], outer[0]], fill=255, width=26, joint="curve")
    draw.line(inner_lip[:3], fill=255, width=16, joint="curve")
    draw.line((548, 276, 1108, 276), fill=255, width=24)
    draw.line((530, 340, 468, 946), fill=255, width=18)
    draw.line((1190, 340, 1202, 946), fill=255, width=18)

    return mask.filter(ImageFilter.GaussianBlur(1.2))


def tank_object_pile_mask() -> Image.Image:
    mask = Image.new("L", SIZE, 0)
    draw = ImageDraw.Draw(mask)
    draw.polygon(
        [
            (574, 470),
            (1092, 470),
            (1200, 535),
            (1202, 948),
            (1140, 1004),
            (500, 1004),
            (468, 948),
            (514, 540),
        ],
        fill=255,
    )

    for ellipse in [
        (662, 484, 748, 560),
        (748, 498, 824, 584),
        (864, 506, 944, 588),
        (1058, 540, 1214, 690),
        (1088, 674, 1226, 870),
        (448, 736, 570, 966),
    ]:
        draw.ellipse(ellipse, fill=255)

    return mask.filter(ImageFilter.MaxFilter(19)).filter(ImageFilter.GaussianBlur(14))


def static_drop_cloud_mask() -> Image.Image:
    mask = Image.new("L", SIZE, 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((712, 108, 942, 258), fill=255)
    draw.ellipse((746, 126, 916, 268), fill=255)
    draw.ellipse((760, 182, 902, 272), fill=255)
    return mask.filter(ImageFilter.GaussianBlur(4.5))


def static_drop_guide_mask() -> Image.Image:
    mask = Image.new("L", SIZE, 0)
    draw = ImageDraw.Draw(mask)
    draw.line((830, 204, 830, 935), fill=255, width=32)
    draw.line((830, 935, 830, 1004), fill=255, width=22)
    return mask.filter(ImageFilter.GaussianBlur(2.2))


def row_inpaint(image: Image.Image, mask: Image.Image) -> Image.Image:
    image = image.convert("RGBA")
    mask = mask.convert("L")
    repaired = image.copy()
    source_pixels = image.load()
    repaired_pixels = repaired.load()
    mask_pixels = mask.load()
    width, height = image.size

    for y in range(height):
        x = 0
        while x < width:
            if mask_pixels[x, y] <= 8:
                x += 1
                continue

            start = x
            while x < width and mask_pixels[x, y] > 8:
                x += 1
            end = x - 1

            left = start - 1
            while left >= 0 and mask_pixels[left, y] > 8:
                left -= 1
            right = end + 1
            while right < width and mask_pixels[right, y] > 8:
                right += 1

            left_color = source_pixels[left, y] if left >= 0 else None
            right_color = source_pixels[right, y] if right < width else None
            span = max(1, end - start + 2)

            for px in range(start, end + 1):
                if left_color and right_color:
                    amount = (px - start + 1) / span
                    repaired_pixels[px, y] = tuple(
                        int(left_color[channel] * (1 - amount) + right_color[channel] * amount)
                        for channel in range(4)
                    )
                elif left_color:
                    repaired_pixels[px, y] = left_color
                elif right_color:
                    repaired_pixels[px, y] = right_color

    soften = repaired.filter(ImageFilter.GaussianBlur(0.55))
    blend_mask = mask.filter(ImageFilter.GaussianBlur(1.0))
    return Image.composite(soften, image, blend_mask)


def repair_static_drop_cloud(scene: Image.Image, source: Image.Image) -> Image.Image:
    target_box = (680, 66, 984, 292)
    patch = source.crop((930, 38, 1234, 264)).convert("RGBA")
    patch = ImageEnhance.Color(patch).enhance(0.96)
    patch = ImageEnhance.Contrast(patch).enhance(0.92)
    patch = patch.filter(ImageFilter.GaussianBlur(0.35))

    cloud_mask = static_drop_cloud_mask().crop(target_box)
    output = scene.copy()
    target = output.crop(target_box)
    repaired_target = Image.composite(patch, target, cloud_mask.filter(ImageFilter.GaussianBlur(8.0)))
    output.paste(repaired_target, target_box)
    return output


def remove_static_drop_preview(scene: Image.Image, source: Image.Image) -> Image.Image:
    scene = repair_static_drop_cloud(scene, source)
    return row_inpaint(scene, static_drop_guide_mask())


def restore_nursery_y_through_glass(scene: Image.Image, source: Image.Image) -> Image.Image:
    crop = source.crop((410, 220, 545, 420)).convert("RGBA")
    pixels = crop.load()
    alpha = Image.new("L", crop.size, 0)
    alpha_pixels = alpha.load()

    for y in range(crop.height):
        for x in range(crop.width):
            r, g, b, a = pixels[x, y]
            colorful_letter = (
                a > 0
                and r > 125
                and b > 110
                and g > 45
                and (r + g + b) > 300
                and max(r, g, b) - min(r, g, b) > 35
            )
            if colorful_letter:
                alpha_pixels[x, y] = min(185, max(50, int((r + g + b) / 4)))

    alpha = alpha.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.85))

    letter = crop.copy()
    letter = ImageEnhance.Color(letter).enhance(1.08)
    letter = Image.alpha_composite(letter, Image.new("RGBA", crop.size, (86, 168, 255, 30)))
    letter.putalpha(alpha.point(lambda value: int(value * 0.82)))
    letter = letter.transform(
        letter.size,
        Image.Transform.AFFINE,
        (1.02, -0.035, 0, 0.03, 1.0, -8),
        Image.Resampling.BICUBIC,
    )

    refraction = Image.new("RGBA", SIZE, (0, 0, 0, 0))
    refraction.alpha_composite(letter, (462, 218))

    clip = Image.new("L", SIZE, 0)
    draw = ImageDraw.Draw(clip)
    draw.polygon(
        [
            (480, 250),
            (578, 268),
            (612, 330),
            (588, 448),
            (492, 448),
            (462, 356),
        ],
        fill=255,
    )
    clip = clip.filter(ImageFilter.GaussianBlur(2.5))
    refraction.putalpha(ImageChops.multiply(refraction.getchannel("A"), clip))

    return Image.alpha_composite(scene, refraction)


def tank_interior_texture(source: Image.Image) -> Image.Image:
    texture = source.copy()

    clean_sample = Image.new("RGBA", (472, 130), (0, 0, 0, 0))
    clean_sample.alpha_composite(source.crop((600, 336, 814, 466)), (0, 0))
    clean_sample.alpha_composite(source.crop((874, 336, 1132, 466)), (214, 0))
    clean_sample = ImageEnhance.Color(clean_sample).enhance(0.94)
    clean_sample = ImageEnhance.Contrast(clean_sample).enhance(0.92)
    clean_sample = clean_sample.filter(ImageFilter.GaussianBlur(0.5))

    stretched = clean_sample.resize((736, 676), Image.Resampling.BICUBIC)

    # Keep the cleaned interior close to the concept's original starry glass instead
    # of painting a separate aquarium over it.
    tint = Image.new("RGBA", stretched.size, (18, 58, 122, 18))
    stretched = Image.alpha_composite(stretched, tint)

    shade = Image.new("RGBA", stretched.size, (0, 0, 0, 0))
    shade_pixels = shade.load()
    width, height = shade.size
    for y in range(height):
        alpha = int(4 + 30 * (y / max(1, height - 1)))
        for x in range(width):
            shade_pixels[x, y] = (4, 10, 34, alpha)
    stretched = Image.alpha_composite(stretched, shade)

    texture.alpha_composite(stretched, (468, 318))
    return texture


def tank_outer_mask() -> Image.Image:
    mask = Image.new("L", SIZE, 0)
    draw = ImageDraw.Draw(mask)
    draw.polygon(
        [
            (506, 258),
            (1088, 258),
            (1163, 325),
            (1172, 976),
            (1126, 1020),
            (486, 1020),
            (448, 976),
            (500, 325),
        ],
        fill=255,
    )
    return mask.filter(ImageFilter.GaussianBlur(0.8))


def tank_texture(source: Image.Image) -> Image.Image:
    nebula = Image.open(PACK / "backgrounds" / "deep_space_nebula_1920x1080.png").convert("RGBA")
    texture = ImageOps.fit(nebula, SIZE, method=Image.Resampling.LANCZOS)
    texture = ImageEnhance.Color(texture).enhance(0.8)
    texture = ImageEnhance.Contrast(texture).enhance(0.76)

    clean_sample = source.crop((870, 336, 1036, 482))
    clean_sample = ImageEnhance.Color(clean_sample).enhance(0.84)
    clean_sample = ImageEnhance.Contrast(clean_sample).enhance(0.9)
    clean_sample = clean_sample.filter(ImageFilter.GaussianBlur(0.55))
    stretched = clean_sample.resize((748, 748), Image.Resampling.BICUBIC)
    stretched.putalpha(232)
    texture.alpha_composite(stretched, (452, 296))
    return Image.alpha_composite(texture, Image.new("RGBA", SIZE, (18, 72, 132, 34)))


def tank_erase_mask() -> Image.Image:
    mask = Image.new("L", SIZE, 0)
    draw = ImageDraw.Draw(mask)
    draw.polygon(
        [
            (492, 252),
            (1095, 252),
            (1175, 324),
            (1175, 986),
            (1128, 1015),
            (482, 1015),
            (448, 982),
            (492, 324),
        ],
        fill=255,
    )
    return mask.filter(ImageFilter.GaussianBlur(2.2))


def draw_empty_glass_tank(scene: Image.Image) -> None:
    tank = Image.new("RGBA", SIZE, (0, 0, 0, 0))
    draw = ImageDraw.Draw(tank, "RGBA")

    outer = [
        (506, 264),
        (1088, 264),
        (1155, 326),
        (1160, 957),
        (1117, 1000),
        (488, 1000),
        (459, 957),
        (506, 326),
    ]
    inner = [
        (532, 316),
        (1064, 316),
        (1123, 360),
        (1132, 930),
        (1092, 964),
        (514, 964),
        (486, 930),
        (522, 360),
    ]

    # Interior star-water. The alpha stays high enough to hide the old stack while
    # still reading as cloudy glass instead of a second black playfield.
    draw.polygon(inner, fill=(18, 49, 102, 204))
    for index in range(76):
        x = 520 + (index * 73 + 17) % 590
        y = 344 + (index * 127 + 31) % 574
        if x < 510 + (y - 316) * -0.04 or x > 1110 - (y - 316) * -0.02:
            continue
        alpha = 42 + (index * 29) % 80
        color = [(190, 230, 255), (255, 230, 181), (194, 173, 255)][index % 3]
        radius = 1 + (index % 11 == 0)
        draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=(*color, alpha))
        if index % 17 == 0:
            draw.line((x - 8, y, x + 8, y), fill=(*color, alpha), width=1)
            draw.line((x, y - 8, x, y + 8), fill=(*color, alpha), width=1)

    # Cloudy glass and refraction planes.
    draw.polygon(inner, fill=(126, 198, 255, 34))
    draw.polygon([(520, 340), (574, 310), (517, 958), (486, 928)], fill=(205, 235, 255, 52))
    draw.polygon([(1054, 310), (1124, 360), (1130, 930), (1088, 962)], fill=(194, 229, 255, 42))
    draw.line((602, 360, 546, 905), fill=(230, 242, 255, 26), width=12)
    draw.line((930, 334, 1082, 805), fill=(224, 236, 255, 22), width=11)
    draw.line((542, 318, 1062, 318), fill=(235, 248, 255, 102), width=3)
    draw.line((522, 920, 1100, 920), fill=(143, 220, 255, 74), width=4)

    # Reference-like beveled edges, kept mostly straight for the ant-farm tank read.
    draw.line((506, 264, 1088, 264), fill=(226, 244, 255, 238), width=7)
    draw.line((532, 316, 1064, 316), fill=(163, 227, 255, 220), width=5)
    draw.line((506, 264, 459, 957), fill=(159, 224, 255, 214), width=8)
    draw.line((1088, 264, 1160, 957), fill=(159, 224, 255, 214), width=8)
    draw.line((488, 1000, 1117, 1000), fill=(169, 228, 255, 220), width=7)
    draw.line((459, 957, 488, 1000), fill=(216, 243, 255, 185), width=7)
    draw.line((1160, 957, 1117, 1000), fill=(216, 243, 255, 185), width=7)
    draw.line((506, 326, 532, 316), fill=(234, 248, 255, 178), width=4)
    draw.line((1064, 316, 1155, 326), fill=(234, 248, 255, 178), width=4)

    glow = tank.filter(ImageFilter.GaussianBlur(1.2))
    glow.putalpha(glow.getchannel("A").point(lambda value: int(value * 0.42)))
    scene.alpha_composite(glow)
    scene.alpha_composite(tank)


def make_empty_tank_scene(source: Image.Image) -> Image.Image:
    empty = source.copy()
    pile_mask = tank_object_pile_mask()
    empty = Image.composite(tank_interior_texture(source), empty, pile_mask)

    glass = Image.new("RGBA", SIZE, (0, 0, 0, 0))
    draw = ImageDraw.Draw(glass, "RGBA")
    draw.line((596, 356, 548, 892), fill=(230, 242, 255, 10), width=9)
    draw.line((922, 344, 1072, 800), fill=(224, 236, 255, 8), width=9)
    glass = glass.filter(ImageFilter.GaussianBlur(0.45))
    empty.alpha_composite(glass)
    empty = restore_nursery_y_through_glass(empty, source)

    edge_mask = tank_edge_restore_mask()
    empty = Image.composite(source, empty, edge_mask)
    empty = remove_static_drop_preview(empty, source)

    rim = Image.new("RGBA", SIZE, (0, 0, 0, 0))
    rim_draw = ImageDraw.Draw(rim, "RGBA")
    rim_draw.line((510, 988, 1148, 988), fill=(213, 242, 255, 132), width=5)
    rim_draw.line((518, 1002, 1136, 1002), fill=(106, 189, 238, 76), width=3)
    rim_draw.line((492, 964, 512, 992), fill=(226, 247, 255, 116), width=5)
    rim_draw.line((1188, 950, 1148, 990), fill=(226, 247, 255, 104), width=5)
    rim = rim.filter(ImageFilter.GaussianBlur(0.45))
    empty.alpha_composite(rim)
    return empty


def main() -> None:
    REFERENCE_DIR.mkdir(parents=True, exist_ok=True)
    BACKGROUND_DIR.mkdir(parents=True, exist_ok=True)

    source_path = source_concept_path()
    source = fit_source(source_path)
    create_sprites()
    create_ui_overlays(source)

    source.save(REFERENCE_DIR / "concept_art_planetary_nursery_v2.png")
    make_empty_tank_scene(source).save(
        BACKGROUND_DIR / "gameplay_scene_empty_tank_v2_1536x1152.png"
    )

    print(f"Generated Planetary Nursery v2 assets from {source_path.name}.")


if __name__ == "__main__":
    main()
