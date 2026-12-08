"""Measure the light that reaches open sky, away from the brightest firework strokes."""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SCORE = ROOT / "dist/assets/hanabi/score.json"


def measure(clip, folder):
    frames = json.loads((ROOT / "analysis" / (clip["key"] + "-frames.json")).read_text("utf-8"))
    camera = cv2.VideoCapture(str(folder / clip["file"]))
    levels = []
    for frame in frames:
        ok, image = camera.read()
        if not ok:
            raise ValueError("Missing camera frame " + str(frame["time"]))
        sky = image[:round(image.shape[0] * clip["shore"])]
        sky = cv2.medianBlur(cv2.resize(sky, (120, 76), interpolation=cv2.INTER_AREA), 5)[:, :, ::-1]
        strips = []
        for top, bottom in ((14, 42), (44, 69)):
            for x in (3, 40, 77):
                patch = sky[top:bottom, x:x + 40].reshape(-1, 3)
                brightness = patch.max(axis=1)
                floor, cap = np.percentile(brightness, (20, 72))
                strips.append(patch[(brightness >= floor) & (brightness <= cap)].mean(axis=0))
        levels.append(strips)
    camera.release()
    readings = np.asarray(levels).reshape(-1, 2, 3, 3)
    baseline = np.percentile(readings, 8, axis=0)
    scattered = np.maximum(0, readings - .80 * baseline)
    # Filaments are measured separately in HNB4. These six low-frequency probes can
    # brighten dusk and tint it, but cannot paint a luminous disk around a burst.
    peak = scattered.max(axis=-1, keepdims=True)
    light = (scattered / np.maximum(peak, .001)) ** .84 * (1 - np.exp(-peak / 40))
    active = np.asarray([min(1, f["stars"] / 42) for f in frames])
    light *= active[:, None, None, None]
    times = np.asarray([f["time"] for f in frames])
    return times, smooth_response(light), {
        "cameraFrames": len(frames), "backgroundLowHighRGB": np.round(
            np.percentile(readings.mean(axis=(1, 2)), [10, 90], axis=0), 1).tolist()}


def smooth_response(track):
    history = np.zeros_like(track[0])
    result = np.empty_like(track)
    for i, signal in enumerate(track):
        history += (signal - history) * np.where(signal > history, .50, .17)
        result[i] = history
    return result


def compose_finale(sources):
    score = json.loads((ROOT / "analysis/终章动作谱.json").read_text("utf-8"))
    times = np.arange(score["frames"]) / score["fps"]
    radiance = np.zeros((len(times), 2, 3, 3))
    probes = np.asarray([1 / 6, .5, 5 / 6])
    for event in score["placements"]:
        source, begin, end, cx, _, _, _ = score["motifs"][event["motif"]]
        stamps, track = sources[source]
        elapsed = times - event["start"]
        mask = (elapsed >= 0) & (elapsed <= end - begin)
        local = elapsed[mask]
        indices = np.clip(np.searchsorted(stamps, begin + local), 0, len(stamps) - 1)
        color = track[indices, :, min(2, int(cx * 3)), :]
        proximity = .26 + .74 * np.exp(-((probes - event["x"]) / (.26 + event["r"])) ** 2)
        weight = np.clip(local / .19, 0, 1) * np.clip((end - begin - local) / .48, 0, 1)
        weight *= event["exposure"] * (event["r"] / .28) ** 1.6
        radiance[mask] += color[:, :, None, :] * proximity[None, None, :, None] * weight[:, None, None, None]
    peak = radiance.max(axis=-1, keepdims=True)
    return smooth_response(radiance / np.maximum(peak, .001) * (1 - np.exp(-1.40 * peak)))


def shoreline(clip, folder):
    camera = cv2.VideoCapture(str(folder / clip["file"]))
    layers = []
    for t in (6.5, 7.1, 7.7, 8.0, 8.4, 9.0, 12.1):
        camera.set(cv2.CAP_PROP_POS_MSEC, 1000 * t)
        ok, image = camera.read()
        if not ok:
            raise ValueError("Missing shoreline sample")
        h = image.shape[0]
        strip = cv2.resize(image[round(.825*h):round(.893*h)], (512, 48), interpolation=cv2.INTER_AREA)
        strength = strip.max(axis=2).astype("f4")
        strength -= np.median(strength[:6], axis=0)
        layers.append(strength)
    camera.release()
    band = np.maximum(0, np.median(layers, axis=0))
    ys = np.arange(band.shape[0])[:, None]
    mask = (band > np.maximum(12, band.max(axis=0) * .30)) & (ys > 5)
    rise = np.where(mask, (47 - ys) / 47, 0).max(axis=0)
    intensity = np.percentile(band, 80, axis=0) / 120
    outline = np.rint(np.stack([rise, np.clip(intensity, 0, 1)], axis=1)*255).astype("u1").reshape(-1)
    u, v = np.meshgrid(np.arange(512, dtype="f4"), np.linspace(0, 1, 24, dtype="f4"))
    coords = (1 - rise[None, :] + v * rise[None, :]) * 47
    surface = cv2.remap(band, u, coords.astype("f4"), cv2.INTER_LINEAR)
    surface = np.clip(surface / np.maximum(60, np.percentile(surface, 96)), 0, 1)
    return outline.tolist(), np.rint(surface*255).astype("u1").reshape(-1).tolist()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("videos", type=Path)
    folder = parser.parse_args().videos
    cv2.setNumThreads(2)
    sources, results, audit = {}, {}, {}
    for clip in json.loads(SCORE.read_text("utf-8"))["clips"]:
        key = clip["key"]
        times, track, audit[key] = measure(clip, folder)
        sources[key] = times, track
        results[key] = track
    results["finale"] = compose_finale(sources)
    packed = {name: np.rint(values.reshape(-1) * 255).clip(0, 255).astype("u1").tolist()
              for name, values in results.items()}
    packed["shoreline"], packed["bankTexture"] = shoreline(json.loads(SCORE.read_text("utf-8"))["clips"][0], folder)
    (ROOT / "src/ambient.json").write_text(json.dumps(packed, separators=(",", ":")), "utf-8")
    (ROOT / "analysis/ambient-measurements.json").write_text(json.dumps(audit, indent=2), "utf-8")
    print(audit)


if __name__ == "__main__":
    main()

