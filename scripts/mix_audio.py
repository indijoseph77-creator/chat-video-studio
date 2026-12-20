import array
import json
import math
import os
import random
import subprocess
import wave

SR = 44100
EXTS = (".mp3", ".wav", ".ogg", ".m4a")


def find_asset(folder, stem):
    for ext in EXTS:
        p = os.path.join(folder, stem + ext)
        if os.path.exists(p) and os.path.getsize(p) > 200:
            return p
    return None


def decode_mono(path):
    cmd = ["ffmpeg", "-y", "-v", "error", "-i", path, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"]
    res = subprocess.run(cmd, capture_output=True, check=True)
    arr = array.array("h")
    arr.frombytes(res.stdout)
    return [x / 32768.0 for x in arr]


def synth_type_click(seed=1, pitch=1.0):
    rng = random.Random(seed)
    n = int(SR * 0.042)
    out = []
    for i in range(n):
        t = i / SR
        body = math.sin(2.0 * math.pi * (165.0 * pitch) * t) * math.exp(-125.0 * t)
        snap = math.sin(2.0 * math.pi * (2850.0 * pitch) * t) * math.exp(-260.0 * t)
        nz = rng.uniform(-1.0, 1.0) * math.exp(-190.0 * t)
        out.append(0.45 * body + 0.30 * snap + 0.42 * nz)
    return out


def synth_pop_chime():
    n = int(SR * 0.38)
    out = []
    for i in range(n):
        t = i / SR
        e1 = min(1.0, t / 0.008) * math.exp(-9.0 * t)
        e2 = 0.0 if t < 0.06 else min(1.0, (t - 0.06) / 0.008) * math.exp(-8.0 * (t - 0.06))
        s = 0.55 * math.sin(2 * math.pi * 880 * t) * e1 + 0.45 * math.sin(2 * math.pi * 1318.5 * t) * e2
        s += 0.25 * math.sin(2 * math.pi * 1760 * t) * e2
        out.append(s * 0.78)
    return out


def synth_gasp_alert():
    n = int(SR * 0.36)
    rng = random.Random(9)
    out = []
    ph = 0.0
    for i in range(n):
        t = i / SR
        f = 280.0 + 980.0 * ((t / 0.36) ** 1.35)
        ph += 2 * math.pi * f / SR
        env = min(1.0, t / 0.025) * math.exp(-3.8 * t)
        breath = rng.uniform(-1.0, 1.0) * math.exp(-6.0 * t) * 0.2
        out.append((0.68 * math.sin(ph) + breath) * env)
    return out


def synth_bass_boom():
    n = int(SR * 0.9)
    out = []
    ph = 0.0
    for i in range(n):
        t = i / SR
        f = 34.0 + 96.0 * math.exp(-8.5 * t)
        ph += 2 * math.pi * f / SR
        env = min(1.0, t / 0.005) * math.exp(-3.1 * t)
        out.append(math.tanh(2.8 * math.sin(ph) * env) * 0.92)
    return out


def synth_sad_whine():
    n = int(SR * 1.15)
    out = []
    ph = 0.0
    for i in range(n):
        t = i / SR
        vib = 1.0 + 0.02 * math.sin(2 * math.pi * 5.8 * t)
        f = 420.0 * math.exp(-0.95 * t) * vib
        ph += 2 * math.pi * f / SR
        env = min(1.0, t / 0.05) * math.exp(-1.7 * t)
        out.append((0.65 * math.sin(ph) + 0.22 * math.sin(2 * ph)) * env * 0.72)
    return out


def synth_whoosh():
    rng = random.Random(21)
    n = int(SR * 0.42)
    out = []
    prev = 0.0
    for i in range(n):
        t = i / SR
        env = math.sin(math.pi * (t / 0.42)) ** 1.4
        alpha = 0.08 + 0.35 * (t / 0.42)
        prev = prev + alpha * (rng.uniform(-1.0, 1.0) - prev)
        out.append(prev * env * 0.85)
    return out


def write_auto_bgm(path):
    dur = 8.0
    n = int(SR * dur)
    chords = [
        (261.63, 329.63, 392.00),  # C
        (220.00, 261.63, 329.63),  # Am
        (174.61, 220.00, 261.63),  # F
        (196.00, 246.94, 293.66),  # G
    ]
    pcm = []
    for i in range(n):
        t = i / SR
        bar = int(t // 2.0) % 4
        bt = t % 0.5
        chord = chords[bar]
        pluck_env = math.exp(-5.5 * bt) * min(1.0, bt / 0.008)
        pad = sum(math.sin(2 * math.pi * f * t) for f in chord) * 0.14 * pluck_env
        bass = math.sin(2 * math.pi * (chord[0] * 0.5) * t) * 0.18 * math.exp(-3.0 * (t % 1.0))
        kick_t = t % 1.0
        kick = math.sin(2 * math.pi * (55 + 75 * math.exp(-22 * kick_t)) * kick_t) * math.exp(-16 * kick_t) * 0.22
        val = max(-0.95, min(0.95, pad + bass + kick))
        pcm.append(int(val * 32767))
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(array.array("h", pcm).tobytes())


def add_clip(bus, clip, start_sec, vol):
    start_i = int(round(start_sec * SR))
    if start_i < 0 or start_i >= len(bus):
        return
    n = min(len(clip), len(bus) - start_i)
    for j in range(n):
        bus[start_i + j] += clip[j] * vol


def main():
    os.makedirs("public/audio", exist_ok=True)
    with open("src/data/script.json", "r", encoding="utf-8") as f:
        data = json.load(f)

    dur = float(data["duration"])
    total_samples = int(math.ceil(dur * SR)) + SR
    bus = array.array("f", [0.0]) * total_samples

    cache = {}
    fallbacks = {
        "pop_chime": synth_pop_chime,
        "gasp_alert": synth_gasp_alert,
        "bass_boom": synth_bass_boom,
        "sad_whine": synth_sad_whine,
        "whoosh": synth_whoosh,
    }

    def get_sfx(name):
        if name in cache:
            return cache[name]
        found = find_asset("public/sfx", name)
        if found:
            print(f"REAL_SFX {name} <- {found}")
            clip = decode_mono(found)
        else:
            print(f"FALLBACK_SFX {name}")
            clip = fallbacks.get(name, synth_pop_chime)()
        cache[name] = clip
        return clip

    real_type = find_asset("public/sfx", "type_click")
    if real_type:
        print(f"REAL_SFX type_click <- {real_type}")
        type_vars = [decode_mono(real_type)]
    else:
        print("FALLBACK_SFX type_click (4 mechanical variations)")
        type_vars = [
            synth_type_click(1, 0.94),
            synth_type_click(2, 1.00),
            synth_type_click(3, 1.06),
            synth_type_click(4, 0.98),
        ]

    rng = random.Random(101)
    for m in data["messages"]:
        if m["role"] == "user":
            chars = max(1, len(m["text"]))
            step = 2 if chars > 18 else 1
            for i in range(0, chars, step):
                t = m["startSec"] + (i / chars) * m["typeSec"] + rng.uniform(-0.008, 0.008)
                add_clip(bus, rng.choice(type_vars), t, rng.uniform(0.24, 0.34))
        else:
            sfx_name = m.get("sfx")
            if sfx_name:
                think_s = m.get("thinkSec", 1.0)
                when = m.get("sfxAt", "end")
                if when == "think":
                    t = m["startSec"]
                elif when == "reply":
                    t = m["startSec"] + think_s
                else:
                    t = m["startSec"] + think_s + m["typeSec"] - 0.04
                add_clip(bus, get_sfx(sfx_name), t, float(m.get("sfxVol", 0.72)))

    sfx_bus_path = "public/audio/_sfx_bus.wav"
    out_i16 = array.array("h", (int(max(-0.98, min(0.98, x)) * 32767) for x in bus[: int(dur * SR)]))
    with wave.open(sfx_bus_path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(out_i16.tobytes())

    bgm_path = find_asset("public/bgm", "bg_music")
    auto_bgm = None
    if bgm_path:
        print(f"REAL_BGM <- {bgm_path}")
        bgm_vol = "0.14"
    else:
        auto_bgm = "public/audio/_auto_bgm.wav"
        write_auto_bgm(auto_bgm)
        bgm_path = auto_bgm
        print("FALLBACK_BGM subtle chord groove")
        bgm_vol = "0.11"

    fade_out = max(0.0, dur - 2.5)
    master_path = "public/audio/master.wav"
    filt = (
        f"[0:a]aresample={SR},aformat=channel_layouts=stereo[s];"
        f"[1:a]aresample={SR},aformat=channel_layouts=stereo,atrim=0:{dur:.2f},"
        f"volume={bgm_vol},afade=t=in:st=0:d=1.2,afade=t=out:st={fade_out:.2f}:d=2.5[b];"
        f"[s][b]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[out]"
    )
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", sfx_bus_path,
            "-stream_loop", "-1", "-i", bgm_path,
            "-filter_complex", filt,
            "-map", "[out]",
            "-t", f"{dur:.2f}",
            "-ar", str(SR),
            "-ac", "2",
            master_path,
        ],
        check=True,
    )
    os.remove(sfx_bus_path)
    if auto_bgm and os.path.exists(auto_bgm):
        os.remove(auto_bgm)
    size_mb = os.path.getsize(master_path) / (1024 * 1024)
    print(f"MASTER_AUDIO_OK {master_path} ({dur:.1f}s, {size_mb:.1f} MB)")


if __name__ == "__main__":
    main()
