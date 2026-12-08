#!/usr/bin/env python3
"""Compress the three background MP3 tracks to 64kbps stereo MP3 without metadata."""

from __future__ import annotations

import subprocess
from pathlib import Path

import imageio_ffmpeg

APP_DIR = Path(r"D:\antigravity\lake-fireworks-3d-card\app")
SRC_ASSETS = Path(
    r"D:\antigravity\lake-fireworks-3d-card\src-projects\hanabi\湖上花火大会\dist\assets"
)
DST_ASSETS = APP_DIR / "dist" / "assets"
TRACKS = ["hedwigs-theme.mp3", "another-day-of-sun.mp3", "first-love.mp3"]


def main() -> None:
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    DST_ASSETS.mkdir(parents=True, exist_ok=True)
    orig_sum = 0
    new_sum = 0
    for name in TRACKS:
        src = SRC_ASSETS / name
        dst = DST_ASSETS / name
        tmp = DST_ASSETS / (name + ".tmp.mp3")
        orig_sz = src.stat().st_size
        orig_sum += orig_sz

        cmd = [
            ffmpeg,
            "-y",
            "-i",
            str(src),
            "-vn",
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "64k",
            "-ac",
            "2",
            "-ar",
            "44100",
            "-map_metadata",
            "-1",
            str(tmp),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if res.returncode != 0 or not tmp.is_file() or tmp.stat().st_size < 10000:
            raise RuntimeError(f"ffmpeg failed on {name}: {res.stderr}")
        tmp.replace(dst)
        new_sz = dst.stat().st_size
        new_sum += new_sz
        print(f"{name:24s} | {orig_sz / 1e6:5.2f} MB -> {new_sz / 1e6:5.2f} MB")
    print(f"TOTAL AUDIO: {orig_sum / 1e6:.2f} MB -> {new_sum / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
