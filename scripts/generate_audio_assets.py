#!/usr/bin/env python3
"""
AutoCartoon Studio - Procedural World-Class Sound Design Generator
Generates punchy TikTok/YouTube BGM loops (cyber_beat, suspense, upbeat, chill, tense)
and cinematic suspense SFX (riser, boom, glitch, tick, whoosh_hit, pop, ding, alert, cash, fail, success).
"""

import math
import random
import struct
import wave
from pathlib import Path

SAMPLE_RATE = 44100


def write_wav(path: Path, samples: list[float]):
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for s in samples:
            clamped = max(-1.0, min(1.0, s))
            frames.extend(struct.pack("<h", int(clamped * 32767)))
        wf.writeframes(bytes(frames))


def sine(freq: float, t: float) -> float:
    return math.sin(2.0 * math.pi * freq * t)


def triangle(freq: float, t: float) -> float:
    return (2.0 / math.pi) * math.asin(math.sin(2.0 * math.pi * freq * t))


def saw(freq: float, t: float) -> float:
    x = (t * freq) % 1.0
    return 2.0 * x - 1.0


def soft_clip(x: float) -> float:
    return math.tanh(x * 1.35)


def envelope(t: float, dur: float, attack: float = 0.01, release: float = 0.08) -> float:
    if t < attack:
        return t / max(attack, 1e-6)
    if t > dur - release:
        return max(0.0, (dur - t) / max(release, 1e-6))
    return 1.0


def gen_bgm_loop(mode: str, duration_sec: float = 16.0) -> list[float]:
    n = int(SAMPLE_RATE * duration_sec)
    samples = [0.0] * n
    rng = random.Random(101)

    if mode == "cyber_beat":
        # Modern 126 BPM dark-cyber TikTok tech pulse: punchy sub-kick, crisp hi-hat, muted minor synth arp
        bpm = 126.0
        beat_dur = 60.0 / bpm
        sub_dur = beat_dur / 2.0  # 8th notes
        # A minor / F / C / G progression (root bass + clean arp)
        roots = [110.0, 87.31, 130.81, 98.0]
        arp_ratios = [1.0, 1.5, 2.0, 1.189, 1.5, 2.0, 2.378, 1.5]

        for i in range(n):
            t = i / SAMPLE_RATE
            beat_idx = int(t / beat_dur)
            step_idx = int(t / sub_dur)
            local_beat = t % beat_dur
            local_step = t % sub_dur
            bar_idx = (beat_idx // 4) % len(roots)
            root = roots[bar_idx]

            # 808-style tight kick on beats 0, 2 (and syncopated 2.5)
            kick = 0.0
            if beat_idx % 4 in (0, 2):
                k_freq = 44.0 + 95.0 * math.exp(-local_beat * 34.0)
                kick = 0.42 * math.exp(-local_beat * 11.0) * sine(k_freq, local_beat)

            # Crisp electronic hi-hat on 8th notes (low level, leaves voice pocket clear)
            hat = 0.0
            if local_step < 0.035:
                hat_amp = 0.09 if step_idx % 2 == 1 else 0.05
                hat = hat_amp * math.exp(-local_step * 95.0) * rng.uniform(-1.0, 1.0)

            # Subtle pulsing synth arp (kept warm so Thai speech pops on top)
            arp_freq = root * arp_ratios[step_idx % len(arp_ratios)] * 2.0
            arp_env = math.exp(-local_step * 9.5)
            arp = 0.14 * arp_env * triangle(arp_freq, t)

            # Warm deep sub-bass sustain
            bass = 0.18 * sine(root * 0.5, t) * (0.7 + 0.3 * math.exp(-local_beat * 4.0))

            samples[i] = soft_clip((kick + hat + arp + bass) * 0.72)

    elif mode == "suspense":
        # Cinematic Netflix/TikTok mystery & suspense pulse (deep heartbeat bass + tension pad + soft tick)
        bpm = 112.0
        beat_dur = 60.0 / bpm
        for i in range(n):
            t = i / SAMPLE_RATE
            beat_idx = int(t / beat_dur)
            local_b = t % beat_dur

            # Deep double heartbeat sub-pulse every 2 beats
            hb = 0.0
            if beat_idx % 2 == 0:
                hb = 0.36 * math.exp(-local_b * 10.0) * sine(52.0 + 28.0 * math.exp(-local_b * 24.0), local_b)
                if local_b > 0.18:
                    dt = local_b - 0.18
                    hb += 0.24 * math.exp(-dt * 12.0) * sine(46.0 + 22.0 * math.exp(-dt * 24.0), dt)

            # Subtle dark drone pad (D minor 9th tension)
            swell = 0.55 + 0.45 * math.sin(2.0 * math.pi * t / 8.0)
            drone = (
                0.12 * sine(73.42, t)
                + 0.07 * sine(110.0, t)
                + 0.045 * sine(174.61, t)
                + 0.03 * sine(164.81, t)
            ) * swell

            # Soft rhythmic suspense clock tick
            tick = 0.0
            if local_b < 0.018:
                tf = 2600.0 if beat_idx % 2 == 0 else 1950.0
                tick = 0.11 * math.exp(-local_b * 180.0) * sine(tf, local_b)

            samples[i] = soft_clip((hb + drone + tick) * 0.75)

    elif mode == "upbeat":
        chords = [
            (261.63, 329.63, 392.00),
            (196.00, 246.94, 293.66),
            (220.00, 261.63, 329.63),
            (174.61, 220.00, 261.63),
        ]
        bpm = 122.0
        beat_dur = 60.0 / bpm
        for i in range(n):
            t = i / SAMPLE_RATE
            beat_idx = int(t / beat_dur)
            chord = chords[(beat_idx // 4) % len(chords)]
            local_t = t % beat_dur
            pluck = math.exp(-local_t * 6.5)
            note = chord[beat_idx % len(chord)]
            bass = chord[0] / 2.0
            kick = 0.22 * math.exp(-local_t * 14.0) * sine(55.0 + 70.0 * math.exp(-local_t * 30.0), local_t) if beat_idx % 2 == 0 else 0.0
            val = (
                0.20 * pluck * triangle(note * 2.0, t)
                + 0.12 * math.exp(-local_t * 3.0) * sine(bass, t)
                + 0.05 * sine(chord[1], t)
                + kick
            )
            samples[i] = soft_clip(val * 0.68)

    elif mode == "doc_piano":
        # Warm A24 / Netflix Documentary Minimal Ambient Piano + Soft Emotional Strings Swell (24s loop)
        # Progression: Cmaj9 - Am9 - Fmaj7 - G6 (warm, contemplative, spacious)
        duration_sec = 24.0
        n = int(SAMPLE_RATE * duration_sec)
        samples = [0.0] * n
        bars = [
            (130.81, 196.00, 246.94, 293.66, 329.63),  # Cmaj9
            (110.00, 164.81, 220.00, 246.94, 329.63),  # Am9
            (87.31, 130.81, 174.61, 220.00, 261.63),   # Fmaj7
            (98.00, 146.83, 196.00, 246.94, 293.66),   # G6
        ]
        # Sparse contemplative piano notes (start_sec, freq, amp)
        melody = [
            (0.0, 261.63, 0.28), (1.8, 329.63, 0.24), (3.5, 392.00, 0.22), (5.0, 293.66, 0.20),
            (6.0, 220.00, 0.28), (7.9, 329.63, 0.22), (9.6, 440.00, 0.20), (11.1, 392.00, 0.18),
            (12.0, 174.61, 0.28), (13.8, 261.63, 0.23), (15.5, 329.63, 0.22), (17.0, 293.66, 0.20),
            (18.0, 196.00, 0.26), (19.9, 293.66, 0.22), (21.6, 329.63, 0.24),
        ]
        for i in range(n):
            t = i / SAMPLE_RATE
            bar = bars[int(t / 6.0) % len(bars)]
            local_bar = t % 6.0
            pad_env = math.sin(math.pi * min(1.0, local_bar / 6.0)) ** 0.55
            # Warm muted string pad (fundamental + gentle octave)
            pad = (
                0.11 * sine(bar[0], t)
                + 0.08 * sine(bar[1], t)
                + 0.055 * sine(bar[2], t)
                + 0.04 * sine(bar[3], t)
            ) * pad_env
            samples[i] = pad

        # Overlay resonant felt-piano notes with soft tail decay
        for start, freq, amp in melody:
            s_idx = int(start * SAMPLE_RATE)
            note_len = int(4.2 * SAMPLE_RATE)
            for j in range(note_len):
                idx = (s_idx + j) % n
                dt = j / SAMPLE_RATE
                att = min(1.0, dt / 0.015)
                dec = math.exp(-dt * 1.15)
                # Felt piano harmonic profile (rich fundamental, gentle 2nd/3rd)
                piano = (
                    0.72 * sine(freq, dt)
                    + 0.20 * sine(freq * 2.0, dt) * math.exp(-dt * 1.8)
                    + 0.08 * sine(freq * 3.0, dt) * math.exp(-dt * 2.6)
                )
                samples[idx] += amp * att * dec * piano

        for i in range(n):
            samples[i] = soft_clip(samples[i] * 0.78)

    elif mode == "chill":
        chords = [
            (174.61, 220.00, 261.63, 329.63),
            (164.81, 196.00, 246.94, 293.66),
            (146.83, 174.61, 220.00, 261.63),
            (130.81, 164.81, 196.00, 246.94),
        ]
        bar_dur = 4.0
        for i in range(n):
            t = i / SAMPLE_RATE
            chord = chords[int(t / bar_dur) % len(chords)]
            local_t = t % bar_dur
            env = math.sin(math.pi * min(1.0, local_t / bar_dur)) ** 0.4
            pad = sum(sine(f, t) for f in chord) / len(chord)
            samples[i] = pad * env * 0.35

    elif mode == "cinema_act1_ambient":
        # 16s Act 1 Stem (D-minor 120 BPM): Ominous deep sub-drone + sparse eerie atmospheric pad (low intensity)
        dur = 16.0
        n = int(SAMPLE_RATE * dur)
        samples = [0.0] * n
        chords = [
            (73.42, [146.83, 220.00, 349.23]),
            (58.27, [116.54, 174.61, 293.66]),
            (49.00, [146.83, 196.00, 293.66]),
            (55.00, [110.00, 164.81, 277.18]),
        ]
        bar_dur = 4.0
        for i in range(n):
            t = i / SAMPLE_RATE
            bar_idx = int(t / bar_dur) % len(chords)
            bass_f, pad_notes = chords[bar_idx]
            local_bar = t % bar_dur
            breath = 0.65 + 0.35 * math.sin(2.0 * math.pi * 0.125 * t)
            sub_drone = 0.28 * breath * sine(bass_f, t)
            pad_env = 0.25 + 0.55 * (math.sin(math.pi * min(1.0, local_bar / bar_dur)) ** 0.7)
            pad = sum(sine(f, t) for f in pad_notes) / len(pad_notes)
            # Warm subtle sub-octave bowed swell (ZERO electronic sine bell pings!)
            sub_swell = 0.08 * math.sin(math.pi * min(1.0, local_bar / bar_dur)) * sine(bass_f * 0.5, t)
            samples[i] = soft_clip((sub_drone + 0.24 * pad_env * pad + sub_swell) * 0.68)

    elif mode == "cinema_act2_pulse":
        # 16s Act 2 Stem (D-minor 120 BPM): Adds driving dark 8th-note synth pulse + metallic suspense ticks
        dur = 16.0
        n = int(SAMPLE_RATE * dur)
        samples = [0.0] * n
        chords = [
            (73.42, [146.83, 220.00, 293.66, 349.23]),
            (58.27, [116.54, 174.61, 233.08, 293.66]),
            (49.00, [146.83, 196.00, 233.08, 293.66]),
            (55.00, [110.00, 164.81, 220.00, 277.18]),
        ]
        bar_dur = 4.0
        pulse_step = 0.25  # 120 BPM 8th-note pulse
        for i in range(n):
            t = i / SAMPLE_RATE
            bar_idx = int(t / bar_dur) % len(chords)
            bass_f, pad_notes = chords[bar_idx]
            local_bar = t % bar_dur
            local_pulse = t % pulse_step
            step_idx = int(t / pulse_step)
            accent = 1.0 if step_idx % 4 == 0 else 0.72
            pulse_env = accent * (0.28 + 0.72 * math.exp(-local_pulse * 12.0))
            bass_pulse = 0.44 * pulse_env * (
                sine(bass_f, t) + 0.45 * sine(bass_f * 2.0, t) + 0.16 * saw(bass_f * 2.0, t)
            )
            pad_env = 0.38 + 0.62 * (math.sin(math.pi * min(1.0, local_bar / bar_dur)) ** 0.5)
            pad = sum(sine(f, t) + 0.15 * sine(f * 1.004, t) for f in pad_notes) / (len(pad_notes) * 1.15)
            # Deep muted orchestral timpani / contrabass thump on bar downbeats (ZERO 1760Hz electronic dings!)
            low_thump = (
                0.24 * math.exp(-local_pulse * 14.0) * sine(46.0 + 24.0 * math.exp(-local_pulse * 22.0), local_pulse)
                if step_idx % 4 == 0
                else 0.0
            )
            samples[i] = soft_clip((bass_pulse + 0.30 * pad_env * pad + low_thump) * 0.78)

    elif mode == "cinema_act3_climax":
        # 16s Act 3 Climax Stem (D-minor 120 BPM): Full theatrical brassy ostinato + soaring strings + cinema war drums
        dur = 16.0
        n = int(SAMPLE_RATE * dur)
        samples = [0.0] * n
        chords = [
            (73.42, [146.83, 220.00, 293.66, 349.23, 587.33]),
            (58.27, [116.54, 174.61, 233.08, 293.66, 523.25]),
            (49.00, [146.83, 196.00, 233.08, 293.66, 466.16]),
            (55.00, [110.00, 164.81, 220.00, 277.18, 554.37]),
        ]
        bar_dur = 4.0
        pulse_step = 0.125  # Driving 16th-note climax ostinato
        drum_step = 0.5     # Heavy cinematic taiko/tom beat every 0.5s
        for i in range(n):
            t = i / SAMPLE_RATE
            bar_idx = int(t / bar_dur) % len(chords)
            bass_f, pad_notes = chords[bar_idx]
            local_pulse = t % pulse_step
            local_drum = t % drum_step
            # Massive brassy sub-ostinato
            ostinato_env = 0.32 + 0.68 * math.exp(-local_pulse * 16.0)
            brass_bass = 0.48 * ostinato_env * (
                sine(bass_f, t)
                + 0.55 * sine(bass_f * 2.0, t)
                + 0.28 * saw(bass_f * 2.0, t)
                + 0.14 * saw(bass_f * 3.0, t)
            )
            # Soaring high tension strings wall
            strings = sum(
                sine(f, t) + 0.25 * sine(f * 1.005, t) + 0.12 * triangle(f * 2.0, t)
                for f in pad_notes
            ) / (len(pad_notes) * 1.35)
            # Cinematic low tom/drum hit
            drum_f = 42.0 + 68.0 * math.exp(-local_drum * 22.0)
            drum = 0.46 * math.exp(-local_drum * 8.5) * sine(drum_f, local_drum)
            samples[i] = soft_clip((brass_bass + 0.42 * strings + drum) * 0.86)

    elif mode == "cinema_thriller":
        # 16s dark A24 / Hans Zimmer pulsing sub-bass + moody ambient strings + distant synth pulse
        dur = 16.0
        n = int(SAMPLE_RATE * dur)
        samples = [0.0] * n
        # D minor -> Bb major -> G minor -> A suspended tension progression (4s per chord)
        chords = [
            (73.42, [146.83, 220.00, 293.66, 349.23]),
            (58.27, [116.54, 174.61, 233.08, 293.66]),
            (49.00, [146.83, 196.00, 233.08, 293.66]),
            (55.00, [110.00, 164.81, 220.00, 277.18]),
        ]
        bar_dur = 4.0
        pulse_step = 0.25  # 120 BPM 8th-note sub pulse
        for i in range(n):
            t = i / SAMPLE_RATE
            bar_idx = int(t / bar_dur) % len(chords)
            bass_f, pad_notes = chords[bar_idx]
            local_bar = t % bar_dur
            local_pulse = t % pulse_step
            # Deep cinematic pulsing bass (dark Hans Zimmer ostinato)
            pulse_env = 0.45 + 0.55 * math.exp(-local_pulse * 9.5)
            sub_bass = 0.42 * pulse_env * (sine(bass_f, t) + 0.35 * sine(bass_f * 2.0, t))
            # Wide dark swelling strings pad
            pad_env = 0.4 + 0.6 * (math.sin(math.pi * min(1.0, local_bar / bar_dur)) ** 0.55)
            pad = sum(
                sine(f, t) + 0.18 * sine(f * 1.003, t) for f in pad_notes
            ) / (len(pad_notes) * 1.18)
            # Subtle high tension shimmer harmonic in bar 3 & 4
            shimmer = (
                0.08 * math.sin(2.0 * math.pi * 880.0 * t) * (0.5 + 0.5 * math.sin(2.0 * math.pi * 0.5 * t))
                if bar_idx >= 2
                else 0.0
            )
            samples[i] = soft_clip((sub_bass + 0.34 * pad_env * pad + shimmer) * 0.72)

    else:  # tense
        notes = [146.83, 146.83, 174.61, 164.81]
        step_dur = 0.5
        for i in range(n):
            t = i / SAMPLE_RATE
            idx = int(t / step_dur)
            f = notes[idx % len(notes)]
            local_t = t % step_dur
            pulse = math.exp(-local_t * 5.0)
            samples[i] = (0.25 * pulse * sine(f, t) + 0.12 * sine(f / 2.0, t)) * 0.6

    # Smooth loop boundaries
    fade = int(SAMPLE_RATE * 0.08)
    for i in range(fade):
        w = i / fade
        samples[i] *= w
        samples[n - 1 - i] *= w
    return samples


def gen_sfx(kind: str) -> list[float]:
    rng = random.Random(42)

    if kind == "sub_drop":
        # 1.45s theatrical cinema sub-bass drop (115Hz -> 28Hz with dark chest punch & long tail)
        dur = 1.45
        n = int(SAMPLE_RATE * dur)
        out = []
        phase = 0.0
        for i in range(n):
            t = i / SAMPLE_RATE
            freq = 28.0 + 88.0 * math.exp(-t * 8.5)
            phase += 2.0 * math.pi * freq / SAMPLE_RATE
            sub = math.sin(phase) * math.exp(-t * 2.1)
            harm = 0.25 * math.sin(phase * 2.0) * math.exp(-t * 5.2)
            punch = (
                0.75 * math.exp(-t * 48.0) * rng.uniform(-1.0, 1.0)
                if t < 0.075
                else 0.0
            )
            out.append(soft_clip((0.95 * sub + harm + punch) * envelope(t, dur, 0.004, 0.22)))
        return out

    if kind == "riser_whoosh":
        # 1.65s dramatic thriller riser culminating in a sharp cinema whip-whoosh impact
        dur = 1.65
        n = int(SAMPLE_RATE * dur)
        out = []
        prev = 0.0
        phase = 0.0
        hit_t = 1.28
        for i in range(n):
            t = i / SAMPLE_RATE
            if t < hit_t:
                prog = t / hit_t
                amp = (prog ** 2.2) * 0.85
                freq = 130.0 * (2.0 ** (prog * 3.2))
                phase += 2.0 * math.pi * freq / SAMPLE_RATE
                tone = 0.38 * math.sin(phase) + 0.2 * math.sin(phase * 1.5)
                alpha = 0.02 + 0.5 * (prog ** 1.7)
                noise = rng.uniform(-1.0, 1.0)
                prev = prev + alpha * (noise - prev)
                out.append(soft_clip(amp * (tone + 0.8 * prev)))
            else:
                dt = t - hit_t
                sub_hit = 0.9 * math.exp(-dt * 9.0) * sine(46.0 + 95.0 * math.exp(-dt * 24.0), dt)
                air = 0.55 * math.exp(-dt * 12.0) * rng.uniform(-1.0, 1.0)
                out.append(soft_clip((sub_hit + air) * envelope(dt, dur - hit_t, 0.002, 0.08)))
        return out

    if kind == "heartbeat":
        # 2.1s visceral cinema lub-dub heartbeat (3 deep low-passed pulses)
        dur = 2.1
        n = int(SAMPLE_RATE * dur)
        out = [0.0] * n
        for cycle in range(3):
            base_t = cycle * 0.68
            for offset, peak_f, gain in ((0.0, 56.0, 0.92), (0.17, 46.0, 0.68)):
                t0 = base_t + offset
                s_idx = int(t0 * SAMPLE_RATE)
                pulse_len = int(0.18 * SAMPLE_RATE)
                for j in range(pulse_len):
                    idx = s_idx + j
                    if idx >= n:
                        break
                    dt = j / SAMPLE_RATE
                    f = peak_f * math.exp(-dt * 4.5) + 26.0
                    env = math.sin(math.pi * min(1.0, dt / 0.03)) if dt < 0.015 else math.exp(-(dt - 0.015) * 18.0)
                    out[idx] += gain * env * (sine(f, dt) + 0.25 * sine(f * 1.9, dt))
        return [soft_clip(v * 0.88) for v in out]

    if kind == "glitch_hit":
        # 0.48s heavy sci-fi data-shatter glitch + sub punch impact
        dur = 0.48
        n = int(SAMPLE_RATE * dur)
        out = []
        slice_len = int(SAMPLE_RATE * 0.024)
        for i in range(n):
            t = i / SAMPLE_RATE
            s_idx = i // slice_len
            sub_punch = 0.82 * math.exp(-t * 14.0) * sine(38.0 + 110.0 * math.exp(-t * 32.0), t)
            if s_idx % 4 == 2:
                glitch_val = 0.2 * rng.uniform(-1.0, 1.0)
            else:
                f = [1180.0, 620.0, 2340.0, 440.0, 1720.0][s_idx % 5]
                raw = saw(f, t) + 0.65 * rng.uniform(-1.0, 1.0)
                glitch_val = (round(raw * 5.0) / 5.0) * math.exp(-t * 4.5)
            out.append(soft_clip((sub_punch + 0.58 * glitch_val) * envelope(t, dur, 0.002, 0.06)))
        return out

    if kind == "silence":
        # 0.25s clean digital silence helper for Remotion audio-data fallback
        return [0.0] * int(SAMPLE_RATE * 0.25)

    if kind == "riser":
        # 2.3s cinematic ascending tension riser (white noise sweep + rising synth + shimmer)
        dur = 2.3
        n = int(SAMPLE_RATE * dur)
        out = []
        prev = 0.0
        phase = 0.0
        for i in range(n):
            t = i / SAMPLE_RATE
            prog = t / dur
            # Exponential build peaking just before end, abrupt breath cut at tail
            amp = (prog ** 2.1) * (1.0 if prog < 0.96 else (1.0 - prog) / 0.04)
            freq = 160.0 * (2.0 ** (prog * 3.1))
            phase += 2.0 * math.pi * freq / SAMPLE_RATE
            tone = 0.42 * math.sin(phase) + 0.22 * math.sin(phase * 1.5)
            # Swept filtered noise
            alpha = 0.02 + 0.45 * (prog ** 1.8)
            noise = rng.uniform(-1.0, 1.0)
            prev = prev + alpha * (noise - prev)
            out.append(soft_clip(amp * (tone + 0.72 * prev) * 0.82))
        return out

    if kind == "boom":
        # 0.95s cinematic sub-bass drop impact (instant transient + deep sub sweep 125Hz -> 32Hz)
        dur = 0.95
        n = int(SAMPLE_RATE * dur)
        out = []
        phase = 0.0
        for i in range(n):
            t = i / SAMPLE_RATE
            freq = 32.0 + 98.0 * math.exp(-t * 15.0)
            phase += 2.0 * math.pi * freq / SAMPLE_RATE
            sub = math.sin(phase) * math.exp(-t * 3.4)
            # Punchy chest transient in first 45ms
            punch = (
                0.65 * math.exp(-t * 55.0) * rng.uniform(-1.0, 1.0)
                if t < 0.06
                else 0.0
            )
            val = soft_clip((0.92 * sub + punch) * envelope(t, dur, 0.003, 0.14))
            out.append(val)
        return out

    if kind == "glitch":
        # 0.34s futuristic cyber glitch burst
        dur = 0.34
        n = int(SAMPLE_RATE * dur)
        out = []
        slice_len = int(SAMPLE_RATE * 0.028)
        for i in range(n):
            t = i / SAMPLE_RATE
            s_idx = i // slice_len
            if s_idx % 3 == 1:
                # Micro stutter silence/crackle
                val = 0.18 * rng.uniform(-1.0, 1.0)
            else:
                f = [920.0, 1480.0, 410.0, 2150.0, 680.0][s_idx % 5]
                raw = saw(f, t) + 0.55 * rng.uniform(-1.0, 1.0)
                # 4-bit quantization crunch
                val = round(raw * 6.0) / 6.0
            out.append(0.62 * envelope(t, dur, 0.004, 0.05) * val)
        return out

    if kind == "tick":
        # 2.0s rhythmic suspense stopwatch tick-tock (4 ticks at 120 BPM)
        dur = 2.0
        n = int(SAMPLE_RATE * dur)
        out = [0.0] * n
        for beat in range(4):
            start_idx = int(beat * 0.5 * SAMPLE_RATE)
            freq = 2850.0 if beat % 2 == 0 else 2100.0
            for j in range(int(0.08 * SAMPLE_RATE)):
                idx = start_idx + j
                if idx >= n:
                    break
                dt = j / SAMPLE_RATE
                click = math.exp(-dt * 145.0) * (sine(freq, dt) + 0.4 * sine(freq * 1.7, dt))
                thump = 0.35 * math.exp(-dt * 28.0) * sine(65.0, dt)
                out[idx] = soft_clip(0.75 * click + thump)
        return out

    if kind == "whoosh_hit":
        # 0.48s fast sweeping air whoosh snapping into a crisp transition impact
        dur = 0.48
        n = int(SAMPLE_RATE * dur)
        out = []
        prev = 0.0
        for i in range(n):
            t = i / SAMPLE_RATE
            if t < 0.24:
                p = t / 0.24
                alpha = 0.06 + 0.38 * p
                prev = prev + alpha * (rng.uniform(-1.0, 1.0) - prev)
                out.append(0.78 * (p ** 1.3) * prev)
            else:
                dt = t - 0.24
                hit = math.exp(-dt * 18.0) * sine(95.0 - 45.0 * min(1.0, dt * 8.0), dt)
                air = math.exp(-dt * 12.0) * prev * 0.4
                prev = prev + 0.15 * (rng.uniform(-1.0, 1.0) - prev)
                out.append(soft_clip(0.85 * hit + air))
        return out

    if kind == "shutter":
        # Crisp Sony mirrorless mechanical dual-curtain camera shutter click (~0.18s)
        dur = 0.18
        n = int(SAMPLE_RATE * dur)
        out = [0.0] * n
        for click_t, gain, freq in ((0.008, 0.85, 3400.0), (0.048, 0.65, 2400.0)):
            s_idx = int(click_t * SAMPLE_RATE)
            for j in range(int(0.032 * SAMPLE_RATE)):
                idx = s_idx + j
                if idx >= n:
                    break
                dt = j / SAMPLE_RATE
                noise = rng.uniform(-1.0, 1.0)
                snap = math.exp(-dt * 190.0) * (0.55 * noise + 0.45 * sine(freq, dt))
                body = 0.35 * math.exp(-dt * 95.0) * sine(420.0, dt)
                out[idx] += gain * (snap + body)
        return [soft_clip(v) for v in out]

    if kind == "ocean_wave":
        # Gentle evening ocean wave rolling ashore (~4.5s warm filtered surf wash)
        dur = 4.5
        n = int(SAMPLE_RATE * dur)
        out = []
        prev1 = 0.0
        prev2 = 0.0
        for i in range(n):
            t = i / SAMPLE_RATE
            swell = math.sin(math.pi * (t / dur)) ** 1.6
            noise = rng.uniform(-1.0, 1.0)
            alpha = 0.015 + 0.075 * swell
            prev1 = prev1 + alpha * (noise - prev1)
            prev2 = prev2 + (alpha * 0.65) * (prev1 - prev2)
            out.append(0.55 * swell * prev2)
        return out

    if kind == "pop":
        dur = 0.16
        n = int(SAMPLE_RATE * dur)
        return [
            0.72 * envelope(i / SAMPLE_RATE, dur, 0.004, 0.1)
            * sine(360 + 620 * (i / n), i / SAMPLE_RATE)
            for i in range(n)
        ]

    if kind == "cash":
        dur = 0.55
        n = int(SAMPLE_RATE * dur)
        out = []
        for i in range(n):
            t = i / SAMPLE_RATE
            if t < 0.12:
                val = sine(1567.98, t) * math.exp(-t * 14)
            else:
                dt = t - 0.12
                val = (sine(2093.0, dt) + 0.5 * sine(3135.96, dt)) * math.exp(-dt * 8)
            out.append(0.65 * val)
        return out

    if kind == "whoosh":
        dur = 0.34
        n = int(SAMPLE_RATE * dur)
        out = []
        prev = 0.0
        for i in range(n):
            t = i / SAMPLE_RATE
            env = math.sin(math.pi * (t / dur))
            noise = rng.uniform(-1.0, 1.0)
            alpha = 0.08 + 0.36 * env
            prev = prev + alpha * (noise - prev)
            out.append(0.75 * env * prev)
        return out

    if kind == "ding":
        dur = 0.65
        n = int(SAMPLE_RATE * dur)
        return [
            0.65 * math.exp(-(i / SAMPLE_RATE) * 5.5)
            * (sine(1046.5, i / SAMPLE_RATE) + 0.35 * sine(2093.0, i / SAMPLE_RATE))
            for i in range(n)
        ]

    if kind == "alert":
        dur = 0.44
        n = int(SAMPLE_RATE * dur)
        out = []
        for i in range(n):
            t = i / SAMPLE_RATE
            f = 920.0 if (int(t / 0.11) % 2 == 0) else 690.0
            out.append(0.55 * envelope(t, dur, 0.008, 0.06) * triangle(f, t))
        return out

    if kind == "fail":
        dur = 0.58
        n = int(SAMPLE_RATE * dur)
        out = []
        for i in range(n):
            t = i / SAMPLE_RATE
            f = 392.0 - 210.0 * (t / dur)
            out.append(0.6 * envelope(t, dur, 0.01, 0.14) * triangle(f, t))
        return out

    # success
    dur = 0.65
    n = int(SAMPLE_RATE * dur)
    notes = [(0.0, 523.25), (0.12, 659.25), (0.24, 783.99), (0.36, 1046.5)]
    out = [0.0] * n
    for start, freq in notes:
        s_idx = int(start * SAMPLE_RATE)
        for i in range(s_idx, n):
            dt = (i - s_idx) / SAMPLE_RATE
            out[i] += 0.35 * math.exp(-dt * 7.0) * sine(freq, dt)
    return out


def main():
    base = Path(__file__).resolve().parent.parent / "public" / "assets"
    for mode in (
        "cinema_act1_ambient",
        "cinema_act2_pulse",
        "cinema_act3_climax",
        "cinema_thriller",
        "cyber_beat",
        "suspense",
        "doc_piano",
        "upbeat",
        "chill",
        "tense",
    ):
        write_wav(base / "bgm" / f"{mode}.wav", gen_bgm_loop(mode))
    for sfx in (
        "sub_drop",
        "riser_whoosh",
        "heartbeat",
        "glitch_hit",
        "silence",
        "riser",
        "boom",
        "glitch",
        "tick",
        "whoosh_hit",
        "shutter",
        "ocean_wave",
        "pop",
        "cash",
        "whoosh",
        "ding",
        "alert",
        "fail",
        "success",
    ):
        write_wav(base / "sfx" / f"{sfx}.wav", gen_sfx(sfx))
    print(f"Generated upgraded studio sound design assets in {base}")


if __name__ == "__main__":
    main()
