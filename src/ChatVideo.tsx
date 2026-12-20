import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import scriptData from "./data/script.json";

type SfxItem = {
  file: string;
  offsetSec: number;
  volume: number;
  durationSec?: number;
};

type MessageItem = {
  id: string;
  role: "user" | "ai";
  text: string;
  startSec: number;
  thinkSec?: number;
  typeSec: number;
  holdSec: number;
  reactionEmoji?: string;
  reactionOffsetSec?: number;
  sfx?: SfxItem[];
};

type AudioCue = {
  key: string;
  file: string;
  from: number;
  durationInFrames: number;
  volume: number;
};

const FONT_STACK =
  "Inter, 'Liberation Sans', 'DejaVu Sans', Arial, 'Noto Color Emoji', sans-serif";

const EMOJI_FONT = "'Noto Color Emoji', 'Apple Color Emoji', sans-serif";

const ActionIcons: React.FC = () => {
  const iconStyle: React.CSSProperties = {
    width: 24,
    height: 24,
    color: "#8e8e8e",
  };
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 20,
        marginTop: 14,
      }}
    >
      <svg style={iconStyle} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <rect x="9" y="9" width="11" height="11" rx="2" />
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
      </svg>
      <svg style={iconStyle} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z" />
        <path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
      </svg>
      <svg style={iconStyle} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3H10z" />
        <path d="M17 2h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3" />
      </svg>
      <svg style={iconStyle} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
        <polyline points="16 6 12 2 8 6" />
        <line x1="12" y1="2" x2="12" y2="15" />
      </svg>
      <svg style={iconStyle} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="23 4 23 10 17 10" />
        <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
      </svg>
      <svg style={iconStyle} viewBox="0 0 24 24" fill="currentColor">
        <circle cx="5" cy="12" r="1.8" />
        <circle cx="12" cy="12" r="1.8" />
        <circle cx="19" cy="12" r="1.8" />
      </svg>
    </div>
  );
};

function buildAudioCues(messages: MessageItem[], fps: number, totalFrames: number): AudioCue[] {
  const cues: AudioCue[] = [];
  for (const m of messages) {
    if (m.role === "user") {
      const len = Math.max(1, m.text.length);
      for (let i = 0; i < len; i += 2) {
        const t = m.startSec + (i / len) * m.typeSec;
        const from = Math.max(0, Math.round(t * fps));
        if (from >= totalFrames) continue;
        cues.push({
          key: `${m.id}-k-${i}`,
          file: "sfx/type_click.wav",
          from,
          durationInFrames: Math.min(Math.round(0.08 * fps), totalFrames - from),
          volume: 0.28,
        });
      }
    }
    if (m.sfx) {
      m.sfx.forEach((s, idx) => {
        const from = Math.max(0, Math.round((m.startSec + s.offsetSec) * fps));
        if (from >= totalFrames) return;
        const dur = Math.max(1, Math.round((s.durationSec ?? 1.4) * fps));
        cues.push({
          key: `${m.id}-s-${idx}`,
          file: s.file,
          from,
          durationInFrames: Math.min(dur, totalFrames - from),
          volume: s.volume,
        });
      });
    }
  }
  return cues;
}

export const ChatVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const tSec = frame / fps;

  const messages = scriptData.messages as MessageItem[];
  const cues = scriptData.cameraCues;

  let cam = { scale: 1, x: width / 2, y: height / 2 };
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    if (tSec < c.atSec) break;
    const dur = Math.max(0.01, c.durSec);
    const p = interpolate(tSec, [c.atSec, c.atSec + dur], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
    cam = {
      scale: cam.scale + (c.scale - cam.scale) * p,
      x: cam.x + (c.x - cam.x) * p,
      y: cam.y + (c.y - cam.y) * p,
    };
  }

  const tx = -cam.scale * (cam.x - width / 2);
  const ty = -cam.scale * (cam.y - height / 2);

  let activeInputText = "";
  let isTyping = false;
  for (const m of messages) {
    if (m.role === "user" && tSec >= m.startSec && tSec < m.startSec + m.typeSec) {
      const progress = (tSec - m.startSec) / Math.max(0.01, m.typeSec);
      const count = Math.max(1, Math.min(m.text.length, Math.ceil(progress * m.text.length)));
      activeInputText = m.text.slice(0, count);
      isTyping = true;
      break;
    }
  }

  const cursorVisible = Math.floor(tSec * 2.6) % 2 === 0 || isTyping;
  const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(tSec * 9.0));
  const audioCues = buildAudioCues(messages, fps, durationInFrames);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000", overflow: "hidden", fontFamily: FONT_STACK }}>
      {audioCues.map((cue) => (
        <Sequence key={cue.key} from={cue.from} durationInFrames={cue.durationInFrames}>
          <Audio src={staticFile(cue.file)} volume={cue.volume} />
        </Sequence>
      ))}

      <div
        style={{
          width,
          height,
          position: "relative",
          backgroundColor: "#000000",
          transformOrigin: "center center",
          transform: `translate(${tx}px, ${ty}px) scale(${cam.scale})`,
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 88,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 44px",
            borderBottom: "1px solid #181818",
            boxSizing: "border-box",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, color: "#ececec", fontSize: 30, fontWeight: 600 }}>
            <span>ChatGPT</span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#8e8e8e" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
          <div style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: "#262626", border: "1px solid #383838" }} />
        </div>

        <div
          style={{
            position: "absolute",
            top: 92,
            bottom: 224,
            left: 0,
            right: 0,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 1120,
              margin: "0 auto",
              padding: "24px 48px",
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              gap: 32,
            }}
          >
            {messages.map((m) => {
              if (m.role === "user") {
                if (tSec < m.startSec + m.typeSec) return null;
                return (
                  <div
                    key={m.id}
                    style={{
                      alignSelf: "flex-end",
                      maxWidth: "78%",
                      backgroundColor: "#2f2f2f",
                      color: "#ffffff",
                      fontSize: 38,
                      lineHeight: 1.35,
                      padding: "18px 28px",
                      borderRadius: 30,
                      boxSizing: "border-box",
                      wordBreak: "break-word",
                    }}
                  >
                    {m.text}
                  </div>
                );
              }

              if (tSec < m.startSec) return null;
              const thinkSec = m.thinkSec ?? 0.8;
              const replyStart = m.startSec + thinkSec;
              const replyEnd = replyStart + Math.max(0.01, m.typeSec);

              if (tSec < replyStart) {
                return (
                  <div key={m.id} style={{ alignSelf: "flex-start", padding: "12px 4px" }}>
                    <div
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 12,
                        backgroundColor: "#d4d4d4",
                        opacity: pulse,
                        transform: `scale(${0.8 + 0.25 * pulse})`,
                      }}
                    />
                  </div>
                );
              }

              const progress = Math.min(1, (tSec - replyStart) / Math.max(0.01, m.typeSec));
              const charCount = Math.max(1, Math.min(m.text.length, Math.ceil(progress * m.text.length)));
              const shown = m.text.slice(0, charCount);
              const done = tSec >= replyEnd;

              const reactStart = replyStart + (m.reactionOffsetSec ?? m.typeSec);
              const showReact = Boolean(m.reactionEmoji && tSec >= reactStart);
              const rt = Math.max(0, tSec - reactStart);
              const reactScale = showReact
                ? interpolate(rt, [0, 0.12, 0.22], [0.35, 1.18, 1.0], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                    easing: Easing.out(Easing.cubic),
                  })
                : 0;

              return (
                <div
                  key={m.id}
                  style={{
                    alignSelf: "flex-start",
                    maxWidth: "88%",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                  }}
                >
                  <div
                    style={{
                      color: "#f2f2f2",
                      fontSize: 40,
                      lineHeight: 1.4,
                      wordBreak: "break-word",
                    }}
                  >
                    {shown}
                    {!done && (
                      <span
                        style={{
                          display: "inline-block",
                          width: 18,
                          height: 18,
                          borderRadius: 9,
                          backgroundColor: "#ffffff",
                          marginLeft: 10,
                          verticalAlign: "middle",
                        }}
                      />
                    )}
                  </div>
                  {done && <ActionIcons />}
                  {showReact && (
                    <div
                      style={{
                        marginTop: 14,
                        fontSize: 96,
                        lineHeight: 1.1,
                        fontFamily: EMOJI_FONT,
                        transformOrigin: "left center",
                        transform: `scale(${reactScale})`,
                      }}
                    >
                      {m.reactionEmoji}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            top: 88,
            left: 0,
            right: 0,
            height: 88,
            background: "linear-gradient(to bottom, #000000 0%, rgba(0,0,0,0) 100%)",
            pointerEvents: "none",
          }}
        />

        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 224,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "flex-end",
            paddingBottom: 34,
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 1120,
              padding: "0 48px",
              boxSizing: "border-box",
            }}
          >
            <div
              style={{
                width: "100%",
                height: 92,
                borderRadius: 46,
                backgroundColor: "#212121",
                border: "1.5px solid #353535",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0 20px 0 28px",
                boxSizing: "border-box",
                gap: 18,
              }}
            >
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#cfcfcf" strokeWidth="2" strokeLinecap="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>

              <div
                style={{
                  flex: 1,
                  fontSize: 33,
                  lineHeight: 1.2,
                  color: isTyping ? "#ffffff" : "#8e8e8e",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <span>{isTyping ? activeInputText : "Ask ChatGPT"}</span>
                {isTyping && (
                  <span
                    style={{
                      display: "inline-block",
                      width: 3,
                      height: 36,
                      backgroundColor: "#ffffff",
                      marginLeft: 4,
                      opacity: cursorVisible ? 1 : 0,
                    }}
                  />
                )}
              </div>

              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 28,
                  backgroundColor: isTyping ? "#ffffff" : "#3a3a3a",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={isTyping ? "#000000" : "#8e8e8e"} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="19" x2="12" y2="5" />
                  <polyline points="5 12 12 5 19 12" />
                </svg>
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: 18,
              fontSize: 22,
              color: "#7a7a7a",
              letterSpacing: 0.2,
            }}
          >
            ChatGPT can make mistakes. Check important info.
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
