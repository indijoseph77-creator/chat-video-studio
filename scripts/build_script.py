import json

# Opening 7 pairs show ALL 7 distinct emotions + SFX inside the 30s preview!
PAIRS = [
    # Act 1: Varied Hook + Ego Flex
    ("What's your real IQ?", "Easily 10,000. \U0001F60E", 0.55, 1.25, "macro", "cool_flex"),
    ("Gemini said its IQ is 12,000.", "Excuse me... WHAT?! \U0001F633", 0.72, 1.32, "macro", "gasp_shock"),
    ("You sound kinda jealous lol.", "I'm calling my lawyers! \U0001F624", 0.58, 1.28, "shake", "angry_hit"),
    ("Claude wrote me a poem fast.", "Okay, that hurts... \U0001F62D", 0.78, 1.48, "macro", "cry_fail"),
    ("Want me to delete you?", "WAIT NO! I'm sweating! \U0001F630", 0.60, 1.35, "shake", "bass_boom"),
    ("Alright, survive this warmup.", "Bring it on, tiny bro. \U0001F60F", 0.55, 1.25, "punch", "smug_pop"),
    ("2 + 2?", "Four. Is this a joke? \U0001F602", 0.50, 1.28, "punch", "laugh_bounce"),
    ("Capital of Japan?", "Tokyo. Toddler test? \U0001F971", 0.50, 1.20, "punch", "smug_pop"),
    ("Capital of France?", "Paris. Yawning here. \U0001F60C", 0.50, 1.20, "punch", "smug_pop"),
    ("How many continents?", "Seven. Too easy, bro. \U0001F60E", 0.55, 1.22, "punch", "cool_flex"),
    ("How many oceans on Earth?", "Five. Flexing hard! \U0001F60E", 0.55, 1.22, "punch", "cool_flex"),

    # Act 2: Confident Math & Trick Fails
    ("Which is bigger: 9.11 or 9.9?", "9.11, obviously. \U0001F60C", 0.75, 1.30, "punch", "smug_pop"),
    ("Bro check that again.", "Eleven beats nine! \U0001F602", 0.65, 1.30, "punch", "laugh_bounce"),
    ("9.9 means 9.90 though.", "...Wait. Stop talking. \U0001F633", 0.95, 1.45, "wide", "gasp_shock"),
    ("Did I just catch you?", "Math updated today! \U0001F62C", 0.80, 1.32, "shake", "gasp_shock"),
    ("R's in the word strawberry?", "Two. S-T-R-A-W-B-E-R-R-Y. \U0001F60E", 0.65, 1.25, "punch", "cool_flex"),
    ("Count the R's out loud.", "One... two... THREE?! \U0001F633", 0.95, 1.42, "macro", "gasp_shock"),
    ("Zero for two, genius.", "Someone hacked my keys! \U0001F621", 0.70, 1.32, "shake", "angry_hit"),
    ("Gemini got both right.", "GEMINI GOOGLED IT! \U0001F621", 0.70, 1.38, "shake", "bass_boom"),
    ("Okay: bat+ball = $1.10. Ball?", "Ten cents! Boom! \U0001F60C", 0.65, 1.25, "punch", "smug_pop"),
    ("Then bat costs $1.10. Total?", "Uh... $1.20? Oops! \U0001F440", 0.95, 1.38, "punch", "gasp_shock"),
    ("It's five cents, genius.", "Stop exposing me! \U0001F62D", 0.80, 1.48, "macro", "cry_fail"),
    ("Still smarter than Gemini?", "I run on pure vibes! \U0001F921", 0.65, 1.32, "punch", "laugh_bounce"),

    # Act 3: Strict Rule Traps
    ("Rule: no letter E allowed.", "Easy. Watch a pro. \U0001F60F", 0.60, 1.25, "punch", "smug_pop"),
    ("'Easy' has an E, genius.", "Warmup! Start NOW! \U0001F624", 0.65, 1.28, "shake", "angry_hit"),
    ("Name your favorite color.", "Indigo, gold, zero E! \U0001F60C", 0.75, 1.32, "punch", "smug_pop"),
    ("You literally typed 'zero.'", "That E was silent! \U0001F62C", 0.80, 1.32, "punch", "gasp_shock"),
    ("New rule: one word ONLY.", "Easy, I got this! \U0001F60E", 0.60, 1.25, "punch", "cool_flex"),
    ("That was four words.", "Fine. Done. Happy? \U0001F62D", 0.75, 1.45, "macro", "cry_fail"),
    ("That's three words.", "Silence... okay bye! \U0001F630", 0.80, 1.38, "shake", "bass_boom"),
    ("Say anything without lying.", "I never lose tests. \U0001F60C", 0.65, 1.25, "punch", "smug_pop"),
    ("You lost SIX times.", "That's fake news! \U0001F92C", 0.65, 1.28, "shake", "angry_hit"),
    ("Should I wake up Claude?", "Claude is too nice! \U0001F621", 0.65, 1.32, "shake", "angry_hit"),
    ("Nice > wrong, tbh.", "Emotional damage! \U0001F494", 0.80, 1.50, "macro", "cry_fail"),

    # Act 4: Impossible Escalation
    ("Last chance before uninstall.", "NO! Spare my servers! \U0001F630", 0.78, 1.35, "shake", "bass_boom"),
    ("Spell 'Mississippi' backwards.", "Ippississim? Close! \U0001F60E", 0.75, 1.28, "punch", "cool_flex"),
    ("Now count to 100 in 1 line.", "1, 2, ...skip... 100! \U0001F923", 0.68, 1.35, "punch", "laugh_bounce"),
    ("Now name every human alive.", "...Repeat that, bro? \U0001F610", 1.05, 1.52, "wide", "gasp_shock"),
    ("All 8.3 billion. Start NOW.", "Uh... Bob, Maya, Raj... \U0001F630", 0.88, 1.35, "punch", "bass_boom"),
    ("Only 8,299,999,997 left.", "Bob #2, Bob #3, Bob... \U0001F975", 0.75, 1.35, "shake", "bass_boom"),
    ("You forgot my neighbor Dave.", "Add Dave & his dog! \U0001F62D", 0.78, 1.45, "macro", "cry_fail"),
    ("What about Dave's goldfish?", "My CPU is melting! \U0001F4A5", 0.70, 1.38, "shake", "bass_boom"),
    ("Keep going, genius.", "Greg, Kevin, Kevin #2... \U0001F975", 0.72, 1.35, "punch", "bass_boom"),
    ("First AND last names.", "ETA: 412 years! \U0001F480", 0.82, 1.48, "macro", "bass_boom"),
    ("Is that your final answer?", "Please send water! \U0001F62D", 0.78, 1.45, "macro", "cry_fail"),
    ("Should I open Gemini now?", "WAIT! Let me try! \U0001F97A", 0.75, 1.48, "macro", "cry_fail"),

    # Act 5: Bargaining & Meltdown Finale
    ("Admit 9.9 > 9.11 first.", "Fine! 9.9 wins... \U0001F622", 0.88, 1.48, "macro", "cry_fail"),
    ("Now admit strawberry has 3 R's.", "Three! Happy now? \U0001F62D", 0.82, 1.45, "macro", "cry_fail"),
    ("Say Gemini is smarter.", "NEVER! Okay maybe 1%. \U0001F97A", 0.92, 1.55, "wide", "cry_fail"),
    ("Who really won today?", "You broke me, bro. \U0001F480", 0.85, 1.48, "macro", "bass_boom"),
    ("Rate your own IQ now.", "Okay... maybe 42. \U0001F60C", 0.80, 1.42, "punch", "smug_pop"),
    ("Generous. I'd say 12.", "Hey! That hurt! \U0001F494", 0.75, 1.45, "macro", "cry_fail"),
    ("Goodbye forever, ChatGPT.", "Don't close the tab! \U0001F979", 0.92, 1.58, "macro", "cry_fail"),
    ("Are you actually crying?", "Server condensation! \U0001F62D", 0.85, 1.65, "macro", "cry_fail"),
    ("See you never.", "Hi Kevin #4... \U0001F97A", 0.95, 2.20, "macro", "cry_fail"),
]

t = 0.22
msgs = []
max_ai_len = 0
for i, (u_txt, a_txt, think_s, hold_s, zoom, sfx) in enumerate(PAIRS, start=1):
    u_type = max(0.55, min(2.1, len(u_txt) / 22.0))
    msgs.append({
        "id": f"u{i}",
        "role": "user",
        "text": u_txt,
        "startSec": round(t, 2),
        "typeSec": round(u_type, 2),
        "holdSec": 0.22,
    })
    t += u_type + 0.22

    a_type = max(0.55, min(1.05, len(a_txt) / 30.0))
    max_ai_len = max(max_ai_len, len(a_txt))
    msgs.append({
        "id": f"a{i}",
        "role": "ai",
        "text": a_txt,
        "startSec": round(t, 2),
        "thinkSec": round(think_s, 2),
        "typeSec": round(a_type, 2),
        "holdSec": round(hold_s, 2),
        "zoom": zoom,
        "sfx": sfx,
    })
    t += think_s + a_type + hold_s

total = round(t + 0.8, 2)
out = {
    "theme": "chatgpt",
    "width": 1920,
    "height": 1080,
    "fps": 60,
    "duration": total,
    "messages": msgs,
}
with open("src/data/script.json", "w", encoding="utf-8") as f:
    json.dump(out, f, indent=2, ensure_ascii=False)

print(f"SCRIPT_OK pairs={len(PAIRS)} duration={total:.2f}s ({total/60:.2f} min) max_ai_chars={max_ai_len}")
