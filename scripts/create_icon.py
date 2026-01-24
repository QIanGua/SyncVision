#!/usr/bin/env python3
"""
Create macOS .icns icon file for Sony Backup app.
Generates a professional camera icon in all required sizes.
"""

from PIL import Image, ImageDraw
import os
import subprocess
import tempfile


def create_camera_icon(size: int, color: str = "#FF6B35") -> Image.Image:
    """Create a camera icon at the specified size."""
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)

    # Scale factor
    s = size / 64

    # Shadow/base layer (slightly offset)

    # Camera body - rounded rectangle
    body_coords = [int(6 * s), int(14 * s), int(58 * s), int(50 * s)]
    draw.rounded_rectangle(body_coords, radius=int(6 * s), fill=color)

    # Lens outer ring (white)
    lens_center = (int(32 * s), int(32 * s))
    lens_outer = int(14 * s)
    lens_inner = int(10 * s)
    lens_core = int(6 * s)

    draw.ellipse(
        [
            lens_center[0] - lens_outer,
            lens_center[1] - lens_outer,
            lens_center[0] + lens_outer,
            lens_center[1] + lens_outer,
        ],
        fill="#FFFFFF",
    )

    # Lens middle ring
    draw.ellipse(
        [
            lens_center[0] - lens_inner,
            lens_center[1] - lens_inner,
            lens_center[0] + lens_inner,
            lens_center[1] + lens_inner,
        ],
        fill="#333333",
    )

    # Lens core (gradient effect - simplified)
    draw.ellipse(
        [
            lens_center[0] - lens_core,
            lens_center[1] - lens_core,
            lens_center[0] + lens_core,
            lens_center[1] + lens_core,
        ],
        fill="#1a1a1a",
    )

    # Lens highlight
    highlight_offset = int(2 * s)
    draw.ellipse(
        [
            lens_center[0] - lens_core + highlight_offset,
            lens_center[1] - lens_core + highlight_offset,
            lens_center[0] - highlight_offset,
            lens_center[1] - highlight_offset,
        ],
        fill="#444444",
    )

    # Flash/viewfinder bump
    bump_coords = [int(10 * s), int(8 * s), int(26 * s), int(16 * s)]
    draw.rounded_rectangle(bump_coords, radius=int(2 * s), fill=color)

    # Shutter button
    button_center = (int(48 * s), int(12 * s))
    button_radius = int(4 * s)
    draw.ellipse(
        [
            button_center[0] - button_radius,
            button_center[1] - button_radius,
            button_center[0] + button_radius,
            button_center[1] + button_radius,
        ],
        fill="#CCCCCC",
    )

    # Recording indicator (red dot)
    rec_center = (int(52 * s), int(44 * s))
    rec_radius = int(3 * s)
    draw.ellipse(
        [
            rec_center[0] - rec_radius,
            rec_center[1] - rec_radius,
            rec_center[0] + rec_radius,
            rec_center[1] + rec_radius,
        ],
        fill="#FF3333",
    )

    return image


def create_iconset(output_dir: str):
    """Create all icon sizes required for macOS .iconset."""
    # Required sizes for macOS
    sizes = [16, 32, 64, 128, 256, 512, 1024]

    iconset_dir = os.path.join(output_dir, "SonyBackup.iconset")
    os.makedirs(iconset_dir, exist_ok=True)

    for size in sizes:
        icon = create_camera_icon(size)

        # Standard resolution
        icon.save(os.path.join(iconset_dir, f"icon_{size}x{size}.png"))

        # Retina resolution (@2x) - use next size up
        if size <= 512:
            icon_2x = create_camera_icon(size * 2)
            icon_2x.save(os.path.join(iconset_dir, f"icon_{size}x{size}@2x.png"))

    return iconset_dir


def create_icns(output_path: str):
    """Create .icns file from iconset."""
    with tempfile.TemporaryDirectory() as tmpdir:
        iconset_dir = create_iconset(tmpdir)

        # Use iconutil to create .icns (macOS only)
        try:
            subprocess.run(
                ["iconutil", "-c", "icns", iconset_dir, "-o", output_path],
                check=True,
                capture_output=True,
            )
            print(f"Created: {output_path}")
            return True
        except subprocess.CalledProcessError as e:
            print(f"iconutil failed: {e.stderr.decode()}")
            return False
        except FileNotFoundError:
            print("iconutil not found (not on macOS?)")
            # Fallback: just save the 1024px version as PNG
            icon = create_camera_icon(1024)
            png_path = output_path.replace(".icns", ".png")
            icon.save(png_path)
            print(f"Created PNG fallback: {png_path}")
            return False


if __name__ == "__main__":
    import sys

    output = sys.argv[1] if len(sys.argv) > 1 else "icon.icns"
    create_icns(output)
