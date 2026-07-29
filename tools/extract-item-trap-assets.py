from __future__ import annotations

import argparse
from collections import deque
from pathlib import Path

from PIL import Image


ITEM_CELLS = {
    "shield-bubble.png": (0, 0),
    "light-feather.png": (1, 0),
    "hourglass.png": (2, 0),
    "ghost-mask.png": (0, 1),
    "shrink-moon.png": (1, 1),
    "updraft.png": (2, 1),
    "lightning.png": (0, 2),
    "revive-heart.png": (1, 2),
    "spring-shoe.png": (2, 2),
}

SCORE_CELLS = {
    "copper-star.png": (0, 0),
    "gold-star.png": (1, 0),
    "double-star.png": (2, 0),
    "magnet.png": (0, 1),
    "rainbow-ring.png": (1, 1),
    "combo-spark.png": (2, 1),
    "portal.png": (0, 2),
    "lucky-chest.png": (1, 2),
    "victory-crown.png": (2, 2),
}

TRAP_CELLS = {
    "spike-piston.png": (0, 0),
    "electric-gate.png": (1, 0),
    "windmill.png": (2, 0),
    "pendulum-ball.png": (0, 1),
    "headwind-cloud.png": (1, 1),
    "falling-boulder.png": (2, 1),
}

BONUS_CELLS = {
    "golden-egg.png": (2, 0),
}


def color_distance(first: tuple[int, int, int], second: tuple[int, int, int]) -> float:
    return sum((first[index] - second[index]) ** 2 for index in range(3)) ** 0.5


def median_background(image: Image.Image) -> tuple[int, int, int]:
    rgb = image.convert("RGB")
    width, height = rgb.size
    samples = []
    step = max(1, min(width, height) // 64)
    for x in range(0, width, step):
        samples.append(rgb.getpixel((x, 0)))
        samples.append(rgb.getpixel((x, height - 1)))
    for y in range(0, height, step):
        samples.append(rgb.getpixel((0, y)))
        samples.append(rgb.getpixel((width - 1, y)))
    channels = [sorted(sample[index] for sample in samples) for index in range(3)]
    middle = len(samples) // 2
    return tuple(channel[middle] for channel in channels)


def remove_connected_background(image: Image.Image, threshold: float = 54) -> Image.Image:
    rgba = image.convert("RGBA")
    pixels = rgba.load()
    width, height = rgba.size
    background = median_background(rgba)
    visited = bytearray(width * height)
    queue: deque[tuple[int, int]] = deque()

    def enqueue(x: int, y: int) -> None:
        index = y * width + x
        if visited[index]:
            return
        visited[index] = 1
        if color_distance(pixels[x, y][:3], background) <= threshold:
            queue.append((x, y))

    for x in range(width):
        enqueue(x, 0)
        enqueue(x, height - 1)
    for y in range(height):
        enqueue(0, y)
        enqueue(width - 1, y)

    while queue:
        x, y = queue.popleft()
        red, green, blue, _ = pixels[x, y]
        pixels[x, y] = (red, green, blue, 0)
        if x > 0:
            enqueue(x - 1, y)
        if x + 1 < width:
            enqueue(x + 1, y)
        if y > 0:
            enqueue(x, y - 1)
        if y + 1 < height:
            enqueue(x, y + 1)
    return rgba


def normalize_sprite(image: Image.Image, output_size: int = 256, padding: int = 16) -> Image.Image:
    alpha = image.getchannel("A")
    bounds = alpha.getbbox()
    if not bounds:
        raise ValueError("No foreground remained after background removal")
    foreground = image.crop(bounds)
    available = output_size - padding * 2
    scale = min(available / foreground.width, available / foreground.height)
    size = (max(1, round(foreground.width * scale)), max(1, round(foreground.height * scale)))
    foreground = foreground.resize(size, Image.Resampling.LANCZOS)
    output = Image.new("RGBA", (output_size, output_size), (0, 0, 0, 0))
    output.alpha_composite(foreground, ((output_size - size[0]) // 2, (output_size - size[1]) // 2))
    return output


def extract_grid(source: Path, cells: dict[str, tuple[int, int]], rows: int, output_dir: Path) -> None:
    image = Image.open(source).convert("RGBA")
    cell_width = image.width // 3
    cell_height = image.height // rows
    output_dir.mkdir(parents=True, exist_ok=True)
    for filename, (column, row) in cells.items():
        cell = image.crop((
            column * cell_width,
            row * cell_height,
            (column + 1) * cell_width,
            (row + 1) * cell_height,
        ))
        sprite = normalize_sprite(remove_connected_background(cell))
        sprite.save(output_dir / filename, optimize=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract transparent Birdy Hop item and trap sprites from reference grids.")
    parser.add_argument("--items-source", type=Path)
    parser.add_argument("--score-source", type=Path)
    parser.add_argument("--traps-source", type=Path)
    parser.add_argument("--bonus-source", type=Path)
    parser.add_argument("--output-root", default=Path("assets"), type=Path)
    args = parser.parse_args()
    if not any((args.items_source, args.score_source, args.traps_source, args.bonus_source)):
        parser.error("at least one source image is required")
    if args.items_source:
        extract_grid(args.items_source, ITEM_CELLS, 3, args.output_root / "items")
    if args.score_source:
        extract_grid(args.score_source, SCORE_CELLS, 3, args.output_root / "items")
    if args.traps_source:
        extract_grid(args.traps_source, TRAP_CELLS, 2, args.output_root / "traps")
    if args.bonus_source:
        extract_grid(args.bonus_source, BONUS_CELLS, 2, args.output_root / "items")


if __name__ == "__main__":
    main()
