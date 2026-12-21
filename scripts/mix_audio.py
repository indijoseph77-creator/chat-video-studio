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
    for ch in reversed(msg.get("text", "")):
        if ch in EMOJI_SFX:
            return EMOJI_SFX[ch]
    return "smug_pop"


# Clean soft tactile phone/wood tap (NO harsh static buzz!)
def synth_soft_tap(pitch=1.0):
    n = int(SR * 0.032)
    out = []
    for i in range(n):
        t = i / SR
        f = (210.0 * pitch) * math.exp(-55.0 * t) + (110.0 * pitch)
        env = min(1.0, t / 0.002) * math.exp(-155.0 * t)
        s = math.sin(2.0 * math.pi * f * t) + 0.18 * math.sin(2.0 * math.pi * 680.0 * pitch * t) * math.exp(-260.0 * t)
        out.append(s * env * 0.55)
    return out


# Clean warm crystal chime (gentle notification bell)
def synth_reply_chime():
    n = int(SR * 0.42)
    notes = [(0.0, 1046.50), (0.045, 1318.51)]  # C6 -> E6 soft warm bell
    out = [0.0] * n
    for onset, freq in notes:
        s0 = int(onset * SR)
        for i in range(s0, n):
            t = (i - s0) / SR
            env = min(1.0, t / 0.006) * math.exp(-9.0 * t)
            bell = math.sin(2 * math.pi * freq * t) * 0.72 + math.sin(2 * math.pi * freq * 2.0 * t) * math.exp(-16.0 * t) * 0.14
            out[i] += bell * env * 0.30
    return out


# Clean soft marimba pop (replaces annoying squeaky chirp!)
def synth_smug_pop():
    n = int(SR * 0.18)
    out = []
    for i in range(n):
        t = i / SR
        env = min(1.0, t / 0.004) * math.exp(-22.0 * t)
        s = math.sin(2 * math.pi * 523.25 * t) * 0.8 + math.sin(2 * math.pi * 1046.5 * t) * math.exp(-38.0 * t) * 0.2
        out.append(s * env * 0.52)
    return out


# Clean warm chord blip (replaces shrill dial-up screech!)
def synth_cool_flex():
    n = int(SR * 0.36)
    freqs = (392.00, 493.88, 587.33)  # G major warm pluck
    out = [0.0] * n
    for idx, f in enumerate(freqs):
        s0 = int(idx * 0.03 * SR)
        for i in range(s0, n):
            t = (i - s0) / SR
            env = min(1.0, t / 0.006) * math.exp(-7.5 * t)
            out[i] += math.sin(2 * math.pi * f * t) * env * 0.28
    return out


# Clean light playful wooden arpeggio
def synth_laugh_bounce():
    notes = [(0.0, 587.33), (0.075, 659.25), (0.15, 783.99)]
    n = int(SR * 0.34)
    out = [0.0] * n
    for onset, f in notes:
        s0 = int(onset * SR)
        for i in range(s0, n):
            t = (i - s0) / SR
            env = min(1.0, t / 0.004) * math.exp(-16.0 * t)
            out[i] += math.sin(2 * math.pi * f * t) * env * 0.40
    return out


# Clean tense minor bell ping
def synth_gasp_shock():
    n = int(SR * 0.42)
    out = []
    for i in range(n):
        t = i / SR
        env = min(1.0, t / 0.005) * math.exp(-6.5 * t)
        s = (math.sin(2 * math.pi * 440.0 * t) + math.sin(2 * math.pi * 466.16 * t)) * 0.5
        out.append(s * env * 0.48)
    return out


# Clean tight muted tom/wood hit (NO static fart!)
def synth_angry_hit():
    n = int(SR * 0.24)
    out = []
    ph = 0.0
    for i in range(n):
        t = i / SR
        f = 135.0 * math.exp(-18.0 * t) + 58.0
        ph += 2 * math.pi * f / SR
        env = min(1.0, t / 0.003) * math.exp(-12.0 * t)
        out.append(math.tanh(1.6 * math.sin(ph) * env) * 0.72)
    return out


# Smooth deep 808 sub thud
def synth_bass_boom():
    n = int(SR * 0.78)
    out = []
    ph = 0.0
    for i in range(n):
        t = i / SR
        f = 42.0 + 78.0 * math.exp(-11.0 * t)
        ph += 2 * math.pi * f / SR
        env = min(1.0, t / 0.005) * math.exp(-3.6 * t)
        out.append(math.tanh(1.4 * math.sin(ph) * env) * 0.85)
    return out


# Soft gentle 3-note descending sad chime
def synth_cry_fail():
    notes = [(0.0, 392.00, 0.22), (0.24, 369.99, 0.22), (0.48, 329.63, 0.55)]
    n = int(SR * 1.1)
    out = [0.0] * n
    for onset, f, dur in notes:
        s0 = int(onset * SR)
        ln = int(dur * SR)
        for k in range(ln):
            if s0 + k >= n:
                break
            t = k / SR
            env = min(1.0, t / 0.015) * math.exp(-3.8 * (t / dur))
            out[s0 + k] += (math.sin(2 * math.pi * f * t) + 0.16 * math.sin(4 * math.pi * f * t)) * env * 0.42
    return out


# Soft warm Rhodes-style chill comedy groove (110 BPM, zero harsh hi-hat noise!)
def write_chill_bgm(path):
    spb = int(round(SR * 60.0 / 110.0))  # exact samples per beat
    n = spb * 16  # seamless 4-bar loop
    chords = [
        (261.63, 329.63, 392.00, 493.88),  # Cmaj7
        (220.00, 261.63, 329.63, 392.00),  # Am7
        (174.61, 220.00, 261.63, 329.63),  # Fmaj7
        (196.00, 246.94, 293.66, 329.63),  # G6
    ]
    pcm = array.array("h", [0] * n)
    for i in range(n):
        t = i / SR
        beat_idx = (i // spb) % 16
        bar = beat_idx // 4
        bt = (i % spb) / SR
        chord = chords[bar]

        # Warm electric piano chord swell every 2 beats
        c_pos = ((i % (spb * 2)) / SR)
        c_env = min(1.0, c_pos / 0.025) * math.exp(-1.9 * c_pos)
        keys = sum(math.sin(2 * math.pi * f * t) for f in chord) * 0.085 * c_env

        # Gentle bouncy bass root note
        b_env = min(1.0, bt / 0.01) * math.exp(-4.6 * bt)
        bass = math.sin(2 * math.pi * (chord[0] * 0.5) * t) * (0.20 if beat_idx % 2 == 0 else 0.11) * b_env

        # Soft rounded kick on beats 0 & 2
        kick = 0.0
        if beat_idx % 2 == 0 and bt < 0.25:
            kf = 52.0 + 68.0 * math.exp(-26.0 * bt)
            kick = math.sin(2 * math.pi * kf * bt) * math.exp(-15.0 * bt) * 0.22

        val = max(-0.95, min(0.95, keys + bass + kick))
        pcm[i] = int(val * 32767)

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
        tap_step = 2
        tap_vol = (0.28, 0.36)
    else:
        type_vars = [synth_soft_tap(p) for p in (0.94, 1.00, 1.06, 0.97)]
        tap_step = 3  # max ~6 soft taps/sec (zero buzz!)
        tap_vol = (0.20, 0.28)

    real_whoosh = find_asset("public/sfx", "whoosh")
    whoosh_clip = decode_mono(real_whoosh) if real_whoosh else None
    if real_whoosh:
        print(f"REAL_SFX whoosh <- {real_whoosh}")

    rng = random.Random(2026)
    chime = get_sfx("reply_chime")

    for m in data["messages"]:
        if m["role"] == "user":
            chars = max(1, len(m["text"]))
            for i in range(0, chars, tap_step):
                t = m["startSec"] + (i / chars) * m["typeSec"]
                add_clip(bus, rng.choice(type_vars), t, rng.uniform(*tap_vol))
        else:
            think_s = m.get("thinkSec", 0.7)
            reply_start = m["startSec"] + think_s
            reply_end = reply_start + m["typeSec"]
            sfx_name = detect_sfx(m)

            if whoosh_clip and m.get("zoom") == "wide":
                add_clip(bus, whoosh_clip, max(0.0, m["startSec"] - 0.04), 0.32)

            add_clip(bus, chime, reply_start, 0.36)
            vol = 0.62 if sfx_name in ("bass_boom", "angry_hit") else 0.42
            add_clip(bus, get_sfx(sfx_name), reply_end - 0.02, vol)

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
        bgm_vol = "0.18"
    else:
        auto_bgm = "public/audio/_auto_bgm.wav"
        write_chill_bgm(auto_bgm)
        bgm_path = auto_bgm
        print("CLEAN_CHILL_BGM 110BPM seamless 4-bar loop")
        bgm_vol = "0.24"

    fade_out = max(0.0, dur - 2.2)
    master_path = "public/audio/master.wav"
    filt = (
        f"[0:a]aresample={SR},aformat=channel_layouts=stereo[s];"
        f"[1:a]aresample={SR},aformat=channel_layouts=stereo,atrim=0:{dur:.2f},"
        f"volume={bgm_vol},afade=t=in:st=0:d=0.9,afade=t=out:st={fade_out:.2f}:d=2.2[b];"
        f"[s][b]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-15:TP=-1.5:LRA=11[out]"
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
