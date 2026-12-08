#!/usr/bin/env python3
"""Prepare the 4 user-specified initial photos so each frames edge-to-edge inside the VCA Alhambra lockets."""

from __future__ import annotations

import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

UPLOAD_DIR = Path(
    r"C:\Users\admin\.gemini\antigravity\brain\29538892-e4be-4166-9377-aafc823bf3b7\.user_uploaded"
)
ASSETS_DIR = Path(r"D:\antigravity\lake-fireworks-3d-card\app\dist\assets")

P1 = UPLOAD_DIR / "media_1796717666082_f668eb12.jpg"  # Merry Christmas Polaroid
P2 = UPLOAD_DIR / "media_1796717666102_871c3864.png"  # Couple under streetlamp (transparent PNG)
P3 = UPLOAD_DIR / "media_1796717666098_d7b43f5f.jpg"  # Couple sitting on blanket (black bg)
P4 = UPLOAD_DIR / "media_1796717666100_bfe93931.jpg"  # Girl + teddy bear sticker (black bg)


def make_twilight_bokeh_bg(size: int, top_rgb, mid_rgb, bot_rgb, glow_xy, glow_rgb, seed: int) -> Image.Image:
    """Create a soft, painterly winter-night bokeh backdrop for transparent cutouts inside the locket."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    r = np.where(yy < 0.55, top_rgb[0] + (mid_rgb[0] - top_rgb[0]) * (yy / 0.55), mid_rgb[0] + (bot_rgb[0] - mid_rgb[0]) * ((yy - 0.55) / 0.45))
    g = np.where(yy < 0.55, top_rgb[1] + (mid_rgb[1] - top_rgb[1]) * (yy / 0.55), mid_rgb[1] + (bot_rgb[1] - mid_rgb[1]) * ((yy - 0.55) / 0.45))
    b = np.where(yy < 0.55, top_rgb[2] + (mid_rgb[2] - top_rgb[2]) * (yy / 0.55), mid_rgb[2] + (bot_rgb[2] - mid_rgb[2]) * ((yy - 0.55) / 0.45))

    gx, gy = glow_xy
    dist = np.hypot(xx - gx, yy - gy)
    glow = np.exp(-(dist ** 2) * 7.5)
    r += glow_rgb[0] * glow
    g += glow_rgb[1] * glow
    b += glow_rgb[2] * glow

    arr = np.stack([np.clip(r, 0, 255), np.clip(g, 0, 255), np.clip(b, 0, 255)], axis=-1).astype(np.uint8)
    bg = Image.fromarray(arr).convert("RGBA")

    overlay = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    rng = np.random.default_rng(seed)
    for _ in range(55):
        sx = float(rng.uniform(0.05, 0.95)) * size
        sy = float(rng.uniform(0.05, 0.85)) * size
        sr = float(rng.uniform(2.0, 14.0))
        alpha = int(rng.uniform(18, 72)) if sr > 6 else int(rng.uniform(65, 165))
        col = (255, 232, 178, alpha) if rng.random() < 0.48 else (188, 222, 255, alpha)
        d.ellipse([sx - sr, sy - sr, sx + sr, sy + sr], fill=col)
    overlay = overlay.filter(ImageFilter.GaussianBlur(1.6))
    return Image.alpha_composite(bg, overlay)


def main() -> None:
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    S = 960

    # Photo 1: Merry Christmas Polaroid (center-focused square/portrait crop preserving girl + teddy + bow)
    im1 = Image.open(P1).convert("RGB")
    im1.thumbnail((1080, 1440), Image.LANCZOS)
    im1.save(ASSETS_DIR / "initial-photo-1.webp", "WEBP", quality=93, method=5)

    # Photo 2: Couple standing under vintage streetlamp on dreamy snowy aurora-twilight backdrop
    im2_raw = Image.open(P2).convert("RGBA")
    arr2 = np.asarray(im2_raw)
    fg2 = arr2[..., 3] > 24
    ys2, xs2 = np.where(fg2)
    crop2 = im2_raw.crop((xs2.min(), ys2.min(), xs2.max() + 1, ys2.max() + 1))

    bg2 = make_twilight_bokeh_bg(
        S,
        top_rgb=(16, 12, 38),
        mid_rgb=(36, 26, 72),
        bot_rgb=(46, 52, 86),
        glow_xy=(0.74, 0.24),
        glow_rgb=(135, 92, 32),
        seed=202,
    )
    scale2 = min((S * 0.80) / crop2.width, (S * 0.80) / crop2.height)
    fg2_r = crop2.resize((round(crop2.width * scale2), round(crop2.height * scale2)), Image.LANCZOS)
    x2 = (S - fg2_r.width) // 2 + 12
    y2 = (S - fg2_r.height) // 2 + 16
    bg2.alpha_composite(fg2_r, (x2, y2))
    bg2.convert("RGB").save(ASSETS_DIR / "initial-photo-2.webp", "WEBP", quality=93, method=5)

    # Photo 3: Couple sitting on picnic blanket watching fireworks (reuse clean couple-lakeside.webp cutout!)
    cutout3_path = ASSETS_DIR / "couple-lakeside.webp"
    crop3 = Image.open(cutout3_path).convert("RGBA") if cutout3_path.is_file() else Image.open(P3).convert("RGBA")
    bg3 = make_twilight_bokeh_bg(
        S,
        top_rgb=(10, 16, 38),
        mid_rgb=(24, 38, 76),
        bot_rgb=(14, 22, 46),
        glow_xy=(0.50, 0.28),
        glow_rgb=(76, 108, 165),
        seed=303,
    )
    scale3 = min((S * 0.82) / crop3.width, (S * 0.78) / crop3.height)
    fg3_r = crop3.resize((round(crop3.width * scale3), round(crop3.height * scale3)), Image.LANCZOS)
    x3 = (S - fg3_r.width) // 2
    y3 = (S - fg3_r.height) // 2 + 34
    bg3.alpha_composite(fg3_r, (x3, y3))
    bg3.convert("RGB").save(ASSETS_DIR / "initial-photo-3.webp", "WEBP", quality=93, method=5)

    # Photo 4: Girl hugging teddy bear oil painting (crop tight inside the black exterior so zero black margin shows!)
    im4 = Image.open(P4).convert("RGB")
    arr4 = np.asarray(im4)
    non_black = arr4.max(axis=2) > 28
    ys4, xs4 = np.where(non_black)
    # Inset slightly inside the outer rounded white border so the rich red plaid & oil painting fill the clover edge-to-edge
    x0, x1 = int(xs4.min()), int(xs4.max())
    y0, y1 = int(ys4.min()), int(ys4.max())
    inset_x = round((x1 - x0) * 0.035)
    inset_y = round((y1 - y0) * 0.035)
    crop4 = im4.crop((x0 + inset_x, y0 + inset_y, x1 - inset_x, y1 - inset_y))
    crop4 = crop4.resize((S, S), Image.LANCZOS)
    crop4.save(ASSETS_DIR / "initial-photo-4.webp", "WEBP", quality=93, method=5)

    print("Prepared all 4 initial photos cleanly!")


if __name__ == "__main__":
    main()
