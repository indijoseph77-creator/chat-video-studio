import array
import glob
import json
import math
import os
import random
import struct
import subprocess
import tempfile
import wave

SR = 44100
PPQ = 480
EXTS = (".mp3", ".wav", ".ogg", ".m4a")
STAGE2_DELAY = 0.36  # Must match src/ChatVideo.tsx STAGE2_DELAY!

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
    "\U0001F92B": "smug_pop",
    "\U0001F485": "cool_flex",
    "\u2764": "smug_pop",
    "\U0001F928": "gasp_shock",
    "\U0001F607": "smug_pop",
    "\U0001F970": "smug_pop",
    "\U0001F3A4": "cool_flex",
    "\U0001F913": "smug_pop",
    "\U0001F9EA": "cool_flex",
    "\U0001F4F8": "gasp_shock",
    "\U0001F4DE": "gasp_shock",
    "\U0001F525": "bass_boom",
    "\U0001F972": "cry_fail",
}


def find_asset(folder, stem):
    for ext in EXTS:
        p = os.path.join(folder, stem + ext)
        if os.path.exists(p) and os.path.getsize(p) > 200:
            return p
    return None


def find_sf2():
    for pattern in (
        "/usr/share/sounds/sf2/FluidR3_GM.sf2",
        "/usr/share/sounds/sf2/*.sf2",
        "/usr/share/soundfonts/*.sf2",
    ):
        hits = sorted(glob.glob(pattern))
        if hits:
            return hits[0]
    return None


def vlq(n):
    out = [n & 0x7F]
    n >>= 7
    while n:
        out.append((n & 0x7F) | 0x80)
        n >>= 7
    return bytes(reversed(out))


class MidiWriter:
    def __init__(self, bpm=120):
        self.bpm = bpm
        self.events = []  # (tick, order, bytes)

    def _sec_to_tick(self, sec):
        return int(round(sec * (self.bpm / 60.0) * PPQ))

    def program(self, ch, prog, tick=0):
        self.events.append((tick, 0, bytes([0xC0 | ch, prog & 0x7F])))

    def bend(self, ch, val, sec):
        v = max(0, min(16383, int(val)))
        self.events.append((self._sec_to_tick(sec), 1, bytes([0xE0 | ch, v & 0x7F, (v >> 7) & 0x7F])))

    def note(self, ch, pitch, vel, start_sec, dur_sec):
        t0 = self._sec_to_tick(start_sec)
        t1 = max(t0 + 8, self._sec_to_tick(start_sec + dur_sec))
        self.events.append((t0, 2, bytes([0x90 | ch, pitch & 0x7F, max(1, min(127, vel))])))
        self.events.append((t1, 1, bytes([0x80 | ch, pitch & 0x7F, 0])))

    def beat_note(self, ch, pitch, vel, start_beat, dur_beat):
        t0 = int(round(start_beat * PPQ))
        t1 = max(t0 + 10, int(round((start_beat + dur_beat) * PPQ)))
        self.events.append((t0, 2, bytes([0x90 | ch, pitch & 0x7F, max(1, min(127, vel))])))
        self.events.append((t1, 1, bytes([0x80 | ch, pitch & 0x7F, 0])))

    def save(self, path):
        mpqn = int(round(60_000_000 / self.bpm))
        all_ev = [(0, -1, b"\xFF\x51\x03" + mpqn.to_bytes(3, "big"))] + sorted(self.events, key=lambda e: (e[0], e[1]))
        body = bytearray()
        prev = 0
        for tick, _, msg in all_ev:
            dt = max(0, tick - prev)
            body.extend(vlq(dt))
            body.extend(msg)
            prev = tick
        body.extend(b"\x00\xFF\x2F\x00")
        hdr = b"MThd" + struct.pack(">IHHH", 6, 0, 1, PPQ)
        trk = b"MTrk" + struct.pack(">I", len(body)) + bytes(body)
        with open(path, "wb") as f:
            f.write(hdr + trk)


def decode_mono(path):
    cmd = ["ffmpeg", "-y", "-v", "error", "-i", path, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"]
    res = subprocess.run(cmd, capture_output=True, check=True)
    arr = array.array("h")
    arr.frombytes(res.stdout)
    return [x / 32768.0 for x in arr]


def render_midi_to_mono(sf2, midi_obj, max_dur_sec, tmp_dir, tag, hp_hz=0):
    mid_p = os.path.join(tmp_dir, f"{tag}.mid")
    wav_p = os.path.join(tmp_dir, f"{tag}.wav")
    midi_obj.save(mid_p)
    subprocess.run(
        ["fluidsynth", "-ni", "-g", "1.1", "-T", "wav", "-F", wav_p, "-r", str(SR), sf2, mid_p],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    af = f"atrim=0:{max_dur_sec:.3f},afade=t=out:st={max(0.0, max_dur_sec - 0.08):.3f}:d=0.08"
    if hp_hz > 0:
        af = f"highpass=f={hp_hz}," + af
    cmd = [
        "ffmpeg", "-y", "-v", "error", "-i", wav_p,
        "-af", af, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-",
    ]
    res = subprocess.run(cmd, capture_output=True, check=True)
    arr = array.array("h")
    arr.frombytes(res.stdout)
    samples = [x / 32768.0 for x in arr]
    peak = max((abs(x) for x in samples), default=0.0)
    if peak > 0.01:
        gain = 0.90 / peak
        samples = [x * gain for x in samples]
    return samples


def build_sf2_sfx_pack(sf2, tmp_dir):
    pack = {}

    # Soft muted smartphone/laptop key taps (replaces loud hollow woodblock)
    def make_soft_key_tap(seed, fc_hz, body_hz, tag):
        rng_k = random.Random(seed)
        dur_k = 0.024
        nk = int(SR * dur_k)
        raw_i16 = array.array("h", [0] * nk)
        for i in range(nk):
            t = i / SR
            nz = rng_k.uniform(-1.0, 1.0) * math.exp(-420.0 * t)
            body = math.sin(2.0 * math.pi * body_hz * t) * math.exp(-450.0 * t) * 0.25
            attack = min(1.0, t / 0.0008)
            s = max(-0.98, min(0.98, (nz * 0.78 + body) * attack))
            raw_i16[i] = int(s * 32767)
        in_wav = os.path.join(tmp_dir, f"{tag}_in.wav")
        with wave.open(in_wav, "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            wf.writeframes(raw_i16.tobytes())
        af = (
            f"highpass=f=240,"
            f"equalizer=f={fc_hz}:width_type=o:width=1.2:g=5,"
            f"lowpass=f=3200,"
            f"afade=t=out:st=0.012:d=0.012"
        )
        res = subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-i", in_wav, "-af", af,
             "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"],
            capture_output=True, check=True,
        )
        arr = array.array("h")
        arr.frombytes(res.stdout)
        samples = [x / 32768.0 for x in arr]
        peak = max((abs(x) for x in samples), default=0.0)
        if peak > 0.005:
            gain = 0.55 / peak
            samples = [x * gain for x in samples]
        return samples

    pack["type_vars"] = [
        make_soft_key_tap(11, 1850, 175, "kt1"),
        make_soft_key_tap(23, 2150, 195, "kt2"),
        make_soft_key_tap(37, 2450, 185, "kt3"),
        make_soft_key_tap(53, 1980, 165, "kt4"),
        make_soft_key_tap(71, 2300, 205, "kt5"),
    ]

    # Tiny send pop click
    m = MidiWriter(120)
    m.program(0, 12)  # Marimba
    m.note(0, 84, 105, 0.0, 0.08)
    m.note(0, 91, 95, 0.035, 0.09)
    pack["send_pop"] = render_midi_to_mono(sf2, m, 0.16, tmp_dir, "send_pop")

    # Bright sparkle reply chime (Celesta + Glockenspiel)
    m = MidiWriter(120)
    m.program(0, 8)  # Celesta
    m.program(1, 9)  # Glockenspiel
    for i, n in enumerate((76, 79, 83, 88)):
        m.note(0, n, 95, i * 0.032, 0.42)
        m.note(1, n + 12, 65, i * 0.032, 0.35)
    pack["reply_chime"] = render_midi_to_mono(sf2, m, 0.60, tmp_dir, "reply_chime")

    # Smug quirky double marimba pop
    m = MidiWriter(120)
    m.program(0, 12)  # Marimba
    m.note(0, 74, 115, 0.0, 0.12)
    m.note(0, 79, 124, 0.075, 0.18)
    m.note(9, 76, 75, 0.075, 0.05)
    pack["smug_pop"] = render_midi_to_mono(sf2, m, 0.32, tmp_dir, "smug_pop")

    # Cool flex brass chord stab
    m = MidiWriter(120)
    m.program(0, 61)  # Brass Section
    m.program(1, 33)  # Finger Bass
    for n in (67, 71, 74, 79):
        m.note(0, n, 112, 0.0, 0.36)
    m.note(1, 43, 120, 0.0, 0.38)
    m.note(9, 36, 115, 0.0, 0.12)
    m.note(9, 49, 85, 0.0, 0.30)  # crash shimmer
    pack["cool_flex"] = render_midi_to_mono(sf2, m, 0.56, tmp_dir, "cool_flex")

    # Cheeky laugh bounce (fast Pizzicato ascending run)
    m = MidiWriter(120)
    m.program(0, 45)  # Pizzicato Strings
    m.program(1, 13)  # Xylophone
    for i, n in enumerate((72, 75, 77, 79, 84)):
        m.note(0, n, 118, i * 0.07, 0.14)
        m.note(1, n + 12, 78, i * 0.07, 0.10)
    pack["laugh_bounce"] = render_midi_to_mono(sf2, m, 0.55, tmp_dir, "laugh_bounce")

    # Dramatic gasp shock (Orchestra Hit tritone sting!)
    m = MidiWriter(120)
    m.program(0, 55)  # Orchestra Hit
    m.program(1, 48)  # String Ensemble
    m.note(0, 63, 127, 0.0, 0.38)
    m.note(0, 69, 127, 0.0, 0.38)
    m.note(0, 75, 115, 0.0, 0.38)
    m.note(1, 87, 88, 0.02, 0.34)
    pack["gasp_shock"] = render_midi_to_mono(sf2, m, 0.58, tmp_dir, "gasp_shock")

    # Angry hit (low Timpani + Brass slam)
    m = MidiWriter(120)
    m.program(0, 47)  # Timpani
    m.program(1, 61)  # Brass Section
    m.note(0, 48, 127, 0.0, 0.42)
    m.note(0, 36, 127, 0.0, 0.42)
    for n in (51, 52, 58):
        m.note(1, n, 118, 0.0, 0.28)
    m.note(9, 38, 115, 0.0, 0.12)
    pack["angry_hit"] = render_midi_to_mono(sf2, m, 0.52, tmp_dir, "angry_hit")

    # Bass boom (Real Taiko Drum + clean deep 808 sub drop layer)
    m = MidiWriter(120)
    m.program(0, 116)  # Taiko Drum
    m.note(0, 42, 127, 0.0, 0.65)
    m.note(0, 35, 127, 0.0, 0.65)
    m.note(9, 36, 127, 0.0, 0.30)
    taiko = render_midi_to_mono(sf2, m, 0.85, tmp_dir, "taiko")
    sub = []
    ph = 0.0
    n_sub = int(SR * 0.85)
    for i in range(n_sub):
        t = i / SR
        f = 36.0 + 72.0 * math.exp(-10.5 * t)
        ph += 2 * math.pi * f / SR
        env = min(1.0, t / 0.004) * math.exp(-3.1 * t)
        sub.append(math.tanh(1.55 * math.sin(ph) * env) * 0.82)
    boom = [max(-0.98, min(0.98, 0.62 * (taiko[i] if i < len(taiko) else 0.0) + 0.68 * sub[i])) for i in range(n_sub)]
    pack["bass_boom"] = boom

    # Classic comedy fail Trombone ("wah-wah-wah-waaaah" with real pitch bend!)
    m = MidiWriter(120)
    m.program(0, 57)  # Trombone
    m.note(0, 55, 115, 0.00, 0.25)
    m.note(0, 54, 115, 0.29, 0.25)
    m.note(0, 53, 115, 0.58, 0.25)
    m.note(0, 52, 122, 0.87, 0.66)
    m.bend(0, 8192, 0.00)
    m.bend(0, 8192, 0.96)
    for step in range(1, 14):
        frac = step / 13.0
        m.bend(0, int(8192 - 2800 * (frac ** 1.25)), 0.96 + frac * 0.52)
    m.bend(0, 8192, 1.56)
    pack["cry_fail"] = render_midi_to_mono(sf2, m, 1.62, tmp_dir, "cry_fail")

    # Subtle airy swoosh only for dramatic wide zoom-out cuts
    rng = random.Random(42)
    wn = int(SR * 0.22)
    bp = 0.0
    whoosh = []
    for i in range(wn):
        u = i / wn
        env = math.sin(math.pi * u) ** 1.6
        bp += (0.08 + 0.22 * math.sin(math.pi * u)) * (rng.uniform(-1.0, 1.0) - bp)
        whoosh.append(bp * env * 0.55)
    pack["whoosh"] = whoosh

    # Group-join chime (warm ascending celesta/marimba chord)
    m = MidiWriter(120)
    m.program(0, 8)
    m.program(1, 12)
    for i, n in enumerate((67, 72, 76, 79)):
        m.note(0, n, 106, i * 0.055, 0.50)
        m.note(1, n - 12, 82, i * 0.055, 0.25)
    pack["join_chime"] = render_midi_to_mono(sf2, m, 0.78, tmp_dir, "join_chime")

    pack["backspace_vars"] = [
        make_soft_key_tap(91, 1280, 140, "bs1"),
        make_soft_key_tap(97, 1450, 152, "bs2"),
        make_soft_key_tap(103, 1360, 134, "bs3"),
    ]

    return pack


def build_sf2_comedy_bgm(sf2, out_wav, tmp_dir):
    # 124 BPM sneaky bouncy comedy pizzicato groove (8 bars = 32 beats, exact loop!)
    bpm = 124
    m = MidiWriter(bpm)
    m.program(0, 45)  # Pizzicato Strings (sneaky prank melody)
    m.program(1, 12)  # Marimba (playful counter-hits)
    m.program(2, 32)  # Acoustic Bass (bouncy walking bass)

    # Classic cheeky C minor / harmonic-minor bounce
    bass_notes = [
        (0, 48), (1, 51), (2, 55), (3, 48),
        (4, 53), (5, 51), (6, 50), (7, 47),
        (8, 48), (9, 51), (10, 55), (11, 56),
        (12, 55), (13, 53), (14, 50), (15, 43),
    ]
    for bar_off in (0, 16):
        for b, note in bass_notes:
            m.beat_note(2, note, 98, bar_off + b, 0.42)
            # soft kick on even beats, cheeky rimshot on odd beats
            if b % 2 == 0:
                m.beat_note(9, 36, 92, bar_off + b, 0.25)
            else:
                m.beat_note(9, 37, 74, bar_off + b, 0.16)
            m.beat_note(9, 42, 48, bar_off + b + 0.5, 0.12)

    pizz_riff = [
        (0.0, 72), (0.5, 75), (1.0, 79), (2.0, 78), (2.5, 79), (3.0, 75),
        (4.0, 77), (4.5, 75), (5.0, 74), (6.0, 71), (6.5, 74), (7.0, 72),
        (8.0, 72), (8.5, 75), (9.0, 79), (10.0, 80), (10.5, 79), (11.0, 75),
        (12.0, 74), (12.5, 77), (13.0, 75), (13.5, 74), (14.0, 72), (15.0, 71),
    ]
    for bar_off in (0, 16):
        for b, note in pizz_riff:
            m.beat_note(0, note, 96 if bar_off == 0 else 104, bar_off + b, 0.28)
            if bar_off == 16:
                m.beat_note(1, note + 12, 62, bar_off + b, 0.22)
        m.beat_note(9, 76, 58, bar_off + 7.5, 0.1)
        m.beat_note(9, 77, 58, bar_off + 15.5, 0.1)

    mid_p = os.path.join(tmp_dir, "comedy_bgm.mid")
    raw_wav = os.path.join(tmp_dir, "comedy_bgm_raw.wav")
    m.save(mid_p)
    subprocess.run(
        ["fluidsynth", "-ni", "-g", "1.0", "-T", "wav", "-F", raw_wav, "-r", str(SR), sf2, mid_p],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    loop_sec = 32.0 * (60.0 / bpm)
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error", "-i", raw_wav,
            "-af", f"atrim=0:{loop_sec:.6f},afade=t=in:st=0:d=0.015,afade=t=out:st={loop_sec - 0.025:.6f}:d=0.025",
            "-ar", str(SR), "-ac", "2", out_wav,
        ],
        check=True,
    )


def detect_sfx(msg):
    if msg.get("sfx"):
        return msg["sfx"]
    for ch in reversed(msg.get("text", "")):
        if ch in EMOJI_SFX:
            return EMOJI_SFX[ch]
    return "smug_pop"


def add_clip(bus, clip, start_sec, vol):
    start_i = int(round(start_sec * SR))
    if start_i < 0 or start_i >= len(bus):
        return
    n = min(len(clip), len(bus) - start_i)
    for j in range(n):
        bus[start_i + j] += clip[j] * vol


def fallback_beep(kind="pop"):
    n = int(SR * 0.25)
    f0 = 660.0 if kind == "pop" else 110.0
    return [math.sin(2 * math.pi * f0 * (i / SR)) * math.exp(-12.0 * (i / SR)) * 0.5 for i in range(n)]


def main():
    os.makedirs("public/audio", exist_ok=True)
    with open("src/data/script.json", "r", encoding="utf-8") as f:
        data = json.load(f)

    dur = float(data["duration"])
    total_samples = int(math.ceil(dur * SR)) + SR * 2
    bus = array.array("f", [0.0]) * total_samples

    sf2 = find_sf2()
    tmp_dir = tempfile.mkdtemp(prefix="mix_sf2_")
    try:
        sf2_pack = {}
        if sf2:
            print(f"FLUIDSYNTH_OK sf2={sf2}")
            sf2_pack = build_sf2_sfx_pack(sf2, tmp_dir)
        else:
            print("FLUIDSYNTH_MISSING (using minimal fallback)")

        cache = {}

        def get_sfx(name):
            if name in cache:
                return cache[name]
            found = find_asset("public/sfx", name)
            if found:
                print(f"REAL_SFX {name} <- {found}")
                clip = decode_mono(found)
            elif name in sf2_pack:
                clip = sf2_pack[name]
            else:
                clip = fallback_beep(name)
            cache[name] = clip
            return clip

        real_type = find_asset("public/sfx", "type_click")
        if real_type:
            print(f"REAL_SFX type_click <- {real_type}")
            type_vars = [decode_mono(real_type)]
        elif "type_vars" in sf2_pack:
            type_vars = sf2_pack["type_vars"]
        else:
            type_vars = [fallback_beep("pop")]

        send_pop = get_sfx("send_pop")
        chime = get_sfx("reply_chime")
        whoosh = get_sfx("whoosh")
        join_chime = get_sfx("join_chime")
        bs_vars = sf2_pack.get("backspace_vars", type_vars)
        rng = random.Random(2026)

        for m in data["messages"]:
            role = m["role"]
            if role == "banner":
                add_clip(bus, join_chime, m["startSec"] + 0.03, 0.72)
                continue
            if role == "gag_siri":
                chars = max(1, len(m["text"]))
                last_t = -1.0
                for i in range(chars):
                    if m["text"][i] == " ":
                        continue
                    t0 = m["startSec"] + (i / chars) * m["typeSec"] + rng.uniform(-0.004, 0.004)
                    if t0 - last_t < 0.085:
                        continue
                    last_t = t0
                    add_clip(bus, rng.choice(type_vars), t0, rng.uniform(0.17, 0.24))
                int_at = m["startSec"] + m["typeSec"]
                add_clip(bus, get_sfx("gasp_shock"), int_at + 0.02, 0.76)
                add_clip(bus, get_sfx("angry_hit"), int_at + 0.04, 0.45)
                bs_start = int_at + m.get("interruptSec", 0.85)
                bs_dur = m.get("backspaceSec", 0.88)
                for i in range(chars):
                    add_clip(bus, rng.choice(bs_vars), bs_start + (i / chars) * bs_dur, rng.uniform(0.18, 0.26))
                continue
            if role == "gag_dual":
                st = m["startSec"]
                add_clip(bus, whoosh, max(0.0, st - 0.04), 0.34)
                for off, vl in ((0.05, 0.40), (0.28, 0.36), (0.72, 0.32), (1.12, 0.36)):
                    add_clip(bus, chime, st + off, vl)
                t_dot = st + 0.10
                while t_dot < st + m.get("holdSec", 1.85) - 0.15:
                    add_clip(bus, rng.choice(type_vars), t_dot, rng.uniform(0.11, 0.16))
                    t_dot += 0.13
                continue
            if role == "card":
                st = m["startSec"]
                add_clip(bus, whoosh, max(0.0, st - 0.06), 0.48)
                add_clip(bus, get_sfx("bass_boom"), st + 0.03, 0.92)
                add_clip(bus, get_sfx("gasp_shock"), st + 0.05, 0.62)
                if m.get("sfx") == "terminated":
                    add_clip(bus, get_sfx("cry_fail"), st + 0.68, 0.80)
                continue
            if role == "user":
                chars = max(1, len(m["text"]))
                last_t = -1.0
                for i in range(chars):
                    if m["text"][i] == " ":
                        continue
                    t = m["startSec"] + (i / chars) * m["typeSec"] + rng.uniform(-0.004, 0.004)
                    if t - last_t < 0.085:
                        continue
                    last_t = t
                    add_clip(bus, rng.choice(type_vars), t, rng.uniform(0.16, 0.23))
                add_clip(bus, send_pop, m["startSec"] + m["typeSec"], 0.32)
            else:
                think_s = m.get("thinkSec", 0.65)
                reply_start = m["startSec"] + think_s
                reply_end = reply_start + m["typeSec"]
                stage2_at = reply_end + STAGE2_DELAY
                sfx_name = detect_sfx(m)
                zoom_mode = m.get("zoom", "punch")

                # Reply entry chime (Celesta sparkle)
                add_clip(bus, chime, reply_start, 0.42)

                # Emotion-matched real sampled SFX timed EXACTLY to Stage 2 emoji macro whip-zoom!
                if zoom_mode == "wide":
                    add_clip(bus, whoosh, max(0.0, m["startSec"] - 0.04), 0.38)
                    add_clip(bus, get_sfx(sfx_name), reply_end + 0.04, 0.65)
                else:
                    vol = 0.88 if sfx_name in ("bass_boom", "angry_hit", "gasp_shock") else 0.72
                    add_clip(bus, get_sfx(sfx_name), stage2_at - 0.02, vol)

        sfx_bus_path = os.path.join(tmp_dir, "_sfx_bus.wav")
        out_i16 = array.array("h", (int(max(-0.98, min(0.98, x)) * 32767) for x in bus[: int(dur * SR)]))
        with wave.open(sfx_bus_path, "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            wf.writeframes(out_i16.tobytes())

        bgm_path = find_asset("public/bgm", "bg_music")
        if bgm_path:
            print(f"REAL_BGM <- {bgm_path}")
            bgm_vol = "0.18"
        elif sf2:
            bgm_path = os.path.join(tmp_dir, "_sf2_bgm.wav")
            build_sf2_comedy_bgm(sf2, bgm_path, tmp_dir)
            print("SF2_COMEDY_BGM 124BPM pizzicato/marimba/bass/drums")
            bgm_vol = "0.24"
        else:
            bgm_path = None

        fade_out = max(0.0, dur - 2.2)
        master_path = "public/audio/master.wav"
        if bgm_path:
            filt = (
                f"[0:a]aresample={SR},aformat=channel_layouts=stereo,"
                f"highpass=f=30,acompressor=threshold=-16dB:ratio=2.5:attack=5:release=110[s];"
                f"[1:a]aresample={SR},aformat=channel_layouts=stereo,atrim=0:{dur:.2f},"
                f"equalizer=f=1100:width_type=o:width=1.6:g=-4,"
                f"volume={bgm_vol},afade=t=in:st=0:d=0.6,afade=t=out:st={fade_out:.2f}:d=2.2[b];"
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
        else:
            subprocess.run(
                [
                    "ffmpeg", "-y", "-v", "error",
                    "-i", sfx_bus_path,
                    "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
                    "-t", f"{dur:.2f}",
                    "-ar", str(SR),
                    "-ac", "2",
                    master_path,
                ],
                check=True,
            )
        size_mb = os.path.getsize(master_path) / (1024 * 1024)
        print(f"MASTER_AUDIO_OK {master_path} ({dur:.1f}s, {size_mb:.1f} MB)")
    finally:
        import shutil
        shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
