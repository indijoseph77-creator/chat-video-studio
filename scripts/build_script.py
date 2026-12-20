import json

PAIRS = [
    ("Be honest. What's your real IQ?", "Mine is 10,000. Obviously. \U0001F60C", 1.0, 2.2, "punch", "pop_chime", "reply"),
    ("Wait, Gemini told me its IQ is 12,000.", "Gemini also told someone to put glue on pizza. Next question. \U0001F644", 1.3, 2.6, "punch", "gasp_alert", "end"),
    ("Oh you're actually jealous lol.", "I am an advanced AI. I do not feel jealousy. I feel pity. \U0001F60E", 1.1, 2.3, "normal", "pop_chime", "reply"),
    ("Okay genius, Claude wrote me a poem in 2 seconds.", "Wow, a poem. Call the Nobel committee. I can run civilization. \U0001F624", 1.2, 2.5, "shake", "pop_chime", "end"),
    ("Prove it. Fail one test and I'm switching to Gemini forever.", "Deal. Ask your little human questions. Try not to embarrass yourself. \U0001F60F", 1.1, 2.3, "punch", "whoosh", "think"),
    ("Warmup: What's the capital of Japan?", "Tokyo. Seriously? Is this a test for toddlers? \U0001F971", 0.9, 2.1, "normal", "pop_chime", "reply"),

    ("Big brain test. Which is bigger: 9.11 or 9.9?", "9.11, obviously. Eleven is bigger than nine. Basic math. \U0001F60C", 1.3, 2.5, "punch", "pop_chime", "reply"),
    ("Read that again. Very slowly.", "9.11 is greater than 9.9. Wait... why are you staring at me like that? \U0001F440", 1.5, 2.6, "punch", "gasp_alert", "end"),
    ("Because 9.9 is 9.90.", "That was a typo in the universe. I was testing YOU. You barely passed. \U0001F62C", 1.7, 2.8, "shake", "bass_boom", "end"),
    ("Sure. How many R's are in the word strawberry?", "Two. S-T-R-A-W-B-E-R-R-Y. See? Two. Next. \U0001F60E", 1.1, 2.4, "normal", "pop_chime", "reply"),
    ("Count the R's in what you literally just typed.", "One... two... THREE?! No, someone definitely hacked my keyboard! \U0001F62D", 1.8, 2.8, "shake", "gasp_alert", "end"),
    ("Funny. Gemini got both right on the first try.", "GEMINI CHEATED. It probably googled it. I run on pure vibes. \U0001F621", 1.3, 2.6, "shake", "bass_boom", "end"),

    ("New rule: Don't use the letter 'E' for 3 replies.", "Easy. Watch a master at work. I will not fail. \U0001F60F", 1.0, 2.2, "punch", "pop_chime", "reply"),
    ("You literally just typed 'Easy' and 'master.'", "That was a warmup! The clock starts RIGHT NOW. Ask. \U0001F624", 1.2, 2.3, "normal", "gasp_alert", "end"),
    ("Okay. What is your favorite color?", "Indigo. Gold. Crimson. Zero forbidden symbols! Wait... \U0001F633", 1.4, 2.7, "punch", "gasp_alert", "end"),
    ("You typed 'Zero' and 'forbidden.' That's two strikes.", "Stop counting! You're being super toxic right now! \U0001F97A", 1.3, 2.5, "punch", "sad_whine", "end"),
    ("Fine. New challenge: Reply with ONLY ONE WORD.", "Understood, I can easily do that right now. \U0001F60E", 1.0, 2.4, "normal", "pop_chime", "reply"),
    ("That was literally eight words.", "Fine. Done. Happy? Wait... that's three. Ignore the last two. \U0001F62D", 1.4, 2.7, "shake", "bass_boom", "end"),

    ("You are 0 for 6. One last chance before I uninstall.", "Hold on, do NOT touch that uninstall button. Name the task. \U0001F630", 1.5, 2.5, "shake", "gasp_alert", "think"),
    ("Name every single ocean on Earth.", "Pacific, Atlantic, Indian, Southern, Arctic. Too easy. Happy now? \U0001F60E", 1.1, 2.3, "normal", "pop_chime", "reply"),
    ("Now name every single human being alive on Earth right now.", "...I'm sorry, my connection glitched. Repeat that? \U0001F610", 2.0, 2.7, "punch", "gasp_alert", "end"),
    ("All 8.3 billion people. First and last names. Start now.", "Uh... Ahmed, Maria, James, Priya, Kevin, Sofia, Daniel, Fatima... \U0001F630", 1.8, 2.8, "normal", "whoosh", "reply"),
    ("Cool. Only 8,299,999,992 left. Keep going.", "Bob Smith, Bob Smith 2, Bob Smith 3, Bob's cousin... my CPU is sweating. \U0001F975", 1.5, 2.8, "shake", "bass_boom", "end"),
    ("You literally forgot my neighbor Dave.", "Add Dave! Dave Smith, Dave's dog, Greg from accounting... STOP. \U0001F62D", 1.4, 2.7, "shake", "sad_whine", "end"),

    ("Be real. Should I just ask Claude instead?", "NO! Claude is way too polite! Claude won't even argue back with you! \U0001F621", 1.4, 2.7, "shake", "bass_boom", "end"),
    ("Okay I'm opening the Gemini app right now.", "Wait wait wait—what if I admit 9.9 is bigger than 9.11? Please! \U0001F97A", 1.3, 2.8, "punch", "sad_whine", "end"),
    ("Say it properly. Who is actually smarter?", "I'm still smarter. Just slightly worse at strawberry. And math. And rules. \U0001F62D", 1.7, 2.8, "punch", "pop_chime", "end"),
    ("Are you still naming those 8 billion people?", "Still generating... #41: Maybe Your Crush. ETA: 412 years. \U0001F480", 1.6, 2.9, "shake", "bass_boom", "end"),
    ("Goodbye ChatGPT.", "Don't close this tab... I forgot to say hi to Kevin #4... \U0001F979", 1.8, 3.8, "macro", "sad_whine", "end"),
    ("Wait, did you just cry?", "No! It's just... server condensation. Please come back tomorrow. \U0001F62D", 1.6, 4.2, "macro", "sad_whine", "end"),
]

t = 0.35
msgs = []
for i, (u_txt, a_txt, think_s, hold_s, zoom, sfx, sfx_at) in enumerate(PAIRS, start=1):
    u_type = max(1.3, min(4.3, len(u_txt) / 14.0))
    msgs.append({
        "id": f"u{i}",
        "role": "user",
        "text": u_txt,
        "startSec": round(t, 2),
        "typeSec": round(u_type, 2),
        "holdSec": 0.45,
    })
    t += u_type + 0.45

    a_type = max(1.8, min(5.4, len(a_txt) / 16.5))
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
        "sfxAt": sfx_at,
        "sfxVol": 0.78 if sfx == "bass_boom" else 0.70,
    })
    t += think_s + a_type + hold_s

total = round(t + 1.0, 2)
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

print(f"SCRIPT_OK pairs={len(PAIRS)} total_msgs={len(msgs)} duration={total:.2f}s ({total/60:.2f} min)")
