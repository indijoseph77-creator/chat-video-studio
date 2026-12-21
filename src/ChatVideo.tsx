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
  zoom?: "normal" | "punch" | "macro" | "shake" | "wide";
  sfx?: string;
};

type CamKey = {
  at: number;
  dur: number;
  scale: number;
  x: number;
  y: number;
};

type ShakeEvt = {
  at: number;
  dur: number;
  amp: number;
};

type FadeEvt = {
  at: number;
  dur: number;
  to: number;
};

const EMOJI_SPLIT =
  /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*)/gu;
const EMOJI_HAS = /\p{Extended_Pictographic}/u;

function splitGraphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new (Intl as any).Segmenter("en", { granularity: "grapheme" });
    return Array.from(seg.segment(text), (s: any) => s.segment);
  }
  return Array.from(text);
}

function estimateTextPx(text: string, fontSize: number): number {
  const parts = text.split(EMOJI_SPLIT);
  let w = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (!p) continue;
    if (i % 2 === 1 && EMOJI_HAS.test(p)) {
      w += fontSize * 1.32 + 10;
    } else {
      for (const ch of p) {
        if (ch === " ") w += fontSize * 0.28;
        else if ("ilI.,:'!|".includes(ch)) w += fontSize * 0.28;
        else if ("mwMW@".includes(ch)) w += fontSize * 0.84;
        else if (ch >= "A" && ch <= "Z") w += fontSize * 0.66;
        else w += fontSize * 0.54;
      }
    }
  }
  return w;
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
    if (idx % 2 === 1 && EMOJI_HAS.test(part)) {
      const doBounce = Boolean(opts?.bounceEnd && idx === lastNonEmpty);
      const sc = doBounce ? opts?.bounceScale ?? 1 : 1;
      return (
        <span
          key={idx}
          style={{
            fontFamily: "'Noto Color Emoji'",
            fontWeight: 400,
            fontStyle: "normal",
            fontSize: "1.18em",
            lineHeight: 1,
            display: "inline-block",
            verticalAlign: "-0.14em",
            transformOrigin: "center bottom",
            transform: `scale(${sc})`,
            marginLeft: idx > 0 ? 6 : 0,
            marginRight: 2,
            filter: "saturate(1.18) contrast(1.06)",
          }}
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const ActionIcons: React.FC<{ color: string; opacity: number }> = ({
  color,
  opacity,
}) => {
  const st: React.CSSProperties = { width: 25, height: 25, color };
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 22,
        marginTop: 16,
        height: 28,
        opacity,
      }}
    >
      <svg style={st} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round">
        <rect x="9" y="9" width="11" height="11" rx="2.2" />
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
      </svg>
      <svg style={st} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z" />
        <path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
      </svg>
      <svg style={st} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3H10z" />
        <path d="M17 2h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3" />
      </svg>
      <svg style={st} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
        <polyline points="16 6 12 2 8 6" />
        <line x1="12" y1="2" x2="12" y2="15" />
      </svg>
      <svg style={st} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="23 4 23 10 17 10" />
        <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
      </svg>
      <svg style={st} viewBox="0 0 24 24" fill="currentColor">
        <circle cx="5" cy="12" r="1.9" />
        <circle cx="12" cy="12" r="1.9" />
        <circle cx="19" cy="12" r="1.9" />
      </svg>
    </div>
  );
};

// Exact geometry for 1920x1080 — guaranteed zero left/right clipping
const STAGE_W = 1920;
const STAGE_H = 1080;
const FEED_MAX_W = 960;
const FEED_PAD_X = 24;
const AI_LEFT_X = (STAGE_W - FEED_MAX_W) / 2 + FEED_PAD_X; // 504
const FEED_BOTTOM = 250;
const FEED_PAD_BOTTOM = 18;
const ACTION_ROW_H = 44; // 16 marginTop + 28 height
const AI_FONT_SIZE = 44;
const AI_LINE_H = 58;
const AI_TEXT_CENTER_Y = STAGE_H - FEED_BOTTOM - FEED_PAD_BOTTOM - ACTION_ROW_H - AI_LINE_H / 2; // 739

// Safe camera bounds: at scale 1.60, visible width = 1200px [360..1560] -> fits 960px pill [480..1440] cleanly!
const TYPING_CAM = { scale: 1.56, x: 960, y: 734 }; // visible Y: [388..1080], X: [345..1575]
const THINK_CAM = { scale: 1.48, x: 960, y: 715 };  // visible Y: [350..1080], X: [311..1609]
const WIDE_CAM = { scale: 1.18, x: 960, y: 622 };   // visible Y: [164..1080], X: [146..1774]

function buildTimeline(messages: MessageItem[]) {
  const keys: CamKey[] = [{ at: 0, dur: 0.01, ...TYPING_CAM }];
  const shakes: ShakeEvt[] = [];
  const focusFades: FadeEvt[] = [{ at: 0, dur: 0.01, to: 0 }];

  for (const m of messages) {
    if (m.role === "user") {
      // Smooth return to centered full-pill view (zero cut-off of + or send arrow)
      focusFades.push({ at: Math.max(0, m.startSec - 0.16), dur: 0.16, to: 0 });
      keys.push({
        at: Math.max(0, m.startSec - 0.18),
        dur: 0.24,
        ...TYPING_CAM,
      });
    } else {
      const thinkSec = m.thinkSec ?? 0.7;
      const replyStart = m.startSec + thinkSec;
      const replyEnd = replyStart + m.typeSec;
      const mode = m.zoom ?? "punch";

      if (mode === "wide") {
        focusFades.push({ at: m.startSec, dur: 0.18, to: 0 });
        keys.push({ at: m.startSec, dur: 0.26, ...WIDE_CAM });
        continue;
      }

      // Stage 0: keep user question + thinking dot BOTH cleanly visible (no blank black screen!)
      focusFades.push({ at: m.startSec, dur: 0.16, to: 0 });
      keys.push({
        at: m.startSec,
        dur: 0.2,
        ...THINK_CAM,
      });

      // Stage 1: fade composer & user bubble cleanly to 0 (no ghost!) and center full AI line
      const rawW = estimateTextPx(m.text, AI_FONT_SIZE);
      const safeW = Math.min(912, rawW * 1.12);
      const s1Scale = Math.max(1.38, Math.min(1.92, 1520 / Math.max(360, safeW + 160)));
      const centerX = AI_LEFT_X + Math.min(912, rawW) / 2;

      focusFades.push({ at: Math.max(m.startSec, replyStart - 0.05), dur: 0.14, to: 1 });
      keys.push({
        at: replyStart,
        dur: 0.18,
        scale: s1Scale,
        x: centerX,
        y: AI_TEXT_CENTER_Y + 12,
      });

      // Stage 2: subtle clean punch-in (guaranteed zero left/right letter slicing!)
      const hasEmoji = EMOJI_HAS.test(m.text);
      if (hasEmoji) {
        const s2Scale = Math.min(
          2.08,
          s1Scale * (mode === "macro" ? 1.14 : 1.09),
          1720 / Math.max(340, safeW + 90)
        );
        keys.push({
          at: replyEnd - 0.02,
          dur: 0.16,
          scale: Math.max(s1Scale, s2Scale),
          x: centerX,
          y: AI_TEXT_CENTER_Y + 12,
        });
      }

      if (mode === "shake" || m.sfx === "bass_boom") {
        shakes.push({
          at: replyEnd - 0.01,
          dur: m.sfx === "bass_boom" ? 0.3 : 0.2,
          amp: m.sfx === "bass_boom" ? 11 : 7,
        });
      }
    }
  }

  return { keys, shakes, focusFades };
}

function evalFade(evts: FadeEvt[], tSec: number): number {
  let v = evts[0]?.to ?? 0;
  for (let i = 1; i < evts.length; i++) {
    const e = evts[i];
    if (tSec < e.at) break;
    const p = interpolate(tSec, [e.at, e.at + Math.max(0.01, e.dur)], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    v = v + (e.to - v) * p;
  }
  return v;
}

const MESSAGES = scriptData.messages as MessageItem[];
const TL = buildTimeline(MESSAGES);

export const ChatVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const tSec = frame / fps;

  const themeKey = ((scriptData as any).theme || "chatgpt") as ThemeId;
  const theme = THEMES[themeKey] || THEMES.chatgpt;

  let cam = { scale: TYPING_CAM.scale, x: TYPING_CAM.x, y: TYPING_CAM.y };
  for (let i = 1; i < TL.keys.length; i++) {
    const c = TL.keys[i];
    if (tSec < c.at) break;
    const dur = Math.max(0.01, c.dur);
    const p = interpolate(tSec, [c.at, c.at + dur], [0, 1], {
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

  let sx = 0;
  let sy = 0;
  for (const sh of TL.shakes) {
    if (tSec >= sh.at && tSec <= sh.at + sh.dur) {
      const k = 1 - (tSec - sh.at) / sh.dur;
      const w = (tSec - sh.at) * 52;
      sx += Math.sin(w * 1.9) * sh.amp * k;
      sy += Math.cos(w * 2.2) * sh.amp * k * 0.65;
    }
  }

  const tx = -cam.scale * (cam.x - width / 2) + sx;
  const ty = -cam.scale * (cam.y - height / 2) + sy;

  const focus = evalFade(TL.focusFades, tSec);
  const composerOpacity = 1 - focus;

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

  const cursorOn = Math.floor(tSec * 2.6) % 2 === 0 || isTyping;
  const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(tSec * 9.5));

  let lastVisibleIdx = -1;
  for (let i = 0; i < MESSAGES.length; i++) {
    const m = MESSAGES[i];
    const visAt = m.role === "user" ? m.startSec + m.typeSec : m.startSec;
    if (tSec >= visAt) lastVisibleIdx = i;
  }

  const activeMsg = lastVisibleIdx >= 0 ? MESSAGES[lastVisibleIdx] : null;
  const isWideMode = Boolean(activeMsg?.role === "ai" && activeMsg.zoom === "wide");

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
        {/* Chat Feed */}
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: FEED_BOTTOM,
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
              maxWidth: FEED_MAX_W,
              margin: "0 auto",
              padding: `0 ${FEED_PAD_X}px ${FEED_PAD_BOTTOM}px ${FEED_PAD_X}px`,
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              gap: 32,
            }}
          >
            {MESSAGES.map((m, idx) => {
              let rowOpacity = 0;
              if (isWideMode) {
                rowOpacity = idx >= lastVisibleIdx - 3 ? 1 : 0;
              } else if (idx === lastVisibleIdx) {
                rowOpacity = 1;
              } else if (idx === lastVisibleIdx - 1) {
                // Clean fade to 0 (NO ugly 6% ghost burn-in!)
                rowOpacity = 1 - focus;
              }

              if (rowOpacity <= 0.01) return null;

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
                      fontSize: 36,
                      lineHeight: 1.32,
                      padding: "16px 26px",
                      borderRadius: theme.bubbleRadius,
                      boxSizing: "border-box",
                      wordBreak: "break-word",
                      opacity: rowOpacity,
                    }}
                  >
                    {renderRichText(m.text)}
                  </div>
                );
              }

              if (tSec < m.startSec) return null;
              const thinkSec = m.thinkSec ?? 0.7;
              const replyStart = m.startSec + thinkSec;
              const replyEnd = replyStart + Math.max(0.01, m.typeSec);

              if (tSec < replyStart) {
                return (
                  <div
                    key={m.id}
                    style={{
                      alignSelf: "flex-start",
                      minHeight: AI_LINE_H + ACTION_ROW_H,
                      display: "flex",
                      alignItems: "flex-start",
                      paddingTop: 16,
                      boxSizing: "border-box",
                      opacity: rowOpacity,
                    }}
                  >
                    <div
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 11,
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
                ? interpolate(tSec - replyEnd, [0, 0.1, 0.24], [0.85, 1.32, 1.06], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                    easing: Easing.out(Easing.cubic),
                  })
                : 1;

              const iconsOpacity = done
                ? interpolate(tSec - replyEnd, [0, 0.14], [0, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  })
                : 0;

              return (
                <div
                  key={m.id}
                  style={{
                    alignSelf: "flex-start",
                    maxWidth: "100%",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    opacity: rowOpacity,
                  }}
                >
                  <div
                    style={{
                      color: theme.aiText,
                      fontSize: AI_FONT_SIZE,
                      fontWeight: 500,
                      lineHeight: `${AI_LINE_H}px`,
                      letterSpacing: "-0.015em",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {renderRichText(shown, { bounceEnd: done, bounceScale })}
                    {!done && (
                      <span
                        style={{
                          display: "inline-block",
                          width: 10,
                          height: 10,
                          borderRadius: 5,
                          backgroundColor: theme.aiText,
                          opacity: 0.72,
                          marginLeft: 8,
                          verticalAlign: "middle",
                        }}
                      />
                    )}
                  </div>
                  <ActionIcons color={theme.iconColor} opacity={iconsOpacity} />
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
            height: 150,
            background: `linear-gradient(to bottom, ${theme.bg} 12%, rgba(0,0,0,0) 100%)`,
            pointerEvents: "none",
          }}
        />

        {/* Composer Area — fits 100% inside frame when typing */}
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
            paddingBottom: 72,
            boxSizing: "border-box",
            opacity: composerOpacity,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              marginBottom: 12,
              fontSize: 20,
              color: theme.disclaimerColor,
              letterSpacing: 0.15,
            }}
          >
            {theme.disclaimer}
          </div>

          <div
            style={{
              width: "100%",
              maxWidth: FEED_MAX_W,
              boxSizing: "border-box",
            }}
          >
            <div
              style={{
                width: "100%",
                height: 98,
                borderRadius: theme.inputRadius,
                backgroundColor: theme.inputBg,
                border: `1.5px solid ${theme.inputBorder}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0 20px 0 28px",
                boxSizing: "border-box",
                gap: 18,
              }}
            >
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={theme.plusColor} strokeWidth="2.2" strokeLinecap="round" style={{ flexShrink: 0 }}>
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>

              <div
                style={{
                  flex: 1,
                  fontSize: 32,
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
                      width: 3,
                      height: 36,
                      backgroundColor: theme.inputText,
                      marginLeft: 4,
                      opacity: cursorOn ? 1 : 0,
                      flexShrink: 0,
                    }}
                  />
                )}
              </div>

              <div
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: 29,
                  backgroundColor: isTyping ? theme.sendActiveBg : theme.sendIdleBg,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <svg
                  width="26"
                  height="26"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={isTyping ? theme.sendActiveIcon : theme.sendIdleIcon}
                  strokeWidth="2.6"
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
