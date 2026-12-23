#!/usr/bin/env python3
"""
Circular 8-Bit Pixel-Reveal Video Generator.

Starts with a black frame containing a single tiny central pixel/dot,
smoothly expands a circular mask outward to reveal crisp mosaic blocks,
and continues playing the entire video in pixel-art style with synced audio.
"""

from __future__ import annotations

import argparse
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import cv2
import numpy as np


def ease_out_cubic(t: float) -> float:
    """Smooth deceleration curve in [0, 1]."""
    t = max(0.0, min(1.0, t))
    return 1.0 - ((1.0 - t) ** 3)


def compute_target_dimensions(
    src_w: int,
    src_h: int,
    out_width: int | None,
    out_height: int | None,
) -> tuple[int, int]:
    """
    Compute output canvas dimensions while preserving aspect ratio.
    If both dimensions are provided, fits inside them without distortion.
    """
    if out_width is None and out_height is None:
        return src_w, src_h
    if out_width is not None and out_height is None:
        scale = out_width / src_w
        return out_width, max(2, int(round(src_h * scale)))
    if out_height is not None and out_width is None:
        scale = out_height / src_h
        return max(2, int(round(src_w * scale))), out_height

    assert out_width is not None and out_height is not None
    scale = min(out_width / src_w, out_height / src_h)
    return max(2, int(round(src_w * scale))), max(2, int(round(src_h * scale)))


def resize_preserve_aspect(frame: np.ndarray, target_w: int, target_h: int) -> np.ndarray:
    """Resize frame to (target_w, target_h) without stretching or cropping."""
    h, w = frame.shape[:2]
    if (w, h) == (target_w, target_h):
        return frame
    interp = cv2.INTER_AREA if (target_w * target_h) < (w * h) else cv2.INTER_LINEAR
    return cv2.resize(frame, (target_w, target_h), interpolation=interp)


def pixelate_mosaic(frame: np.ndarray, pixel_size: int) -> np.ndarray:
    """
    Convert a BGR frame into crisp square mosaic blocks (no blur).
    Preserves original colors and proportions.
    """
    pixel_size = max(1, int(pixel_size))
    h, w = frame.shape[:2]
    grid_w = max(1, w // pixel_size)
    grid_h = max(1, h // pixel_size)

    # Area averaging prevents color aliasing/sparkle, then nearest-neighbor keeps hard squares.
    small = cv2.resize(frame, (grid_w, grid_h), interpolation=cv2.INTER_AREA)
    return cv2.resize(small, (w, h), interpolation=cv2.INTER_NEAREST)


def build_circular_mask(
    height: int,
    width: int,
    radius: float,
    feather: float = 1.25,
) -> np.ndarray:
    """
    Build a float32 [H, W, 1] circular reveal mask centered on the frame.
    Uses subtle sub-pixel edge feathering to prevent jagged staircase flicker.
    """
    cy = (height - 1) / 2.0
    cx = (width - 1) / 2.0
    y_idx, x_idx = np.ogrid[:height, :width]
    dist = np.sqrt((x_idx - cx) ** 2 + (y_idx - cy) ** 2)

    if feather <= 0.0:
        mask = (dist <= radius).astype(np.float32)
    else:
        mask = np.clip((radius - dist + feather * 0.5) / feather, 0.0, 1.0).astype(np.float32)

    return mask[:, :, np.newaxis]


def mux_audio_and_encode(
    silent_video_path: Path,
    input_video_path: Path,
    output_video_path: Path,
    fps: float,
) -> bool:
    """
    Mux original audio from input_video_path with silent_video_path and
    re-encode video to H.264 (yuv420p) for broad compatibility.
    """
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        print("Warning: FFmpeg not found in PATH. Exporting silent OpenCV MP4.", file=sys.stderr)
        shutil.copyfile(silent_video_path, output_video_path)
        return False

    cmd = [
        ffmpeg_bin,
        "-y",
        "-r", f"{fps:.6f}",
        "-i", str(silent_video_path),
        "-i", str(input_video_path),
        "-map", "0:v:0",
        "-map", "1:a:0?",
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-crf", "18",
        "-preset", "medium",
        "-c:a", "aac",
        "-b:a", "192k",
        "-shortest",
        str(output_video_path),
    ]

    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        print("Warning: FFmpeg muxing failed; falling back to video-only re-encode.", file=sys.stderr)
        fallback_cmd = [
            ffmpeg_bin,
            "-y",
            "-i", str(silent_video_path),
            "-c:v", "libx264",
            "-pix_fmt", "yuv420p",
            "-crf", "18",
            "-preset", "medium",
            str(output_video_path),
        ]
        fallback = subprocess.run(fallback_cmd, capture_output=True, text=True)
        if fallback.returncode != 0:
            shutil.copyfile(silent_video_path, output_video_path)
            return False
    return True


def generate_pixel_reveal(
    input_path: Path,
    output_path: Path | None = None,
    pixel_size: int = 12,
    reveal_duration: float = 3.0,
    fps: float | None = None,
    out_width: int | None = None,
    out_height: int | None = None,
) -> Path:
    if not input_path.exists():
        raise FileNotFoundError(f"Input video not found: {input_path}")

    if output_path is None:
        output_path = input_path.with_name(f"{input_path.stem}_pixel_reveal.mp4")
    output_path.parent.mkdir(parents=True, exist_ok=True)

    cap = cv2.VideoCapture(str(input_path))
    if not cap.isOpened():
        raise RuntimeError(f"Failed to open input video: {input_path}")

    src_w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    src_h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    src_fps = cap.get(cv2.CAP_PROP_FPS)
    if not src_fps or math.isnan(src_fps) or src_fps <= 0:
        src_fps = 30.0

    target_fps = float(fps) if (fps is not None and fps > 0) else float(src_fps)
    target_w, target_h = compute_target_dimensions(src_w, src_h, out_width, out_height)

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    reveal_frames = max(1, int(round(reveal_duration * target_fps))) if reveal_duration > 0 else 0

    # Radius spans from a single central dot up to the farthest corner.
    min_radius = max(1.0, pixel_size * 0.45)
    max_radius = math.hypot(target_w / 2.0, target_h / 2.0) + max(pixel_size, 4.0)

    # Precompute static circular masks for the reveal phase so expansion has zero flicker.
    reveal_masks: list[np.ndarray] = []
    for i in range(reveal_frames):
        t = i / max(1, reveal_frames - 1) if reveal_frames > 1 else 1.0
        eased = ease_out_cubic(t)
        radius = min_radius + (max_radius - min_radius) * eased
        reveal_masks.append(build_circular_mask(target_h, target_w, radius))

    with tempfile.TemporaryDirectory() as tmp_dir:
        temp_silent = Path(tmp_dir) / "silent_reveal.mp4"
        fourcc = cv2.VideoWriter_fourcc(*"mp4v")
        writer = cv2.VideoWriter(str(temp_silent), fourcc, target_fps, (target_w, target_h))
        if not writer.isOpened():
            cap.release()
            raise RuntimeError("Failed to initialize OpenCV VideoWriter.")

        frame_idx = 0
        # Frame pacing accumulator for optional FPS resampling without distortion.
        src_step = src_fps / target_fps
        next_src_frame = 0.0
        current_src_idx = -1
        last_frame: np.ndarray | None = None

        while True:
            ret, frame = cap.read()
            if not ret:
                break
            current_src_idx += 1

            while next_src_frame <= current_src_idx + 1e-6:
                fitted = resize_preserve_aspect(frame, target_w, target_h)
                mosaic = pixelate_mosaic(fitted, pixel_size)

                if frame_idx < reveal_frames:
                    mask = reveal_masks[frame_idx]
                    output_frame = np.clip(mosaic.astype(np.float32) * mask, 0, 255).astype(np.uint8)
                else:
                    output_frame = mosaic

                writer.write(output_frame)
                last_frame = output_frame
                frame_idx += 1
                next_src_frame += src_step

        cap.release()
        writer.release()

        if last_frame is None:
            raise RuntimeError("No frames were read from the input video.")

        if total_frames > 0:
            print(f"Processed {frame_idx} output frames (source estimate: {total_frames}).")
        else:
            print(f"Processed {frame_idx} output frames.")

        mux_audio_and_encode(temp_silent, input_path, output_path, target_fps)

    return output_path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Generate a circular 8-bit pixel-reveal video animation."
    )
    parser.add_argument("input_video", type=Path, help="Path to the input video file.")
    parser.add_argument(
        "-o", "--output",
        type=Path,
        default=None,
        help="Output MP4 path (default: <input>_pixel_reveal.mp4).",
    )
    parser.add_argument(
        "--pixel-size",
        type=int,
        default=12,
        help="Mosaic block size in pixels (default: 12).",
    )
    parser.add_argument(
        "--reveal-duration",
        type=float,
        default=3.0,
        help="Duration of the circular reveal in seconds (default: 3.0).",
    )
    parser.add_argument(
        "--fps",
        type=float,
        default=None,
        help="Output frame rate (default: match input video FPS).",
    )
    parser.add_argument(
        "--width",
        type=int,
        default=None,
        help="Optional max output width in pixels (aspect ratio preserved).",
    )
    parser.add_argument(
        "--height",
        type=int,
        default=None,
        help="Optional max output height in pixels (aspect ratio preserved).",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    out_file = generate_pixel_reveal(
        input_path=args.input_video,
        output_path=args.output,
        pixel_size=args.pixel_size,
        reveal_duration=args.reveal_duration,
        fps=args.fps,
        out_width=args.width,
        out_height=args.height,
    )
    print(f"Saved pixel-reveal video to: {out_file}")