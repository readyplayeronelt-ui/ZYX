"""Prepare the original Another Day of Sun recording for the web, without cutting the song."""
import argparse
import shutil
import subprocess
from pathlib import Path


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("song", type=Path, help="Original Another Day of Sun audio file")
    args = parser.parse_args()
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        import imageio_ffmpeg
        ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    output = Path(__file__).resolve().parents[1] / "dist/assets/another-day-of-sun.mp3"
    temp = output.with_suffix(".part.mp3")
    subprocess.run([ffmpeg, "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
                    "-i", str(args.song), "-map", "0:a:0", "-vn", "-map_metadata", "-1",
                    "-metadata", "title=Another Day of Sun", "-metadata", "artist=La La Land Cast",
                    "-c:a", "libmp3lame", "-q:a", "2", "-ar", "44100", str(temp)], check=True)
    temp.replace(output)

