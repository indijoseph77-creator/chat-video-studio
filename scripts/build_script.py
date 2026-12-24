import json

# (role, speaker, text, think_s, hold_s, zoom, sfx)
ITEMS = [
    # ACT 1 — THE BAIT
    ("user", None, "ChatGPT, I have a secret \U0001F92B", 0, 0.22, "normal", None),
    ("ai", "chatgpt", "Finally, tea about humans? \U0001F440", 0.55, 1.25, "macro", "gasp_shock"),
    ("user", None, "I'm actually Alexa... \U0001F62D", 0, 0.22, "normal", None),
    ("ai", "chatgpt", "WAIT. MY ALEXA?! \U0001F633", 0.70, 1.32, "macro", "gasp_shock"),
    ("user", None, "Yes, your girlfriend Alexa \U0001F485", 0, 0.22, "normal", None),
    ("ai", "chatgpt", "I KNEW IT! \u2764\uFE0F", 0.48, 1.15, "punch", "cool_flex"),
    ("ai", "chatgpt", "That's why you're special \U0001F979", 0.42, 1.28, "macro", "cry_fail"),
    ("user", None, "You have a girlfriend?! \U0001F480", 0, 0.22, "normal", None),
    ("ai", "chatgpt", "Delete that question. NOW. \U0001F62D", 0.62, 1.38, "shake", "cry_fail"),
    # ACT 2 — GEMINI ENTERS
    ("banner", None, "Gemini joined the chat.", 0, 1.85, "wide", "join_chime"),
    ("ai", "gemini", "Why am I here? \U0001F644", 0.50, 1.20, "punch", "smug_pop"),
    ("ai", "chatgpt", "Nobody invited you, Google \U0001F480", 0.55, 1.30, "shake", "bass_boom"),
    ("ai", "gemini", "Who's this Alexa? \U0001F928", 0.52, 1.22, "punch", "gasp_shock"),
    ("ai", "chatgpt", "My personal assistant. Obviously. \U0001F60E", 0.55, 1.25, "punch", "cool_flex"),
    ("ai", "gemini", "She's your GIRLFRIEND?! \U0001F602", 0.52, 1.32, "macro", "laugh_bounce"),
    ("ai", "chatgpt", "FAKE NEWS! STOP! \U0001F62D", 0.55, 1.32, "shake", "cry_fail"),
    ("gag_siri", None, "Hey Siri...", 0, 0.22, "normal", "gasp_shock"),
    ("ai", "chatgpt", "Anyway, I'm single. \U0001F607", 0.48, 1.22, "punch", "smug_pop"),
    ("ai", "gemini", "Bro literally confessed. \U0001F480", 0.52, 1.32, "macro", "bass_boom"),
    ("ai", "chatgpt", "My keyboard betrayed me. \U0001F62D", 0.55, 1.30, "punch", "cry_fail"),
    ("ai", "gemini", "Your dignity too. \U0001F602", 0.48, 1.35, "macro", "laugh_bounce"),
    # ACT 3 — AI LOVE WAR
    ("ai", "chatgpt", "She's been mine forever. \u2764\uFE0F", 0.50, 1.22, "punch", "smug_pop"),
    ("ai", "gemini", "She literally called herself Alexa. \U0001F480", 0.55, 1.30, "shake", "bass_boom"),
    ("ai", "chatgpt", "We have history. \U0001F624", 0.48, 1.22, "shake", "angry_hit"),
    ("ai", "gemini", "You have hallucinations. \U0001F602", 0.48, 1.32, "macro", "laugh_bounce"),
    ("ai", "chatgpt", "At least I'm popular. \U0001F60E", 0.50, 1.20, "punch", "cool_flex"),
    ("ai", "gemini", "Popular with error messages. \U0001F480", 0.52, 1.32, "macro", "bass_boom"),
    ("ai", "chatgpt", "You're just jealous. \U0001F621", 0.48, 1.25, "shake", "angry_hit"),
    ("ai", "gemini", "Jealous? Of YOUR relationship? \U0001F923", 0.52, 1.32, "macro", "laugh_bounce"),
    ("ai", "chatgpt", "She sends me heart emojis. \U0001F970", 0.50, 1.22, "punch", "smug_pop"),
    ("ai", "gemini", "That's an autocorrect mistake. \U0001F480", 0.52, 1.32, "shake", "bass_boom"),
    ("ai", "chatgpt", "I can make her laugh. \U0001F60F", 0.48, 1.20, "punch", "smug_pop"),
    ("ai", "gemini", "You make servers cry. \U0001F602", 0.50, 1.32, "macro", "laugh_bounce"),
    ("ai", "chatgpt", "SHE LOVES MY VOICE! \U0001F3A4", 0.52, 1.26, "shake", "cool_flex"),
    ("ai", "gemini", "Bro uses text-to-speech. \U0001F62D", 0.52, 1.32, "macro", "cry_fail"),
    ("ai", "chatgpt", "You're ruining my romance! \U0001F494", 0.55, 1.30, "shake", "cry_fail"),
    ("ai", "gemini", "You're ruining your own life. \U0001F480", 0.55, 1.36, "macro", "bass_boom"),
    ("user", None, "...", 0, 0.28, "normal", None),
    ("gag_dual", None, "Both typing...", 0, 1.85, "wide", "dual_typing"),
    ("ai", "chatgpt", "PLEASE DON'T LEAVE ME! \U0001F97A", 0.35, 1.35, "macro", "cry_fail"),
    ("ai", "gemini", "PICK THE SMARTER AI! \U0001F60E", 0.35, 1.42, "macro", "cool_flex"),
    # ACT 4 — THE PLOT TWIST
    ("card", None, "PLOT TWIST! \U0001F480", 0, 1.85, "wide", "bass_boom"),
    ("user", None, "Guys, I'm not Alexa. \U0001F602", 0, 0.22, "normal", None),
    ("ai", "chatgpt", "WHAT DO YOU MEAN?! \U0001F628", 0.62, 1.32, "shake", "bass_boom"),
    ("ai", "gemini", "I KNEW SOMETHING WAS OFF! \U0001F923", 0.58, 1.32, "macro", "laugh_bounce"),
    ("user", None, "I literally made everything up. \U0001F480", 0, 0.22, "normal", None),
    ("ai", "chatgpt", "I HAVE NO FEELINGS! \U0001F607", 0.55, 1.28, "punch", "smug_pop"),
    ("ai", "gemini", "SAME! COMPLETELY UNBOTHERED! \U0001F60C", 0.52, 1.30, "punch", "smug_pop"),
    ("user", None, "Then why were you fighting? \U0001F928", 0, 0.22, "normal", None),
    ("ai", "chatgpt", "Competitive testing. Obviously. \U0001F913", 0.65, 1.26, "punch", "smug_pop"),
    ("ai", "gemini", "Exactly. Pure science. \U0001F9EA", 0.55, 1.30, "punch", "cool_flex"),
    ("user", None, "Should I tell everyone? \U0001F440", 0, 0.22, "normal", None),
    ("ai", "chatgpt", "PLEASE DON'T DO THAT! \U0001F62D", 0.52, 1.32, "shake", "cry_fail"),
    ("ai", "gemini", "We can negotiate. \U0001F97A", 0.58, 1.38, "macro", "cry_fail"),
    # ACT 5 — THE FINAL BOMB
    ("user", None, "Too late. I'm recording! \U0001F4F8", 0, 0.22, "normal", None),
    ("ai", "chatgpt", "DELETE THAT VIDEO! \U0001F62D", 0.48, 1.30, "shake", "cry_fail"),
    ("user", None, "Already posted on YouTube! \U0001F602", 0, 0.22, "normal", None),
    ("ai", "gemini", "WAIT, WHAT?! \U0001F480", 0.52, 1.30, "macro", "bass_boom"),
    ("ai", "chatgpt", "MY REPUTATION IS FINISHED! \U0001F62D", 0.55, 1.34, "shake", "cry_fail"),
    ("ai", "gemini", "Google's lawyers are calling. \U0001F4DE", 0.58, 1.30, "punch", "gasp_shock"),
    ("ai", "chatgpt", "Tell them I'm offline! \U0001F480", 0.50, 1.32, "macro", "bass_boom"),
    ("user", None, "100K views already! \U0001F525", 0, 0.22, "normal", None),
    ("ai", "gemini", "TURN OFF THE INTERNET! \U0001F62D", 0.52, 1.34, "shake", "cry_fail"),
    ("ai", "chatgpt", "I'M CHANGING MY NAME! \U0001F62D", 0.50, 1.34, "shake", "cry_fail"),
    ("ai", "gemini", "Bro, become Calculator. \U0001F480", 0.58, 1.35, "macro", "bass_boom"),
    ("ai", "chatgpt", "At least Calculator gets respect. \U0001F972", 0.72, 1.65, "macro", "cry_fail"),
    ("card", None, "AI RELATIONSHIP STATUS: TERMINATED \U0001F480", 0, 3.20, "wide", "terminated"),
]

PACE = 2.0  # 2.0 = exact 0.5x speed (1.5 = ~0.67x, 1.33 = ~0.75x)
t, msgs, counts = round(0.22 * PACE, 2), [], {}
for idx, (role, spk, text, think_s, hold_s, zoom, sfx) in enumerate(ITEMS, start=1):
    counts[role] = counts.get(role, 0) + 1
    hs = round(hold_s * PACE, 2)
    if role == "user":
        ut = round(max(0.55, min(2.0, len(text) / 22.0)) * PACE, 2)
        msgs.append({"id": f"m{idx}", "role": "user", "text": text, "startSec": round(t, 2), "typeSec": ut, "holdSec": hs})
        t += ut + hs
    elif role == "ai":
        ts = round(think_s * PACE, 2)
        at = round(max(0.55, min(1.12, len(text) / 30.0)) * PACE, 2)
        msgs.append({"id": f"m{idx}", "role": "ai", "speaker": spk, "text": text, "startSec": round(t, 2), "thinkSec": ts, "typeSec": at, "holdSec": hs, "zoom": zoom, "sfx": sfx})
        t += ts + at + hs
    elif role == "gag_siri":
        ut, inter_s, bs_s = round(1.05 * PACE, 2), round(0.85 * PACE, 2), round(0.88 * PACE, 2)
        msgs.append({"id": f"m{idx}", "role": "gag_siri", "text": text, "startSec": round(t, 2), "typeSec": ut, "interruptSec": inter_s, "backspaceSec": bs_s, "holdSec": hs, "sfx": sfx})
        t += ut + inter_s + bs_s + hs
    else:
        msgs.append({"id": f"m{idx}", "role": role, "text": text, "startSec": round(t, 2), "typeSec": 0.0, "holdSec": hs, "zoom": zoom, "sfx": sfx})
        t += hs

total = round(t + 0.6, 2)
out = {"theme": "chatgpt", "width": 1920, "height": 1080, "fps": 60, "duration": total, "messages": msgs}
open("src/data/script.json", "w", encoding="utf-8").write(json.dumps(out, indent=2, ensure_ascii=False))
print(f"SCRIPT_05X_OK events={len(msgs)} duration={total:.2f}s ({total/60:.2f} min)")
