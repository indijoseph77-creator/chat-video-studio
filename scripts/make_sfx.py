import math
import os
import random
import struct
import wave

OUT_DIR = "public/sfx"
SR = 44100


def write_wav(name, samples):
    path = os.path.join(OUT_DIR, name)
    if os.path.exists(path) and os.path.getsize(path) > 100:
        print(f"SKIP {path}")
        return
    pcm = [int(max(-1.0, min(1.0, s)) * 32767.0) for s in samples]
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(struct.pack("<" + "h" * len(pcm), *pcm))
    print(f"OK {path} ({len(pcm)} samples)")


def make_type_click():
    rng = random.Random(42)
    n = int(SR * 0.045)
    out = []
    for i in range(n):
        t = i / SR
        click = math.sin(2.0 * math.pi * 2400.0 * t) * math.exp(-180.0 * t)
        thump = math.sin(2.0 * math.pi * 190.0 * t) * math.exp(-110.0 * t)
        noise = rng.uniform(-1.0, 1.0) * math.exp(-140.0 * t)
        out.append(0.38 * click + 0.32 * thump + 0.35 * noise)
    return out


def make_pop_chime():
    n = int(SR * 0.28)
    out = []
    for i in range(n):
        t = i / SR
        env = min(1.0, t / 0.01) * math.exp(-10.0 * t)
        s = 0.65 * math.sin(2.0 * math.pi * 784.0 * t) + 0.35 * math.sin(2.0 * math.pi * 1176.0 * t)
        out.append(0.75 * s * env)
    return out


def make_gasp_alert():
    n = int(SR * 0.38)
    out = []
    phase = 0.0
    for i in range(n):
        t = i / SR
        freq = 320.0 + 1150.0 * ((t / 0.38) ** 1.4)
        phase += 2.0 * math.pi * freq / SR
        env = min(1.0, t / 0.025) * math.exp(-3.4 * t)
        out.append(0.75 * math.sin(phase) * env)
    return out


def make_bass_boom():
    n = int(SR * 0.72)
    out = []
    phase = 0.0
    for i in range(n):
        t = i / SR
        freq = 36.0 + 88.0 * math.exp(-9.0 * t)
        phase += 2.0 * math.pi * freq / SR
        env = min(1.0, t / 0.008) * math.exp(-3.6 * t)
        out.append(math.tanh(2.1 * math.sin(phase) * env) * 0.9)
    return out


def make_sad_whine():
    n = int(SR * 1.25)
    out = []
    phase = 0.0
    for i in range(n):
        t = i / SR
        vibrato = 1.0 + 0.025 * math.sin(2.0 * math.pi * 6.0 * t)
        freq = 440.0 * math.exp(-0.92 * t) * vibrato
        phase += 2.0 * math.pi * freq / SR
        env = min(1.0, t / 0.04) * math.exp(-1.45 * t)
        out.append(0.65 * (0.75 * math.sin(phase) + 0.25 * math.sin(2.0 * phase)) * env)
    return out


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    write_wav("type_click.wav", make_type_click())
    write_wav("pop_chime.wav", make_pop_chime())
    write_wav("gasp_alert.wav", make_gasp_alert())
    write_wav("bass_boom.wav", make_bass_boom())
    write_wav("sad_whine.wav", make_sad_whine())


if __name__ == "__main__":
    main()
