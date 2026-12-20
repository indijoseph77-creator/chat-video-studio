import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import scriptData from "./data/script.json";
import { THEMES, ThemeId } from "./themes";

type MessageItem = {
  id: string;
  role: "user" | "ai";
  text: string;
  startSec: number;
  thinkSec?: number;
  typeSec: number;
  holdSec: number;
  zoom?: "normal" | "punch" | "macro" | "shake";
  sfx?: string;
  sfxAt?: "think" | "reply" | "end";
  sfxVol?: number;
};

type CamKey = {
  at: number;
  dur: number;
  scale: number;
  x: number;
  y: number;
  linear?: boolean;
};

type ShakeEvt = {
  at: number;
  dur: number;
  amp: number;
};

const EMOJI_SPLIT =
  /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*)/gu;
const EMOJI_TEST = /^\p{Extended_Pictographic}/u;

function splitGraphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new (Intl as any).Segmenter("en", { granularity: "grapheme" });
    return Array.from(seg.segment(text), (s: any) => s.segment);
  }
  return Array.from(text);
}

function renderRichText(
  text: string,
  opts?: { bounceEnd?: boolean; bounceScale?: number }
) {
  const parts = text.split(EMOJI_SPLIT);
  let lastNonEmpty = -1;
  for (let i = parts.length - 1; i >= 0; i--) {
    if (parts[i].trim().length > 0) {
      lastNonEmpty = i;
      break;
    }
  }
  return parts.map((part, idx) => {
    if (!part) return null;
    if (idx % 2 === 1 && EMOJI_TEST.test(part)) {
      const doBounce = Boolean(opts?.bounceEnd && idx === lastNonEmpty);
      const sc = doBounce ? opts?.bounceScale ?? 1 : 1;
      return (
        <span
          key={idx}
          style={{
            fontFamily: "'Noto Color Emoji'",
            fontWeight: 400,
            fontStyle: "normal",
            fontSize: "1.14em",
            lineHeight: 1,
            display: "inline-block",
            verticalAlign: "-0.12em",
            transformOrigin: "center bottom",
            transform: `scale(${sc})`,
            marginLeft: idx > 0 ? 3 : 0,
            marginRight: 2,
          }}
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const ActionIcons: React.FC<{ color: string }> = ({ color }) => {
  const st: React.CSSProperties = { width: 28, height: 28, color };
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 24,
        marginTop: 18,
      }}
    >
      <svg style={st} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <rect x="9" y="9" width="11" height="11" rx="2.2" />
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
      </svg>
      <svg style={st} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z" />
        <path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
      </svg>
      <svg style={st} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3H10z" />
        <path d="M17 2h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3" />
      </svg>
      <svg style={st} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
        <polyline points="16 6 12 2 8 6" />
        <line x1="12" y1="2" x2="12" y2="15" />
      </svg>
      <svg style={st} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="23 4 23 10 17 10" />
        <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
      </svg>
      <svg style={st} viewBox="0 0 24 24" fill="currentColor">
        <circle cx="5" cy="12" r="2.0" />
        <circle cx="12" cy="12" r="2.0" />
        <circle cx="19" cy="12" r="2.0" />
      </svg>
    </div>
  );
};

function buildCamera(messages: MessageItem[]) {
  const keys: CamKey[] = [{ at: 0, dur: 0.01, scale: 1.66, x: 710, y: 952 }];
  const shakes: ShakeEvt[] = [];

  for (const m of messages) {
    if (m.role === "user") {
      const charLen = splitGraphemes(m.text).length;
      const startX = 680;
      const endX = Math.min(1260, Math.max(760, 490 + charLen * 19.5));
      keys.push({
        at: Math.max(0, m.startSec - 0.14),
        dur: 0.24,
        scale: 1.66,
        x: startX,
        y: 952,
      });
      keys.push({
        at: m.startSec + 0.08,
        dur: Math.max(0.25, m.typeSec * 0.92),
        scale: 1.68,
        x: endX,
        y: 952,
        linear: true,
      });
    } else {
      const thinkSec = m.thinkSec ?? 1.0;
      const replyStart = m.startSec + thinkSec;
      const replyEnd = replyStart + m.typeSec;
      const charLen = splitGraphemes(m.text).length;
      const mode = m.zoom ?? "normal";

      keys.push({
        at: m.startSec,
        dur: 0.26,
        scale: 1.18,
        x: 960,
        y: 660,
      });

      const baseScale =
        mode === "macro" ? 1.56 : mode === "shake" ? 1.48 : mode === "punch" ? 1.42 : 1.32;
      const midX = Math.min(940, Math.max(690, 520 + Math.min(34, charLen) * 12));

      keys.push({
        at: replyStart,
        dur: 0.16,
        scale: baseScale,
        x: midX,
        y: 705,
      });

      const hasEmoji = EMOJI_SPLIT.test(m.text);
      EMOJI_SPLIT.lastIndex = 0;

      if (hasEmoji || mode === "punch" || mode === "macro" || mode === "shake") {
        const punchScale = Math.min(
          1.82,
          baseScale + (mode === "macro" ? 0.24 : 0.2)
        );
        const punchX =
          charLen < 36
            ? Math.min(900, Math.max(640, 490 + charLen * 15))
            : 910;
        keys.push({
          at: replyEnd - 0.03,
          dur: 0.11,
          scale: punchScale,
          x: punchX,
          y: 725,
        });
      }

      if (mode === "shake") {
        shakes.push({ at: replyEnd - 0.02, dur: 0.42, amp: 15 });
      } else if (m.sfx === "bass_boom") {
        shakes.push({
          at: m.sfxAt === "think" ? m.startSec : m.sfxAt === "reply" ? replyStart : replyEnd,
          dur: 0.36,
          amp: 13,
        });
      }
    }
  }

  return { keys, shakes };
}

const MESSAGES = scriptData.messages as MessageItem[];
const CAMERA = buildCamera(MESSAGES);

export const ChatVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const tSec = frame / fps;

  const themeKey = ((scriptData as any).theme || "chatgpt") as ThemeId;
  const theme = THEMES[themeKey] || THEMES.chatgpt;

  let cam = { scale: 1.0, x: width / 2, y: height / 2 };
  for (let i = 0; i < CAMERA.keys.length; i++) {
    const c = CAMERA.keys[i];
    if (tSec < c.at) break;
    const dur = Math.max(0.01, c.dur);
    const p = interpolate(tSec, [c.at, c.at + dur], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: c.linear ? Easing.linear : Easing.out(Easing.cubic),
    });
    cam = {
      scale: cam.scale + (c.scale - cam.scale) * p,
      x: cam.x + (c.x - cam.x) * p,
      y: cam.y + (c.y - cam.y) * p,
    };
  }

  let sx = 0;
  let sy = 0;
  for (const sh of CAMERA.shakes) {
    if (tSec >= sh.at && tSec <= sh.at + sh.dur) {
      const k = 1 - (tSec - sh.at) / sh.dur;
      const w = (tSec - sh.at) * 58;
      sx += Math.sin(w * 1.9) * sh.amp * k;
      sy += Math.cos(w * 2.3) * sh.amp * k * 0.7;
    }
  }

  const tx = -cam.scale * (cam.x - width / 2) + sx;
  const ty = -cam.scale * (cam.y - height / 2) + sy;

  let activeInput = "";
  let isTyping = false;
  for (const m of MESSAGES) {
    if (m.role === "user" && tSec >= m.startSec && tSec < m.startSec + m.typeSec) {
      const glyphs = splitGraphemes(m.text);
      const prog = (tSec - m.startSec) / Math.max(0.01, m.typeSec);
      const count = Math.max(1, Math.min(glyphs.length, Math.ceil(prog * glyphs.length)));
      activeInput = glyphs.slice(0, count).join("");
      isTyping = true;
      break;
    }
  }

  const cursorOn = Math.floor(tSec * 2.8) % 2 === 0 || isTyping;
  const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(tSec * 9.5));

  return (
    <AbsoluteFill
      style={{
        backgroundColor: theme.bg,
        overflow: "hidden",
        fontFamily: theme.fontFamily,
      }}
    >
      <Audio src={staticFile("audio/master.wav")} volume={1} />

      <div
        style={{
          width,
          height,
          position: "relative",
          backgroundColor: theme.bg,
          transformOrigin: "center center",
          transform: `translate(${tx}px, ${ty}px) scale(${cam.scale})`,
        }}
      >
        {/* Chat Feed (no top bar, clean bottom anchor) */}
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 248,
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
              maxWidth: 1180,
              margin: "0 auto",
              padding: "0 44px 12px 44px",
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              gap: 34,
            }}
          >
            {MESSAGES.map((m) => {
              if (m.role === "user") {
                if (tSec < m.startSec + m.typeSec) return null;
                return (
                  <div
                    key={m.id}
                    style={{
                      alignSelf: "flex-end",
                      maxWidth: "82%",
                      backgroundColor: theme.userBubbleBg,
                      color: theme.userText,
                      fontSize: 40,
                      lineHeight: 1.35,
                      padding: "20px 30px",
                      borderRadius: theme.bubbleRadius,
                      boxSizing: "border-box",
                      wordBreak: "break-word",
                    }}
                  >
                    {renderRichText(m.text)}
                  </div>
                );
              }

              if (tSec < m.startSec) return null;
              const thinkSec = m.thinkSec ?? 1.0;
              const replyStart = m.startSec + thinkSec;
              const replyEnd = replyStart + Math.max(0.01, m.typeSec);

              if (tSec < replyStart) {
                return (
                  <div key={m.id} style={{ alignSelf: "flex-start", padding: "12px 4px" }}>
                    <div
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: 13,
                        backgroundColor: theme.thinkingDot,
                        opacity: pulse,
                        transform: `scale(${0.78 + 0.28 * pulse})`,
                      }}
                    />
                  </div>
                );
              }

              const glyphs = splitGraphemes(m.text);
              const prog = Math.min(1, (tSec - replyStart) / Math.max(0.01, m.typeSec));
              const count = Math.max(1, Math.min(glyphs.length, Math.ceil(prog * glyphs.length)));
              const shown = glyphs.slice(0, count).join("");
              const done = tSec >= replyEnd;

              const bounceScale = done
                ? interpolate(tSec - replyEnd, [0, 0.1, 0.24], [0.65, 1.35, 1.0], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                    easing: Easing.out(Easing.cubic),
                  })
                : 1;

              return (
                <div
                  key={m.id}
                  style={{
                    alignSelf: "flex-start",
                    maxWidth: "90%",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                  }}
                >
                  <div
                    style={{
                      color: theme.aiText,
                      fontSize: 44,
                      lineHeight: 1.38,
                      letterSpacing: "-0.01em",
                      wordBreak: "break-word",
                    }}
                  >
                    {renderRichText(shown, { bounceEnd: done, bounceScale })}
                    {!done && (
                      <span
                        style={{
                          display: "inline-block",
                          width: 20,
                          height: 20,
                          borderRadius: 10,
                          backgroundColor: theme.aiText,
                          marginLeft: 10,
                          verticalAlign: "middle",
                        }}
                      />
                    )}
                  </div>
                  {done && <ActionIcons color={theme.iconColor} />}
                </div>
              );
            })}
          </div>
        </div>

        {/* Soft Top Vignette Fade */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 290,
            background: `linear-gradient(to bottom, ${theme.bg} 18%, rgba(0,0,0,0) 100%)`,
            pointerEvents: "none",
          }}
        />

        {/* Composer Area: disclaimer ABOVE pill (matches viral reference UI) */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 230,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "flex-end",
            paddingBottom: 78,
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              marginBottom: 14,
              fontSize: 22,
              color: theme.disclaimerColor,
              letterSpacing: 0.15,
            }}
          >
            {theme.disclaimer}
          </div>

          <div
            style={{
              width: "100%",
              maxWidth: 1180,
              padding: "0 40px",
              boxSizing: "border-box",
            }}
          >
            <div
              style={{
                width: "100%",
                height: 102,
                borderRadius: theme.inputRadius,
                backgroundColor: theme.inputBg,
                border: `1.5px solid ${theme.inputBorder}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0 20px 0 30px",
                boxSizing: "border-box",
                gap: 20,
              }}
            >
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke={theme.plusColor} strokeWidth="2.2" strokeLinecap="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>

              <div
                style={{
                  flex: 1,
                  fontSize: 36,
                  lineHeight: 1.2,
                  color: isTyping ? theme.inputText : theme.inputPlaceholder,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <span>{isTyping ? renderRichText(activeInput) : theme.placeholderText}</span>
                {isTyping && (
                  <span
                    style={{
                      display: "inline-block",
                      width: 3.5,
                      height: 40,
                      backgroundColor: theme.inputText,
                      marginLeft: 4,
                      opacity: cursorOn ? 1 : 0,
                    }}
                  />
                )}
              </div>

              <div
                style={{
                  width: 62,
                  height: 62,
                  borderRadius: 31,
                  backgroundColor: isTyping ? theme.sendActiveBg : theme.sendIdleBg,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={isTyping ? theme.sendActiveIcon : theme.sendIdleIcon}
                  strokeWidth="2.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="12" y1="19" x2="12" y2="5" />
                  <polyline points="5 12 12 5 19 12" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
