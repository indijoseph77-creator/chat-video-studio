import array
import json
import math
import os
import random
import subprocess
import wave

SR = 44100
EXTS = (".mp3", ".wav", ".ogg", ".m4a")

EMOJI_SFX = {
    "\U0001F60C": "smug_pop",
    "\U0001F60F": "smug_pop",
    "\U0001F644": "smug_pop",
    "\U0001F971": "smug_pop",
    "\U0001F60E": "cool_flex",
    "\U0001F602": "laugh_bounce",
    "\U0001F923": "laugh_bounce",
    "\U0001F921": "laugh_bounce",
    "\U0001F633": "gasp_shock",
    "\U0001F440": "gasp_shock",
    "\U0001F610": "gasp_shock",
    "\U0001F914": "gasp_shock",
    "\U0001F62C": "gasp_shock",
    "\U0001F624": "angry_hit",
    "\U0001F621": "angry_hit",
    "\U0001F92C": "angry_hit",
    "\U0001F630": "bass_boom",
    "\U0001F628": "bass_boom",
    "\U0001F975": "bass_boom",
    "\U0001F480": "bass_boom",
    "\U0001F4A5": "bass_boom",
    "\U0001F62D": "cry_fail",
    "\U0001F97A": "cry_fail",
    "\U0001F979": "cry_fail",
    "\U0001F622": "cry_fail",
    "\U0001F494": "cry_fail",
}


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


def detect_sfx(msg):
    if msg.get("sfx"):
        return msg["sfx"]
    txt = msg.get("text", "")
    for ch in reversed(txt):
        if ch in EMOJI_SFX:
            return EMOJI_SFX[ch]
    return "smug_pop"


def synth_type_click(seed=1, pitch=1.0):
    rng = random.Random(seed)
    n = int(SR * 0.036)
    out = []
    lp = 0.0
    hp_prev = 0.0
    for i in range(n):
        t = i / SR
        nz = rng.uniform(-1.0, 1.0)
        # crisp keycap snap transient (high-passed noise burst)
        hp = nz - hp_prev
        hp_prev = 0.55 * hp_prev + 0.45 * nz
        snap = hp * math.exp(-320.0 * t) * 0.62
        # subtle tactile switch thock
        f = (340.0 * pitch) * math.exp(-45.0 * t) + 120.0 * pitch
        thock = math.sin(2.0 * math.pi * f * t) * math.exp(-190.0 * t) * 0.36
        # metallic spring ping hint
        lp = lp + 0.38 * (nz - lp)
        click = math.sin(2.0 * math.pi * (3400.0 * pitch) * t) * math.exp(-420.0 * t) * 0.25
        out.append(math.tanh((snap + thock + click + lp * math.exp(-260.0 * t) * 0.14) * 1.4))
    return out


def synth_whoosh():
    rng = random.Random(31)
    n = int(SR * 0.23)
    out = []
    bp1 = 0.0
    bp2 = 0.0
    for i in range(n):
        t = i / SR
        u = t / 0.23
        env = (math.sin(math.pi * u) ** 1.35) * 0.95
        cutoff = 0.07 + 0.48 * math.sin(math.pi * u)
        x = rng.uniform(-1.0, 1.0)
        bp1 += cutoff * (x - bp1)
        bp2 += (cutoff * 0.45) * (bp1 - bp2)
        out.append(math.tanh((bp1 - bp2) * 2.8) * env * 0.72)
    return out


def synth_reply_chime():
    n = int(SR * 0.46)
    notes = [(0.0, 1479.98), (0.032, 1864.66), (0.064, 2217.46)]  # bright F# major sparkle
    out = [0.0] * n
    for onset, freq in notes:
        s0 = int(onset * SR)
        for i in range(s0, n):
            t = (i - s0) / SR
            env = min(1.0, t / 0.004) * math.exp(-7.8 * t)
            bell = (
                0.62 * math.sin(2 * math.pi * freq * t)
                + 0.25 * math.sin(2 * math.pi * freq * 2.0 * t) * math.exp(-12.0 * t)
                + 0.13 * math.sin(2 * math.pi * freq * 3.01 * t) * math.exp(-18.0 * t)
            )
            out[i] += bell * env * 0.34
    return out


def synth_smug_pop():
    n = int(SR * 0.22)
    out = []
    ph = 0.0
    for i in range(n):
        t = i / SR
        f = 310.0 + 490.0 * (1.0 - math.exp(-26.0 * t))
        ph += 2 * math.pi * f / SR
        env = min(1.0, t / 0.006) * math.exp(-15.5 * t)
        s = math.sin(ph) + 0.28 * math.sin(2.0 * ph)
        out.append(math.tanh(s * 1.35) * env * 0.72)
    return out


def synth_cool_flex():
    n = int(SR * 0.40)
    out = []
    ph1 = 0.0
    ph2 = 0.0
    for i in range(n):
        t = i / SR
        f1 = 260.0 + 780.0 * ((t / 0.40) ** 0.85)
        ph1 += 2 * math.pi * f1 / SR
        ph2 += 2 * math.pi * (f1 * 1.498) / SR
        env = min(1.0, t / 0.015) * math.exp(-4.6 * t)
        saw = (math.sin(ph1) + 0.42 * math.sin(2 * ph1) + 0.22 * math.sin(3 * ph1))
        out.append(math.tanh((saw * 0.55 + math.sin(ph2) * 0.38) * 1.2) * env * 0.55)
    return out


def synth_laugh_bounce():
    n = int(SR * 0.50)
    out = [0.0] * n
    chirps = [(0.0, 540.0), (0.12, 620.0), (0.24, 580.0), (0.35, 670.0)]
    for onset, base in chirps:
        s0 = int(onset * SR)
        ln = int(0.11 * SR)
        ph = 0.0
        for k in range(ln):
            if s0 + k >= n:
                break
            t = k / SR
            f = base * (1.0 + 0.45 * math.sin(math.pi * (t / 0.11)))
            ph += 2 * math.pi * f / SR
            env = math.sin(math.pi * (t / 0.11)) ** 0.8
            out[s0 + k] += (math.sin(ph) + 0.4 * math.sin(2 * ph)) * env * 0.46
    return out


def synth_gasp_shock():
    rng = random.Random(77)
    n = int(SR * 0.34)
    out = []
    ph_sc = 0.0
    bp = 0.0
    for i in range(n):
        t = i / SR
        u = t / 0.34
        # record-scratch/shock stab + breathy gasp sweep
        f_sc = 1150.0 * math.exp(-7.5 * t) + 190.0 + 180.0 * math.sin(2 * math.pi * 24.0 * t)
        ph_sc += 2 * math.pi * f_sc / SR
        scratch = math.tanh(2.2 * math.sin(ph_sc)) * math.exp(-11.0 * t) * 0.48
        # tense air inhale
        nz = rng.uniform(-1.0, 1.0)
        bp += (0.16 + 0.32 * u) * (nz - bp)
        inhale = (nz - bp) * (math.sin(math.pi * u) ** 1.1) * 0.34
        # dissonant shock chime
        chord = (math.sin(2 * math.pi * 587.3 * t) + math.sin(2 * math.pi * 622.25 * t)) * math.exp(-7.5 * t) * 0.25
        out.append(math.tanh((scratch + inhale + chord) * 1.45) * 0.78)
    return out


def synth_angry_hit():
    rng = random.Random(55)
    n = int(SR * 0.38)
    out = []
    ph = 0.0
    for i in range(n):
        t = i / SR
        f = 185.0 * math.exp(-11.0 * t) + 62.0
        ph += 2 * math.pi * f / SR
        punch = math.sin(ph) * math.exp(-7.5 * t)
        nz = rng.uniform(-1.0, 1.0) * math.exp(-24.0 * t) * 0.55
        brass = (math.sin(2 * math.pi * 155.56 * t) + 0.65 * math.sin(2 * math.pi * 311.13 * t)) * math.exp(-5.8 * t) * 0.38
        out.append(math.tanh((punch * 1.3 + nz + brass) * 2.2) * 0.85)
    return out


def synth_bass_boom():
    rng = random.Random(13)
    n = int(SR * 1.05)
    out = []
    ph = 0.0
    for i in range(n):
        t = i / SR
        f = 34.0 + 128.0 * math.exp(-10.5 * t)
        ph += 2 * math.pi * f / SR
        sub = math.sin(ph)
        harm = 0.35 * math.sin(2.0 * ph) * math.exp(-5.0 * t)
        thwack = rng.uniform(-1.0, 1.0) * math.exp(-95.0 * t) * 0.42
        env = min(1.0, t / 0.004) * math.exp(-2.55 * t)
        out.append(math.tanh((sub + harm) * env * 3.4 + thwack) * 0.94)
    return out


def synth_cry_fail():
    # Classic comedic descending sad-horn "wah-wah-wah-waaaah"
    notes = [
        (0.00, 0.24, 392.00, 381.0),
        (0.26, 0.24, 369.99, 358.0),
        (0.52, 0.24, 349.23, 338.0),
        (0.78, 0.62, 329.63, 286.0),
    ]
    n = int(SR * 1.44)
    out = [0.0] * n
    for onset, dur, f0, f1 in notes:
        s0 = int(onset * SR)
        ln = int(dur * SR)
        ph = 0.0
        for k in range(ln):
            if s0 + k >= n:
                break
            t = k / SR
            u = t / dur
            vib = 1.0 + (0.028 * math.sin(2 * math.pi * 6.2 * t) if dur > 0.4 else 0.008 * math.sin(2 * math.pi * 5.0 * t))
            f = (f0 + (f1 - f0) * (u ** 1.3)) * vib
            ph += 2 * math.pi * f / SR
            env = min(1.0, t / 0.02) * min(1.0, (dur - t) / 0.05)
            horn = 0.62 * math.sin(ph) + 0.34 * math.sin(2 * ph) + 0.16 * math.sin(3 * ph)
            out[s0 + k] += math.tanh(horn * 1.35) * env * 0.54
    return out


def write_comedy_bgm(path):
    # 125 BPM exact 4-bar loop: 16 beats * 0.48s = 7.68s (seamless loop!)
    rng = random.Random(2026)
    beat = 0.48
    loop_dur = beat * 16
    n = int(round(SR * loop_dur))
    bass_seq = [130.81, 0, 155.56, 130.81, 174.61, 0, 155.56, 130.81,
                146.83, 0, 174.61, 146.83, 196.00, 185.00, 174.61, 146.83]
    mel_seq = [523.25, 0, 622.25, 0, 698.46, 739.99, 783.99, 0,
               698.46, 0, 622.25, 0, 587.33, 523.25, 493.88, 0]
    pcm = array.array("h", [0] * n)
    for i in range(n):
        t = i / SR
        bi = int(t // beat) % 16
        bt = t % beat
        val = 0.0

        # Sneaky pizzicato bass pluck
        bf = bass_seq[bi]
        if bf > 0:
            env = min(1.0, bt / 0.005) * math.exp(-9.5 * bt)
            val += (math.sin(2 * math.pi * bf * t) + 0.35 * math.sin(4 * math.pi * bf * t)) * env * 0.25

        # Playful xylophone / marimba pluck
        mf = mel_seq[bi]
        if mf > 0:
            env = min(1.0, bt / 0.004) * math.exp(-11.5 * bt)
            val += (math.sin(2 * math.pi * mf * t) + 0.22 * math.sin(6 * math.pi * mf * t) * math.exp(-22 * bt)) * env * 0.16

        # Crisp bouncy kick on even beats
        if bi % 2 == 0:
            kf = 54 + 105 * math.exp(-28 * bt)
            val += math.sin(2 * math.pi * kf * bt) * math.exp(-18 * bt) * 0.24

        # Tight off-beat closed hi-hat shimmer
        ht = (t + beat * 0.5) % beat
        if ht < 0.065:
            val += rng.uniform(-1.0, 1.0) * math.exp(-65.0 * ht) * 0.065

        pcm[i] = int(max(-0.95, min(0.95, val)) * 32767)

    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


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
    total_samples = int(math.ceil(dur * SR)) + SR * 2
    bus = array.array("f", [0.0]) * total_samples

    cache = {}
    fallbacks = {
        "whoosh": synth_whoosh,
        "reply_chime": synth_reply_chime,
        "smug_pop": synth_smug_pop,
        "cool_flex": synth_cool_flex,
        "laugh_bounce": synth_laugh_bounce,
        "gasp_shock": synth_gasp_shock,
        "angry_hit": synth_angry_hit,
        "bass_boom": synth_bass_boom,
        "cry_fail": synth_cry_fail,
    }

    def get_sfx(name):
        if name in cache:
            return cache[name]
        found = find_asset("public/sfx", name)
        if found:
            print(f"REAL_SFX {name} <- {found}")
            clip = decode_mono(found)
        else:
            clip = fallbacks.get(name, synth_smug_pop)()
        cache[name] = clip
        return clip

    real_type = find_asset("public/sfx", "type_click")
    if real_type:
        print(f"REAL_SFX type_click <- {real_type}")
        type_vars = [decode_mono(real_type)]
    else:
        type_vars = [
            synth_type_click(i + 1, p)
            for i, p in enumerate([0.90, 0.96, 1.00, 1.04, 1.09, 0.93, 1.02, 0.98])
        ]

    rng = random.Random(2026)
    whoosh = get_sfx("whoosh")
    chime = get_sfx("reply_chime")

    for m in data["messages"]:
        if m["role"] == "user":
            chars = max(1, len(m["text"]))
            step = 2 if chars > 20 else 1
            for i in range(0, chars, step):
                t = m["startSec"] + (i / chars) * m["typeSec"] + rng.uniform(-0.007, 0.007)
                add_clip(bus, rng.choice(type_vars), t, rng.uniform(0.32, 0.44))
            add_clip(bus, whoosh, max(0.0, m["startSec"] - 0.14), 0.34)
        else:
            think_s = m.get("thinkSec", 0.85)
            reply_start = m["startSec"] + think_s
            reply_end = reply_start + m["typeSec"]
            sfx_name = detect_sfx(m)

            # Layer 1: fast transition whoosh into reply focus
            add_clip(bus, whoosh, max(0.0, m["startSec"] - 0.04), 0.38)
            # Layer 2: bright sparkle notification chime when AI starts replying
            add_clip(bus, chime, reply_start, 0.56)
            # Layer 3: emotion-matched SFX on emoji snap-zoom!
            add_clip(bus, whoosh, max(0.0, reply_end - 0.07), 0.28)
            vol = 0.88 if sfx_name in ("bass_boom", "angry_hit") else 0.72
            add_clip(bus, get_sfx(sfx_name), reply_end - 0.03, vol)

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
        write_comedy_bgm(auto_bgm)
        bgm_path = auto_bgm
        print("AUTO_COMEDY_BGM 125BPM seamless 4-bar loop")
        bgm_vol = "0.16"

    fade_out = max(0.0, dur - 2.2)
    master_path = "public/audio/master.wav"
    filt = (
        f"[0:a]aresample={SR},aformat=channel_layouts=stereo,"
        f"acompressor=threshold=-16dB:ratio=3:attack=5:release=90[s];"
        f"[1:a]aresample={SR},aformat=channel_layouts=stereo,atrim=0:{dur:.2f},"
        f"equalizer=f=1200:width_type=o:width=1.5:g=-4,"
        f"volume={bgm_vol},afade=t=in:st=0:d=0.9,afade=t=out:st={fade_out:.2f}:d=2.2[b];"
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
