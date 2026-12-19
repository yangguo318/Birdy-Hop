"""Extract transparent bird skin sprites from the generated 3x3 atlases."""

from __future__ import annotations

import argparse
from pathlib import Path
from statistics import median

from PIL import Image


ATLAS_GROUPS = (
    (
        "output/openrouter-icu/bird-skins-9grid-a-wings-varied.png",
        (
            "classic", "sunset", "sky", "mint", "strawberry", "sailor",
            "starlight", "pumpkin", "snow",
        ),
    ),
    (
        "output/openrouter-icu/bird-skins-9grid-b-wings-varied.png",
        (
            "royal", "pirate", "bolt", "bubble", "cloud", "night",
            "watermelon", "bee", "acorn",
        ),
    ),
)


def background_color(image: Image.Image) -> tuple[float, float, float]:
    width, height = image.size
    points = []
    for x in range(0, width, max(1, width // 32)):
        points.extend((image.getpixel((x, y))[:3] for y in (0, 1, height - 2, height - 1)))
    for y in range(0, height, max(1, height // 32)):
        points.extend((image.getpixel((x, y))[:3] for x in (0, 1, width - 2, width - 1)))
    return tuple(median(channel) for channel in zip(*points))


def remove_small_components(mask: Image.Image, minimum_area: int = 180) -> None:
    width, height = mask.size
    pixels = mask.load()
    visited = set()
    for start_y in range(height):
        for start_x in range(width):
            if (start_x, start_y) in visited or pixels[start_x, start_y] <= 18:
                continue
            stack = [(start_x, start_y)]
            component = []
            visited.add((start_x, start_y))
            while stack:
                x, y = stack.pop()
                component.append((x, y))
                for offset_x, offset_y in ((-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1)):
                    next_x, next_y = x + offset_x, y + offset_y
                    if (
                        0 <= next_x < width
                        and 0 <= next_y < height
                        and (next_x, next_y) not in visited
                        and pixels[next_x, next_y] > 18
                    ):
                        visited.add((next_x, next_y))
                        stack.append((next_x, next_y))
            if len(component) < minimum_area:
                for x, y in component:
                    pixels[x, y] = 0


def extract_sprite(atlas: Image.Image, index: int, output: Path) -> None:
    width, height = atlas.size
    column = index % 3
    row = index // 3
    left = round(column * width / 3)
    top = round(row * height / 3)
    right = round((column + 1) * width / 3)
    bottom = round((row + 1) * height / 3)
    # Generated atlas cells occasionally let a neighboring hat or antenna cross a grid edge.
    inset = 14
    cell = atlas.crop((left + inset, top + inset, right - inset, bottom - inset)).convert("RGBA")
    background = background_color(cell)
    pixels = cell.load()
    alpha_mask = Image.new("L", cell.size, 0)
    mask_pixels = alpha_mask.load()
    for y in range(cell.height):
        for x in range(cell.width):
            red, green, blue, _ = pixels[x, y]
            distance = sum((value - base) ** 2 for value, base in zip((red, green, blue), background)) ** 0.5
            # Ignore the paper grain before component analysis so it cannot bridge
            # a neighboring-cell fragment into the intended bird silhouette.
            alpha = max(0, min(255, round((distance - 30) * 255 / 30)))
            chroma = max(red, green, blue) - min(red, green, blue)
            brightness = max(red, green, blue)
            is_ground_shadow = y > cell.height * 0.64 and 90 < brightness < 235 and chroma < 58
            mask_pixels[x, y] = 0 if is_ground_shadow else alpha

    remove_small_components(alpha_mask)
    bbox = alpha_mask.point(lambda value: 255 if value > 18 else 0).getbbox()
    if bbox is None:
        raise ValueError(f"No foreground found in atlas cell {index + 1}")
    pad = 8
    crop_left = max(0, bbox[0] - pad)
    crop_top = max(0, bbox[1] - pad)
    crop_right = min(cell.width, bbox[2] + pad)
    crop_bottom = min(cell.height, bbox[3] + pad)
    sprite = cell.crop((crop_left, crop_top, crop_right, crop_bottom))
    sprite.putalpha(alpha_mask.crop((crop_left, crop_top, crop_right, crop_bottom)))
    canvas = Image.new("RGBA", (192, 192), (0, 0, 0, 0))
    scale = min(176 / sprite.width, 176 / sprite.height)
    resized = sprite.resize((max(1, round(sprite.width * scale)), max(1, round(sprite.height * scale))), Image.Resampling.LANCZOS)
    canvas.alpha_composite(resized, ((192 - resized.width) // 2, (192 - resized.height) // 2))
    output.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(output, format="PNG", optimize=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output-dir", default="output/legacy-skins")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    output_dir = root / args.output_dir
    for atlas_path, skin_ids in ATLAS_GROUPS:
        atlas = Image.open(root / atlas_path)
        if atlas.size != (1024, 1024):
            raise ValueError(f"Expected 1024x1024 atlas, got {atlas.size}: {atlas_path}")
        for index, skin_id in enumerate(skin_ids):
            extract_sprite(atlas, index, output_dir / f"{skin_id}.png")
    print(f"Extracted {sum(len(ids) for _, ids in ATLAS_GROUPS)} skin sprites to {output_dir}")


if __name__ == "__main__":
    main()
