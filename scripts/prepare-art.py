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
    """Create bespoke illustrated Pull-Out Card #3: 极地极夜圣诞树."""
    card = make_paper_canvas(w, h, base=(247, 242, 233))
    d = ImageDraw.Draw(card)

    d.rectangle([24, 24, w - 24, h - 24], outline=(208, 170, 92), width=3)
    d.rectangle([34, 34, w - 34, h - 34], outline=(218, 196, 154), width=1)

    pad_x, pad_top = 56, 72
    win_w, win_h = w - pad_x * 2, 680

    # Paint a lush polar-night aurora sky + glowing spiral starlight Christmas tree
    yy, xx = np.mgrid[0:win_h, 0:win_w].astype(np.float32)
    u = xx / win_w
    v = yy / win_h

    # Deep arctic night gradient
    r = 6 + 14 * (1 - v) * 0.4 + 10 * v
    g = 15 + 24 * v
    b = 34 + 34 * (1 - abs(v - 0.5))

    # Sweeping aurora ribbons (emerald -> turquoise -> violet)
    for idx, (y0, amp, freq, phase, col, strength) in enumerate([
        (0.24, 0.08, 5.2, 0.4, (74, 240, 206), 0.72),
        (0.32, 0.06, 7.6, 1.9, (128, 92, 232), 0.54),
        (0.18, 0.05, 4.0, 3.1, (98, 224, 255), 0.48),
    ]):
        ribbon_y = y0 + amp * np.sin(u * freq + phase) + 0.025 * np.cos(u * freq * 2.1 - phase)
        dy = v - ribbon_y
        curtain = np.exp(-((dy * 7.5) ** 2)) * np.where(dy < 0, np.exp(dy * 5.0), np.exp(-dy * 16.0))
        shimmer = 0.55 + 0.45 * np.sin(u * 48.0 + idx * 2.3 + np.sin(u * 12.0) * 2.0) ** 2
        edge_fade = np.sin(np.clip(u, 0, 1) * math.pi) ** 0.45
        w_aur = curtain * shimmer * edge_fade * strength
        r += col[0] * w_aur
        g += col[1] * w_aur
        b += col[2] * w_aur

    # Soft cyan glow beneath tree
    glow_d = np.hypot((u - 0.5) * 1.4, (v - 0.72) * 1.6)
    glow = np.exp(-(glow_d ** 2) * 4.5)
    r += 48 * glow
    g += 135 * glow
    b += 168 * glow

    sky_arr = np.stack([np.clip(r, 0, 255), np.clip(g, 0, 255), np.clip(b, 0, 255)], axis=-1).astype(np.uint8)
    sky_im = Image.fromarray(sky_arr, "RGB")
    sd = ImageDraw.Draw(sky_im, "RGBA")

    # Distant snow hills
    for layer, (base_y, col) in enumerate([(0.82, (16, 36, 58, 255)), (0.88, (10, 24, 42, 255))]):
        pts = [(0, win_h)]
        for x in range(0, win_w + 8, 8):
            y = int(win_h * (base_y - 0.045 * abs(math.sin(x * 0.008 + layer * 2.1))))
            pts.append((x, y))
        pts.append((win_w, win_h))
        sd.polygon(pts, fill=col)

    # Starfield
    rng = np.random.default_rng(202612)
    for _ in range(110):
        sx = int(rng.uniform(12, win_w - 12))
        sy = int(rng.uniform(12, win_h * 0.75))
        sr = float(rng.uniform(0.8, 2.2))
        sd.ellipse([sx - sr, sy - sr, sx + sr, sy + sr], fill=(224, 242, 255, int(rng.uniform(110, 235))))

    # Glowing volumetric particle Christmas tree + spiral starlight ribbon in center
    cx = win_w * 0.5
    top_y = win_h * 0.24
    bot_y = win_h * 0.85
    tree_h = bot_y - top_y
    # Volumetric shimmering pine cone body
    for _ in range(1800):
        t = float(rng.random() ** 0.65)
        max_r = (t ** 0.94) * (win_w * 0.29)
        r_dist = max_r * float(rng.random() ** 0.45)
        ang = float(rng.uniform(0, math.pi * 2))
        px = cx + math.cos(ang) * r_dist
        py = top_y + t * tree_h + math.sin(ang) * r_dist * 0.14
        depth = 0.5 + 0.5 * math.sin(ang)
        pr = float(rng.uniform(0.9, 2.3)) * (0.65 + 0.45 * depth)
        c_pick = rng.random()
        if c_pick < 0.12:
            col = (255, 224, 140, int(150 + 95 * depth))
        elif c_pick < 0.48:
            col = (118, 244, 224, int(115 + 115 * depth))
        else:
            col = (94, 186, 255, int(110 + 110 * depth))
        sd.ellipse([px - pr, py - pr, px + pr, py + pr], fill=col)

    # Luminous golden-aqua spiral garlands wrapping around the tree
    for i in range(420):
        t = i / 420.0
        radius = (t ** 0.94) * (win_w * 0.295)
        angle = t * math.pi * 13.0
        px = cx + math.cos(angle) * radius
        py = top_y + t * tree_h + math.sin(angle) * radius * 0.16
        depth = 0.5 + 0.5 * math.sin(angle)
        if depth > 0.22:
            pr = 1.6 + 2.4 * depth
            sd.ellipse([px - pr * 2.2, py - pr * 2.2, px + pr * 2.2, py + pr * 2.2], fill=(170, 246, 255, int(34 * depth)))
            col = (255, 236, 174, int(190 + 60 * depth)) if i % 4 == 0 else (210, 252, 248, int(165 + 80 * depth))
            sd.ellipse([px - pr, py - pr, px + pr, py + pr], fill=col)

    # Golden crown star at tree apex
    star_y = top_y - 12
    for glow_r, alpha in [(42, 34), (24, 78), (11, 180)]:
        sd.ellipse([cx - glow_r, star_y - glow_r, cx + glow_r, star_y + glow_r], fill=(255, 232, 158, alpha))
    star_pts = []
    for k in range(8):
        ang = k * math.pi / 4 - math.pi / 2
        rad = 20 if k % 2 == 0 else 6.0
        star_pts.append((cx + math.cos(ang) * rad, star_y + math.sin(ang) * rad))
    sd.polygon(star_pts, fill=(255, 246, 206, 255))

    badge_font = load_serif_font(18, italic=True)
    au_overlay = Image.new("RGBA", (win_w, win_h), (0, 0, 0, 0))
    ao_d = ImageDraw.Draw(au_overlay)
    ao_d.rounded_rectangle([14, 14, 252, 48], radius=17, fill=(8, 18, 34, 155), outline=(146, 234, 224, 115), width=1)
    ao_d.text((28, 30), "NO. 03  ·  POLAR AURORA", fill=(214, 246, 240, 245), font=badge_font, anchor="lm")
    sky_im = Image.alpha_composite(sky_im.convert("RGBA"), au_overlay).convert("RGB")

    card.paste(sky_im, (pad_x, pad_top))
    d.rectangle([pad_x, pad_top, pad_x + win_w, pad_top + win_h], outline=(212, 174, 96), width=3)

    draw_origami_corner_fold(d, w - 24, 24, 58)

    title_zh = load_font(44, bold=True)
    sub_en = load_serif_font(22, italic=True)
    hint_zh = load_font(22, bold=False)

    d.text((w // 2, pad_top + win_h + 62), "极 地 极 夜 圣 诞 树", fill=(48, 38, 32), font=title_zh, anchor="mm")
    d.text((w // 2, pad_top + win_h + 114), "Aurora Starlight & Photo Tree", fill=(168, 128, 62), font=sub_en, anchor="mm")

    cy = pad_top + win_h + 158
    d.line([(w // 2 - 140, cy), (w // 2 - 22, cy)], fill=(210, 172, 92), width=2)
    d.line([(w // 2 + 22, cy), (w // 2 + 140, cy)], fill=(210, 172, 92), width=2)
    d.polygon([(w // 2, cy - 8), (w // 2 + 8, cy), (w // 2, cy + 8), (w // 2 - 8, cy)], fill=(210, 172, 92))

    d.text((w // 2, pad_top + win_h + 206), "轻触抽出 · 收藏极光下的回忆", fill=(122, 104, 86), font=hint_zh, anchor="mm")
    return card


def main() -> None:
    ELEM_DIR.mkdir(parents=True, exist_ok=True)
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)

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
