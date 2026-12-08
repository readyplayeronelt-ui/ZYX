"""Extract upright screen-space tracks and layer occupancy from the five supplied movies."""
import argparse
import hashlib
import json
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SOURCES = [
    ("92c3b0647ba7d0a23e746624dc4ddf99", "lake", .63, None, 616),
    ("7d16351aeebdd0556cf3cba062f4e992", "lake-b", .63, None, 616),
    ("8a1b19043b9ff13ec432061a758edc55", "procession", .80, None, 505),
    ("283754a5028943dd217e1af55e71a504", "peacock", .49, 422, None),
    ("e0e1572cba120439fed8f9f84121f8e6", "rings", .49, 393, None),
]
OUT = ROOT / "analysis/逐秒取样"
KERNEL = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
LK = dict(winSize=(13, 13), maxLevel=2,
          criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 15, .035))


def save_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf8")


def finish_track(points, stats, best):
    if len(points) < 8:
        return
    a = np.array(points)
    d = a[-1, 1:3] - a[0, 1:3]
    span = np.linalg.norm(d)
    length = np.linalg.norm(np.diff(a[:, 1:3], axis=0), axis=1).sum()
    if span < 3.8 or span < .52 * length or a[-1, 0] - a[0, 0] > 2.8:
        return
    axis = d / span
    direction = "fall" if axis[1] > .40 else "rise" if axis[1] < -.40 else "arc"
    tier = int(np.clip(3 * (1 - np.median(a[:, 6])), 0, 2))
    stats[tier][direction] += 1
    key = int(a[0, 0] / 1.5), direction, tier
    quality = min(65, len(a)) * min(40, span) ** .40 * (span / length)
    if key in best and best[key][0] >= quality:
        return
    relative = (a[:, 1:3] - a[0, 1:3]) / span
    lines = (relative @ axis, relative @ [-axis[1], axis[0]], a[:, 3:6].max(axis=1) / 255)
    times = np.linspace(a[0, 0], a[-1, 0], 9)
    knots = np.array([np.interp(times, a[:, 0], line) for line in lines]).T
    best[key] = (quality, dict(t=round(a[0, 0], 3), duration=round(a[-1, 0] - a[0, 0], 3),
        tier=tier, direction=direction, knots=np.around(knots, 3).tolist(),
        origin=np.around(a[0, [7, 6]], 3).tolist(), rgb=np.median(a[:, 3:6], axis=0).astype(int).tolist()))


def measure(file, name, shore, rotate_at, end_at):
    cap = cv2.VideoCapture(str(file))
    if not cap.isOpened():
        raise FileNotFoundError(file)
    fps = cap.get(cv2.CAP_PROP_FPS)
    digest = hashlib.sha256()
    stats = [{k: 0 for k in ("rise", "arc", "fall")} for _ in range(3)]
    active, selected, thumbnails, frame_means = [], {}, [], []
    previous = bank_prev = None
    shift = np.zeros(2)
    second = count = used = turned = 0
    while True:
        ok, raw = cap.read()
        if not ok:
            break
        i = count
        count += 1
        digest.update(memoryview(raw))
        timestamp = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000
        t = timestamp if timestamp > 0 else i / fps
        sideways = rotate_at is not None and i >= rotate_at
        bgr = cv2.rotate(raw, cv2.ROTATE_90_CLOCKWISE) if sideways else raw
        active_show = end_at is None or i < end_at
        if i == round(second * fps):
            im = Image.fromarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
            im.thumbnail((139, 98), Image.Resampling.LANCZOS)
            thumbnails.append((second, t, im, sideways, active_show))
            second += 1
        if not active_show:
            continue
        used += 1
        turned += int(sideways)
        width = 336
        frame = cv2.resize(bgr, (width, round(width*bgr.shape[0]/bgr.shape[1])), interpolation=cv2.INTER_AREA)
        h = round(frame.shape[0] * shore)
        field = frame[:h]
        brightness = field.max(axis=2)
        edge = cv2.subtract(brightness, cv2.morphologyEx(brightness, cv2.MORPH_OPEN, KERNEL))
        # Exclude superimposed badges, the bank, and everything below the bank.
        edge[:max(5, round(.13*h)), :round(.19*width)] = 0
        edge[:max(5, round(.13*h)), round(.77*width):] = 0
        bank = cv2.cvtColor(frame[h-2:h+8], cv2.COLOR_BGR2GRAY).astype("float32")
        if previous is None or i == rotate_at or previous.shape != edge.shape:
            for track in active:
                finish_track(track["points"], stats, selected)
            active, previous, bank_prev, shift = [], None, None, np.zeros(2)
        if previous is not None:
            delta, response = cv2.phaseCorrelate(bank_prev, bank)
            if response > .45 and np.linalg.norm(delta) < 1.8:
                shift += delta
        if active and previous is not None:
            start = np.float32([tr["tip"] for tr in active]).reshape(-1, 1, 2)
            nxt, st, _ = cv2.calcOpticalFlowPyrLK(previous, edge, start, None, **LK)
            back, rev, _ = cv2.calcOpticalFlowPyrLK(edge, previous, nxt, None, **LK)
            passed = (st[:, 0] & rev[:, 0]).astype(bool) & (np.linalg.norm(back[:, 0]-start[:, 0], axis=1)<.86)
            passed &= np.linalg.norm(nxt[:, 0]-start[:, 0], axis=1) < 11
            keep = []
            for tr, p, good in zip(active, nxt[:, 0], passed):
                x, y = p
                ix, iy = int(round(float(x))), int(round(float(y)))
                if good and 3 < ix < width-4 and 3 < iy < h-4 and len(tr["points"]) < 82 and edge[iy-1:iy+2, ix-1:ix+2].max() > 15:
                    patch = field[iy-1:iy+2, ix-1:ix+2].reshape(-1, 3)
                    rgb = patch[patch.max(axis=1).argmax(), ::-1]
                    tr["points"].append((t, x-shift[0], y-shift[1], *rgb, y/h, x/width))
                    tr["tip"] = p
                    keep.append(tr)
                else:
                    finish_track(tr["points"], stats, selected)
            active = keep
        if i % 4 == 0 and len(active) < 140:
            mask = np.uint8(edge > 23) * 255
            mask[:3] = mask[-4:] = 0
            for tr in active:
                cv2.circle(mask, tuple(np.int32(tr["tip"])), 4, 0, -1)
            fresh = cv2.goodFeaturesToTrack(edge, 140-len(active), .018, 4, mask=mask)
            if fresh is not None:
                for p in fresh[:, 0]:
                    x,y = p
                    active.append(dict(tip=p, points=[(t, x-shift[0], y-shift[1],
                          *field[round(float(y)), round(float(x)), ::-1], y/h, x/width)]))
        levels = []
        for indices in np.array_split(np.arange(h), 3)[::-1]:
            e = edge[indices]
            mask = e > 24
            xs = np.where(mask)[1]
            rgb = field[indices][mask, ::-1].mean(axis=0) if len(xs) else [0,0,0]
            levels.append([round(float(e.mean()), 3), *np.asarray(rgb).round().astype(int).tolist(),
                           *([round(float(np.quantile(xs,q)/width),3) for q in (.1,.5,.9)] if len(xs) else [0,0,0])])
        frame_means.append([round(t,4), levels])
        previous, bank_prev = edge, bank
    cap.release()
    for tr in active:
        finish_track(tr["points"], stats, selected)
    cols = 6
    sheet = Image.new("RGB", (cols*150, math.ceil(len(thumbnails)/cols)*124), (15, 21, 34))
    draw = ImageDraw.Draw(sheet)
    for idx, (sec, t, im, side, show) in enumerate(thumbnails):
        x, y = idx % cols*150, idx//cols*124
        sheet.paste(im, (x+(150-im.width)//2, y+2))
        draw.text((x+7, y+102), f"{sec:02d}s  " + ("CW 90" if side else "upright") + ("" if show else " / end"), fill="#ccdae5")
    sheet.save(OUT / (name+".jpg"), quality=90)
    save_json(OUT/(name+"-层光.json"), frame_means)
    # Bound the display library while representing all three height bands and each film section.
    tracks = [row[1] for _,row in sorted(selected.items())]
    return dict(file=file.name, name=name, frames=count, fps=round(fps,5), frameSHA256=digest.hexdigest(),
                showFrames=used, rotatedFrames=turned, clockwiseFromFrame=rotate_at, thumbnailCount=len(thumbnails),
                countsByTier=stats, selected=len(tracks), endCardFromFrame=end_at), tracks


def main(folder, photos):
    cv2.setNumThreads(2)
    OUT.mkdir(parents=True, exist_ok=True)
    manifest, curves, seen = [], [], {}
    for stem,name,shore,rotate_at,end_at in SOURCES:
        entry, tracks = measure(folder/(stem+".mp4"), name, shore, rotate_at, end_at)
        fingerprint = entry["frameSHA256"]
        if fingerprint in seen:
            entry["sameDecodedFramesAs"] = seen[fingerprint]
        else:
            seen[fingerprint] = name
            curves.extend(dict(source=name, **tr) for tr in tracks)
        manifest.append(entry)
        print(name, entry["frames"], entry["rotatedFrames"], entry["selected"], entry.get("sameDecodedFramesAs",""), flush=True)
    palettes = {}
    for number in (175, 176, 177, 179):
        file = next(photos.glob(f"*_{number}_117.jpg"))
        im = np.array(Image.open(file).convert("RGB").resize((280,350)))[:int(350*(.83 if number in (175,177) else .48))]
        hsv = cv2.cvtColor(im, cv2.COLOR_RGB2HSV)
        colors = {}
        for key,low,high in [("red",0,11),("gold",12,33),("green",38,82),("aqua",83,99),
                             ("blue",100,125),("violet",126,151),("rose",152,179)]:
            mask=(hsv[:,:,0]>=low)&(hsv[:,:,0]<=high)&(hsv[:,:,1]>65)&(hsv[:,:,2]>117)
            if mask.sum()>12:
                colors[key]=np.quantile(im[mask],.73,axis=0).round().astype(int).tolist()
        palettes[str(number)]=colors
    save_json(OUT/"五段录像索引.json",manifest)
    save_json(ROOT/"src/ensemble-field.json",dict(tracks=curves,palettes=palettes))


if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("videos",type=Path)
    parser.add_argument("photos",type=Path)
    args=parser.parse_args()
    main(args.videos,args.photos)
