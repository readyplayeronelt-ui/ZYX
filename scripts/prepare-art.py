#!/usr/bin/env python3
"""Prepare user artwork, origami elements, pull-out cards, and bake 3D relief maps."""

from __future__ import annotations

import json
import math
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

APP_DIR = Path(r"D:\antigravity\lake-fireworks-3d-card\app")
CARD_DIR = APP_DIR / "dist" / "card"
ELEM_DIR = CARD_DIR / "art" / "elements"
ASSETS_DIR = APP_DIR / "dist" / "assets"
REF_SCRIPTS = Path(r"D:\antigravity\lake-fireworks-3d-card\ref-3d-card-master\scripts")
HANABI_VAL = Path(r"D:\antigravity\lake-fireworks-3d-card\src-projects\hanabi\湖上花火大会\validation")

UPLOAD_DIR = Path(
    r"C:\Users\admin\.gemini\antigravity\brain\29538892-e4be-4166-9377-aafc823bf3b7\.user_uploaded"
)
IMG1_SRC = UPLOAD_DIR / "media_1796699969216_bb96b9ae.jpg"
IMG2_SRC = UPLOAD_DIR / "media_1796699986856_ee219603.jpg"
IMG3_SRC = UPLOAD_DIR / "media_1796700389796_245fa33d.jpg"

sys.path.insert(0, str(REF_SCRIPTS))
import bake_card  # noqa: E402


def flood_remove_black_bg(
    img: Image.Image,
    *,
    thresh: int = 24,
    soft_band: int = 28,
    pad: int = 8,
    rotate_deg: float = 0.0,
    remove_interior_black: bool = False,
) -> Image.Image:
    """Remove exterior black background + optional enclosed pure-black pockets."""
    rgb = np.asarray(img.convert("RGB"), dtype=np.uint8)
    h, w, _ = rgb.shape
    max_c = rgb.max(axis=2)
    is_dark = max_c <= thresh

    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        if is_dark[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if is_dark[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_dark[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if is_dark[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    if remove_interior_black:
        # Also seed interior pure-black pockets (e.g. gap between arms/hair curls on pure #000000 canvas)
        pure_black = max_c <= 5
        ys, xs = np.where(pure_black & (~visited))
        for y, x in zip(ys.tolist(), xs.tolist()):
            if not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_dark[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(visited, 0.0, 255.0).astype(np.float32)

    # Softly ramp transition pixels immediately adjacent to background (1-2px ring)
    bg_mask = Image.fromarray(np.where(visited, 255, 0).astype(np.uint8), "L")
    dilated1 = np.asarray(bg_mask.filter(ImageFilter.MaxFilter(3))) > 0
    dilated2 = np.asarray(bg_mask.filter(ImageFilter.MaxFilter(5))) > 0
    edge_ring = dilated2 & (~visited)

    # Despill dark anti-aliased edge ring against pure black background
    out_rgb = rgb.astype(np.float32)
    # Compute local foreground color for edge un-premultiplication
    fg_blur = np.asarray(img.convert("RGB").filter(ImageFilter.GaussianBlur(2.2)), dtype=np.float32)
    lum = (out_rgb[..., 0] * 0.299 + out_rgb[..., 1] * 0.587 + out_rgb[..., 2] * 0.114)
    ramp = np.clip((lum - thresh * 0.6) / max(1.0, float(soft_band)), 0.0, 1.0)
    # Apply gentle alpha feather only on dark pixels in the 2px exterior border ring
    dark_edge = edge_ring & (max_c < thresh + soft_band)
    alpha[dark_edge] = ramp[dark_edge] * 255.0
    # Un-darken semi-transparent edge pixels slightly so there is no black halo
    semi = dark_edge & (alpha > 15) & (alpha < 245)
    a_norm = np.clip(alpha / 255.0, 0.12, 1.0)
    for c in range(3):
        unpremul = np.clip(out_rgb[..., c] / a_norm, 0, 255)
        out_rgb[..., c] = np.where(semi, unpremul * 0.65 + fg_blur[..., c] * 0.35, out_rgb[..., c])

    # Slight 0.6px smoothing on alpha for crisp anti-aliasing
    alpha_im = Image.fromarray(np.clip(alpha, 0, 255).astype(np.uint8), "L").filter(
        ImageFilter.GaussianBlur(0.65)
    )
    rgba = np.dstack([np.clip(out_rgb, 0, 255).astype(np.uint8), np.asarray(alpha_im)])
    res = Image.fromarray(rgba, "RGBA")

    # Trim to non-transparent bounding box
    bbox = res.getbbox()
    if bbox:
        x0, y0, x1, y1 = bbox
        x0 = max(0, x0 - pad)
        y0 = max(0, y0 - pad)
        x1 = min(res.width, x1 + pad)
        y1 = min(res.height, y1 + pad)
        res = res.crop((x0, y0, x1, y1))

    if abs(rotate_deg) > 0.01:
        res = res.rotate(rotate_deg, resample=Image.BICUBIC, expand=True)
    return res


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    candidates = [
        r"C:\Windows\Fonts\msyhbd.ttc" if bold else r"C:\Windows\Fonts\msyh.ttc",
        r"C:\Windows\Fonts\simsun.ttc",
        r"C:\Windows\Fonts\georgia.ttf",
    ]
    for p in candidates:
        if Path(p).is_file():
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return ImageFont.load_default()


def load_serif_font(size: int, italic: bool = False) -> ImageFont.FreeTypeFont:
    candidates = [
        r"C:\Windows\Fonts\georgiai.ttf" if italic else r"C:\Windows\Fonts\georgia.ttf",
        r"C:\Windows\Fonts\timesi.ttf" if italic else r"C:\Windows\Fonts\times.ttf",
    ]
    for p in candidates:
        if Path(p).is_file():
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return ImageFont.load_default()


def make_paper_canvas(w: int, h: int, base=(246, 240, 229)) -> Image.Image:
    """Create warm cold-press cotton paper background."""
    rng = np.random.default_rng(2026)
    arr = np.zeros((h, w, 3), dtype=np.float32)
    arr[..., 0] = base[0]
    arr[..., 1] = base[1]
    arr[..., 2] = base[2]
    yy, xx = np.mgrid[0:h, 0:w]
    dist = np.hypot((xx - w * 0.5) / (w * 0.65), (yy - h * 0.45) / (h * 0.65))
    vig = np.clip(dist, 0.0, 1.3) * 14.0
    noise = rng.normal(0.0, 2.8, size=(h, w, 1))
    arr = np.clip(arr - vig[..., None] + noise, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, "RGB")


def create_origami_crane(size: int = 512) -> Image.Image:
    """Draw a high-craft faceted watercolor & gold-edged origami paper crane (RGBA)."""
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    s = size / 512.0

    def pt(x: float, y: float) -> tuple[float, float]:
        return (x * s, y * s)

    # Subtle faceted polygons with realistic origami light/shadow planes
    facets = [
        # Back wing (warm ivory shadow)
        ([(242, 268), (112, 92), (288, 225)], (232, 220, 200, 255)),
        ([(112, 92), (176, 220), (242, 268)], (218, 204, 183, 255)),
        # Tail rising right
        ([(288, 255), (446, 108), (332, 294)], (239, 229, 211, 255)),
        ([(288, 255), (332, 294), (272, 316)], (210, 194, 172, 255)),
        # Body center diamond
        ([(182, 276), (266, 232), (324, 296), (246, 358)], (248, 241, 229, 255)),
        ([(182, 276), (246, 358), (222, 336)], (221, 207, 188, 255)),
        # Neck & head left
        ([(182, 276), (110, 188), (144, 294)], (242, 232, 214, 255)),
        ([(110, 188), (74, 204), (118, 226)], (214, 178, 106, 255)),  # gold-dipped beak/head
        ([(110, 188), (118, 226), (144, 294)], (228, 215, 194, 255)),
        # Front wing (bright sunlit cream + soft blush crease)
        ([(226, 278), (356, 134), (402, 222), (290, 312)], (253, 248, 239, 255)),
        ([(226, 278), (356, 134), (298, 266)], (245, 236, 220, 255)),
        ([(298, 266), (402, 222), (290, 312)], (232, 219, 198, 255)),
        # Lower origami fold skirt
        ([(226, 278), (290, 312), (246, 358)], (225, 211, 190, 255)),
    ]
    for poly, col in facets:
        d.polygon([pt(x, y) for x, y in poly], fill=col)

    # Gold foil fold creases & rim accents (detected automatically by bake_card goldness!)
    gold = (214, 172, 82, 255)
    gold_soft = (196, 156, 78, 220)
    creases = [
        ((112, 92), (242, 268)),
        ((112, 92), (288, 225)),
        ((182, 276), (266, 232)),
        ((266, 232), (324, 296)),
        ((226, 278), (356, 134)),
        ((356, 134), (402, 222)),
        ((402, 222), (290, 312)),
        ((298, 266), (356, 134)),
        ((298, 266), (402, 222)),
        ((226, 278), (290, 312)),
        ((290, 312), (246, 358)),
        ((288, 255), (446, 108)),
        ((446, 108), (332, 294)),
        ((182, 276), (110, 188)),
        ((110, 188), (74, 204)),
        ((74, 204), (118, 226)),
        ((118, 226), (144, 294)),
    ]
    for a, b in creases:
        d.line([pt(*a), pt(*b)], fill=gold_soft, width=max(2, round(3.2 * s)))

    # Delicate gold sparkle accents near wingtip
    for sx, sy, sr in [(92, 132, 12), (434, 168, 10), (358, 92, 14)]:
        cx, cy = pt(sx, sy)
        r = sr * s
        star = [
            (cx, cy - r),
            (cx + r * 0.24, cy - r * 0.24),
            (cx + r, cy),
            (cx + r * 0.24, cy + r * 0.24),
            (cx, cy + r),
            (cx - r * 0.24, cy + r * 0.24),
            (cx - r, cy),
            (cx - r * 0.24, cy - r * 0.24),
        ]
        d.polygon(star, fill=gold)

    return im.crop(im.getbbox())


def create_origami_star(size: int = 256) -> Image.Image:
    """Draw a 3D faceted 8-point paper-folded origami star with gold ridges."""
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx, cy = size / 2, size / 2
    r_out = size * 0.44
    r_in = size * 0.17
    for i in range(8):
        a0 = i * math.pi / 4 - math.pi / 2
        a_mid_l = a0 - math.pi / 8
        a_mid_r = a0 + math.pi / 8
        tip = (cx + math.cos(a0) * r_out, cy + math.sin(a0) * r_out)
        left = (cx + math.cos(a_mid_l) * r_in, cy + math.sin(a_mid_l) * r_in)
        right = (cx + math.cos(a_mid_r) * r_in, cy + math.sin(a_mid_r) * r_in)
        center = (cx, cy)
        d.polygon([center, left, tip], fill=(247, 238, 218, 255))
        d.polygon([center, tip, right], fill=(219, 198, 158, 255))
        d.line([center, tip], fill=(214, 171, 78, 255), width=max(2, size // 96))
        d.line([left, tip, right], fill=(202, 160, 74, 230), width=max(1, size // 128))
    return im


def draw_origami_corner_fold(d: ImageDraw.ImageDraw, x1: int, y0: int, fold: int) -> None:
    """Draw a refined origami folded corner detail on a pull-out card."""
    d.polygon([(x1 - fold, y0), (x1, y0), (x1, y0 + fold)], fill=(232, 223, 206))
    d.polygon([(x1 - fold, y0), (x1 - fold, y0 + fold), (x1, y0 + fold)], fill=(250, 245, 236))
    d.line([(x1 - fold, y0), (x1, y0 + fold)], fill=(205, 168, 92), width=3)
    d.line([(x1 - fold, y0), (x1 - fold, y0 + fold), (x1, y0 + fold)], fill=(196, 178, 146), width=2)


def create_pullout_fireworks_card(w: int = 760, h: int = 1040) -> Image.Image:
    """Create bespoke illustrated Pull-Out Card #2: 湖上花火大会."""
    card = make_paper_canvas(w, h, base=(248, 242, 232))
    d = ImageDraw.Draw(card)

    # Outer gold hairline border
    d.rectangle([24, 24, w - 24, h - 24], outline=(208, 170, 92), width=3)
    d.rectangle([34, 34, w - 34, h - 34], outline=(218, 196, 154), width=1)

    # Inset night-lake fireworks illustration (using real rendered validation frame!)
    pad_x, pad_top = 56, 72
    win_w, win_h = w - pad_x * 2, 680
    fireworks_bg = Image.new("RGB", (win_w, win_h), (10, 17, 36))

    # Load actual double-crown / peacock frame if present and crop the lush fireworks portion
    peacock_path = HANABI_VAL / "desktop-peacock.jpg"
    twins_path = HANABI_VAL / "蓝麦双冠-网页实帧.jpg"
    src_art = twins_path if twins_path.is_file() else peacock_path
    if src_art.is_file():
        fw = Image.open(src_art).convert("RGB")
        # Crop center portrait area cleanly
        fw_ratio = fw.width / fw.height
        tgt_ratio = win_w / win_h
        if fw_ratio > tgt_ratio:
            crop_w = int(fw.height * tgt_ratio)
            left = (fw.width - crop_w) // 2
            fw = fw.crop((left, 0, left + crop_w, fw.height))
        else:
            crop_h = int(fw.width / tgt_ratio)
            top = max(0, (fw.height - crop_h) // 2)
            fw = fw.crop((0, top, fw.width, top + crop_h))
        fw = fw.resize((win_w, win_h), Image.LANCZOS)
        fireworks_bg.paste(fw, (0, 0))

    # Add warm golden & blue bokeh sparkles + soft vignette on the inset
    fw_draw = ImageDraw.Draw(fireworks_bg, "RGBA")
    rng = np.random.default_rng(175)
    for _ in range(42):
        sx = int(rng.uniform(30, win_w - 30))
        sy = int(rng.uniform(25, win_h * 0.62))
        sr = int(rng.uniform(1, 3))
        col = (255, 224, 152, int(rng.uniform(110, 220))) if rng.random() > 0.4 else (168, 214, 255, 180)
        fw_draw.ellipse([sx - sr, sy - sr, sx + sr, sy + sr], fill=col)

    # Subtle badge pill at top-left of inset
    badge_font = load_serif_font(18, italic=True)
    fw_overlay = Image.new("RGBA", (win_w, win_h), (0, 0, 0, 0))
    fo_d = ImageDraw.Draw(fw_overlay)
    fo_d.rounded_rectangle([14, 14, 248, 48], radius=17, fill=(10, 16, 32, 165), outline=(228, 198, 132, 120), width=1)
    fo_d.text((28, 30), "NO. 02  ·  LAKE HANABI", fill=(246, 226, 176, 245), font=badge_font, anchor="lm")
    fireworks_bg = Image.alpha_composite(fireworks_bg.convert("RGBA"), fw_overlay).convert("RGB")
    card.paste(fireworks_bg, (pad_x, pad_top))
    d.rectangle([pad_x, pad_top, pad_x + win_w, pad_top + win_h], outline=(212, 174, 96), width=3)

    # Origami corner fold on top-right
    draw_origami_corner_fold(d, w - 24, 24, 58)

    # Typography footer on cotton paper
    title_zh = load_font(44, bold=True)
    sub_en = load_serif_font(22, italic=True)
    hint_zh = load_font(22, bold=False)

    d.text((w // 2, pad_top + win_h + 62), "湖 上 花 火 大 会", fill=(48, 38, 32), font=title_zh, anchor="mm")
    d.text((w // 2, pad_top + win_h + 114), "Fireworks Over the Winter Lake", fill=(168, 128, 62), font=sub_en, anchor="mm")

    # Gold divider flourish
    cy = pad_top + win_h + 158
    d.line([(w // 2 - 140, cy), (w // 2 - 22, cy)], fill=(210, 172, 92), width=2)
    d.line([(w // 2 + 22, cy), (w // 2 + 140, cy)], fill=(210, 172, 92), width=2)
    d.polygon([(w // 2, cy - 8), (w // 2 + 8, cy), (w // 2, cy + 8), (w // 2 - 8, cy)], fill=(210, 172, 92))

    d.text((w // 2, pad_top + win_h + 206), "轻触抽出 · 共赴湖畔烟火夜", fill=(122, 104, 86), font=hint_zh, anchor="mm")
    return card


def create_pullout_aurora_card(w: int = 760, h: int = 1040) -> Image.Image:
    """Create bespoke illustrated Pull-Out Card #3: 极光紫圣诞树."""
    card = make_paper_canvas(w, h, base=(247, 242, 233))
    d = ImageDraw.Draw(card)

    d.rectangle([24, 24, w - 24, h - 24], outline=(208, 170, 92), width=3)
    d.rectangle([34, 34, w - 34, h - 34], outline=(218, 196, 154), width=1)

    pad_x, pad_top = 56, 72
    win_w, win_h = w - pad_x * 2, 680

    # 1. Deep midnight-amethyst cosmos sky (#04020c -> #0c0620 -> #130a2e -> #060414)
    yy, xx = np.mgrid[0:win_h, 0:win_w].astype(np.float32)
    u = xx / win_w
    v = yy / win_h

    stops = np.array([0.0, 0.34, 0.68, 1.0], dtype=np.float32)
    r = np.interp(v, stops, [4.0, 12.0, 19.0, 6.0])
    g = np.interp(v, stops, [2.0, 6.0, 10.0, 4.0])
    b = np.interp(v, stops, [12.0, 32.0, 46.0, 20.0])

    # Soft nebula violet wash behind the monumental tree
    neb_d = np.hypot((u - 0.45) * 1.15, (v - 0.44) * 1.25)
    nebula = np.exp(-(neb_d ** 2) * 3.1)
    r += 138.0 * nebula * 0.28
    g += 72.0 * nebula * 0.28
    b += 232.0 * nebula * 0.28

    # 2. Flowing Aurora Violet light curtains across v = 0.14..0.44 with vertical curtain rays
    edge_fade = np.sin(np.clip(u, 0.0, 1.0) * math.pi) ** 0.45
    ray_tex = (
        0.55
        + 0.27 * np.sin(u * 42.0 + np.sin(u * 9.5) * 2.4)
        + 0.18 * np.cos(u * 78.0 - 1.1)
    )
    for idx, (y0, amp, freq, phase, col, lower_fringe, strength) in enumerate([
        (0.24, 0.075, 5.1, 0.4, (156.0, 78.0, 255.0), (116.0, 186.0, 255.0), 0.72),
        (0.32, 0.062, 7.2, 1.9, (218.0, 128.0, 255.0), (146.0, 122.0, 255.0), 0.56),
        (0.18, 0.048, 4.3, 3.3, (245.0, 160.0, 255.0), (116.0, 186.0, 255.0), 0.44),
    ]):
        ribbon_y = (
            y0
            + amp * np.sin(u * freq + phase)
            + 0.022 * np.cos(u * freq * 2.05 - phase)
        )
        dy = v - ribbon_y
        curtain = np.exp(-((dy * 7.8) ** 2)) * np.where(
            dy < 0, np.exp(dy * 5.2), np.exp(-dy * 15.5)
        )
        shimmer = np.clip(ray_tex * (0.72 + 0.28 * np.sin(u * 18.0 + idx * 1.7)), 0.15, 1.15)
        fringe_w = np.clip((dy + 0.015) / 0.06, 0.0, 1.0) * 0.32
        w_aur = curtain * shimmer * edge_fade * strength
        r += (col[0] * (1.0 - fringe_w) + lower_fringe[0] * fringe_w) * w_aur
        g += (col[1] * (1.0 - fringe_w) + lower_fringe[1] * fringe_w) * w_aur
        b += (col[2] * (1.0 - fringe_w) + lower_fringe[2] * fringe_w) * w_aur

    # 3. Flat perspective snowfield ground plane from v = 0.80..1.0
    horizon_v = 0.80
    snow_blend = np.clip((v - horizon_v + 0.008) / 0.016, 0.0, 1.0)
    snow_t = np.clip((v - horizon_v) / (1.0 - horizon_v), 0.0, 1.0) ** 0.72
    # Cool twilight blue-lavender horizon fading to softly moonlit frosty snow foreground
    snow_r = 44.0 + (206.0 - 44.0) * snow_t * 0.76 + (220.0 - 206.0) * (snow_t ** 1.4)
    snow_g = 48.0 + (214.0 - 48.0) * snow_t * 0.78 + (228.0 - 214.0) * (snow_t ** 1.4)
    snow_b = 86.0 + (242.0 - 86.0) * snow_t * 0.82 + (246.0 - 242.0) * (snow_t ** 1.4)

    # Subtle ambient glacial-blue/violet snow glow under the tree base (u=0.42, v=0.845)
    tree_pool = np.exp(-((u - 0.42) ** 2 / 0.055 + (v - 0.845) ** 2 / 0.0045))
    snow_r += 24.0 * tree_pool
    snow_g += 46.0 * tree_pool
    snow_b += 74.0 * tree_pool

    # Soft warm golden light pool on snow beneath vintage streetlamp (right foreground)
    lamp_pool = np.exp(-((u - 0.785) ** 2 / 0.014 + (v - 0.905) ** 2 / 0.0042))
    snow_r += 68.0 * lamp_pool
    snow_g += 48.0 * lamp_pool
    snow_b += 14.0 * lamp_pool

    r = r * (1.0 - snow_blend) + snow_r * snow_blend
    g = g * (1.0 - snow_blend) + snow_g * snow_blend
    b = b * (1.0 - snow_blend) + snow_b * snow_blend

    sky_arr = np.stack([np.clip(r, 0, 255), np.clip(g, 0, 255), np.clip(b, 0, 255)], axis=-1).astype(np.uint8)
    sky_im = Image.fromarray(sky_arr, "RGB").convert("RGBA")
    sd = ImageDraw.Draw(sky_im, "RGBA")

    rng = np.random.default_rng(202612)

    # 4. Crisp twinkling stars (white, lavender-white, ice-blue) above horizon
    star_palette = [
        (255, 255, 255),
        (244, 217, 255),
        (217, 236, 255),
    ]
    for i in range(132):
        sx = float(rng.uniform(10, win_w - 10))
        sy = float(rng.uniform(10, win_h * 0.785))
        sr = float(rng.uniform(0.65, 1.9))
        sc = star_palette[i % 3]
        alpha = int(rng.uniform(120, 245))
        sd.ellipse([sx - sr, sy - sr, sx + sr, sy + sr], fill=(sc[0], sc[1], sc[2], alpha))
        if i % 11 == 0:
            sd.line([(sx - sr * 2.5, sy), (sx + sr * 2.5, sy)], fill=(sc[0], sc[1], sc[2], int(alpha * 0.55)), width=1)
            sd.line([(sx, sy - sr * 2.5), (sx, sy + sr * 2.5)], fill=(sc[0], sc[1], sc[2], int(alpha * 0.55)), width=1)

    # Subtle snowfield frost glints across flat foreground ground
    for _ in range(150):
        gx = float(rng.uniform(10, win_w - 10))
        gy = float(rng.uniform(win_h * 0.808, win_h - 6))
        gr = float(rng.uniform(0.7, 1.7))
        sd.ellipse([gx - gr, gy - gr, gx + gr, gy + gr], fill=(248, 252, 255, int(rng.uniform(110, 215))))

    # Subtle dark-violet aurora mist inside pine silhouette for depth against light snow (feathered)
    bough_backing = Image.new("RGBA", (win_w, win_h), (28, 44, 88, 0))
    bd = ImageDraw.Draw(bough_backing, "RGBA")
    cx = win_w * 0.42
    top_y = win_h * 0.13
    bot_y = win_h * 0.84
    tree_h = bot_y - top_y
    base_radius = win_w * 0.25

    for tier in range(13):
        t0 = tier / 13.0
        t1 = (tier + 1.15) / 13.0
        tier_y = top_y + t0 * tree_h
        tier_bot = top_y + min(1.0, t1) * tree_h
        tier_r = (0.11 + 0.88 * (t1 ** 0.92)) * base_radius
        scollop = tier_r * 0.14
        pts = [
            (cx - tier_r * 0.30, tier_y),
            (cx + tier_r * 0.30, tier_y),
            (cx + tier_r, tier_bot - scollop * 0.4),
            (cx + tier_r * 0.52, tier_bot + scollop * 0.35),
            (cx, tier_bot + scollop * 0.55),
            (cx - tier_r * 0.52, tier_bot + scollop * 0.35),
            (cx - tier_r, tier_bot - scollop * 0.4),
        ]
        bd.polygon(pts, fill=(28, 44, 88, 125))
    bough_backing = bough_backing.filter(ImageFilter.GaussianBlur(radius=6.0))
    sky_im = Image.alpha_composite(sky_im, bough_backing)

    # Soft translucent Ethereal Ghost-Blue internal core mist (transparent white-blue base avoids black fringe)
    core_layer = Image.new("RGBA", (win_w, win_h), (152, 212, 255, 0))
    cd = ImageDraw.Draw(core_layer, "RGBA")
    for k in range(16):
        kt = 0.16 + 0.74 * (k / 15.0)
        ky = top_y + kt * tree_h
        rx = (0.14 + 0.34 * kt) * base_radius
        ry = 34.0 + 18.0 * kt
        cd.ellipse(
            [cx - rx, ky - ry, cx + rx, ky + ry],
            fill=(152, 212, 255, int(24 + 14 * math.sin(kt * math.pi))),
        )
    core_layer = core_layer.filter(ImageFilter.GaussianBlur(radius=22.0))
    sky_im = Image.alpha_composite(sky_im, core_layer)
    sd = ImageDraw.Draw(sky_im, "RGBA")

    # Multi-tiered 13-layer frost-white / glacial-blue / silver-lavender / champagne-gold foliage particles
    for tier in range(13):
        t_start = tier / 13.0
        t_span = 1.05 / 13.0
        n_pts = 115 + tier * 20
        for _ in range(n_pts):
            local_u = float(rng.random())
            t = min(1.0, t_start + local_u * t_span)
            tier_flare = 0.68 + 0.36 * (local_u ** 0.72)
            cone_r = (0.045 + 0.96 * (t ** 0.90)) * base_radius * tier_flare
            ang = float(rng.uniform(0.0, math.pi * 2.0))
            shell_r = cone_r * (0.30 + 0.70 * (float(rng.random()) ** 0.36))
            px = cx + math.cos(ang) * shell_r
            py = top_y + t * tree_h + math.sin(ang) * shell_r * 0.14
            depth = 0.5 + 0.5 * math.sin(ang)
            pr = float(rng.uniform(0.85, 2.25)) * (0.7 + 0.45 * depth)
            pick = float(rng.random())
            if pick < 0.44:
                col = (244, 250, 255, int(145 + 100 * depth))
            elif pick < 0.74:
                col = (146, 206, 255, int(125 + 110 * depth))
            elif pick < 0.90:
                col = (214, 204, 255, int(115 + 105 * depth))
            else:
                col = (255, 224, 152, int(165 + 88 * depth))
            sd.ellipse([px - pr, py - pr, px + pr, py + pr], fill=col)

    # 6. Feathered volumetric silk star-trail ribbons wrapping around the tree
    ribbon_glow = Image.new("RGBA", (win_w, win_h), (186, 212, 255, 0))
    rg_d = ImageDraw.Draw(ribbon_glow, "RGBA")
    ribbon_core = Image.new("RGBA", (win_w, win_h), (244, 246, 255, 0))
    rc_d = ImageDraw.Draw(ribbon_core, "RGBA")

    for r_idx, (phase_off, col_glow, col_core) in enumerate([
        (0.0, (148, 212, 255), (234, 246, 255)),
        (math.pi * 0.92, (214, 168, 255), (255, 232, 186)),
    ]):
        steps = 280
        prev = None
        for i in range(steps):
            t = 0.02 + 0.96 * (i / (steps - 1))
            rad = (0.045 + 0.99 * (t ** 0.90)) * base_radius * 1.03
            ang = phase_off + t * math.pi * 11.2
            px = cx + math.cos(ang) * rad
            py = top_y + t * tree_h + math.sin(ang) * rad * 0.145
            depth = math.sin(ang)
            if prev is not None and (depth > -0.15 or prev[2] > -0.15):
                vis = max(0.0, min(1.0, (max(depth, prev[2]) + 0.15) / 1.15))
                gw = int(round(7 + 8 * vis))
                cw = max(1, int(round(1.6 + 2.2 * vis)))
                rg_d.line(
                    [(prev[0], prev[1]), (px, py)],
                    fill=(col_glow[0], col_glow[1], col_glow[2], int(82 * vis)),
                    width=gw,
                )
                rc_d.line(
                    [(prev[0], prev[1]), (px, py)],
                    fill=(col_core[0], col_core[1], col_core[2], int((145 if r_idx == 1 else 175) * vis)),
                    width=cw,
                )
            prev = (px, py, depth)

    ribbon_glow = ribbon_glow.filter(ImageFilter.GaussianBlur(radius=4.5))
    ribbon_core = ribbon_core.filter(ImageFilter.GaussianBlur(radius=0.9))
    sky_im = Image.alpha_composite(sky_im, ribbon_glow)
    sky_im = Image.alpha_composite(sky_im, ribbon_core)
    sd = ImageDraw.Draw(sky_im, "RGBA")

    # 7. Four miniature Van Cleef Alhambra golden clover lockets hung along the tree tiers
    locket_specs = [
        (0.28, -0.34, (246, 245, 240), (226, 238, 255)),  # 01 White Mother-of-Pearl
        (0.46, 0.42, (34, 72, 158), (112, 168, 255)),     # 02 Lapis Lazuli
        (0.64, -0.52, (32, 134, 96), (118, 236, 186)),    # 03 Malachite
        (0.79, 0.36, (196, 56, 38), (255, 166, 128)),     # 04 Carnelian
    ]
    for lt, x_norm, stone_col, glint_col in locket_specs:
        cone_r = (0.05 + 0.96 * (lt ** 0.90)) * base_radius
        lx = cx + x_norm * cone_r
        ly = top_y + lt * tree_h
        sd.ellipse([lx - 13, ly - 13, lx + 13, ly + 13], fill=(255, 224, 154, 48))
        sd.line([(lx, ly - 14), (lx, ly - 7)], fill=(238, 202, 118, 175), width=1)
        r_bead = 4.2
        off = 3.5
        for dx, dy in [(0, -off), (0, off), (-off, 0), (off, 0)]:
            sd.ellipse(
                [lx + dx - r_bead, ly + dy - r_bead, lx + dx + r_bead, ly + dy + r_bead],
                fill=(232, 194, 106, 255),
                outline=(184, 138, 52, 255),
                width=1,
            )
        r_in = 3.1
        off_in = 2.6
        for dx, dy in [(0, -off_in), (0, off_in), (-off_in, 0), (off_in, 0)]:
            sd.ellipse(
                [lx + dx - r_in, ly + dy - r_in, lx + dx + r_in, ly + dy + r_in],
                fill=(stone_col[0], stone_col[1], stone_col[2], 255),
            )
        sd.ellipse([lx - 2.6, ly - 2.6, lx + 2.6, ly + 2.6], fill=(stone_col[0], stone_col[1], stone_col[2], 255))
        sd.ellipse([lx - 1.3, ly - 1.5, lx + 0.6, ly + 0.4], fill=(glint_col[0], glint_col[1], glint_col[2], 210))

    # 8. Soft atmospheric ice-gold & glacial-blue apex crystal star (Gaussian-feathered glow)
    star_y = top_y - 10
    star_halo = Image.new("RGBA", (win_w, win_h), (235, 240, 255, 0))
    shl_d = ImageDraw.Draw(star_halo, "RGBA")
    for glow_r, col in [
        (34, (176, 220, 255, 78)),
        (19, (255, 234, 184, 135)),
        (9, (255, 250, 232, 210)),
    ]:
        shl_d.ellipse([cx - glow_r, star_y - glow_r, cx + glow_r, star_y + glow_r], fill=col)
    star_halo = star_halo.filter(ImageFilter.GaussianBlur(radius=11.0))
    sky_im = Image.alpha_composite(sky_im, star_halo)
    sd = ImageDraw.Draw(sky_im, "RGBA")

    star_pts = []
    for k in range(8):
        ang = k * math.pi / 4.0 - math.pi / 2.0
        rad = 17.5 if k % 2 == 0 else 4.8
        star_pts.append((cx + math.cos(ang) * rad, star_y + math.sin(ang) * rad))
    sd.polygon(star_pts, fill=(255, 248, 224, 255))

    # 9. Real Couple & Vintage Streetlamp Foreground (1/4 streetlamp, 1/6 couple height)
    fig_path = ASSETS_DIR / "snow-couple-lamp.webp"
    if fig_path.is_file():
        fig = Image.open(fig_path).convert("RGBA")
        lamp_h = max(48, round(tree_h * 0.255))
        lamp_w = max(24, round(lamp_h * fig.width / fig.height))
        fig_scaled = fig.resize((lamp_w, lamp_h), Image.LANCZOS)

        fig_cx = int(win_w * 0.745)
        foot_y = int(win_h * 0.905)
        paste_x = fig_cx - lamp_w // 2
        paste_y = foot_y - lamp_h

        # Soft dark-violet contact shadows on snow under couple feet & lamp base
        shadow_layer = Image.new("RGBA", (win_w, win_h), (28, 24, 62, 0))
        sh_d = ImageDraw.Draw(shadow_layer, "RGBA")
        sh_d.ellipse(
            [paste_x + int(lamp_w * 0.06), foot_y - 4, paste_x + int(lamp_w * 0.68), foot_y + 5],
            fill=(28, 24, 62, 115),
        )
        sh_d.ellipse(
            [paste_x + int(lamp_w * 0.72), foot_y - 4, paste_x + int(lamp_w * 0.97), foot_y + 5],
            fill=(28, 24, 62, 120),
        )
        shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(radius=4.0))
        sky_im = Image.alpha_composite(sky_im, shadow_layer)

        # Warm amber radial lantern halo on its own warm-amber RGBA base (zero dark fringe)
        lamp_halo = Image.new("RGBA", (win_w, win_h), (255, 206, 118, 0))
        lh_d = ImageDraw.Draw(lamp_halo, "RGBA")
        lamp_hx = paste_x + int(lamp_w * 0.84)
        lamp_hy = paste_y + int(lamp_h * 0.145)
        for hr, alpha in [(26, 48), (15, 92), (8, 145)]:
            lh_d.ellipse([lamp_hx - hr, lamp_hy - hr, lamp_hx + hr, lamp_hy + hr], fill=(255, 206, 118, alpha))
        lamp_halo = lamp_halo.filter(ImageFilter.GaussianBlur(radius=6.0))
        sky_im = Image.alpha_composite(sky_im, lamp_halo)
        sky_im.alpha_composite(fig_scaled, (paste_x, paste_y))
        sd = ImageDraw.Draw(sky_im, "RGBA")

    # 10. Multi-depth Bokeh Snowfall over the entire scene
    # Crisp mid & distant flakes
    for _ in range(155):
        fx = float(rng.uniform(4, win_w - 4))
        fy = float(rng.uniform(4, win_h - 4))
        fr = float(rng.uniform(0.7, 2.0))
        sd.ellipse([fx - fr, fy - fr, fx + fr, fy + fr], fill=(250, 252, 255, int(rng.uniform(115, 225))))

    # Foreground large soft bokeh snowballs on pure-white RGBA base (clean luminous bokeh, zero gray rim)
    bokeh_snow = Image.new("RGBA", (win_w, win_h), (255, 255, 255, 0))
    bs_d = ImageDraw.Draw(bokeh_snow, "RGBA")
    for _ in range(28):
        fx = float(rng.uniform(8, win_w - 8))
        fy = float(rng.uniform(8, win_h - 8))
        fr = float(rng.uniform(3.2, 6.0))
        bs_d.ellipse([fx - fr, fy - fr, fx + fr, fy + fr], fill=(255, 255, 255, int(rng.uniform(62, 130))))
    bokeh_snow = bokeh_snow.filter(ImageFilter.GaussianBlur(radius=3.4))
    sky_im = Image.alpha_composite(sky_im, bokeh_snow)

    # Top-left pill badge
    badge_font = load_serif_font(18, italic=True)
    au_overlay = Image.new("RGBA", (win_w, win_h), (0, 0, 0, 0))
    ao_d = ImageDraw.Draw(au_overlay)
    ao_d.rounded_rectangle(
        [14, 14, 258, 48],
        radius=17,
        fill=(18, 10, 38, 165),
        outline=(212, 178, 248, 125),
        width=1,
    )
    ao_d.text((28, 30), "NO. 03  ·  AURORA VIOLET", fill=(238, 224, 255, 245), font=badge_font, anchor="lm")
    sky_im = Image.alpha_composite(sky_im, au_overlay).convert("RGB")

    card.paste(sky_im, (pad_x, pad_top))
    d.rectangle([pad_x, pad_top, pad_x + win_w, pad_top + win_h], outline=(212, 174, 96), width=3)

    draw_origami_corner_fold(d, w - 24, 24, 58)

    title_zh = load_font(44, bold=True)
    sub_en = load_serif_font(22, italic=True)
    hint_zh = load_font(22, bold=False)

    d.text((w // 2, pad_top + win_h + 62), "极 光 紫 圣 诞 树", fill=(48, 38, 32), font=title_zh, anchor="mm")
    d.text((w // 2, pad_top + win_h + 114), "Aurora Violet & Snowfall Tree", fill=(168, 128, 62), font=sub_en, anchor="mm")

    cy = pad_top + win_h + 158
    d.line([(w // 2 - 140, cy), (w // 2 - 22, cy)], fill=(210, 172, 92), width=2)
    d.line([(w // 2 + 22, cy), (w // 2 + 140, cy)], fill=(210, 172, 92), width=2)
    d.polygon([(w // 2, cy - 8), (w // 2 + 8, cy), (w // 2, cy + 8), (w // 2 - 8, cy)], fill=(210, 172, 92))

    d.text((w // 2, pad_top + win_h + 206), "轻触抽出 · 收藏极光雪夜与宝石相框", fill=(122, 104, 86), font=hint_zh, anchor="mm")
    return card


def main() -> None:
    only_pullout_3 = "--only-pullout-3" in sys.argv[1:]
    ELEM_DIR.mkdir(parents=True, exist_ok=True)
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    baked_dir = CARD_DIR / "art" / "baked"
    baked_dir.mkdir(parents=True, exist_ok=True)

    if only_pullout_3:
        print("Regenerating Pull-out Card #3 (Aurora Violet & Snowfall Tree)...")
        card3 = create_pullout_aurora_card(760, 1040)
        p3 = ELEM_DIR / "pullout-card-3.webp"
        card3.save(p3, "WEBP", quality=92, method=5)

        im_bake = card3.copy()
        im_bake.thumbnail((520, 680), Image.LANCZOS)
        n_im, s_im = bake_card.bake_image(im_bake, is_layer=False, gold_foil=True, tooth=1.35, relief=0.95)
        n_im.save(baked_dir / "pullout-3-normal.webp", "WEBP", quality=88, method=5)
        s_im.save(baked_dir / "pullout-3-surface.webp", "WEBP", quality=92, method=5)
        print("Pull-out Card #3 and baked maps regenerated successfully!")
        return

    # 1. Cut out Image 1 (Girl + Teddy Bear Christmas sticker)
    print("Cutting out Image 1 (girl-teddy-sticker)...")
    img1 = Image.open(IMG1_SRC)
    sticker = flood_remove_black_bg(img1, thresh=22, soft_band=32, pad=10, rotate_deg=-3.2)
    sticker.thumbnail((720, 720), Image.LANCZOS)
    sticker.save(ELEM_DIR / "girl-teddy-sticker.webp", "WEBP", quality=93, method=5)
    sticker.save(ASSETS_DIR / "girl-teddy-sticker.webp", "WEBP", quality=93, method=5)

    # 2. Prepare Image 2 (Full Merry Christmas Polaroid greeting card -> Pull-out Card 1)
    print("Preparing Image 2 (pullout-card-1 / merry-christmas-card)...")
    img2 = Image.open(IMG2_SRC).convert("RGB")
    img2_resized = img2.copy()
    img2_resized.thumbnail((1100, 1460), Image.LANCZOS)
    img2_resized.save(ELEM_DIR / "pullout-card-1.webp", "WEBP", quality=93, method=5)
    img2_resized.save(ASSETS_DIR / "merry-christmas-card.webp", "WEBP", quality=93, method=5)

    # 3. Cut out Image 3 (Lakeside cartoon couple back view) including interior enclosed #000 pockets
    print("Cutting out Image 3 (couple-lakeside)...")
    img3 = Image.open(IMG3_SRC)
    couple = flood_remove_black_bg(
        img3, thresh=18, soft_band=26, pad=6, rotate_deg=0.0, remove_interior_black=True
    )
    couple.thumbnail((960, 960), Image.LANCZOS)
    couple.save(ASSETS_DIR / "couple-lakeside.webp", "WEBP", quality=93, method=5)

    # 4. Generate Origami elements & Pull-out Cards 2 and 3
    print("Creating origami art & pull-out cards 2 & 3...")
    crane = create_origami_crane(512)
    crane.save(ELEM_DIR / "origami-crane.webp", "WEBP", quality=94, method=5)

    ostar = create_origami_star(256)
    ostar.save(ELEM_DIR / "origami-star.webp", "WEBP", quality=94, method=5)

    card2 = create_pullout_fireworks_card(760, 1040)
    card2.save(ELEM_DIR / "pullout-card-2.webp", "WEBP", quality=92, method=5)

    card3 = create_pullout_aurora_card(760, 1040)
    card3.save(ELEM_DIR / "pullout-card-3.webp", "WEBP", quality=92, method=5)

    # 5. Update layout.json: replace lower ornament/Harry Potter sticker with Image 1 + Origami Crane + Origami Star
    layout_path = CARD_DIR / "art" / "layout.json"
    layout = {
        "base": "./art/cover-base.webp",
        "cover": "./art/cover.webp",
        "size": [940, 1316],
        "items": [
            {"id": "cloud-left", "src": "./art/elements/cloud-1.webp", "box": [62, 280, 232], "lift": 0.01},
            {"id": "cloud-right", "src": "./art/elements/cloud-2.webp", "box": [648, 425, 226], "lift": 0.01},
            {"id": "star-right", "src": "./art/elements/star-2.webp", "box": [775, 300, 92], "lift": 0.012},
            {"id": "star-left", "src": "./art/elements/star-1.webp", "box": [92, 588, 66], "lift": 0.012},
            {"id": "moon", "src": "./art/elements/moon.webp", "box": [70, 105, 210], "lift": 0.016},
            {"id": "bow-bell", "src": "./art/elements/bow-bell.webp", "box": [640, 75, 210], "lift": 0.018, "bob": 0.0015},
            {"id": "gift", "src": "./art/elements/gift.webp", "box": [606, 652, 196], "lift": 0.02},
            {"id": "holly", "src": "./art/elements/holly.webp", "box": [88, 684, 272], "lift": 0.024},
            {"id": "ribbon", "src": "./art/elements/ribbon.webp", "box": [182, 774, 576], "lift": 0.026},
            # Lower showcase: Origami Crane (left) + Origami Star (accent) + User's Image 1 Sticker (hero right-center)
            {"id": "origami-crane", "src": "./art/elements/origami-crane.webp", "box": [112, 958, 265], "lift": 0.028, "bob": 0.0022},
            {"id": "origami-star", "src": "./art/elements/origami-star.webp", "box": [370, 1110, 94], "lift": 0.022, "bob": 0.0012},
            {"id": "girl-sticker", "src": "./art/elements/girl-teddy-sticker.webp", "box": [478, 886, 336], "lift": 0.036, "bob": 0.001},
        ],
        "motifs": [
            {"src": "./art/elements/origami-crane.webp", "px": 460},
            {"src": "./art/elements/origami-star.webp", "px": 280},
        ],
        "backLine": "Winter Origami Letter · Dec 2026",
    }
    layout_path.write_text(json.dumps(layout, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # 6. Bake relief & gold foil maps for base + all cover layers
    print("Baking 3D cotton paper normal & gold-foil maps...")
    bake_card.bake_card(CARD_DIR, gold_foil=True, tooth=1.4, relief=1.0)

    # Also bake relief maps for the 3 pull-out cards!
    baked_dir = CARD_DIR / "art" / "baked"
    for idx in (1, 2, 3):
        p = ELEM_DIR / f"pullout-card-{idx}.webp"
        im = Image.open(p)
        im_bake = im.copy()
        im_bake.thumbnail((520, 680), Image.LANCZOS)
        n_im, s_im = bake_card.bake_image(im_bake, is_layer=False, gold_foil=True, tooth=1.35, relief=0.95)
        n_im.save(baked_dir / f"pullout-{idx}-normal.webp", "WEBP", quality=88, method=5)
        s_im.save(baked_dir / f"pullout-{idx}-surface.webp", "WEBP", quality=92, method=5)

    # Create a quick preview composite of the new cover to visually verify alignment
    base = Image.open(CARD_DIR / "art" / "cover-base.webp").convert("RGBA")
    for it in layout["items"]:
        piece = Image.open(CARD_DIR / it["src"].lstrip("./")).convert("RGBA")
        bx, by, bw = it["box"]
        bh = round(bw * piece.height / piece.width)
        piece_r = piece.resize((bw, bh), Image.LANCZOS)
        base.alpha_composite(piece_r, (bx, by))
    base.convert("RGB").save(CARD_DIR / "art" / "cover.webp", "WEBP", quality=92, method=5)
    print("All art prepared and baked successfully!")


if __name__ == "__main__":
    main()
