import json
import os
import shutil
import subprocess
import tempfile


def extract_emoji_hexes(script_path):
    with open(script_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    found = set()
    for m in data.get("messages", []):
        for ch in m.get("text", ""):
            cp = ord(ch)
            if (0x1F300 <= cp <= 0x1FAFF) or (0x2600 <= cp <= 0x27BF):
                found.add(f"{cp:x}")
    return found


def find_3d_png(folder):
    for rel in ("3D", os.path.join("Default", "3D")):
        d = os.path.join(folder, rel)
        if os.path.isdir(d):
            for fn in sorted(os.listdir(d)):
                if fn.lower().endswith(".png"):
                    return os.path.join(d, fn)
    return None


def main():
    os.makedirs("public/emoji", exist_ok=True)
    needed = extract_emoji_hexes("src/data/script.json")
    print(f"NEEDED_EMOJIS={len(needed)} {sorted(needed)}")
    emoji_map = {}

    if not needed:
        with open("src/data/emoji_map.json", "w", encoding="utf-8") as f:
            json.dump(emoji_map, f, indent=2)
        return

    tmp = tempfile.mkdtemp(prefix="fluent_emoji_")
    try:
        subprocess.run(
            [
                "git", "clone", "--depth", "1", "--single-branch",
                "https://github.com/microsoft/fluentui-emoji.git", tmp,
            ],
            check=True,
            timeout=180,
        )
        assets = os.path.join(tmp, "assets")
        if os.path.isdir(assets):
            for entry in os.listdir(assets):
                folder = os.path.join(assets, entry)
                meta_path = os.path.join(folder, "metadata.json")
                if not os.path.isfile(meta_path):
                    continue
                try:
                    with open(meta_path, "r", encoding="utf-8") as mf:
                        meta = json.load(mf)
                except Exception:
                    continue
                uni = str(meta.get("unicode", "")).strip().lower().replace(" ", "-")
                uni_clean = "-".join(p for p in uni.split("-") if p and p != "fe0f")
                if uni_clean in needed:
                    png = find_3d_png(folder)
                    if png:
                        out_name = f"{uni_clean}.png"
                        shutil.copy2(png, os.path.join("public/emoji", out_name))
                        emoji_map[uni_clean] = out_name
        print(f"FLUENT_3D_OK matched={len(emoji_map)}/{len(needed)}")
    except Exception as e:
        print(f"FLUENT_3D_WARN {e} (fallback to Noto Color Emoji)")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    with open("src/data/emoji_map.json", "w", encoding="utf-8") as f:
        json.dump(emoji_map, f, indent=2, sort_keys=True)


if __name__ == "__main__":
    main()
