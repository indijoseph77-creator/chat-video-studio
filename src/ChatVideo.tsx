import { useCurrentFrame, useVideoConfig, Audio } from "remotion";
import script from "./data/script.json";

type Speaker = "user" | "ai" | "emoji";

interface DialogueEntry {
  t: number;
  speaker: Speaker;
  text: string;
  zoom: "input" | "reply" | "emoji" | "none";
  sfx?: string;
}

const WIDTH = script.width as number;
const HEIGHT = script.height as number;
const FPS = script.fps as number;
const TYPING_SPEED = (script.typingSpeed as number) || 26;

const dialogue = script.dialogue as DialogueEntry[];

const ZOOM: Record<string, { scale: number; x: number; y: number }> = {
  none: { scale: 1, x: 0, y: 0 },
  input: { scale: 1.15, x: 0, y: -210 },
  reply: { scale: 1.05, x: 0, y: -55 },
  emoji: { scale: 1.45, x: 0, y: -130 },
};

const CAM_TRANSITION_FRAMES = 0.45 * FPS;
const THINK_FRAMES = 0.9 * FPS;

export const ChatVideo = () => {
  const frame = useCurrentFrame();
  const time = frame / FPS;

  let active = dialogue[0];
  let activeIndex = 0;
  for (let i = 0; i < dialogue.length; i++) {
    if (dialogue[i].t <= time) {
      active = dialogue[i];
      activeIndex = i;
    } else {
      break;
    }
  }

  const prev = activeIndex > 0 ? dialogue[activeIndex - 1] : active;
  const transitionStart = active.t * FPS;
  const transitionEnd = transitionStart + CAM_TRANSITION_FRAMES;

  const prevTarget = ZOOM[prev.zoom];
  const nextTarget = ZOOM[active.zoom];

  let scale = nextTarget.scale;
  let camX = nextTarget.x;
  let camY = nextTarget.y;
  const zoomChanged =
    prevTarget.scale !== nextTarget.scale ||
    prevTarget.x !== nextTarget.x ||
    prevTarget.y !== nextTarget.y;
  if (frame >= transitionStart && frame <= transitionEnd && zoomChanged) {
    const p = (frame - transitionStart) / CAM_TRANSITION_FRAMES;
    scale = prevTarget.scale + (nextTarget.scale - prevTarget.scale) * p;
    camX = prevTarget.x + (nextTarget.x - prevTarget.x) * p;
    camY = prevTarget.y + (nextTarget.y - prevTarget.y) * p;
  }

  const entryStartFrame = active.t * FPS;
  const elapsed = Math.max(0, frame - entryStartFrame);
  const typingFrames = (active.text.length / TYPING_SPEED) * FPS;
  const typed = Math.floor(Math.min(1, elapsed / typingFrames) * active.text.length);
  const showCursor =
    active.speaker !== "emoji" &&
    elapsed < typingFrames &&
    Math.floor(frame / (FPS / 6)) % 2 === 0;
  const thinking = active.speaker === "ai" && elapsed < THINK_FRAMES;

  return (
    <div
      style={{
        width: WIDTH,
        height: HEIGHT,
        background: "#000000",
        position: "relative",
        overflow: "hidden",
        transform: `translate(${camX}px, ${camY}px) scale(${scale})`,
        transformOrigin: "center center",
      }}
    >
      {active.sfx && (
        <Audio
          src={`/sfx/${active.sfx}.wav`}
          offsetFrom={entryStartFrame}
          play={true}
        />
      )}

      {/* Chat area */}
      <div style={{ position: "absolute", top: 120, left: 0, right: 0, bottom: 260, display: "flex", flexDirection: "column", gap: 18, padding: "0 80px" }}>
        {active.speaker === "ai" && !thinking && typed === 0 ? (
          <div style={{ alignSelf: "flex-start" }}>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 5,
                    background: "#888",
                    animation: `pulse 1.4s ease-in-out infinite both`,
                    animationDelay: `${i * 0.2}s`,
                  }}
                />
              ))}
            </div>
            <style>{`
              @keyframes pulse {
                0%, 100% { transform: scale(0.6); opacity: 0.5; }
                50% { transform: scale(1); opacity: 1; }
              }
            `}</style>
          </div>
        ) : null}

        {active.speaker === "user" && (
          <div style={{ alignSelf: "flex-end", maxWidth: 720 }}>
            <div
              style={{
                display: "inline-block",
                padding: "14px 18px",
                borderRadius: 16,
                background: "#2a2a2a",
                color: "#fff",
                fontSize: 28,
                lineHeight: 1.25,
                fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
              }}
            >
              {active.text.slice(0, typed)}{showCursor ? "▋" : null}
            </div>
          </div>
        )}

        {active.speaker === "ai" && !thinking && typed > 0 && (
          <div style={{ alignSelf: "flex-start", maxWidth: 720 }}>
            <div
              style={{
                display: "inline-block",
                padding: "14px 18px",
                borderRadius: 16,
                background: "#ffffff",
                color: "#111",
                fontSize: 28,
                lineHeight: 1.25,
                fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
              }}
            >
              {active.text.slice(0, typed)}{showCursor ? "▋" : null}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              {["copy", "like", "dislike", "share", "refresh", "more"].map((icon) => (
                <button
                  key={icon}
                  type="button"
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 8,
                    border: "none",
                    background: "rgba(255,255,255,0.06)",
                    color: "#aaa",
                    cursor: "pointer",
                    fontSize: 18,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {icon === "copy" ? "📋" : icon === "like" ? "👍" : icon === "dislike" ? "👎" : icon === "share" ? "↗" : icon === "refresh" ? "⟳" : "⋮"}
                </button>
              ))}
            </div>
          </div>
        )}

        {active.speaker === "emoji" && (
          <div style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div
              style={{
                fontSize: 220,
                lineHeight: 1,
                fontFamily: "'Noto Color Emoji', 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif",
              }}
            >
              {active.text}
            </div>
          </div>
        )}
      </div>

      {/* Bottom input box */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 150,
          borderTop: "1px solid #1a1a1a",
          background: "#0a0a0a",
          display: "flex",
          alignItems: "center",
          padding: "0 80px",
        }}
      >
        <div style={{ fontSize: 22, color: "#888", fontFamily: "system-ui, sans-serif" }}>+ Ask ChatGPT</div>
        <div
          style={{
            marginLeft: 30,
            flex: 1,
            fontSize: 22,
            color: "#555",
            fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
            minWidth: 0,
          }}
        >
          {active.speaker === "user" && typed > 0 ? active.text.slice(0, typed) : ""}
          {active.speaker === "user" && showCursor ? "▋" : null}
        </div>
      </div>

      {/* Disclaimer */}
      <div
        style={{
          position: "absolute",
          bottom: 20,
          left: 80,
          fontSize: 15,
          color: "#666",
          fontFamily: "system-ui, sans-serif",
          maxWidth: 600,
        }}
      >
        ChatGPT can make mistakes. Check important info.
      </div>
    </div>
  );
};