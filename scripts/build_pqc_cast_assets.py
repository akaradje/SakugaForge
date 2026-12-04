#!/usr/bin/env python3
"""
SakugaForge v9.9 : Bespoke Cast Chroma-Key Matte + Companion Set Builder
1. Keys pure #00FF00 green screen into crystal-clear RGBA transparent anime sprites
   with edge spill suppression (zero green halo!).
2. Emits a landmark calibration grid to scratch/ so eye/mouth/neck coordinates are
   measured with pixel precision before building Live2D v7 Cutout Rigs.
3. Installs quantum_lab_16x9.jpg and crafts 2 cohesive painted-brushwork companion
   sets (data_vault_16x9.jpg & lattice_matrix_16x9.jpg).
"""

import os
import math
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRATCH = r"C:\Users\muean\.gemini\antigravity\brain\d04c0dfb-2e3a-41aa-aa07-76f799752ea9\scratch"
BRAIN = r"C:\Users\muean\.gemini\antigravity\brain\d04c0dfb-2e3a-41aa-aa07-76f799752ea9"

SPRITES_OUT = os.path.join(ROOT, "public", "cinema", "knowledge-pqc", "sprites")
SETS_OUT = os.path.join(ROOT, "public", "cinema", "knowledge-pqc", "sets")
os.makedirs(SPRITES_OUT, exist_ok=True)
os.makedirs(SETS_OUT, exist_ok=True)
os.makedirs(SCRATCH, exist_ok=True)


def chroma_key_green(src_path: str, dst_path: str, target_size=(768, 1152)):
    """High-precision HSV + green-dominance chroma key with edge despill."""
    img = Image.open(src_path).convert("RGB")
    img = img.resize(target_size, Image.Resampling.LANCZOS)
    arr = np.array(img, dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    max_rb = np.maximum(r, b)
    green_excess = g - max_rb

    # Smooth alpha transition in green-dominant zone (bg is ~0,255,0 -> excess ~240)
    # Keep dark anime outlines (low g) completely opaque even if slightly green-tinted from JPEG
    is_bright_green = (g > 110) & (green_excess > 34)
    # Soft matte ramp from green_excess 26..78
    matte = np.clip((green_excess - 26.0) / 52.0, 0.0, 1.0)
    matte = np.where(g < 95, 0.0, matte)
    alpha = (1.0 - matte)

    # Slightly tighten hard background pixels so JPEG ringing vanishes
    alpha = np.where(alpha < 0.06, 0.0, alpha)
    alpha = np.where(alpha > 0.96, 1.0, alpha)

    # Green spill suppression on semi-transparent / border pixels: clamp G <= max(R, B)
    edge_zone = (alpha > 0.0) & (green_excess > 6.0)
    g_despilled = np.where(edge_zone, np.minimum(g, max_rb + 4.0), g)

    # Slight inward 0.6px erosion on alpha to remove any residual 1px green fringe
    a_img = Image.fromarray(np.clip(alpha * 255.0, 0, 255).astype(np.uint8), mode="L")
    a_min = a_img.filter(ImageFilter.MinFilter(3))
    a_blend = np.array(a_img, dtype=np.float32) * 0.55 + np.array(a_min, dtype=np.float32) * 0.45
    a_blend = np.where(a_blend < 18, 0, a_blend)
    a_blend = np.where(a_blend > 242, 255, a_blend)

    rgba = np.stack([r, g_despilled, b, a_blend], axis=-1)
    out = Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), mode="RGBA")
    out.save(dst_path, "PNG")
    print(f"Keyed sprite saved: {dst_path} ({out.size})")
    return out


def save_calibration_grid(rgba_img: Image.Image, out_path: str):
    """Save sprite over dark checkerboard with normalized 0.05 coordinate grid for exact landmarks."""
    w, h = rgba_img.size
    bg = Image.new("RGBA", (w, h), (26, 30, 38, 255))
    comp = Image.alpha_composite(bg, rgba_img)
    draw = ImageDraw.Draw(comp)
    for i in range(1, 20):
        x = int(w * i * 0.05)
        y = int(h * i * 0.05)
        col = (255, 190, 60, 190) if i % 2 == 0 else (120, 150, 200, 110)
        draw.line([(x, 0), (x, h)], fill=col, width=1)
        draw.line([(0, y), (w, y)], fill=col, width=1)
        if i % 2 == 0:
            draw.text((x + 3, 4), f"{i*0.05:.2f}", fill=(255, 220, 120, 255))
            draw.text((4, y + 3), f"{i*0.05:.2f}", fill=(255, 220, 120, 255))
    comp.convert("RGB").save(out_path, "JPEG", quality=88)


def build_companion_sets(quantum_src: str):
    """Install primary quantum_lab_16x9.jpg + build 2 distinct high-craft companion 16:9 plates."""
    base = Image.open(quantum_src).convert("RGB").resize((1920, 1080), Image.Resampling.LANCZOS)
    lab_dst = os.path.join(SETS_OUT, "quantum_lab_16x9.jpg")
    base.save(lab_dst, "JPEG", quality=92)
    print(f"Saved set: {lab_dst}")

    # Set 2: Underground Crimson Data Vault ("Harvest Now, Decrypt Later" warehouse atmosphere)
    # Dramatic tighter architectural zoom on central glowing chamber + deep crimson-obsidian grade + translucent vault lock cubes
    vault = base.crop((240, 40, 1680, 850)).resize((1920, 1080), Image.Resampling.LANCZOS)
    v_arr = np.array(vault, dtype=np.float32)
    # Shift cyan-blue highlights toward moody obsidian-crimson & cold steel
    v_r = np.clip(v_arr[:, :, 0] * 1.18 + 8, 0, 255)
    v_g = np.clip(v_arr[:, :, 1] * 0.68, 0, 255)
    v_b = np.clip(v_arr[:, :, 2] * 0.86 + 6, 0, 255)
    vault = Image.fromarray(np.stack([v_r, v_g, v_b], axis=-1).astype(np.uint8)).convert("RGBA")

    overlay = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    # Subtle glowing holographic vault lock boxes on left & right walls
    for side in (-1, 1):
        for row in range(3):
            for col in range(3):
                bx = 160 + col * 145 if side == -1 else 1330 + col * 145
                by = 160 + row * 190
                bw, bh = 112, 126
                od.rounded_rectangle([bx, by, bx + bw, by + bh], radius=10, fill=(14, 18, 32, 96), outline=(239, 68, 68, 125), width=2)
                # Minimal geometric lock glyph inside vault cube
                cx, cy = bx + bw // 2, by + bh // 2 + 6
                od.arc([cx - 14, cy - 28, cx + 14, cy], start=180, end=360, fill=(252, 165, 165, 130), width=3)
                od.rounded_rectangle([cx - 18, cy - 12, cx + 18, cy + 16], radius=4, outline=(252, 165, 165, 130), width=2)
    # Volumetric crimson ceiling light shafts
    for x0 in (420, 960, 1500):
        od.polygon([(x0 - 40, 0), (x0 + 40, 0), (x0 + 220, 1080), (x0 - 220, 1080)], fill=(220, 38, 38, 22))
    overlay = overlay.filter(ImageFilter.GaussianBlur(radius=1.5))
    vault_final = Image.alpha_composite(vault, overlay).convert("RGB")
    vault_final = ImageEnhance.Contrast(vault_final).enhance(1.12)
    vault_dst = os.path.join(SETS_OUT, "data_vault_16x9.jpg")
    vault_final.save(vault_dst, "JPEG", quality=92)
    print(f"Saved set: {vault_dst}")

    # Set 3: Golden Dawn Lattice Shield Matrix (Act 3 hope & multi-dimensional Lattice Vault)
    # Mirror + warmer Shinkai golden-teal sunrise grade + glowing 3D isometric lattice mesh across upper sky
    dawn = base.transpose(Image.Transpose.FLIP_LEFT_RIGHT).crop((110, 0, 1810, 956)).resize((1920, 1080), Image.Resampling.LANCZOS)
    d_arr = np.array(dawn, dtype=np.float32)
    yy = np.linspace(0.0, 1.0, 1080)[:, None]
    # Warm golden horizon glow transitioning from deep indigo zenith
    gold_band = np.exp(-((yy - 0.52) ** 2) / 0.08)
    d_r = np.clip(d_arr[:, :, 0] * 1.15 + gold_band * 62.0, 0, 255)
    d_g = np.clip(d_arr[:, :, 1] * 1.08 + gold_band * 36.0, 0, 255)
    d_b = np.clip(d_arr[:, :, 2] * 0.94 + (1.0 - yy) * 16.0, 0, 255)
    dawn_rgba = Image.fromarray(np.stack([d_r, d_g, d_b], axis=-1).astype(np.uint8)).convert("RGBA")

    lat = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
    ld = ImageDraw.Draw(lat)
    # Subtle glowing multi-dimensional geometric Lattice crystal grid in upper skyline
    step = 120
    for gx in range(-120, 2040, step):
        ld.line([(gx, 60), (gx + 320, 620)], fill=(251, 191, 36, 46), width=2)
        ld.line([(gx + 320, 60), (gx, 620)], fill=(56, 189, 248, 42), width=2)
    for gy in range(100, 620, 95):
        ld.line([(0, gy), (1920, gy)], fill=(251, 191, 36, 32), width=1)
        for gx in range(80, 1880, 160):
            r_dot = 5
            ld.ellipse([gx - r_dot, gy - r_dot, gx + r_dot, gy + r_dot], fill=(254, 240, 138, 125))
    lat = lat.filter(ImageFilter.GaussianBlur(radius=1.0))
    dawn_final = Image.alpha_composite(dawn_rgba, lat).convert("RGB")
    dawn_final = ImageEnhance.Contrast(dawn_final).enhance(1.06)
    dawn_dst = os.path.join(SETS_OUT, "lattice_matrix_16x9.jpg")
    dawn_final.save(dawn_dst, "JPEG", quality=92)
    print(f"Saved set: {dawn_dst}")


if __name__ == "__main__":
    khao_img = chroma_key_green(
        os.path.join(BRAIN, "khao_curious_1796368478427.jpg"),
        os.path.join(SPRITES_OUT, "khao_curious.png"),
    )
    save_calibration_grid(khao_img, os.path.join(SCRATCH, "grid_khao.jpg"))

    cipher_img = chroma_key_green(
        os.path.join(BRAIN, "cipher_smug_1796368467847.jpg"),
        os.path.join(SPRITES_OUT, "cipher_smug.png"),
    )
    save_calibration_grid(cipher_img, os.path.join(SCRATCH, "grid_cipher.jpg"))

    build_companion_sets(os.path.join(BRAIN, "quantum_lab_16x9_1796368463011.jpg"))
