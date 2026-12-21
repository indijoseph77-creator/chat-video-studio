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
  linear?: boolean;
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
      w += fontSize * 1.28 + 8;
    } else {
      for (const ch of p) {
        if (ch === " ") w += fontSize * 0.27;
        else if ("ilI.,:'!|".includes(ch)) w += fontSize * 0.26;
        else if ("mwMW@".includes(ch)) w += fontSize * 0.78;
        else if (ch >= "A" && ch <= "Z") w += fontSize * 0.62;
        else w += fontSize * 0.50;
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
            marginLeft: idx > 0 ? 5 : 0,
            marginRight: 2,
            filter: "saturate(1.16) contrast(1.06)",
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
  const st: React.CSSProperties = { width: 26, height: 26, color };
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 24,
        marginTop: 18,
        height: 28,
        opacity,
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

// Feed layout constants (1920x1080)
const FEED_BOTTOM = 290;
const FEED_PAD_BOTTOM = 14;
const ACTION_ROW_H = 46; // 18 marginTop + 28 height
const AI_FONT_SIZE = 46;
const AI_LINE_H = 62;
const AI_LEFT_X = 414; // (1920 - 1180)/2 + 44
const AI_TEXT_CENTER_Y = 1080 - FEED_BOTTOM - FEED_PAD_BOTTOM - ACTION_ROW_H - AI_LINE_H / 2;

function buildTimeline(messages: MessageItem[]) {
  const keys: CamKey[] = [{ at: 0, dur: 0.01, scale: 2.15, x: 760, y: 932 }];
  const shakes: ShakeEvt[] = [];
  const compFades: FadeEvt[] = [{ at: 0, dur: 0.01, to: 1 }];
  const focusFades: FadeEvt[] = [{ at: 0, dur: 0.01, to: 0 }];

  for (const m of messages) {
    if (m.role === "user") {
      const w = estimateTextPx(m.text, 36);
      const startX = 760;
      const endX = Math.min(1190, Math.max(820, 560 + w * 0.72));

      compFades.push({ at: Math.max(0, m.startSec - 0.14), dur: 0.12, to: 1 });
      focusFades.push({ at: Math.max(0, m.startSec - 0.14), dur: 0.12, to: 0 });

      keys.push({
        at: Math.max(0, m.startSec - 0.15),
        dur: 0.16,
        scale: 2.15,
        x: startX,
        y: 932,
      });
      keys.push({
        at: m.startSec + 0.05,
        dur: Math.max(0.22, m.typeSec * 0.94),
        scale: 2.2,
        x: endX,
        y: 932,
        linear: true,
      });
    } else {
      const thinkSec = m.thinkSec ?? 0.85;
      const replyStart = m.startSec + thinkSec;
      const replyEnd = replyStart + m.typeSec;
      const mode = m.zoom ?? "punch";
      const textW = estimateTextPx(m.text, AI_FONT_SIZE);
      const centerX = Math.max(660, Math.min(1140, AI_LEFT_X + textW * 0.5));
      const hasEmoji = EMOJI_HAS.test(m.text);

      if (mode === "wide") {
        // Dramatic zoom-out shock contrast (shows whole chat + composer)
        compFades.push({ at: m.startSec, dur: 0.15, to: 1 });
        focusFades.push({ at: m.startSec, dur: 0.15, to: 0 });
        keys.push({
          at: m.startSec,
          dur: 0.16,
          scale: 1.04,
          x: 960,
          y: 540,
        });
        keys.push({
          at: replyEnd + 0.12,
          dur: 0.18,
          scale: 1.18,
          x: 900,
          y: 580,
        });
        continue;
      }

      // Single-focus AI reply: hide composer & dim older chat above
      compFades.push({ at: m.startSec, dur: 0.12, to: 0 });
      focusFades.push({ at: m.startSec, dur: 0.16, to: 1 });

      // Stage 0: snappy cut onto pulsing thinking dot
      keys.push({
        at: m.startSec,
        dur: 0.14,
        scale: 1.85,
        x: 680,
        y: AI_TEXT_CENTER_Y + 6,
      });

      // Stage 1: full single-line punchline framing
      const s1Scale =
        mode === "macro" ? 1.85 : textW > 760 ? 1.62 : textW > 540 ? 1.82 : 2.02;
      keys.push({
        at: replyStart,
        dur: 0.11,
        scale: s1Scale,
        x: centerX,
        y: AI_TEXT_CENTER_Y + 6,
      });

      // Stage 2: aggressive snap-zoom directly onto last word + emoji
      if (hasEmoji) {
        const emojiTargetX = Math.max(
          640,
          Math.min(1360, AI_LEFT_X + textW - 105)
        );
        const s2Scale =
          mode === "macro" ? 3.22 : mode === "shake" ? 2.95 : 2.86;
        keys.push({
          at: replyEnd - 0.03,
          dur: 0.09,
          scale: s2Scale,
          x: emojiTargetX,
          y: AI_TEXT_CENTER_Y + 2,
        });
      }

      if (mode === "shake" || m.sfx === "bass_boom" || m.sfx === "angry_hit") {
        shakes.push({
          at: replyEnd - 0.02,
          dur: m.sfx === "bass_boom" ? 0.36 : 0.24,
          amp: m.sfx === "bass_boom" ? 16 : 11,
        });
      }
    }
  }

  return { keys, shakes, compFades, focusFades };
}

function evalFade(evts: FadeEvt[], tSec: number): number {
  let v = evts[0]?.to ?? 1;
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

  let cam = { scale: 1.0, x: width / 2, y: height / 2 };
  for (let i = 0; i < TL.keys.length; i++) {
    const c = TL.keys[i];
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
  for (const sh of TL.shakes) {
    if (tSec >= sh.at && tSec <= sh.at + sh.dur) {
      const k = 1 - (tSec - sh.at) / sh.dur;
      const w = (tSec - sh.at) * 64;
      sx += Math.sin(w * 1.9) * sh.amp * k;
      sy += Math.cos(w * 2.4) * sh.amp * k * 0.72;
    }
  }

  const tx = -cam.scale * (cam.x - width / 2) + sx;
  const ty = -cam.scale * (cam.y - height / 2) + sy;

  const composerOpacity = evalFade(TL.compFades, tSec);
  const focusDim = evalFade(TL.focusFades, tSec);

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

  const cursorOn = Math.floor(tSec * 3.0) % 2 === 0 || isTyping;
  const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(tSec * 10.5));

  // Find latest visible message index so old lines dim cleanly during single-focus AI zoom
  let lastVisibleIdx = -1;
  for (let i = 0; i < MESSAGES.length; i++) {
    const m = MESSAGES[i];
    const visAt = m.role === "user" ? m.startSec + m.typeSec : m.startSec;
    if (tSec >= visAt) lastVisibleIdx = i;
  }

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
              maxWidth: 1180,
              margin: "0 auto",
              padding: `0 44px ${FEED_PAD_BOTTOM}px 44px`,
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              gap: 36,
            }}
          >
            {MESSAGES.map((m, idx) => {
              const isLatest = idx === lastVisibleIdx;
              const rowOpacity = isLatest ? 1 : 1 - focusDim * 0.94;

              if (m.role === "user") {
                if (tSec < m.startSec + m.typeSec) return null;
                return (
                  <div
                    key={m.id}
                    style={{
                      alignSelf: "flex-end",
                      maxWidth: "84%",
                      backgroundColor: theme.userBubbleBg,
                      color: theme.userText,
                      fontSize: 40,
                      lineHeight: 1.32,
                      padding: "18px 28px",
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
              const thinkSec = m.thinkSec ?? 0.85;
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
                      paddingTop: 18,
                      boxSizing: "border-box",
                      opacity: rowOpacity,
                    }}
                  >
                    <div
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 12,
                        backgroundColor: theme.thinkingDot,
                        opacity: pulse,
                        transform: `scale(${0.75 + 0.3 * pulse})`,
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
                ? interpolate(tSec - replyEnd, [0, 0.09, 0.22], [0.72, 1.34, 1.0], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                    easing: Easing.out(Easing.cubic),
                  })
                : 1;

              const iconsOpacity = done
                ? interpolate(tSec - replyEnd, [0, 0.12], [0, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  })
                : 0;

              return (
                <div
                  key={m.id}
                  style={{
                    alignSelf: "flex-start",
                    maxWidth: "98%",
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
                          width: 11,
                          height: 11,
                          borderRadius: 6,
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
            height: 220,
            background: `linear-gradient(to bottom, ${theme.bg} 18%, rgba(0,0,0,0) 100%)`,
            pointerEvents: "none",
          }}
        />

        {/* Composer Area (auto-fades out during tight AI reply zoom) */}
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
            opacity: composerOpacity,
            pointerEvents: "none",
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
