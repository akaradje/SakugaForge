#!/usr/bin/env python3
"""
AutoCartoon v8 — Live2D-Style Articulated Sprite Rig Builder
Decomposes painted anime character PNGs into seamless multi-part rigs:
  - body.png        (torso + shoulders + intact neck stump for gap-free head pivoting)
  - head.png        (cleanly masked head + hair + jawline)
  - mouth_clean.png (Laplace harmonic-inpainted mouth-erase skin patch — 100% seamless!)
  - ponytail.png    (optional back hair layer for secondary follow-through sway, RGB hair-guarded)
  - gesture_arm.png (optional independent expressive arm/hand layer, zero ghost residue)
  - eye_strip.png   (high-res cropped painted anime eye-slash cut-in)
  - rig.json        (pixel-calibrated facial landmarks, 3/4 tilt/facing & median skin colors)
"""

import json
import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPRITES_DIR = os.path.join(ROOT_DIR, 'public', 'cinema', 'office-family', 'sprites')
OUT_ROOT = os.path.join(SPRITES_DIR, 'v7_rig')
TS_MANIFEST_PATH = os.path.join(ROOT_DIR, 'remotion', 'drama', 'v7RigManifest.ts')


def rgb_to_hex(rgb):
    return '#{:02X}{:02X}{:02X}'.format(
        int(np.clip(round(rgb[0]), 0, 255)),
        int(np.clip(round(rgb[1]), 0, 255)),
        int(np.clip(round(rgb[2]), 0, 255)),
    )


def sample_skin_color(arr: np.ndarray, cx_n: float, cy_n: float, rx_n: float, ry_n: float):
    """Sample true median (50th pct) skin tone & cel-shadow tone around (cx_n, cy_n), excluding ink & whites."""
    h, w, _ = arr.shape
    cx, cy = int(cx_n * w), int(cy_n * h)
    rx, ry = max(8, int(rx_n * w)), max(8, int(ry_n * h))
    x0, x1 = max(0, cx - rx), min(w, cx + rx)
    y0, y1 = max(0, cy - ry), min(h, cy + ry)
    patch = arr[y0:y1, x0:x1]
    rgb = patch[:, :, :3].astype(np.float32)
    alpha = patch[:, :, 3]
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    skin_mask = (alpha > 200) & (lum > 118) & (lum < 240) & ((r - b) > 18) & (r > g - 4)
    if np.count_nonzero(skin_mask) < 20:
        skin_mask = (alpha > 200) & (lum > 105) & (lum < 240)
    pts = rgb[skin_mask]
    if len(pts) == 0:
        return (230, 184, 146), (186, 134, 98)
    med = np.percentile(pts, 50, axis=0)
    # Derive realistic cel chin/lid shadow slightly warmer-darker than skin if local patch is flat
    raw_shadow = np.percentile(pts, 18, axis=0)
    synth_shadow = med * np.array([0.82, 0.74, 0.69], dtype=np.float32)
    shadow = np.minimum(raw_shadow, med * 0.90) * 0.55 + synth_shadow * 0.45
    return tuple(med.tolist()), tuple(shadow.tolist())


def polygon_mask(w: int, h: int, pts_norm, feather: float = 1.4) -> np.ndarray:
    m = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(m)
    pts = [(x * w, y * h) for (x, y) in pts_norm]
    d.polygon(pts, fill=255)
    if feather > 0:
        m = m.filter(ImageFilter.GaussianBlur(radius=feather))
    return np.array(m, dtype=np.float32) / 255.0


def ellipse_mask(w: int, h: int, cx_n: float, cy_n: float, rx_n: float, ry_n: float, feather: float = 0.0) -> np.ndarray:
    m = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(m)
    cx, cy = cx_n * w, cy_n * h
    rx, ry = rx_n * w, ry_n * h
    d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
    if feather > 0:
        m = m.filter(ImageFilter.GaussianBlur(radius=feather))
    return np.array(m, dtype=np.float32) / 255.0


def hair_color_guard(arr: np.ndarray) -> np.ndarray:
    """
    Strictly isolate May's dark-brown hair + ink outline while NEVER touching
    her warm mustard cardigan (high R>135 & high R-B>58) or white blouse!
    """
    rgb = arr[:, :, :3].astype(np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    # Reject warm yellow-orange mustard cardigan & cream blouse pixels unconditionally
    is_not_garment = ~((r > 132) & (g > 82) & ((r - b) > 54)) & ~(lum > 185)
    # Dark brown hair: R<138, G<102, low yellow-orange excess, lum < 124
    is_hair = (arr[:, :, 3] > 20) & (lum < 124) & (r < 138) & (g < 102) & ((r - b) < 62) & is_not_garment
    is_hair = ndimage.binary_closing(is_hair, iterations=2)
    # Only fill small interior specular highlight holes inside hair (NEVER large garment regions!)
    filled = ndimage.binary_fill_holes(is_hair)
    holes = filled & (~is_hair)
    labeled_h, num_h = ndimage.label(holes)
    if num_h > 0:
        sizes = ndimage.sum(holes, labeled_h, range(1, num_h + 1))
        for cid, sz in enumerate(sizes, start=1):
            if sz <= 600:
                is_hair |= (labeled_h == cid)
    is_hair &= is_not_garment
    mask_img = Image.fromarray((is_hair.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(radius=1.0))
    return np.array(mask_img, dtype=np.float32) / 255.0


def create_seamless_mouth_clean(arr: np.ndarray, spec: dict) -> Image.Image:
    """
    Generates a full-canvas transparent RGBA PNG (`mouth_clean.png`) containing ONLY
    a Laplace harmonic-inpainted (nabla^2 u = 0) skin patch that erases 100% of the
    resting mouth, smirk corners, white teeth & lip shadow with zero seam or color shift!
    """
    h, w, _ = arr.shape
    if 'mouthErasePoly' in spec:
        raw_mask = polygon_mask(w, h, spec['mouthErasePoly'], feather=0.0) > 0.5
    else:
        me = spec['mouthErase']
        raw_mask = ellipse_mask(w, h, me['cx'], me['cy'], me['rx'], me['ry'], feather=0.0) > 0.5

    # Keep mask strictly inside opaque character face
    fg = arr[:, :, 3] > 200
    mask = raw_mask & fg

    ys, xs = np.where(mask)
    if len(ys) == 0:
        return Image.fromarray(np.zeros((h, w, 4), dtype=np.uint8), mode='RGBA')

    pad = 26
    y0, y1 = max(0, int(ys.min()) - pad), min(h, int(ys.max()) + pad + 1)
    x0, x1 = max(0, int(xs.min()) - pad), min(w, int(xs.max()) + pad + 1)

    roi_rgb = arr[y0:y1, x0:x1, :3].astype(np.float32)
    roi_alpha = arr[y0:y1, x0:x1, 3]
    roi_mask = mask[y0:y1, x0:x1].copy()

    # Pure healthy skin pixels outside erase region — strictly exclude dark ink & anti-aliased ink halos!
    r, g, b = roi_rgb[:, :, 0], roi_rgb[:, :, 1], roi_rgb[:, :, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    dark_ink = (roi_alpha > 100) & (lum < 142)
    near_dark_ink = ndimage.binary_dilation(dark_ink, iterations=2)
    is_clean_skin = (
        (roi_alpha > 200)
        & (lum > 152)
        & (lum < 236)
        & ((r - b) > 22)
        & (~roi_mask)
        & (~near_dark_ink)
    )

    if np.count_nonzero(is_clean_skin) < 30:
        is_clean_skin = (roi_alpha > 200) & (lum > 135) & (lum < 240) & ((r - b) > 15) & (~roi_mask)

    # Nearest clean-skin seed so NO dark jawline/crease/teeth pixel EVER leaks into boundary condition!
    _, nearest_idx = ndimage.distance_transform_edt(~is_clean_skin, return_indices=True)
    clean_bg = roi_rgb[nearest_idx[0], nearest_idx[1]]

    # Solve discrete Laplace equation (nabla^2 u = 0) inside roi_mask using red-black SOR
    u = clean_bg.copy()
    fixed = is_clean_skin
    u[fixed] = roi_rgb[fixed]

    solve_mask = roi_mask | (ndimage.binary_dilation(roi_mask, iterations=1) & (~fixed))
    solve_mask[0, :] = False
    solve_mask[-1, :] = False
    solve_mask[:, 0] = False
    solve_mask[:, -1] = False

    yy, xx = np.indices(solve_mask.shape)
    red_m = solve_mask & (((yy + xx) % 2) == 0)
    black_m = solve_mask & (((yy + xx) % 2) == 1)
    omega = 1.65

    for _ in range(320):
        avg_r = 0.25 * (u[:-2, 1:-1] + u[2:, 1:-1] + u[1:-1, :-2] + u[1:-1, 2:])
        rm = red_m[1:-1, 1:-1]
        u[1:-1, 1:-1][rm] = (1.0 - omega) * u[1:-1, 1:-1][rm] + omega * avg_r[rm]

        avg_b = 0.25 * (u[:-2, 1:-1] + u[2:, 1:-1] + u[1:-1, :-2] + u[1:-1, 2:])
        bm = black_m[1:-1, 1:-1]
        u[1:-1, 1:-1][bm] = (1.0 - omega) * u[1:-1, 1:-1][bm] + omega * avg_b[bm]

    # Softly feathered alpha strictly covering roi_mask (+1px feather outward into clean skin)
    alpha_mask = ndimage.binary_dilation(roi_mask, iterations=1).astype(np.float32)
    alpha_soft = ndimage.gaussian_filter(alpha_mask, sigma=1.35)
    alpha_soft = np.where(roi_mask, 1.0, alpha_soft)
    alpha_soft = np.where(alpha_soft < 0.03, 0.0, alpha_soft)
    alpha_soft *= (roi_alpha > 180).astype(np.float32)

    out_arr = np.zeros((h, w, 4), dtype=np.uint8)
    out_arr[y0:y1, x0:x1, :3] = np.clip(np.round(u), 0, 255).astype(np.uint8)
    out_arr[y0:y1, x0:x1, 3] = np.clip(np.round(alpha_soft * 255.0), 0, 255).astype(np.uint8)
    return Image.fromarray(out_arr, mode='RGBA')


SPECS = {
    'ton_tired': {
        'file': 'ton_tired.png',
        'facing': 'right',
        'mouthStyle': 'deadpan',
        'leftEye': {'cx': 0.530, 'cy': 0.240, 'w': 0.082, 'h': 0.022},
        'rightEye': {'cx': 0.662, 'cy': 0.240, 'w': 0.068, 'h': 0.022},
        'hasGlasses': False,
        'hasPaintedSweat': False,
        'mouth': {'cx': 0.604, 'cy': 0.328, 'w': 0.080, 'h': 0.022, 'baseOpen': False, 'tiltDeg': -1.5},
        'mouthErase': {'cx': 0.604, 'cy': 0.328, 'rx': 0.050, 'ry': 0.016},
        'neckPivot': {'x': 0.545, 'y': 0.382},
        'maxHeadRotDeg': 5.5,
        'eyeStripBox': [0.38, 0.205, 0.76, 0.278],
        'headPoly': [
            (0.28, 0.00), (0.86, 0.00), (0.86, 0.26), (0.76, 0.31),
            (0.695, 0.345), (0.605, 0.384), (0.555, 0.376), (0.485, 0.342),
            (0.435, 0.315), (0.375, 0.295), (0.31, 0.26),
        ],
        'bodyCutPoly': [
            (0.25, 0.00), (0.88, 0.00), (0.88, 0.26), (0.75, 0.315),
            (0.68, 0.335), (0.60, 0.355), (0.50, 0.330), (0.43, 0.305),
            (0.35, 0.28),
        ],
    },
    'ton_shock': {
        'file': 'ton_shock.png',
        'facing': 'right',
        'mouthStyle': 'shock',
        'leftEye': {'cx': 0.534, 'cy': 0.240, 'w': 0.086, 'h': 0.038},
        'rightEye': {'cx': 0.658, 'cy': 0.242, 'w': 0.068, 'h': 0.036},
        'hasGlasses': False,
        'hasPaintedSweat': True,
        'mouth': {'cx': 0.598, 'cy': 0.332, 'w': 0.088, 'h': 0.048, 'baseOpen': True, 'tiltDeg': -1.0},
        'mouthErase': {'cx': 0.598, 'cy': 0.332, 'rx': 0.054, 'ry': 0.031},
        'neckPivot': {'x': 0.545, 'y': 0.386},
        'maxHeadRotDeg': 5.0,
        'eyeStripBox': [0.38, 0.195, 0.76, 0.285],
        'headPoly': [
            (0.28, 0.00), (0.86, 0.00), (0.86, 0.26), (0.76, 0.31),
            (0.695, 0.348), (0.605, 0.386), (0.555, 0.378), (0.485, 0.344),
            (0.435, 0.315), (0.375, 0.295), (0.31, 0.26),
        ],
        'bodyCutPoly': [
            (0.25, 0.00), (0.88, 0.00), (0.88, 0.26), (0.75, 0.315),
            (0.68, 0.338), (0.60, 0.358), (0.50, 0.332), (0.43, 0.305),
            (0.35, 0.28),
        ],
    },
    'boss_smug': {
        'file': 'boss_smug.png',
        'facing': 'left',
        'mouthStyle': 'smug',
        'leftEye': {'cx': 0.332, 'cy': 0.220, 'w': 0.056, 'h': 0.020},
        'rightEye': {'cx': 0.454, 'cy': 0.219, 'w': 0.064, 'h': 0.020},
        'hasGlasses': True,
        'hasPaintedSweat': False,
        'mouth': {'cx': 0.408, 'cy': 0.298, 'w': 0.112, 'h': 0.028, 'baseOpen': False, 'tiltDeg': -4.0},
        # Tight asymmetric polygon covering his wide white grin + right smile dimple without touching left cheek!
        'mouthErasePoly': [
            (0.348, 0.290), (0.402, 0.281), (0.482, 0.276),
            (0.484, 0.300), (0.452, 0.321), (0.376, 0.321), (0.348, 0.305),
        ],
        'neckPivot': {'x': 0.440, 'y': 0.358},
        'maxHeadRotDeg': 5.0,
        'eyeStripBox': [0.22, 0.175, 0.62, 0.262],
        'headPoly': [
            (0.22, 0.00), (0.68, 0.00), (0.68, 0.27), (0.60, 0.295),
            (0.55, 0.315), (0.49, 0.335), (0.395, 0.362), (0.335, 0.340),
            (0.295, 0.295), (0.24, 0.24),
        ],
        'bodyCutPoly': [
            (0.20, 0.00), (0.70, 0.00), (0.70, 0.26), (0.59, 0.295),
            (0.52, 0.315), (0.395, 0.338), (0.32, 0.320), (0.26, 0.25),
        ],
    },
    'boss_panic': {
        'file': 'boss_panic.png',
        'facing': 'left',
        'mouthStyle': 'shock',
        'leftEye': {'cx': 0.376, 'cy': 0.214, 'w': 0.056, 'h': 0.030},
        'rightEye': {'cx': 0.486, 'cy': 0.214, 'w': 0.062, 'h': 0.032},
        'hasGlasses': True,
        'hasPaintedSweat': True,
        'mouth': {'cx': 0.442, 'cy': 0.316, 'w': 0.094, 'h': 0.064, 'baseOpen': True, 'tiltDeg': -2.0},
        'mouthErasePoly': [
            (0.392, 0.282), (0.442, 0.276), (0.492, 0.284),
            (0.494, 0.334), (0.464, 0.354), (0.408, 0.354), (0.392, 0.326),
        ],
        'neckPivot': {'x': 0.455, 'y': 0.378},
        'maxHeadRotDeg': 2.2,
        'eyeStripBox': [0.26, 0.175, 0.62, 0.275],
        'singlePiece': True,
    },
    'may_smug': {
        'file': 'may_smug.png',
        'facing': 'right',
        'mouthStyle': 'smug',
        'leftEye': {'cx': 0.518, 'cy': 0.258, 'w': 0.090, 'h': 0.034},
        'rightEye': {'cx': 0.662, 'cy': 0.258, 'w': 0.070, 'h': 0.034},
        'hasGlasses': False,
        'hasPaintedSweat': False,
        'mouth': {'cx': 0.588, 'cy': 0.338, 'w': 0.096, 'h': 0.026, 'baseOpen': False, 'tiltDeg': -4.5},
        'mouthErase': {'cx': 0.588, 'cy': 0.339, 'rx': 0.060, 'ry': 0.021},
        'neckPivot': {'x': 0.520, 'y': 0.395},
        'maxHeadRotDeg': 5.5,
        'eyeStripBox': [0.36, 0.210, 0.78, 0.295],
        'headPoly': [
            (0.28, 0.00), (0.86, 0.00), (0.86, 0.32), (0.72, 0.35),
            (0.605, 0.394), (0.545, 0.390), (0.465, 0.352), (0.39, 0.335),
            (0.32, 0.24),
        ],
        'bodyCutPoly': [
            (0.28, 0.00), (0.88, 0.00), (0.88, 0.32), (0.70, 0.345),
            (0.59, 0.365), (0.48, 0.340), (0.39, 0.325), (0.33, 0.23),
        ],
        'ponytailPoly': [
            (0.06, 0.14), (0.34, 0.14), (0.38, 0.28), (0.44, 0.45),
            (0.45, 0.60), (0.10, 0.60), (0.06, 0.38),
        ],
        'ponytailPivot': {'x': 0.30, 'y': 0.19},
    },
    'may_serious': {
        'file': 'may_serious.png',
        'facing': 'right',
        'mouthStyle': 'smug',
        'leftEye': {'cx': 0.480, 'cy': 0.258, 'w': 0.084, 'h': 0.034},
        'rightEye': {'cx': 0.614, 'cy': 0.258, 'w': 0.066, 'h': 0.034},
        'hasGlasses': False,
        'hasPaintedSweat': False,
        'mouth': {'cx': 0.546, 'cy': 0.338, 'w': 0.090, 'h': 0.026, 'baseOpen': False, 'tiltDeg': -4.5},
        'mouthErase': {'cx': 0.542, 'cy': 0.338, 'rx': 0.063, 'ry': 0.022},
        'neckPivot': {'x': 0.485, 'y': 0.395},
        'maxHeadRotDeg': 5.5,
        'eyeStripBox': [0.33, 0.210, 0.72, 0.295],
        'headPoly': [
            (0.25, 0.00), (0.78, 0.00), (0.78, 0.32), (0.67, 0.35),
            (0.565, 0.394), (0.505, 0.390), (0.430, 0.352), (0.36, 0.335),
            (0.29, 0.24),
        ],
        'bodyCutPoly': [
            (0.25, 0.00), (0.78, 0.00), (0.78, 0.32), (0.66, 0.345),
            (0.55, 0.365), (0.44, 0.340), (0.36, 0.325), (0.30, 0.23),
        ],
        'ponytailPoly': [
            (0.05, 0.14), (0.31, 0.14), (0.35, 0.28), (0.41, 0.45),
            (0.42, 0.60), (0.08, 0.60), (0.05, 0.38),
        ],
        'ponytailPivot': {'x': 0.27, 'y': 0.19},
        'gestureArmPoly': [
            (0.75, 0.32), (1.00, 0.32), (1.00, 0.63), (0.75, 0.63),
        ],
        'gestureArmPivot': {'x': 0.87, 'y': 0.62},
    },
}


def build_rig(name: str, spec: dict):
    src_path = os.path.join(SPRITES_DIR, spec['file'])
    im = Image.open(src_path).convert('RGBA')
    w, h = im.size
    arr = np.array(im)

    out_dir = os.path.join(OUT_ROOT, name)
    os.makedirs(out_dir, exist_ok=True)

    m = spec['mouth']
    le = spec['leftEye']
    # Sample true local median skin right beside/below mouth & above upper eyelid
    mouth_skin, mouth_shadow = sample_skin_color(arr, m['cx'], m['cy'] + 0.020, 0.048, 0.020)
    eye_skin, eye_shadow = sample_skin_color(arr, le['cx'], le['cy'] - 0.022, 0.048, 0.016)

    # Generate high-res Laplace-inpainted seamless mouth_clean.png patch!
    mouth_clean_img = create_seamless_mouth_clean(arr, spec)
    mouth_clean_img.save(os.path.join(out_dir, 'mouth_clean.png'))

    ex0, ey0, ex1, ey1 = spec['eyeStripBox']
    eye_crop = im.crop((int(ex0 * w), int(ey0 * h), int(ex1 * w), int(ey1 * h)))
    eye_bg = Image.new('RGBA', eye_crop.size, (18, 22, 34, 255))
    eye_strip = Image.alpha_composite(eye_bg, eye_crop).convert('RGB')
    eye_strip.save(os.path.join(out_dir, 'eye_strip.png'))

    rel_parts = {
        'eyeStrip': f'cinema/office-family/sprites/v7_rig/{name}/eye_strip.png',
        'mouthClean': f'cinema/office-family/sprites/v7_rig/{name}/mouth_clean.png',
    }
    ponytail_img = None
    arm_img = None

    if spec.get('singlePiece'):
        rel_parts['body'] = f'cinema/office-family/sprites/{spec["file"]}'
        rel_parts['head'] = None
        head_img = None
        body_img = im.copy()
    else:
        head_mask = polygon_mask(w, h, spec['headPoly'], feather=1.2)
        body_cut = polygon_mask(w, h, spec['bodyCutPoly'], feather=1.2)

        ponytail_mask = np.zeros((h, w), dtype=np.float32)
        if 'ponytailPoly' in spec:
            raw_pt = polygon_mask(w, h, spec['ponytailPoly'], feather=1.2)
            # Strictly grab ONLY dark-brown hair pixels so mustard cardigan shoulder is 100% untouched!
            ponytail_mask = raw_pt * hair_color_guard(arr)
            col_x_h = np.linspace(0, 1, w)[None, :]
            pt_piv_x = spec['ponytailPivot']['x']
            outer_tail_from_head = ponytail_mask * np.clip((pt_piv_x - 0.01 - col_x_h) / 0.06, 0.0, 1.0)
            head_mask = np.clip(head_mask * (1.0 - outer_tail_from_head * 0.95), 0, 1)
            pt_arr = arr.copy()
            pt_arr[:, :, 3] = np.clip(arr[:, :, 3] * ponytail_mask, 0, 255).astype(np.uint8)
            ponytail_img = Image.fromarray(pt_arr)
            ponytail_img.save(os.path.join(out_dir, 'ponytail.png'))
            rel_parts['ponytail'] = f'cinema/office-family/sprites/v7_rig/{name}/ponytail.png'

        arm_mask = np.zeros((h, w), dtype=np.float32)
        if 'gestureArmPoly' in spec:
            arm_mask = polygon_mask(w, h, spec['gestureArmPoly'], feather=1.2)
            arm_arr = arr.copy()
            arm_arr[:, :, 3] = np.clip(arr[:, :, 3] * arm_mask, 0, 255).astype(np.uint8)
            arm_img = Image.fromarray(arm_arr)
            arm_img.save(os.path.join(out_dir, 'gesture_arm.png'))
            rel_parts['gestureArm'] = f'cinema/office-family/sprites/v7_rig/{name}/gesture_arm.png'

        head_arr = arr.copy()
        head_arr[:, :, 3] = np.clip(arr[:, :, 3] * head_mask, 0, 255).astype(np.uint8)
        head_img = Image.fromarray(head_arr)
        head_img.save(os.path.join(out_dir, 'head.png'))
        rel_parts['head'] = f'cinema/office-family/sprites/v7_rig/{name}/head.png'

        # Clean body extraction: remove outer hanging ponytail hair completely (ZERO semi-transparent double ponytail!)
        # while keeping her cardigan 100% intact, and remove 100% of gesture_arm (ZERO 4% ghost hand!)
        col_y = np.linspace(0, 1, h)[:, None]
        outer_pt_remove = ponytail_mask * np.clip((0.46 - col_y) / 0.08, 0.0, 1.0)
        # Also fully remove hair left of her outer shoulder edge (where no cardigan exists)
        col_x = np.linspace(0, 1, w)[None, :]
        left_free_hair = ponytail_mask * np.clip((0.24 - col_x) / 0.04, 0.0, 1.0)
        pt_cut = np.maximum(outer_pt_remove, left_free_hair)

        body_keep = np.clip((1.0 - body_cut) * (1.0 - pt_cut) * (1.0 - arm_mask), 0, 1)
        body_arr = arr.copy()
        body_arr[:, :, 3] = np.clip(arr[:, :, 3] * body_keep, 0, 255).astype(np.uint8)
        body_img = Image.fromarray(body_arr)
        body_img.save(os.path.join(out_dir, 'body.png'))
        rel_parts['body'] = f'cinema/office-family/sprites/v7_rig/{name}/body.png'

    meta = {
        'name': name,
        'width': w,
        'height': h,
        'aspect': round(w / h, 4),
        'facing': spec['facing'],
        'mouthStyle': spec['mouthStyle'],
        'parts': rel_parts,
        'neckPivot': spec['neckPivot'],
        'maxHeadRotDeg': spec['maxHeadRotDeg'],
        'ponytailPivot': spec.get('ponytailPivot'),
        'gestureArmPivot': spec.get('gestureArmPivot'),
        'leftEye': spec['leftEye'],
        'rightEye': spec['rightEye'],
        'hasGlasses': spec['hasGlasses'],
        'hasPaintedSweat': spec.get('hasPaintedSweat', False),
        'mouth': spec['mouth'],
        'colors': {
            'mouthSkin': rgb_to_hex(mouth_skin),
            'mouthShadow': rgb_to_hex(mouth_shadow),
            'eyeSkin': rgb_to_hex(eye_skin),
            'eyeShadow': rgb_to_hex(eye_shadow),
        },
    }

    with open(os.path.join(out_dir, 'rig.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, indent=2)

    print(
        f'[v8 Rig] {name}: {w}x{h} | split={"single" if spec.get("singlePiece") else "head+body"}'
        f'{"+ponytail" if "ponytail" in rel_parts else ""}'
        f'{"+arm" if "gestureArm" in rel_parts else ""}'
        f'+mouthClean | mouthSkin={meta["colors"]["mouthSkin"]} eyeSkin={meta["colors"]["eyeSkin"]}'
    )
    return im, body_img, head_img, ponytail_img, arm_img, eye_strip, mouth_clean_img, meta


def render_proof_sheet(results, proof_dir: str):
    os.makedirs(proof_dir, exist_ok=True)
    cw, ch = 360, 360
    canvas = Image.new('RGB', (cw * 6, ch * 3), (18, 24, 38))
    cdraw = ImageDraw.Draw(canvas)

    for idx, (name, orig, body_img, head_img, pt_img, arm_img, eye_strip, mouth_clean, meta) in enumerate(results):
        w, h = orig.size
        m = meta['mouth']
        le = meta['leftEye']
        re = meta['rightEye']

        # Tight face zoom box
        fx0 = max(0, int((min(le['cx'], m['cx']) - 0.14) * w))
        fx1 = min(w, int((max(re['cx'], m['cx']) + 0.14) * w))
        fy0 = max(0, int((min(le['cy'], re['cy']) - 0.06) * h))
        fy1 = min(h, int((m['cy'] + 0.09) * h))
        side = max(fx1 - fx0, fy1 - fy0)
        cx_f, cy_f = (fx0 + fx1) // 2, (fy0 + fy1) // 2
        x0 = max(0, cx_f - side // 2)
        y0 = max(0, cy_f - side // 2)
        x1 = min(w, x0 + side)
        y1 = min(h, y0 + side)

        # Row 0: Original Face
        bg0 = Image.new('RGBA', (w, h), (30, 38, 56, 255))
        comp0 = Image.alpha_composite(bg0, orig)
        r0 = comp0.crop((x0, y0, x1, y1)).convert('RGB').resize((cw, ch), Image.Resampling.LANCZOS)
        canvas.paste(r0, (idx * cw, 0))
        cdraw.rectangle([idx * cw, 0, (idx + 1) * cw, 24], fill=(0, 0, 0))
        cdraw.text((idx * cw + 8, 5), f'{name} | Original Face', fill=(250, 204, 21))

        # Row 1: Seamless Laplace Mouth-Clean (mouth completely erased — MUST show zero seam/leftover!)
        comp1 = Image.alpha_composite(comp0, mouth_clean)
        r1 = comp1.crop((x0, y0, x1, y1)).convert('RGB').resize((cw, ch), Image.Resampling.LANCZOS)
        canvas.paste(r1, (idx * cw, ch))
        cdraw.rectangle([idx * cw, ch, (idx + 1) * cw, ch + 24], fill=(0, 0, 0))
        cdraw.text((idx * cw + 8, ch + 5), f'{name} | Laplace Mouth-Clean', fill=(56, 189, 248))

        # Row 2: Body layer check (verify zero cardigan seam / ghost ponytail / ghost hand)
        crop_h = int(h * 0.65)
        bg2 = Image.new('RGBA', (w, crop_h), (24, 92, 72, 255))
        r2 = Image.alpha_composite(bg2, body_img.crop((0, 0, w, crop_h))).convert('RGB').resize((cw, ch), Image.Resampling.LANCZOS)
        canvas.paste(r2, (idx * cw, ch * 2))
        cdraw.rectangle([idx * cw, ch * 2, (idx + 1) * cw, ch * 2 + 24], fill=(0, 0, 0))
        cdraw.text((idx * cw + 8, ch * 2 + 5), f'{name} | Clean Body Split', fill=(110, 231, 183))

    proof_path = os.path.join(proof_dir, 'v8_rig_proof.jpg')
    canvas.save(proof_path, quality=95)
    print('Saved v8 Rig QA Proof Sheet:', proof_path)


if __name__ == '__main__':
    proof_dir = sys.argv[1] if len(sys.argv) > 1 else os.path.join(OUT_ROOT, '_qa')
    os.makedirs(OUT_ROOT, exist_ok=True)
    all_meta = {}
    by_sprite_path = {}
    results = []
    for name, spec in SPECS.items():
        res = build_rig(name, spec)
        results.append((name, *res))
        all_meta[name] = res[-1]
        by_sprite_path[f'cinema/office-family/sprites/{spec["file"]}'] = res[-1]

    with open(os.path.join(OUT_ROOT, '_manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(all_meta, f, indent=2)

    ts_code = (
        '// Auto-generated by scripts/build_v7_rigs.py — DO NOT EDIT MANUALLY\n'
        'export interface V7EyeLandmark { cx: number; cy: number; w: number; h: number; }\n'
        'export interface V7MouthLandmark { cx: number; cy: number; w: number; h: number; baseOpen: boolean; tiltDeg?: number; }\n'
        'export interface V7Pivot { x: number; y: number; }\n'
        'export interface V7SpriteRigEntry {\n'
        '  name: string;\n'
        '  width: number;\n'
        '  height: number;\n'
        '  aspect: number;\n'
        '  facing: "left" | "right";\n'
        '  mouthStyle: "deadpan" | "smug" | "shock";\n'
        '  parts: {\n'
        '    body: string;\n'
        '    head: string | null;\n'
        '    mouthClean: string;\n'
        '    ponytail?: string;\n'
        '    gestureArm?: string;\n'
        '    eyeStrip: string;\n'
        '  };\n'
        '  neckPivot: V7Pivot;\n'
        '  maxHeadRotDeg: number;\n'
        '  ponytailPivot: V7Pivot | null;\n'
        '  gestureArmPivot: V7Pivot | null;\n'
        '  leftEye: V7EyeLandmark;\n'
        '  rightEye: V7EyeLandmark;\n'
        '  hasGlasses: boolean;\n'
        '  hasPaintedSweat?: boolean;\n'
        '  mouth: V7MouthLandmark;\n'
        '  colors: {\n'
        '    mouthSkin: string;\n'
        '    mouthShadow: string;\n'
        '    eyeSkin: string;\n'
        '    eyeShadow: string;\n'
        '  };\n'
        '}\n\n'
        f'export const V7_SPRITE_RIGS: Record<string, V7SpriteRigEntry> = {json.dumps(by_sprite_path, indent=2)};\n\n'
        'export function lookupV7Rig(spritePath?: string): V7SpriteRigEntry | null {\n'
        '  if (!spritePath) return null;\n'
        '  const clean = spritePath.replace(/^\\/+/, "");\n'
        '  return V7_SPRITE_RIGS[clean] || null;\n'
        '}\n'
    )
    with open(TS_MANIFEST_PATH, 'w', encoding='utf-8') as f:
        f.write(ts_code)
    print('Wrote TypeScript manifest:', TS_MANIFEST_PATH)
    render_proof_sheet(results, proof_dir)
