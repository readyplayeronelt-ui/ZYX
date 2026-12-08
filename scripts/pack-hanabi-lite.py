#!/usr/bin/env python3
"""Pack all 5 original firework data layers into single compact HPK1 .pack.gz bundles."""

from __future__ import annotations

import gzip
import json
import struct
import time
from pathlib import Path

import numpy as np

APP_DIR = Path(r"D:\antigravity\lake-fireworks-3d-card\app")
SRC_DIR = Path(
    r"D:\antigravity\lake-fireworks-3d-card\src-projects\hanabi\湖上花火大会\dist\assets\hanabi"
)
OUT_DIR = APP_DIR / "dist" / "assets" / "hanabi"
ACTS = ["procession", "peacock", "rings", "finale", "garden-twins"]
MAGIC_HPK1 = 0x314B5048  # 'HPK1' in little-endian uint32


def pad4(buf: bytearray) -> None:
    rem = len(buf) & 3
    if rem:
        buf.extend(b"\x00" * (4 - rem))


def pack_act(key: str) -> tuple[int, int]:
    t0 = time.perf_counter()

    # 1. Read original 5 layers
    raw = gzip.open(SRC_DIR / f"{key}.hnb.gz", "rb").read()
    light = gzip.open(SRC_DIR / f"{key}.light.gz", "rb").read()
    fine = gzip.open(SRC_DIR / f"{key}.detail.gz", "rb").read()
    curves = gzip.open(SRC_DIR / f"{key}.curves.gz", "rb").read()
    branches = json.loads(gzip.open(SRC_DIR / f"{key}.branches.gz", "rb").read().decode("utf-8"))

    assert raw[:4] == b"HNB4", f"{key}: unexpected HNB magic {raw[:4]!r}"
    assert light[:4] == b"HAZ2", f"{key}: unexpected HAZ magic {light[:4]!r}"
    assert fine[:4] == b"HDT1", f"{key}: unexpected HDT magic {fine[:4]!r}"
    assert curves[:4] == b"CRV1", f"{key}: unexpected CRV magic {curves[:4]!r}"

    _, frames, sw, sh = struct.unpack("<IIII", raw[:16])
    times = np.frombuffer(raw, dtype="<u4", count=frames, offset=16)
    offs = np.frombuffer(raw, dtype="<u4", count=frames + 1, offset=16 + 4 * frames)
    pts = np.frombuffer(raw, dtype=np.uint8, offset=20 + 8 * frames).reshape(-1, 20)

    # ── Track-Delta Primary Stars ──────────────────────────────────────────────
    ids = pts[:, 8:12].copy().view("<u4")[:, 0]
    peak = pts[:, 12:15].max(axis=1)
    counts_per_frame = np.diff(offs)
    f_idx = np.repeat(np.arange(frames, dtype=np.uint16), counts_per_frame)

    order = np.lexsort((f_idx, ids))
    s_ids = ids[order]
    s_f = f_idx[order]
    s_pts = pts[order]

    new_seg = np.ones(len(s_ids), dtype=bool)
    new_seg[1:] = (s_ids[1:] != s_ids[:-1]) | (s_f[1:] != s_f[:-1] + 1)
    seg_starts = np.flatnonzero(new_seg)
    seg_ends = np.append(seg_starts[1:], len(s_ids))
    seg_lens = (seg_ends - seg_starts).astype(np.int32)

    seg_max_peak = np.maximum.reduceat(peak[order], seg_starts)
    seg_score = seg_max_peak.astype(np.float32) * np.sqrt(seg_lens.astype(np.float32))
    target_pts = min(len(pts), frames * (380 if key == "finale" else 430))
    rank = np.argsort(-seg_score)
    cum = np.cumsum(seg_lens[rank])
    k_segs = min(len(rank), int(np.searchsorted(cum, target_pts)) + 1)
    chosen = np.sort(rank[:k_segs])

    seg_start_arr = s_f[seg_starts[chosen]].astype("<u2")
    seg_len_arr = seg_lens[chosen].astype("<u2")
    num_segs = len(chosen)

    if num_segs > 0:
        idx_list = np.concatenate([np.arange(seg_starts[i], seg_ends[i]) for i in chosen])
        first_mask = np.zeros(len(idx_list), dtype=bool)
        pos = 0
        for sl in seg_len_arr:
            first_mask[pos] = True
            pos += int(sl)

        sel = s_pts[idx_list]
        xs = (sel[:, 0:2].copy().view("<u2")[:, 0] >> 3).astype(np.int16)
        ys = (sel[:, 2:4].copy().view("<u2")[:, 0] >> 3).astype(np.int16)
        dxs = np.empty_like(xs)
        dys = np.empty_like(ys)
        dxs[first_mask] = xs[first_mask]
        dys[first_mask] = ys[first_mask]
        nf = np.flatnonzero(~first_mask)
        dxs[nf] = xs[nf] - xs[nf - 1]
        dys[nf] = ys[nf] - ys[nf - 1]

        vx8 = np.round(sel[:, 4:6].copy().view("<i2")[:, 0] / 24.0).clip(-127, 127).astype(np.int8)
        vy8 = np.round(sel[:, 6:8].copy().view("<i2")[:, 0] / 24.0).clip(-127, 127).astype(np.int8)

        cols6 = np.vstack([
            (sel[:, 12] >> 2).astype(np.uint8),
            (sel[:, 13] >> 2).astype(np.uint8),
            (sel[:, 14] >> 2).astype(np.uint8),
            sel[:, 15],
            (sel[:, 16] & 0xFE).astype(np.uint8),
            sel[:, 17],
        ])
    else:
        idx_list = np.zeros(0, dtype=np.int64)
        dxs = np.zeros(0, dtype="<i2")
        dys = np.zeros(0, dtype="<i2")
        vx8 = np.zeros(0, dtype=np.int8)
        vy8 = np.zeros(0, dtype=np.int8)
        cols6 = np.zeros((6, 0), dtype=np.uint8)

    num_pts = len(idx_list)

    # ── Downsampled Light & Air Field ──────────────────────────────────────────
    _, lf, lw_orig, lh_orig, aw_orig, ah_orig = struct.unpack("<IIIIII", light[:24])
    assert lf == frames, f"{key}: light frame count mismatch {lf} vs {frames}"
    air_start = 24 + lf * lw_orig * lh_orig * 3
    fld = np.ascontiguousarray(
        np.frombuffer(light, dtype=np.uint8, offset=24, count=lf * lh_orig * lw_orig * 3)
        .reshape(lf, lh_orig, lw_orig, 3)[:, ::4, ::4, :]
        >> 2
    ).astype(np.uint8)
    air = np.ascontiguousarray(
        np.frombuffer(light, dtype=np.uint8, offset=air_start, count=lf * ah_orig * aw_orig * 4)
        .reshape(lf, ah_orig, aw_orig, 4)[:, ::3, ::3, :]
        >> 2
    ).astype(np.uint8)
    lh, lw = fld.shape[1], fld.shape[2]
    ah, aw = air.shape[1], air.shape[2]

    # ── Compact Optical Flow & Micro-Ribbons ───────────────────────────────────
    _, ff, native_w, native_h, gw_orig, gh_orig = struct.unpack("<IIIIII", fine[:24])
    assert ff == frames, f"{key}: fine frame count mismatch {ff} vs {frames}"
    foffs = np.frombuffer(fine, dtype="<u4", count=ff + 1, offset=24)
    f_start = 24 + (ff + 1) * 4
    p_start = f_start + ff * gw_orig * gh_orig * 2
    flow = np.ascontiguousarray(
        np.frombuffer(fine, dtype=np.uint8, offset=f_start, count=ff * gw_orig * gh_orig * 2)
        .reshape(ff, gh_orig, gw_orig, 2)[:, ::2, ::2, :]
    )
    gh, gw = flow.shape[1], flow.shape[2]

    rib = np.frombuffer(fine, dtype=np.uint8, offset=p_start)
    fine_counts = np.zeros(frames, dtype="<u2")
    kept_ribs: list[bytes] = []
    for fi in range(frames):
        n = int(foffs[fi + 1] - foffs[fi])
        if n <= 0:
            continue
        blk = rib[foffs[fi] * 8 : foffs[fi + 1] * 8].reshape(8, n)
        k = min(n, 64)
        if n > k:
            pk = blk[4:7, :].max(axis=0)
            top_i = np.sort(np.argpartition(-pk, k - 1)[:k])
            cblk = blk[:, top_i].copy()
        else:
            cblk = blk.copy()
        cblk[4:7, :] &= 0xFC
        fine_counts[fi] = cblk.shape[1]
        kept_ribs.append(cblk.tobytes())
    num_ribbons = int(fine_counts.sum())

    # ── Compact Quadratic Filament Curves ──────────────────────────────────────
    _, cf = struct.unpack("<II", curves[:8])
    assert cf == frames, f"{key}: curves frame count mismatch {cf} vs {frames}"
    coffs = np.frombuffer(curves, dtype="<u4", count=frames + 1, offset=16)
    c_start = 20 + frames * 4
    c_arr = np.frombuffer(curves, dtype=np.uint8, offset=c_start).reshape(-1, 16)
    stroke_counts = np.zeros(frames, dtype="<u2")
    c_keep: list[np.ndarray] = []
    for fi in range(frames):
        s0, s1 = int(coffs[fi]), int(coffs[fi + 1])
        n = s1 - s0
        if n <= 0:
            continue
        sub = c_arr[s0:s1]
        k = min(n, 85)
        if n > k:
            pk = sub[:, 12:15].max(axis=1)
            top_i = np.sort(np.argpartition(-pk, k - 1)[:k])
            csub = sub[top_i].copy()
        else:
            csub = sub.copy()
        csub[:, 12:15] &= 0xFC
        stroke_counts[fi] = len(csub)
        c_keep.append(csub)
    if c_keep:
        c_cat = np.concatenate(c_keep, axis=0)
        strokes_soa = np.ascontiguousarray(c_cat.T).tobytes()
        num_strokes = len(c_cat)
    else:
        strokes_soa = b""
        num_strokes = 0

    # ── Pruned Branches JSON (strictly ascending by start timestamp [0]) ───────
    if len(branches) > 900:
        b_scores = np.array(
            [(b[1] - b[0]) + len(b[3]) * 40.0 for b in branches],
            dtype=np.float32,
        )
        top_b = np.sort(np.argpartition(-b_scores, 899)[:900])
        branches = [branches[int(i)] for i in top_b]
    branches.sort(key=lambda b: b[0])
    br_bytes = json.dumps(branches, separators=(",", ":")).encode("utf-8")

    # ── Assemble 4-byte Aligned HPK1 Buffer ────────────────────────────────────
    out = bytearray()
    out.extend(
        struct.pack(
            "<16I",
            MAGIC_HPK1,
            frames,
            sw,
            sh,
            num_segs,
            num_pts,
            lw,
            lh,
            aw,
            ah,
            native_w,
            native_h,
            gw,
            gh,
            num_ribbons,
            num_strokes,
        )
    )
    out.extend(times.tobytes())
    pad4(out)
    out.extend(seg_start_arr.astype("<u2").tobytes())
    pad4(out)
    out.extend(seg_len_arr.astype("<u2").tobytes())
    pad4(out)
    out.extend(dxs.astype("<i2").tobytes())
    pad4(out)
    out.extend(dys.astype("<i2").tobytes())
    pad4(out)
    out.extend(vx8.astype(np.int8).tobytes())
    pad4(out)
    out.extend(vy8.astype(np.int8).tobytes())
    pad4(out)
    out.extend(np.ascontiguousarray(cols6).tobytes())
    pad4(out)
    out.extend(fld.tobytes())
    pad4(out)
    out.extend(air.tobytes())
    pad4(out)
    out.extend(fine_counts.tobytes())
    pad4(out)
    out.extend(flow.tobytes())
    pad4(out)
    out.extend(b"".join(kept_ribs))
    pad4(out)
    out.extend(stroke_counts.tobytes())
    pad4(out)
    out.extend(strokes_soa)
    pad4(out)
    out.extend(struct.pack("<I", len(br_bytes)))
    out.extend(br_bytes)

    gz_data = gzip.compress(bytes(out), compresslevel=9)
    out_path = OUT_DIR / f"{key}.pack.gz"
    out_path.write_bytes(gz_data)

    orig_bytes = sum(
        (SRC_DIR / f"{key}{sfx}").stat().st_size
        for sfx in (".hnb.gz", ".light.gz", ".detail.gz", ".branches.gz", ".curves.gz")
    )
    dt = time.perf_counter() - t0
    print(
        f"{key:13s} | {orig_bytes / 1e6:5.2f} MB -> {len(gz_data) / 1e6:4.2f} MB "
        f"(raw={len(out) / 1e6:5.2f} MB, segs={num_segs}, pts={num_pts}, "
        f"ribs={num_ribbons}, strk={num_strokes}, br={len(branches)}) in {dt:.1f}s"
    )
    return orig_bytes, len(gz_data)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    orig_total = 0
    new_total = 0
    for key in ACTS:
        o, n = pack_act(key)
        orig_total += o
        new_total += n
    print(f"TOTAL HANABI: {orig_total / 1e6:.2f} MB -> {new_total / 1e6:.2f} MB ({100.0 * new_total / orig_total:.1f}%)")


if __name__ == "__main__":
    main()
