#!/usr/bin/env python3
"""Prepare and proportion-calibrate the couple-under-streetlamp sprite for Stage 3.

Ensures:
  - Clean alpha edge de-fringing against dark winter night (zero white halo)
  - Exact 2:3 height ratio between Couple (1/6 of tree) and Streetlamp (1/4 of tree)
  - Grounded baseline where shoes & lamp base align on the snowfield
"""

from __future__ import annotations

from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

SRC = Path(
    r"C:\Users\admin\.gemini\antigravity\brain\29538892-e4be-4166-9377-aafc823bf3b7\.user_uploaded\media_1796716842466_7687ba72.png"
)
OUT = Path(r"D:\antigravity\lake-fireworks-3d-card\app\dist\assets\snow-couple-lamp.webp")


def defringe_white_matte(im: Image.Image) -> Image.Image:
    """Remove white matte fringe from semi-transparent boundary pixels."""
    rgba = np.asarray(im.convert("RGBA"), dtype=np.float32)
    rgb = rgba[..., :3]
    a = rgba[..., 3] / 255.0

    # Un-premultiply white from semi-transparent edge pixels: C = (C_obs - (1 - a)*255) / a
    semi = (a > 0.04) & (a < 0.96)
    safe_a = np.where(semi, np.maximum(a, 0.15), 1.0)[..., None]
    unwhite = np.clip((rgb - (1.0 - safe_a) * 250.0) / safe_a, 0.0, 255.0)
    rgb_clean = np.where(semi[..., None], unwhite * 0.75 + rgb * 0.25, rgb)

    # Slightly tighten very faint outer 1px ghosting
    a_clean = np.clip((a - 0.06) / 0.92, 0.0, 1.0) * 255.0
    out = np.dstack([np.clip(rgb_clean, 0, 255).astype(np.uint8), a_clean.astype(np.uint8)])
    return Image.fromarray(out, "RGBA")


def main() -> None:
    im = defringe_white_matte(Image.open(SRC))
    arr = np.asarray(im)
    fg = arr[..., 3] > 32

    # Stepped mask separates the couple and streetlamp cleanly with ZERO overlap:
    # Above y=260, only the lamp lantern head exists (x >= 665); below y=260, girl's dress reaches x~714 while thin lamp post starts at x>=722!
    h_img, w_img = fg.shape
    yy, xx = np.mgrid[0:h_img, 0:w_img]
    is_lamp_region = (
        ((yy < 260) & (xx >= 660))
        | ((yy >= 260) & (yy < 630) & (xx >= 718))
        | ((yy >= 630) & (xx >= 675))
    )

    couple_rgba = arr.copy()
    couple_rgba[is_lamp_region] = 0
    lamp_rgba = arr.copy()
    lamp_rgba[~is_lamp_region] = 0

    couple_fg = couple_rgba[..., 3] > 24
    lamp_fg = lamp_rgba[..., 3] > 24

    cy0, cx0 = np.where(couple_fg)[0].min(), np.where(couple_fg)[1].min()
    cy1, cx1 = np.where(couple_fg)[0].max(), np.where(couple_fg)[1].max()
    ly0, lx0 = np.where(lamp_fg)[0].min(), np.where(lamp_fg)[1].min()
    ly1, lx1 = np.where(lamp_fg)[0].max(), np.where(lamp_fg)[1].max()

    couple_h = cy1 - cy0
    lamp_h = ly1 - ly0
    print(f"Clean couple bbox: x={cx0}..{cx1}, y={cy0}..{cy1}, h={couple_h}")
    print(f"Clean lamp   bbox: x={lx0}..{lx1}, y={ly0}..{ly1}, h={lamp_h}")

    couple_crop = Image.fromarray(couple_rgba, "RGBA").crop((cx0, cy0, cx1 + 1, cy1 + 1))
    lamp_crop = Image.fromarray(lamp_rgba, "RGBA").crop((lx0, ly0, lx1 + 1, ly1 + 1))

    target_lamp_h = 720
    target_couple_h = round(target_lamp_h * (2.0 / 3.0))  # 480 px -> EXACT 1/6 vs 1/4!

    lamp_scale = target_lamp_h / lamp_crop.height
    lamp_w = round(lamp_crop.width * lamp_scale)
    lamp_resized = lamp_crop.resize((lamp_w, target_lamp_h), Image.LANCZOS)

    couple_scale = target_couple_h / couple_crop.height
    couple_w = round(couple_crop.width * couple_scale)
    couple_resized = couple_crop.resize((couple_w, target_couple_h), Image.LANCZOS)

    gap = round(-10 * couple_scale)  # Natural cozy proximity under the overhanging lantern glow!
    pad_x = 16
    pad_top = 8
    pad_bot = 10
    canvas_w = pad_x * 2 + couple_w + gap + lamp_w
    canvas_h = pad_top + target_lamp_h + pad_bot

    out = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    baseline_y = pad_top + target_lamp_h

    # Place couple & lamp standing on the same snow baseline (lamp slightly tucked 4px higher for perspective)
    couple_x = pad_x
    couple_y = baseline_y - target_couple_h
    lamp_x = pad_x + couple_w + gap
    lamp_y = baseline_y - target_lamp_h - 4

    out.alpha_composite(couple_resized, (couple_x, couple_y))
    out.alpha_composite(lamp_resized, (lamp_x, max(0, lamp_y)))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    out.save(OUT, "WEBP", quality=94, method=5)

    # Print normalized anchor coordinates for lantern glow & dialogue bubbles
    boy_cx = (couple_x + couple_w * 0.26) / canvas_w
    girl_cx = (couple_x + couple_w * 0.75) / canvas_w
    couple_top_norm = couple_y / canvas_h
    lamp_cx = (lamp_x + lamp_w * 0.50) / canvas_w
    lantern_cy = (max(0, lamp_y) + target_lamp_h * 0.16) / canvas_h
    print(f"Saved {OUT} ({canvas_w}x{canvas_h})")
    print(
        f"Anchors: boy_cx={boy_cx:.3f}, girl_cx={girl_cx:.3f}, couple_top={couple_top_norm:.3f}, "
        f"lamp_cx={lamp_cx:.3f}, lantern_cy={lantern_cy:.3f}"
    )


if __name__ == "__main__":
    main()
