"""Generate placeholder SFX WAV files using only the Python stdlib.

Each sound is synthesized from math (no pip installs). Intended as a
placeholder until real recorded SFX are dropped into public/sfx/.
"""

import math
import os
import wave
from array import array

SAMPLE_RATE = 44100
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "sfx")

SOUNDS = {
    "type_click": 0.10,
    "pop_chime": 0.45,
    "gasp_alert": 0.55,
    "bass_boom": 0.60,
    "sad_whine": 0.70,
}


def _write_wav(name, samples):
    path = os.path.join(OUT_DIR, f"{name}.wav")
    if os.path.exists(path):
        return  # skip existing so real SFX are never overwritten
    pcm = array("h")
    for s in samples:
        pcm.append(int(max(-1.0, min(1.0, s)) * 32767))
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SAMPLE_RATE)
        w.writeframes(pcm.tobytes())
    print(f"wrote {path}")


def _env(length, attack=0.01, decay=0.05):
    """Simple AD envelope (sustain=0)."""
    a = int(attack * SAMPLE_RATE)
    d = int(decay * SAMPLE_RATE)
    env = []
    for i in range(length):
        if i < a:
            env.append(i / a)
        elif i < a + d:
            env.append(1.0 - (i - a) / d)
        else:
            env.append(0.0)
    return env


def type_click():
    length = int(0.10 * SAMPLE_RATE)
    samples = []
    for i in range(length):
        t = i / SAMPLE_RATE
        noise = (i * 2654435761 % 2 - 1)  # pseudo noise in {-1, 1}
        tone = math.sin(2 * math.pi * 1200 * t)
        s = 0.35 * noise + 0.15 * tone
        samples.append(s * _env([0], 0.002, 0.06)[i] if i < len(_env([0], 0.002, 0.06)) else s * 0.01)
    return samples


def pop_chime():
    length = int(0.45 * SAMPLE_RATE)
    samples = []
    env = _env(length, 0.005, 0.4)
    for i in range(length):
        t = i / SAMPLE_RATE
        s = 0.5 * math.sin(2 * math.pi * 880 * t) + 0.5 * math.sin(2 * math.pi * 1320 * t)
        samples.append(s * env[i])
    return samples


def gasp_alert():
    length = int(0.55 * SAMPLE_RATE)
    samples = []
    env = _env(length, 0.02, 0.5)
    for i in range(length):
        t = i / SAMPLE_RATE
        freq = 300 + 900 * (i / length)
        s = math.sin(2 * math.pi * freq * t)
        samples.append(s * env[i])
    return samples


def bass_boom():
    length = int(0.60 * SAMPLE_RATE)
    samples = []
    env = _env(length, 0.01, 0.55)
    for i in range(length):
        t = i / SAMPLE_RATE
        freq = 90 * (1 - 0.6 * (i / length))
        s = math.sin(2 * math.pi * freq * t)
        samples.append(0.9 * s * env[i])
    return samples


def sad_whine():
    length = int(0.70 * SAMPLE_RATE)
    samples = []
    env = _env(length, 0.05, 0.6)
    for i in range(length):
        t = i / SAMPLE_RATE
        freq = 180 * (1 - 0.5 * (i / length))
        s = math.sin(2 * math.pi * freq * t) + 0.5 * math.sin(2 * math.pi * freq * 2 * t)
        samples.append(0.5 * s * env[i])
    return samples


GENERATORS = {
    "type_click": type_click,
    "pop_chime": pop_chime,
    "gasp_alert": gasp_alert,
    "bass_boom": bass_boom,
    "sad_whine": sad_whine,
}


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for name, duration in SOUNDS.items():
        samples = GENERATORS[name]()
        _write_wav(name, samples)


if __name__ == "__main__":
    main()
