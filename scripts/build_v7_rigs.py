#!/usr/bin/env python3
"""
AutoCartoon v7 — Live2D-Style Articulated Sprite Rig Builder
Decomposes painted anime character PNGs into seamless multi-part rigs:
  - body.png        (torso + shoulders + intact neck stump for gap-free head pivoting)
  - head.png        (cleanly masked head + hair + jawline)
  - ponytail.png    (optional back hair layer for secondary follow-through sway, hair-color guarded)
  - gesture_arm.png (optional independent expressive arm/hand layer)
  - eye_strip.png   (high-res cropped painted anime eye-slash cut-in)
  - rig.json        (calibrated facial landmarks & sampled local skin/shadow/ink colors)
"""

import json
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

SPRITES_DIR = r'c:\Users\muean\OneDrive\Desktop\MCP\AutoCartoon\public\cinema\office-family\sprites'
OUT_ROOT = os.path.join(SPRITES_DIR, 'v7_rig')
PROOF_DIR = r'C:\Users\muean\.gemini\antigravity\brain\9d1d3c76-ff59-40b9-bc83-aa889d88d555\scratch\v7_rig_inspect'


def rgb_to_hex(rgb):
    return '#{:02X}{:02X}{:02X}'.format(int(rgb[0]), int(rgb[1]), int(rgb[2]))


def sample_skin_color(arr: np.ndarray, cx_n: float, cy_n: float, rx_n: float, ry_n: float):
    """Sample median skin tone in an elliptical ring around (cx_n, cy_n), excluding dark ink & bright whites."""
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
    skin_mask = (alpha > 200) & (lum > 115) & (lum < 248) & ((r - b) > 16) & (r > g - 5)
    if np.count_nonzero(skin_mask) < 20:
        skin_mask = (alpha > 200) & (lum > 100) & (lum < 245)
    pts = rgb[skin_mask]
    if len(pts) == 0:
        return (236, 194, 158), (204, 152, 118)
    med = np.percentile(pts, 60, axis=0)
    shadow = np.percentile(pts, 25, axis=0)
    return tuple(med.tolist()), tuple(shadow.tolist())


def polygon_mask(w: int, h: int, pts_norm, feather: float = 1.4) -> np.ndarray:
    m = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(m)
    pts = [(x * w, y * h) for (x, y) in pts_norm]
    d.polygon(pts, fill=255)
    if feather > 0:
        m = m.filter(ImageFilter.GaussianBlur(radius=feather))
    return np.array(m, dtype=np.float32) / 255.0


def hair_color_guard(arr: np.ndarray) -> np.ndarray:
    """Keep May's dark-brown hair pixels while excluding her bright mustard cardigan & white blouse."""
    rgb = arr[:, :, :3].astype(np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    # Dark brown hair + ink outline: lum < 142 (mustard cardigan is bright lum ~145..195, blouse is >210!)
    is_hair = (arr[:, :, 3] > 20) & (lum < 140)
    is_hair = ndimage.binary_closing(is_hair, iterations=2)
    is_hair = ndimage.binary_fill_holes(is_hair)
    mask_img = Image.fromarray((is_hair.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(radius=1.0))
    return np.array(mask_img, dtype=np.float32) / 255.0


SPECS = {
    'ton_tired': {
        'file': 'ton_tired.png',
        'leftEye': {'cx': 0.525, 'cy': 0.242, 'w': 0.080, 'h': 0.024},
        'rightEye': {'cx': 0.658, 'cy': 0.242, 'w': 0.070, 'h': 0.024},
        'hasGlasses': False,
        'mouth': {'cx': 0.598, 'cy': 0.326, 'w': 0.084, 'h': 0.024, 'baseOpen': False},
        'neckPivot': {'x': 0.545, 'y': 0.382},
        'maxHeadRotDeg': 6.0,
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
        'leftEye': {'cx': 0.528, 'cy': 0.244, 'w': 0.086, 'h': 0.042},
        'rightEye': {'cx': 0.655, 'cy': 0.246, 'w': 0.072, 'h': 0.040},
        'hasGlasses': False,
        'mouth': {'cx': 0.598, 'cy': 0.333, 'w': 0.096, 'h': 0.050, 'baseOpen': True},
        'neckPivot': {'x': 0.545, 'y': 0.386},
        'maxHeadRotDeg': 5.5,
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
        'leftEye': {'cx': 0.334, 'cy': 0.228, 'w': 0.056, 'h': 0.020},
        'rightEye': {'cx': 0.456, 'cy': 0.228, 'w': 0.064, 'h': 0.020},
        'hasGlasses': True,
        'mouth': {'cx': 0.402, 'cy': 0.296, 'w': 0.094, 'h': 0.024, 'baseOpen': False},
        'neckPivot': {'x': 0.440, 'y': 0.358},
        'maxHeadRotDeg': 5.5,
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
        'leftEye': {'cx': 0.365, 'cy': 0.228, 'w': 0.052, 'h': 0.032},
        'rightEye': {'cx': 0.478, 'cy': 0.228, 'w': 0.060, 'h': 0.034},
        'hasGlasses': True,
        'mouth': {'cx': 0.422, 'cy': 0.318, 'w': 0.114, 'h': 0.064, 'baseOpen': True},
        'neckPivot': {'x': 0.455, 'y': 0.378},
        'maxHeadRotDeg': 2.2,
        'eyeStripBox': [0.26, 0.175, 0.62, 0.275],
        'singlePiece': True,
    },
    'may_smug': {
        'file': 'may_smug.png',
        'leftEye': {'cx': 0.518, 'cy': 0.258, 'w': 0.090, 'h': 0.034},
        'rightEye': {'cx': 0.662, 'cy': 0.258, 'w': 0.070, 'h': 0.034},
        'hasGlasses': False,
        'mouth': {'cx': 0.598, 'cy': 0.338, 'w': 0.074, 'h': 0.022, 'baseOpen': False},
        'neckPivot': {'x': 0.520, 'y': 0.395},
        'maxHeadRotDeg': 6.0,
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
            (0.06, 0.14), (0.34, 0.14), (0.37, 0.28), (0.44, 0.45),
            (0.45, 0.56), (0.10, 0.56), (0.06, 0.38),
        ],
        'ponytailPivot': {'x': 0.30, 'y': 0.19},
    },
    'may_serious': {
        'file': 'may_serious.png',
        'leftEye': {'cx': 0.480, 'cy': 0.258, 'w': 0.084, 'h': 0.034},
        'rightEye': {'cx': 0.614, 'cy': 0.258, 'w': 0.066, 'h': 0.034},
        'hasGlasses': False,
        'mouth': {'cx': 0.556, 'cy': 0.338, 'w': 0.070, 'h': 0.022, 'baseOpen': False},
        'neckPivot': {'x': 0.485, 'y': 0.395},
        'maxHeadRotDeg': 6.0,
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
            (0.05, 0.14), (0.31, 0.14), (0.34, 0.28), (0.41, 0.45),
            (0.42, 0.56), (0.08, 0.56), (0.05, 0.38),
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
    mouth_skin, mouth_shadow = sample_skin_color(arr, m['cx'], m['cy'] + 0.022, 0.050, 0.022)
    eye_skin, eye_shadow = sample_skin_color(arr, le['cx'], le['cy'] - 0.024, 0.050, 0.018)

    ex0, ey0, ex1, ey1 = spec['eyeStripBox']
    eye_crop = im.crop((int(ex0 * w), int(ey0 * h), int(ex1 * w), int(ey1 * h)))
    eye_bg = Image.new('RGBA', eye_crop.size, (18, 22, 34, 255))
    eye_strip = Image.alpha_composite(eye_bg, eye_crop).convert('RGB')
    eye_strip.save(os.path.join(out_dir, 'eye_strip.png'))

    rel_parts = {
        'eyeStrip': f'cinema/office-family/sprites/v7_rig/{name}/eye_strip.png',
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
            # Only grab actual dark-brown hair pixels so her mustard cardigan shoulder stays 100% intact on body!
            ponytail_mask = raw_pt * hair_color_guard(arr)
            # Keep the hair-tie knot on `head` intact (only exclude outer hanging tail left of pivot) -> ZERO root gap when swaying!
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
            arm_mask = polygon_mask(w, h, spec['gestureArmPoly'], feather=1.4)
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

        # Note: Keep ponytail region softly intact on body where cardigan sits; remove only hair on outer edge (x < 0.25)
        # so when ponytail sways +-4 deg, there is ZERO hollow cutout on her cardigan!
        outer_pt_remove = ponytail_mask.copy()
        col_x = np.linspace(0, 1, w)[None, :]
        outer_pt_remove = outer_pt_remove * np.clip((0.36 - col_x) / 0.14, 0.0, 1.0)
        body_keep = np.clip((1.0 - body_cut) * (1.0 - outer_pt_remove) * (1.0 - arm_mask * 0.96), 0, 1)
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
        'parts': rel_parts,
        'neckPivot': spec['neckPivot'],
        'maxHeadRotDeg': spec['maxHeadRotDeg'],
        'ponytailPivot': spec.get('ponytailPivot'),
        'gestureArmPivot': spec.get('gestureArmPivot'),
        'leftEye': spec['leftEye'],
        'rightEye': spec['rightEye'],
        'hasGlasses': spec['hasGlasses'],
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
        f'[v7 Rig] {name}: {w}x{h} | split={"single" if spec.get("singlePiece") else "head+body"}'
        f'{"+ponytail" if "ponytail" in rel_parts else ""}'
        f'{"+arm" if "gestureArm" in rel_parts else ""}'
        f' | mouthSkin={meta["colors"]["mouthSkin"]} eyeSkin={meta["colors"]["eyeSkin"]}'
    )
    return im, body_img, head_img, ponytail_img, arm_img, eye_strip, meta


def render_proof_sheet(results):
    os.makedirs(PROOF_DIR, exist_ok=True)
    cw, ch = 320, 420
    strip_h = 130
    canvas = Image.new('RGB', (cw * 6, ch * 2 + strip_h), (18, 24, 38))
    cdraw = ImageDraw.Draw(canvas)

    for idx, (name, orig, body_img, head_img, pt_img, arm_img, eye_strip, meta) in enumerate(results):
        w, h = orig.size
        crop_h = int(h * 0.56)

        # Row 0: Full articulated composite with Head tilted +6°, Ponytail swayed -4°, Pointing arm +5°!
        bg0 = Image.new('RGBA', (w, h), (30, 38, 56, 255))
        comp0 = bg0
        if pt_img is not None:
            px = meta['ponytailPivot']['x'] * w
            py = meta['ponytailPivot']['y'] * h
            comp0 = Image.alpha_composite(comp0, pt_img.rotate(4.0, resample=Image.Resampling.BICUBIC, center=(px, py)))
        comp0 = Image.alpha_composite(comp0, body_img)
        if arm_img is not None:
            ax = meta['gestureArmPivot']['x'] * w
            ay = meta['gestureArmPivot']['y'] * h
            comp0 = Image.alpha_composite(comp0, arm_img.rotate(-5.5, resample=Image.Resampling.BICUBIC, center=(ax, ay)))
        if head_img is not None:
            px = meta['neckPivot']['x'] * w
            py = meta['neckPivot']['y'] * h
            comp0 = Image.alpha_composite(comp0, head_img.rotate(-5.5, resample=Image.Resampling.BICUBIC, center=(px, py)))
        r0 = comp0.crop((0, 0, w, crop_h)).convert('RGB').resize((cw, ch), Image.Resampling.LANCZOS)
        canvas.paste(r0, (idx * cw, 0))
        cdraw.rectangle([idx * cw, 0, (idx + 1) * cw, 22], fill=(0, 0, 0))
        cdraw.text((idx * cw + 6, 4), f'{name} | Articulated Pose', fill=(250, 204, 21))

        # Row 1: Natural Downward Blink + Sleek Anime Talking Mouth!
        bg1 = Image.new('RGBA', (w, h), (30, 38, 56, 255))
        comp1 = Image.alpha_composite(bg1, orig)
        d1 = ImageDraw.Draw(comp1)
        eye_skin = tuple(int(meta['colors']['eyeSkin'][i:i+2], 16) for i in (1, 3, 5)) + (255,)
        mouth_skin = tuple(int(meta['colors']['mouthSkin'][i:i+2], 16) for i in (1, 3, 5)) + (255,)

        # Natural downward anime blink (clean inside glasses if hasGlasses!)
        for ek in ('leftEye', 'rightEye'):
            e = meta[ek]
            ex, ey = e['cx'] * w, e['cy'] * h
            ew, eh = e['w'] * w, e['h'] * h
            scale_in = 0.86 if meta['hasGlasses'] else 1.0
            rx, ry = ew * 0.52 * scale_in, eh * 0.56 * scale_in
            d1.ellipse([ex - rx, ey - ry, ex + rx, ey + ry], fill=eye_skin)
            # Crisp natural downward closed lash curve!
            d1.arc([ex - rx * 0.94, ey - ry * 0.85, ex + rx * 0.94, ey + ry * 0.65], 15, 165, fill=(18, 20, 30, 255), width=max(3, int(w * 0.0055)))

        m = meta['mouth']
        mx, my = m['cx'] * w, m['cy'] * h
        mw, mh = m['w'] * w, m['h'] * h
        if not m['baseOpen']:
            # Tighter, cheek-safe skin patch
            d1.ellipse([mx - mw * 0.54, my - mh * 0.65, mx + mw * 0.54, my + mh * 0.72], fill=mouth_skin)
            open_h = max(mh * 1.18, h * 0.025)
            d1.rounded_rectangle(
                [mx - mw * 0.40, my - open_h * 0.36, mx + mw * 0.40, my + open_h * 0.58],
                radius=int(open_h * 0.44),
                fill=(108, 34, 46, 255),
                outline=(20, 18, 28, 255),
                width=max(2, int(w * 0.0038)),
            )
            d1.rectangle([mx - mw * 0.30, my - open_h * 0.28, mx + mw * 0.30, my - open_h * 0.06], fill=(252, 252, 255, 255))
            d1.ellipse([mx - mw * 0.24, my + open_h * 0.14, mx + mw * 0.24, my + open_h * 0.50], fill=(212, 98, 114, 255))

        r1 = comp1.crop((0, 0, w, crop_h)).convert('RGB').resize((cw, ch), Image.Resampling.LANCZOS)
        canvas.paste(r1, (idx * cw, ch))
        cdraw.rectangle([idx * cw, ch, (idx + 1) * cw, ch + 22], fill=(0, 0, 0))
        cdraw.text((idx * cw + 6, ch + 4), f'{name} | Natural Blink+Talk', fill=(56, 189, 248))

        es = eye_strip.resize((cw - 8, strip_h - 28), Image.Resampling.LANCZOS)
        canvas.paste(es, (idx * cw + 4, ch * 2 + 24))
        cdraw.text((idx * cw + 8, ch * 2 + 4), f'{name} eye_strip', fill=(255, 255, 255))

    proof_path = os.path.join(PROOF_DIR, 'v7_rig_proof.jpg')
    canvas.save(proof_path, quality=94)
    print('Saved v7 Rig QA Proof Sheet:', proof_path)


if __name__ == '__main__':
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

    # Emit typed Remotion manifest so PaintedAnimeActor & DramaPropInserts load calibrated v7 rigs synchronously!
    ts_path = r'c:\Users\muean\OneDrive\Desktop\MCP\AutoCartoon\remotion\drama\v7RigManifest.ts'
    ts_code = (
        '// Auto-generated by scripts/build_v7_rigs.py — DO NOT EDIT MANUALLY\n'
        'export interface V7EyeLandmark { cx: number; cy: number; w: number; h: number; }\n'
        'export interface V7MouthLandmark { cx: number; cy: number; w: number; h: number; baseOpen: boolean; }\n'
        'export interface V7Pivot { x: number; y: number; }\n'
        'export interface V7SpriteRigEntry {\n'
        '  name: string;\n'
        '  width: number;\n'
        '  height: number;\n'
        '  aspect: number;\n'
        '  parts: {\n'
        '    body: string;\n'
        '    head: string | null;\n'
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
    with open(ts_path, 'w', encoding='utf-8') as f:
        f.write(ts_code)
    print('Wrote TypeScript manifest:', ts_path)
    render_proof_sheet(results)
