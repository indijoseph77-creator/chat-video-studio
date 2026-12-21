import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import scriptData from "./data/script.json";
import emojiMapData from "./data/emoji_map.json";
import { THEMES, ThemeId } from "./themes";

const EMOJI_MAP = emojiMapData as Record<string, string>;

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
  tilt?: number;
  whip?: boolean;
};

type ShakeEvt = {
  at: number;
  dur: number;
  amp: number;
};

type FlashEvt = {
  at: number;
  color: string;
  alpha: number;
};

type FadeEvt = {
  at: number;
  dur: number;
  to: number;
};

const STAGE2_DELAY = 0.36; // Must match scripts/mix_audio.py STAGE2_DELAY!

const STAGE_W = 1920;
const STAGE_H = 1080;
const FEED_MAX_W = 860;
const FEED_PAD_X = 24;
const AI_LEFT_X = (STAGE_W - FEED_MAX_W) / 2 + FEED_PAD_X; // 554
const FEED_BOTTOM = 240;
const FEED_PAD_BOTTOM = 16;
const ACTION_H = 42; // 14 marginTop + 28 height
const AI_LINE_H = 60;
const AI_FONT_SIZE = 44;
const AI_CENTER_Y = STAGE_H - FEED_BOTTOM - FEED_PAD_BOTTOM - ACTION_H - AI_LINE_H / 2; // 752
const EMOJI_BASE_SIZE = 60;
const EMOJI_BASE_GAP = 14;
const EMOJI_EXTRA_GAP = 18;

const EMOJI_SPLIT =
  /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*)/gu;
const EMOJI_HAS = /\p{Extended_Pictographic}/u;

const EMOJI_MOOD_GLOW: Record<string, string> = {
  cool_flex: "rgba(255, 198, 66, 0.20)",
  smug_pop: "rgba(255, 198, 66, 0.16)",
  laugh_bounce: "rgba(255, 206, 70, 0.20)",
  gasp_shock: "rgba(168, 92, 255, 0.24)",
  angry_hit: "rgba(255, 58, 58, 0.26)",
  bass_boom: "rgba(255, 86, 48, 0.28)",
  cry_fail: "rgba(56, 152, 255, 0.26)",
};

const EMOJI_SFX_MAP: Record<string, string> = {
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
};

function detectMood(m: MessageItem): string {
  if (m.sfx) return m.sfx;
  for (const ch of Array.from(m.text).reverse()) {
    if (EMOJI_SFX_MAP[ch]) return EMOJI_SFX_MAP[ch];
  }
  return "smug_pop";
}

function splitGraphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new (Intl as any).Segmenter("en", { granularity: "grapheme" });
    return Array.from(seg.segment(text), (s: any) => s.segment);
  }
  return Array.from(text);
}

function toEmojiHex(emoji: string): string {
  const cps: string[] = [];
  for (const ch of Array.from(emoji)) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined && cp !== 0xfe0f) cps.push(cp.toString(16));
  }
  return cps.join("-");
}

function splitTrailingEmoji(text: string): { body: string; emoji: string | null } {
  const gs = splitGraphemes(text.trimEnd());
  if (gs.length > 0 && EMOJI_HAS.test(gs[gs.length - 1])) {
    return { body: gs.slice(0, -1).join("").trimEnd(), emoji: gs[gs.length - 1] };
  }
  return { body: text, emoji: null };
}

let measureCanvas: HTMLCanvasElement | null = null;
function measureTextPx(text: string, fontSize: number, fontFamily: string): number {
  try {
    if (typeof document !== "undefined") {
      if (!measureCanvas) measureCanvas = document.createElement("canvas");
      const ctx = measureCanvas.getContext("2d");
      if (ctx) {
        ctx.font = `500 ${fontSize}px ${fontFamily}`;
        return ctx.measureText(text).width;
      }
    }
  } catch {
    // fallback estimator
  }
  let w = 0;
  for (const ch of text) {
    if (ch === " ") w += fontSize * 0.27;
    else if ("ilI.,:'!|".includes(ch)) w += fontSize * 0.27;
    else if ("mwMW@".includes(ch)) w += fontSize * 0.78;
    else if (ch >= "A" && ch <= "Z") w += fontSize * 0.62;
    else w += fontSize * 0.52;
  }
  return w;
}

const EmojiGraphic: React.FC<{
  emoji: string;
  size: number;
  scale?: number;
  rotateDeg?: number;
  shiftX?: number;
  shiftY?: number;
}> = ({ emoji, size, scale = 1, rotateDeg = 0, shiftX = 0, shiftY = 0 }) => {
  const hex = toEmojiHex(emoji);
  const file = EMOJI_MAP[hex];
  const st: React.CSSProperties = {
    width: size,
    height: size,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    transformOrigin: "center center",
    transform: `translate(${shiftX}px, ${shiftY}px) rotate(${rotateDeg}deg) scale(${scale})`,
    filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.45))",
  };
  if (file) {
    return (
      <span style={st}>
        <Img
          src={staticFile(`emoji/${file}`)}
          style={{ width: size, height: size, objectFit: "contain" }}
        />
      </span>
    );
  }
  return (
    <span
      style={{
        ...st,
        fontFamily: "'Noto Color Emoji'",
        fontSize: size * 0.9,
        lineHeight: 1,
        fontWeight: 400,
      }}
    >
      {emoji}
    </span>
  );
};

function renderInlineMixed(text: string, size: number) {
  const parts = text.split(EMOJI_SPLIT);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (idx % 2 === 1 && EMOJI_HAS.test(part)) {
      return <EmojiGraphic key={idx} emoji={part} size={size} />;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const ActionIcons: React.FC<{ color: string; opacity: number }> = ({ color, opacity }) => {
  const st: React.CSSProperties = { width: 24, height: 24, color };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 14, height: 28, opacity }}>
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

const ThinkingDots: React.FC<{ color: string; tSec: number }> = ({ color, tSec }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10, height: AI_LINE_H }}>
    {[0, 1, 2].map((i) => {
      const wave = Math.sin(tSec * 9.5 - i * 0.85);
      const dy = Math.max(0, wave) * -8;
      const op = 0.35 + 0.65 * (0.5 + 0.5 * wave);
      return (
        <span
          key={i}
          style={{
            width: 13,
            height: 13,
            borderRadius: 7,
            backgroundColor: color,
            opacity: op,
            transform: `translateY(${dy}px)`,
            display: "inline-block",
          }}
        />
      );
    })}
  </div>
);

const TYPING_START = { scale: 1.56, x: 960, y: 760, tilt: 0 };
const THINK_CAM = { scale: 1.58, x: 960, y: 744, tilt: 0 };
const WIDE_CAM = { scale: 1.18, x: 960, y: 632, tilt: 0 };

function buildTimeline(messages: MessageItem[], fontFamily: string) {
  const keys: CamKey[] = [{ at: 0, dur: 0.01, ...TYPING_START }];
  const shakes: ShakeEvt[] = [];
  const flashes: FlashEvt[] = [];
  const focusFades: FadeEvt[] = [{ at: 0, dur: 0.01, to: 0 }];

  for (const m of messages) {
    if (m.role === "user") {
      focusFades.push({ at: Math.max(0, m.startSec - 0.14), dur: 0.14, to: 0 });
      keys.push({ at: Math.max(0, m.startSec - 0.16), dur: 0.22, ...TYPING_START });
      // Subtle living kinetic zoom while typing (pill stays 100% unclipped!)
      keys.push({
        at: m.startSec + 0.08,
        dur: Math.max(0.25, m.typeSec * 0.9),
        scale: 1.66,
        x: 968,
        y: 764,
        tilt: 0.35,
      });
    } else {
      const thinkSec = m.thinkSec ?? 0.65;
      const replyStart = m.startSec + thinkSec;
      const replyEnd = replyStart + m.typeSec;
      const stage2At = replyEnd + STAGE2_DELAY;
      const mode = m.zoom ?? "punch";
      const mood = detectMood(m);
      const { body, emoji } = splitTrailingEmoji(m.text);
      const bodyW = measureTextPx(body, AI_FONT_SIZE, fontFamily);
      const totalW = bodyW + (emoji ? EMOJI_BASE_GAP + EMOJI_BASE_SIZE : 0);

      if (mode === "wide") {
        focusFades.push({ at: m.startSec, dur: 0.16, to: 0 });
        keys.push({ at: m.startSec, dur: 0.24, ...WIDE_CAM, whip: true });
        if (mood === "gasp_shock" || mood === "bass_boom") {
          shakes.push({ at: replyEnd + 0.02, dur: 0.28, amp: 12 });
          flashes.push({ at: replyEnd + 0.02, color: "#ffffff", alpha: 0.14 });
        }
        continue;
      }

      // Stage 0: user bubble + 3 bouncing dots cleanly visible
      focusFades.push({ at: m.startSec, dur: 0.14, to: 0 });
      keys.push({ at: m.startSec, dur: 0.18, ...THINK_CAM });

      // Stage 1: full crisp single-line reply centered (ZERO clipping!)
      const s1Scale = Math.max(1.52, Math.min(2.14, 1320 / Math.max(320, totalW)));
      const lineCenterX = AI_LEFT_X + totalW / 2;

      focusFades.push({ at: Math.max(m.startSec, replyStart - 0.05), dur: 0.10, to: 1 });
      keys.push({
        at: replyStart,
        dur: 0.14,
        scale: s1Scale,
        x: lineCenterX,
        y: AI_CENTER_Y + 6,
        tilt: 0,
        whip: true,
      });

      // Stage 2: TRUE viral macro whip-zoom onto last word + GIANT glossy 3D emoji!
      if (emoji) {
        const s2Scale = mode === "macro" ? 3.30 : mood === "bass_boom" ? 3.16 : 3.04;
        const emojiTargetX = AI_LEFT_X + bodyW + EMOJI_BASE_GAP + EMOJI_EXTRA_GAP + EMOJI_BASE_SIZE / 2;
        const tilt =
          mood === "cool_flex" || mood === "smug_pop"
            ? -1.4
            : mood === "angry_hit" || mood === "gasp_shock"
              ? 1.5
              : 0;
        keys.push({
          at: stage2At,
          dur: 0.12,
          scale: s2Scale,
          x: emojiTargetX - 66,
          y: AI_CENTER_Y,
          tilt,
          whip: true,
        });
      }

      if (mood === "bass_boom") {
        shakes.push({ at: stage2At, dur: 0.36, amp: 17 });
        flashes.push({ at: stage2At, color: "#ff5c38", alpha: 0.18 });
      } else if (mood === "angry_hit") {
        shakes.push({ at: stage2At, dur: 0.28, amp: 13 });
        flashes.push({ at: stage2At, color: "#ff3b3b", alpha: 0.16 });
      } else if (mood === "gasp_shock") {
        shakes.push({ at: stage2At, dur: 0.22, amp: 10 });
        flashes.push({ at: stage2At, color: "#ffffff", alpha: 0.16 });
      }
    }
  }

  return { keys, shakes, flashes, focusFades };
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
const THEME_KEY = ((scriptData as any).theme || "chatgpt") as ThemeId;
const ACTIVE_THEME = THEMES[THEME_KEY] || THEMES.chatgpt;
const TL = buildTimeline(MESSAGES, ACTIVE_THEME.fontFamily);

export const ChatVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const tSec = frame / fps;
  const theme = ACTIVE_THEME;

  let cam = { ...TYPING_START };
  for (let i = 1; i < TL.keys.length; i++) {
    const c = TL.keys[i];
    if (tSec < c.at) break;
    const dur = Math.max(0.01, c.dur);
    const p = interpolate(tSec, [c.at, c.at + dur], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: c.whip ? Easing.bezier(0.22, 1, 0.36, 1) : Easing.out(Easing.cubic),
    });
    cam = {
      scale: cam.scale + (c.scale - cam.scale) * p,
      x: cam.x + (c.x - cam.x) * p,
      y: cam.y + (c.y - cam.y) * p,
      tilt: (cam.tilt ?? 0) + ((c.tilt ?? 0) - (cam.tilt ?? 0)) * p,
    };
  }

  let sx = 0;
  let sy = 0;
  for (const sh of TL.shakes) {
    if (tSec >= sh.at && tSec <= sh.at + sh.dur) {
      const k = 1 - (tSec - sh.at) / sh.dur;
      const w = (tSec - sh.at) * 62;
      sx += Math.sin(w * 2.1) * sh.amp * k;
      sy += Math.cos(w * 2.5) * sh.amp * k * 0.72;
    }
  }

  const tx = width / 2 - cam.x * cam.scale + sx;
  const ty = height / 2 - cam.y * cam.scale + sy;

  const focus = evalFade(TL.focusFades, tSec);
  const composerOpacity = 1 - focus;

  let activeInput = "";
  let isTyping = false;
  let lastSendAt = -10;
  for (const m of MESSAGES) {
    if (m.role === "user") {
      if (tSec >= m.startSec && tSec < m.startSec + m.typeSec) {
        const glyphs = splitGraphemes(m.text);
        const prog = (tSec - m.startSec) / Math.max(0.01, m.typeSec);
        const count = Math.max(1, Math.min(glyphs.length, Math.ceil(prog * glyphs.length)));
        activeInput = glyphs.slice(0, count).join("");
        isTyping = true;
      }
      const endAt = m.startSec + m.typeSec;
      if (tSec >= endAt && endAt > lastSendAt) lastSendAt = endAt;
    }
  }

  const sendPulse =
    tSec >= lastSendAt && tSec < lastSendAt + 0.22
      ? interpolate(tSec - lastSendAt, [0, 0.06, 0.22], [1, 0.80, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;

  const cursorOn = Math.floor(tSec * 2.8) % 2 === 0 || isTyping;

  let lastVisibleIdx = -1;
  for (let i = 0; i < MESSAGES.length; i++) {
    const m = MESSAGES[i];
    const visAt = m.role === "user" ? m.startSec + m.typeSec : m.startSec;
    if (tSec >= visAt) lastVisibleIdx = i;
  }
  const activeMsg = lastVisibleIdx >= 0 ? MESSAGES[lastVisibleIdx] : null;
  const isWideMode = Boolean(activeMsg?.role === "ai" && activeMsg.zoom === "wide");

  // Compute ambient mood glow for Stage 2 emoji punch-in
  let glowColor = "rgba(0,0,0,0)";
  let glowOpacity = 0;
  if (activeMsg && activeMsg.role === "ai" && activeMsg.zoom !== "wide") {
    const stage2At = activeMsg.startSec + (activeMsg.thinkSec ?? 0.65) + activeMsg.typeSec + STAGE2_DELAY;
    if (tSec >= stage2At) {
      const mood = detectMood(activeMsg);
      glowColor = EMOJI_MOOD_GLOW[mood] || "rgba(255,198,66,0.16)";
      glowOpacity = interpolate(tSec - stage2At, [0, 0.14], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
    }
  }

  // Impact micro-flash overlay
  let flashColor = "#ffffff";
  let flashOpacity = 0;
  for (const fl of TL.flashes) {
    if (tSec >= fl.at && tSec <= fl.at + 0.10) {
      flashColor = fl.color;
      flashOpacity = fl.alpha * (1 - (tSec - fl.at) / 0.10);
    }
  }

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bg, overflow: "hidden", fontFamily: theme.fontFamily }}>
      <Audio src={staticFile("audio/master.wav")} volume={1} />

      {/* Subtle emotion-matched radial glow behind giant Stage 2 emoji */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 60% 50%, ${glowColor} 0%, rgba(0,0,0,0) 58%)`,
          opacity: glowOpacity,
          pointerEvents: "none",
        }}
      />

      {/* World Stage — exact origin (0,0) camera transform */}
      <div
        style={{
          width,
          height,
          position: "relative",
          transformOrigin: "0 0",
          transform: `translate(${tx}px, ${ty}px) scale(${cam.scale}) rotate(${cam.tilt ?? 0}deg)`,
        }}
      >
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
              gap: 30,
            }}
          >
            {MESSAGES.map((m, idx) => {
              let rowOpacity = 0;
              if (isWideMode) {
                rowOpacity = idx >= lastVisibleIdx - 3 ? 1 : 0;
              } else if (idx === lastVisibleIdx) {
                rowOpacity = 1;
              } else if (idx === lastVisibleIdx - 1) {
                rowOpacity = 1 - focus;
              }
              if (rowOpacity <= 0.01) return null;

              if (m.role === "user") {
                const landAt = m.startSec + m.typeSec;
                if (tSec < landAt) return null;
                const pop = spring({
                  frame: Math.max(0, Math.round((tSec - landAt) * fps)),
                  fps,
                  config: { damping: 14, stiffness: 280, mass: 0.6 },
                });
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
                      transformOrigin: "right bottom",
                      transform: `translateY(${(1 - pop) * 18}px) scale(${0.92 + 0.08 * pop})`,
                    }}
                  >
                    {renderInlineMixed(m.text, 40)}
                  </div>
                );
              }

              if (tSec < m.startSec) return null;
              const thinkSec = m.thinkSec ?? 0.65;
              const replyStart = m.startSec + thinkSec;
              const replyEnd = replyStart + Math.max(0.01, m.typeSec);
              const stage2At = replyEnd + STAGE2_DELAY;

              if (tSec < replyStart) {
                return (
                  <div
                    key={m.id}
                    style={{
                      alignSelf: "flex-start",
                      minHeight: AI_LINE_H + ACTION_H,
                      display: "flex",
                      alignItems: "flex-start",
                      opacity: rowOpacity,
                    }}
                  >
                    <ThinkingDots color={theme.thinkingDot} tSec={tSec} />
                  </div>
                );
              }

              const { body, emoji } = splitTrailingEmoji(m.text);
              const bodyGlyphs = splitGraphemes(body);
              const prog = Math.min(1, (tSec - replyStart) / Math.max(0.01, m.typeSec));
              const bodyCount = Math.min(bodyGlyphs.length, Math.max(1, Math.ceil(prog * (bodyGlyphs.length + (emoji ? 1 : 0)))));
              const shownBody = bodyGlyphs.slice(0, bodyCount).join("");
              const showEmoji = Boolean(emoji && prog >= 0.90);
              const done = tSec >= replyEnd;

              const emojiAppear = showEmoji
                ? spring({
                    frame: Math.max(0, Math.round((tSec - (replyStart + 0.90 * m.typeSec)) * fps)),
                    fps,
                    config: { damping: 11, stiffness: 300, mass: 0.6 },
                  })
                : 0;
              const inStage2 = m.zoom !== "wide" && tSec >= stage2At;
              const stage2Pop = inStage2
                ? spring({
                    frame: Math.max(0, Math.round((tSec - stage2At) * fps)),
                    fps,
                    config: { damping: 10, stiffness: 250, mass: 0.7 },
                  })
                : 0;

              const mood = detectMood(m);
              let rot = 0;
              let ex = 0;
              let ey = 0;
              if (inStage2) {
                const dt = tSec - stage2At;
                if (mood === "laugh_bounce") {
                  rot = Math.sin(dt * 18) * 9 * Math.exp(-1.4 * dt);
                  ey = -Math.abs(Math.sin(dt * 14)) * 10 * Math.exp(-1.2 * dt);
                } else if (mood === "angry_hit" || mood === "bass_boom") {
                  rot = Math.sin(dt * 38) * 8 * Math.exp(-2.2 * dt);
                  ex = Math.sin(dt * 45) * 4 * Math.exp(-2.5 * dt);
                } else if (mood === "cry_fail") {
                  rot = Math.sin(dt * 12) * 5;
                  ey = interpolate(dt, [0, 0.5], [0, 6], { extrapolateRight: "clamp" });
                } else if (mood === "cool_flex" || mood === "smug_pop") {
                  rot = -6 * stage2Pop + Math.sin(dt * 5) * 2;
                } else if (mood === "gasp_shock") {
                  rot = Math.sin(dt * 28) * 6 * Math.exp(-2.0 * dt);
                }
              }

              const eScale = showEmoji ? emojiAppear * (1.06 + 0.60 * stage2Pop) : 0;
              const gap = EMOJI_BASE_GAP + EMOJI_EXTRA_GAP * stage2Pop;
              const iconsOp =
                done && !inStage2
                  ? interpolate(tSec - replyEnd, [0, 0.12], [0, 0.72], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    })
                  : inStage2
                    ? interpolate(tSec - stage2At, [0, 0.08], [0.72, 0], {
                        extrapolateLeft: "clamp",
                        extrapolateRight: "clamp",
                      })
                    : 0;

              return (
                <div
                  key={m.id}
                  style={{
                    alignSelf: "flex-start",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    opacity: rowOpacity,
                  }}
                >
                  <div
                    style={{
                      height: AI_LINE_H,
                      display: "inline-flex",
                      alignItems: "center",
                      color: theme.aiText,
                      fontSize: AI_FONT_SIZE,
                      fontWeight: 500,
                      lineHeight: `${AI_LINE_H}px`,
                      letterSpacing: "-0.015em",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <span>{shownBody}</span>
                    {!showEmoji && !done && (
                      <span
                        style={{
                          display: "inline-block",
                          width: 9,
                          height: 9,
                          borderRadius: 5,
                          backgroundColor: theme.aiText,
                          opacity: 0.7,
                          marginLeft: 8,
                        }}
                      />
                    )}
                    {emoji && showEmoji && (
                      <span style={{ marginLeft: gap, display: "inline-flex", alignItems: "center" }}>
                        <EmojiGraphic
                          emoji={emoji}
                          size={EMOJI_BASE_SIZE}
                          scale={eScale}
                          rotateDeg={rot}
                          shiftX={ex}
                          shiftY={ey}
                        />
                      </span>
                    )}
                  </div>
                  <ActionIcons color={theme.iconColor} opacity={iconsOp} />
                </div>
              );
            })}
          </div>
        </div>

        {/* Soft Top Vignette */}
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

        {/* Composer Pill — fits cleanly inside frame while typing */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 200,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "flex-end",
            paddingBottom: 62,
            boxSizing: "border-box",
            opacity: composerOpacity,
            pointerEvents: "none",
          }}
        >
          <div style={{ marginBottom: 10, fontSize: 19, color: theme.disclaimerColor, letterSpacing: 0.15 }}>
            {theme.disclaimer}
          </div>

          <div style={{ width: "100%", maxWidth: FEED_MAX_W, boxSizing: "border-box" }}>
            <div
              style={{
                width: "100%",
                height: 96,
                borderRadius: theme.inputRadius,
                backgroundColor: theme.inputBg,
                border: `1.5px solid ${theme.inputBorder}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0 18px 0 26px",
                boxSizing: "border-box",
                gap: 16,
              }}
            >
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={theme.plusColor} strokeWidth="2.2" strokeLinecap="round" style={{ flexShrink: 0 }}>
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>

              <div
                style={{
                  flex: 1,
                  fontSize: 31,
                  lineHeight: 1.2,
                  color: isTyping ? theme.inputText : theme.inputPlaceholder,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <span>{isTyping ? renderInlineMixed(activeInput, 32) : theme.placeholderText}</span>
                {isTyping && (
                  <span
                    style={{
                      display: "inline-block",
                      width: 3,
                      height: 34,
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
                  width: 56,
                  height: 56,
                  borderRadius: 28,
                  backgroundColor: isTyping ? theme.sendActiveBg : theme.sendIdleBg,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  transform: `scale(${sendPulse})`,
                }}
              >
                <svg
                  width="25"
                  height="25"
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

      {/* Micro Impact Flash */}
      {flashOpacity > 0.005 && (
        <AbsoluteFill style={{ backgroundColor: flashColor, opacity: flashOpacity, pointerEvents: "none" }} />
      )}
    </AbsoluteFill>
  );
};
