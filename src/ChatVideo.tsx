import React from "react";
import {
  AbsoluteFill, Audio, Easing, Img, interpolate, spring,
  staticFile, useCurrentFrame, useVideoConfig,
} from "remotion";
import scriptData from "./data/script.json";
import emojiMapData from "./data/emoji_map.json";
import { THEMES, ThemeId } from "./themes";

const EMOJI_MAP = emojiMapData as Record<string, string>;

type ScriptItem = {
  id: string;
  role: "user" | "ai" | "banner" | "card" | "gag_siri" | "gag_dual";
  speaker?: "chatgpt" | "gemini";
  text: string;
  startSec: number;
  thinkSec?: number;
  typeSec: number;
  holdSec: number;
  interruptSec?: number;
  backspaceSec?: number;
  zoom?: "normal" | "punch" | "macro" | "shake" | "wide";
  sfx?: string;
};

type CamKey = { at: number; dur: number; scale: number; x: number; y: number; tilt?: number; whip?: boolean };
type ShakeEvt = { at: number; dur: number; amp: number };
type FlashEvt = { at: number; color: string; alpha: number };
type FadeEvt = { at: number; dur: number; to: number };

const STAGE2_DELAY = 0.72; // Must match scripts/mix_audio.py!
const STAGE_W = 1920, STAGE_H = 1080;
const FEED_MAX_W = 980, FEED_PAD_X = 24;
const AI_LEFT_X = (STAGE_W - FEED_MAX_W) / 2 + FEED_PAD_X; // 494
const FEED_BOTTOM = 240, FEED_PAD_BOTTOM = 16, ACTION_H = 42, AI_LINE_H = 60, AI_FONT_SIZE = 44;
const AI_CENTER_Y = STAGE_H - FEED_BOTTOM - FEED_PAD_BOTTOM - ACTION_H - AI_LINE_H / 2; // 752
const EMOJI_BASE_SIZE = 60, EMOJI_BASE_GAP = 14, EMOJI_EXTRA_GAP = 18;
const EMOJI_SPLIT = /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*)/gu;
const EMOJI_HAS = /\p{Extended_Pictographic}/u;

const EMOJI_MOOD_GLOW: Record<string, string> = {
  cool_flex: "rgba(255,198,66,0.22)", smug_pop: "rgba(255,198,66,0.16)",
  laugh_bounce: "rgba(255,206,70,0.22)", gasp_shock: "rgba(168,92,255,0.24)",
  angry_hit: "rgba(255,58,58,0.28)", bass_boom: "rgba(255,86,48,0.30)",
  cry_fail: "rgba(56,152,255,0.26)",
};

const EMOJI_SFX_MAP: Record<string, string> = {
  "\u2764": "smug_pop", "\U0001F60C": "smug_pop", "\U0001F60F": "smug_pop", "\U0001F644": "smug_pop",
  "\U0001F607": "smug_pop", "\U0001F970": "smug_pop", "\U0001F92B": "smug_pop", "\U0001F913": "smug_pop",
  "\U0001F60E": "cool_flex", "\U0001F485": "cool_flex", "\U0001F3A4": "cool_flex", "\U0001F9EA": "cool_flex",
  "\U0001F602": "laugh_bounce", "\U0001F923": "laugh_bounce", "\U0001F633": "gasp_shock",
  "\U0001F440": "gasp_shock", "\U0001F928": "gasp_shock", "\U0001F4F8": "gasp_shock", "\U0001F4DE": "gasp_shock",
  "\U0001F624": "angry_hit", "\U0001F621": "angry_hit", "\U0001F628": "bass_boom", "\U0001F480": "bass_boom",
  "\U0001F525": "bass_boom", "\U0001F62D": "cry_fail", "\U0001F97A": "cry_fail", "\U0001F979": "cry_fail",
  "\U0001F494": "cry_fail", "\U0001F972": "cry_fail",
};

function detectMood(m: ScriptItem): string {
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
      if (ctx) { ctx.font = `500 ${fontSize}px ${fontFamily}`; return ctx.measureText(text).width; }
    }
  } catch { /* fallback */ }
  let w = 0;
  for (const ch of text) w += ch === " " ? fontSize * 0.27 : "ilI.,:'!|".includes(ch) ? fontSize * 0.27 : "mwMW@".includes(ch) ? fontSize * 0.78 : ch >= "A" && ch <= "Z" ? fontSize * 0.62 : fontSize * 0.52;
  return w;
}

const EmojiGraphic: React.FC<{ emoji: string; size: number; scale?: number; rotateDeg?: number; shiftX?: number; shiftY?: number }> = ({
  emoji, size, scale = 1, rotateDeg = 0, shiftX = 0, shiftY = 0,
}) => {
  const file = EMOJI_MAP[toEmojiHex(emoji)];
  const st: React.CSSProperties = {
    width: size, height: size, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
    transformOrigin: "center center",
    transform: `translate(${shiftX}px, ${shiftY}px) rotate(${rotateDeg}deg) scale(${scale})`,
    filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.45))",
  };
  if (file) return <span style={st}><Img src={staticFile(`emoji/${file}`)} style={{ width: size, height: size, objectFit: "contain" }} /></span>;
  return <span style={{ ...st, fontFamily: "'Noto Color Emoji'", fontSize: size * 0.9, lineHeight: 1, fontWeight: 400 }}>{emoji}</span>;
};

function renderInlineMixed(text: string, size: number) {
  return text.split(EMOJI_SPLIT).map((part, idx) => {
    if (!part) return null;
    if (idx % 2 === 1 && EMOJI_HAS.test(part)) return <EmojiGraphic key={idx} emoji={part} size={size} />;
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const ChatGPTIcon: React.FC<{ size?: number; color?: string }> = ({ size = 18, color = "#ececec" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="9.2" opacity="0.28" />
    <path d="M12 3.8a4.2 4.2 0 0 1 3.7 2.2l1.8 3.2M19.8 11a4.2 4.2 0 0 1-.8 4.2l-2.6 2.8M15.4 19.6a4.2 4.2 0 0 1-4.4 0l-3.4-1.9M6.2 15.8a4.2 4.2 0 0 1-1.3-4.1l1-3.6M8.2 5.4a4.2 4.2 0 0 1 4.2-.8" />
    <circle cx="12" cy="12" r="2.2" fill={color} stroke="none" />
  </svg>
);

const GeminiIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M12 2C12.8 7.5 16.5 11.2 22 12C16.5 12.8 12.8 16.5 12 22C11.2 16.5 7.5 12.8 2 12C7.5 11.2 11.2 7.5 12 2Z" fill="#8ab4f8" />
  </svg>
);

const SpeakerBadge: React.FC<{ speaker: "chatgpt" | "gemini"; note?: string }> = ({ speaker, note }) => {
  const isGem = speaker === "gemini";
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 9, height: 28, marginBottom: 8 }}>
      <span style={{
        width: 26, height: 26, borderRadius: 13, display: "inline-flex", alignItems: "center", justifyContent: "center",
        backgroundColor: isGem ? "#132038" : "#1b1b1b",
        border: `1px solid ${isGem ? "#304e82" : "#383838"}`,
      }}>
        {isGem ? <GeminiIcon size={16} /> : <ChatGPTIcon size={16} />}
      </span>
      <span style={{ fontSize: 19, fontWeight: 600, letterSpacing: 0.2, color: isGem ? "#8ab4f8" : "#b8b8b8" }}>
        {isGem ? "Gemini" : "ChatGPT"}{note ? ` · ${note}` : ""}
      </span>
    </div>
  );
};

const ActionIcons: React.FC<{ color: string; opacity: number }> = ({ color, opacity }) => {
  const st: React.CSSProperties = { width: 22, height: 22, color };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 14, height: 28, opacity }}>
      <svg style={st} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
      <svg style={st} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z" /><path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" /></svg>
      <svg style={st} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round"><path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3H10z" /><path d="M17 2h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3" /></svg>
      <svg style={st} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><polyline points="16 6 12 2 8 6" /><line x1="12" y1="2" x2="12" y2="15" /></svg>
      <svg style={st} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></svg>
    </div>
  );
};

const ThinkingDots: React.FC<{ color: string; tSec: number; speed?: number; phase?: number; height?: number }> = ({
  color, tSec, speed = 6.0, phase = 0, height = AI_LINE_H,
}) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10, height }}>
    {[0, 1, 2].map((i) => {
      const wave = Math.sin(tSec * speed + phase - i * 0.85);
      return <span key={i} style={{ width: 13, height: 13, borderRadius: 7, backgroundColor: color, opacity: 0.35 + 0.65 * (0.5 + 0.5 * wave), transform: `translateY(${Math.max(0, wave) * -8}px)`, display: "inline-block" }} />;
    })}
  </div>
);

const TYPING_START = { scale: 1.48, x: 960, y: 760, tilt: 0 };
const THINK_CAM = { scale: 1.48, x: 960, y: 742, tilt: 0 };
const WIDE_CAM = { scale: 1.22, x: 960, y: 660, tilt: 0 };

function buildTimeline(items: ScriptItem[], fontFamily: string) {
  const keys: CamKey[] = [{ at: 0, dur: 0.01, ...TYPING_START }];
  const shakes: ShakeEvt[] = [], flashes: FlashEvt[] = [], focusFades: FadeEvt[] = [{ at: 0, dur: 0.01, to: 0 }];
  for (const m of items) {
    if (m.role === "user") {
      focusFades.push({ at: Math.max(0, m.startSec - 0.26), dur: 0.26, to: 0 });
      keys.push({ at: Math.max(0, m.startSec - 0.30), dur: 0.42, ...TYPING_START });
      keys.push({ at: m.startSec + 0.08, dur: Math.max(0.25, m.typeSec * 0.9), scale: 1.54, x: 966, y: 764, tilt: 0.3 });
    } else if (m.role === "gag_siri") {
      const intAt = m.startSec + m.typeSec;
      focusFades.push({ at: Math.max(0, m.startSec - 0.20), dur: 0.22, to: 0 });
      keys.push({ at: m.startSec, dur: 0.38, ...TYPING_START });
      keys.push({ at: m.startSec + 0.1, dur: m.typeSec * 0.85, scale: 1.55, x: 960, y: 768, tilt: -0.25 });
      shakes.push({ at: intAt + 0.02, dur: 0.30, amp: 14 });
      flashes.push({ at: intAt + 0.02, color: "#ff4d4f", alpha: 0.16 });
      keys.push({ at: intAt + (m.interruptSec ?? 0.85), dur: m.backspaceSec ?? 0.88, ...TYPING_START });
    } else if (m.role === "banner") {
      focusFades.push({ at: m.startSec, dur: 0.26, to: 0 });
      keys.push({ at: m.startSec, dur: 0.42, ...WIDE_CAM, whip: true });
    } else if (m.role === "gag_dual") {
      focusFades.push({ at: m.startSec, dur: 0.26, to: 0 });
      keys.push({ at: m.startSec, dur: 0.38, scale: 1.38, x: 960, y: 696, tilt: 0, whip: true });
      flashes.push({ at: m.startSec + 0.02, color: "#8ab4f8", alpha: 0.12 });
    } else if (m.role === "card") {
      focusFades.push({ at: m.startSec, dur: 0.18, to: 0 });
      keys.push({ at: m.startSec, dur: 0.30, ...WIDE_CAM });
      shakes.push({ at: m.startSec + 0.04, dur: 0.38, amp: 16 });
      flashes.push({ at: m.startSec + 0.04, color: "#ff4747", alpha: 0.22 });
    } else {
      const thinkSec = m.thinkSec ?? 0.55;
      const replyStart = m.startSec + thinkSec, replyEnd = replyStart + m.typeSec, stage2At = replyEnd + STAGE2_DELAY;
      const mode = m.zoom ?? "punch", mood = detectMood(m);
      const { body, emoji } = splitTrailingEmoji(m.text);
      const bodyW = measureTextPx(body, AI_FONT_SIZE, fontFamily);
      const totalW = bodyW + (emoji ? EMOJI_BASE_GAP + EMOJI_BASE_SIZE : 0);
      focusFades.push({ at: m.startSec, dur: 0.26, to: 0 });
      keys.push({ at: m.startSec, dur: 0.34, ...THINK_CAM });
      const s1Scale = Math.max(1.28, Math.min(2.08, 1380 / Math.max(320, totalW)));
      focusFades.push({ at: Math.max(m.startSec, replyStart - 0.09), dur: 0.18, to: 1 });
      keys.push({ at: replyStart, dur: 0.26, scale: s1Scale, x: AI_LEFT_X + totalW / 2, y: AI_CENTER_Y - 10, tilt: 0, whip: true });
      if (emoji && mode !== "wide") {
        const s2Scale = mode === "macro" ? 3.22 : mood === "bass_boom" ? 3.10 : 2.98;
        const tilt = mood === "cool_flex" || mood === "smug_pop" ? -1.4 : mood === "angry_hit" || mood === "gasp_shock" ? 1.5 : 0;
        keys.push({ at: stage2At, dur: 0.24, scale: s2Scale, x: AI_LEFT_X + bodyW + EMOJI_BASE_GAP + EMOJI_EXTRA_GAP + EMOJI_BASE_SIZE / 2 - 66, y: AI_CENTER_Y, tilt, whip: true });
      }
      if (mood === "bass_boom") { shakes.push({ at: stage2At, dur: 0.34, amp: 16 }); flashes.push({ at: stage2At, color: "#ff5c38", alpha: 0.18 }); }
      else if (mood === "angry_hit") { shakes.push({ at: stage2At, dur: 0.26, amp: 12 }); flashes.push({ at: stage2At, color: "#ff3b3b", alpha: 0.15 }); }
      else if (mood === "gasp_shock") { shakes.push({ at: stage2At, dur: 0.20, amp: 9 }); flashes.push({ at: stage2At, color: "#ffffff", alpha: 0.14 }); }
    }
  }
  return { keys, shakes, flashes, focusFades };
}

function evalFade(evts: FadeEvt[], tSec: number): number {
  let v = evts[0]?.to ?? 0;
  for (let i = 1; i < evts.length; i++) {
    if (tSec < evts[i].at) break;
    const p = interpolate(tSec, [evts[i].at, evts[i].at + Math.max(0.01, evts[i].dur)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    v = v + (evts[i].to - v) * p;
  }
  return v;
}

const ITEMS = scriptData.messages as unknown as ScriptItem[];
const ACTIVE_THEME = THEMES[((scriptData as any).theme || "chatgpt") as ThemeId] || THEMES.chatgpt;
const TL = buildTimeline(ITEMS, ACTIVE_THEME.fontFamily);
const BANNER_ITEM = ITEMS.find((x) => x.role === "banner");
const LAST_ITEM_ID = ITEMS[ITEMS.length - 1]?.id;

export const ChatVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const tSec = frame / fps;
  const theme = ACTIVE_THEME;

  let cam = { ...TYPING_START };
  for (let i = 1; i < TL.keys.length; i++) {
    const c = TL.keys[i];
    if (tSec < c.at) break;
    const p = interpolate(tSec, [c.at, c.at + Math.max(0.01, c.dur)], [0, 1], {
      extrapolateLeft: "clamp", extrapolateRight: "clamp",
      easing: c.whip ? Easing.bezier(0.22, 1, 0.36, 1) : Easing.out(Easing.cubic),
    });
    cam = { scale: cam.scale + (c.scale - cam.scale) * p, x: cam.x + (c.x - cam.x) * p, y: cam.y + (c.y - cam.y) * p, tilt: (cam.tilt ?? 0) + ((c.tilt ?? 0) - (cam.tilt ?? 0)) * p };
  }

  let sx = 0, sy = 0;
  for (const sh of TL.shakes) {
    if (tSec >= sh.at && tSec <= sh.at + sh.dur) {
      const k = 1 - (tSec - sh.at) / sh.dur, w = (tSec - sh.at) * 62;
      sx += Math.sin(w * 2.1) * sh.amp * k; sy += Math.cos(w * 2.5) * sh.amp * k * 0.72;
    }
  }
  const tx = width / 2 - cam.x * cam.scale + sx, ty = height / 2 - cam.y * cam.scale + sy;
  const focus = evalFade(TL.focusFades, tSec);
  const geminiJoined = Boolean(BANNER_ITEM && tSec >= BANNER_ITEM.startSec);

  let activeCard: ScriptItem | null = null;
  for (const m of ITEMS) {
    if (m.role === "card") {
      if (tSec >= m.startSec && (tSec < m.startSec + m.holdSec || m.id === LAST_ITEM_ID)) activeCard = m;
    }
  }

  let activeInput = "", isTyping = false, siriInterrupt = false, lastSendAt = -10;
  for (const m of ITEMS) {
    if (m.role === "user") {
      const endAt = m.startSec + m.typeSec;
      if (tSec >= m.startSec && tSec < endAt) {
        const gs = splitGraphemes(m.text);
        activeInput = gs.slice(0, Math.max(1, Math.min(gs.length, Math.ceil(((tSec - m.startSec) / Math.max(0.01, m.typeSec)) * gs.length)))).join("");
        isTyping = true;
      }
      if (tSec >= endAt && endAt > lastSendAt) lastSendAt = endAt;
    } else if (m.role === "gag_siri") {
      const intAt = m.startSec + m.typeSec, bsStart = intAt + (m.interruptSec ?? 0.85), bsEnd = bsStart + (m.backspaceSec ?? 0.88);
      if (tSec >= m.startSec && tSec < bsEnd) {
        const gs = splitGraphemes(m.text);
        if (tSec < intAt) {
          activeInput = gs.slice(0, Math.max(1, Math.ceil(((tSec - m.startSec) / m.typeSec) * gs.length))).join("");
        } else if (tSec < bsStart) {
          activeInput = m.text; siriInterrupt = true;
        } else {
          const left = Math.max(0, Math.floor((1 - (tSec - bsStart) / (m.backspaceSec ?? 0.88)) * gs.length));
          activeInput = gs.slice(0, left).join(""); siriInterrupt = left > 0;
        }
        isTyping = activeInput.length > 0;
      }
    }
  }

  const sendPulse = tSec >= lastSendAt && tSec < lastSendAt + 0.34
    ? interpolate(tSec - lastSendAt, [0, 0.09, 0.34], [1, 0.80, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  const cursorOn = Math.floor(tSec * 2.0) % 2 === 0 || isTyping;

  const visibleFeed = ITEMS.filter((m) => {
    if (m.role === "gag_siri" || m.role === "card") return false;
    const visAt = m.role === "user" ? m.startSec + m.typeSec : m.startSec;
    return tSec >= visAt;
  });
  const lastFeedIdx = visibleFeed.length - 1;
  const activeMsg = lastFeedIdx >= 0 ? visibleFeed[lastFeedIdx] : null;
  const isWideMode = Boolean(activeMsg && (activeMsg.role === "banner" || activeMsg.role === "gag_dual" || activeMsg.zoom === "wide"));

  let glowColor = "rgba(0,0,0,0)", glowOpacity = 0;
  if (activeMsg?.role === "ai" && activeMsg.zoom !== "wide") {
    const s2 = activeMsg.startSec + (activeMsg.thinkSec ?? 0.55) + activeMsg.typeSec + STAGE2_DELAY;
    if (tSec >= s2) {
      glowColor = EMOJI_MOOD_GLOW[detectMood(activeMsg)] || "rgba(255,198,66,0.16)";
      glowOpacity = interpolate(tSec - s2, [0, 0.24], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    }
  }
  let flashColor = "#ffffff", flashOpacity = 0;
  for (const fl of TL.flashes) {
    if (tSec >= fl.at && tSec <= fl.at + 0.10) { flashColor = fl.color; flashOpacity = fl.alpha * (1 - (tSec - fl.at) / 0.10); }
  }
  const composerOpacity = activeCard ? 0 : 1 - focus;
  const headerOpacity = activeCard ? 0 : 1 - focus * 0.78;

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bg, overflow: "hidden", fontFamily: theme.fontFamily }}>
      <Audio src={staticFile("audio/master.wav")} volume={1} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at 60% 50%, ${glowColor} 0%, rgba(0,0,0,0) 58%)`, opacity: glowOpacity, pointerEvents: "none" }} />

      <div style={{ width, height, position: "relative", transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${cam.scale}) rotate(${cam.tilt ?? 0}deg)`, opacity: activeCard ? 0.12 : 1 }}>
        <div style={{ position: "absolute", top: 0, bottom: FEED_BOTTOM, left: 0, right: 0, overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
          <div style={{ width: "100%", maxWidth: FEED_MAX_W, margin: "0 auto", padding: `0 ${FEED_PAD_X}px ${FEED_PAD_BOTTOM}px ${FEED_PAD_X}px`, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 26 }}>
            {visibleFeed.map((m, idx) => {
              const rowOp = isWideMode ? (idx >= lastFeedIdx - 3 ? 1 : 0) : idx === lastFeedIdx ? 1 : idx === lastFeedIdx - 1 ? 1 - focus : 0;
              if (rowOp <= 0.01) return null;

              if (m.role === "banner") {
                const pop = spring({ frame: Math.max(0, Math.round((tSec - m.startSec) * fps)), fps, config: { damping: 14, stiffness: 240, mass: 0.7 } });
                return (
                  <div key={m.id} style={{ alignSelf: "center", opacity: rowOp, transform: `scale(${0.88 + 0.12 * pop})`, display: "inline-flex", alignItems: "center", gap: 10, padding: "10px 24px", borderRadius: 999, backgroundColor: "rgba(138,180,248,0.12)", border: "1px solid rgba(138,180,248,0.38)", color: "#d2e3fc", fontSize: 23, fontWeight: 500 }}>
                    <GeminiIcon size={20} /><span>{m.text}</span>
                  </div>
                );
              }
              if (m.role === "gag_dual") {
                return (
                  <div key={m.id} style={{ alignSelf: "flex-start", width: "100%", display: "flex", flexDirection: "column", gap: 14, opacity: rowOp }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                      <SpeakerBadge speaker="chatgpt" note="typing..." /><ThinkingDots color="#ececec" tSec={tSec} speed={10} height={30} />
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                      <SpeakerBadge speaker="gemini" note="typing..." /><ThinkingDots color="#8ab4f8" tSec={tSec} speed={11.5} phase={1.7} height={30} />
                    </div>
                  </div>
                );
              }
              if (m.role === "user") {
                const pop = spring({ frame: Math.max(0, Math.round((tSec - (m.startSec + m.typeSec)) * fps)), fps, config: { damping: 14, stiffness: 280, mass: 0.6 } });
                return (
                  <div key={m.id} style={{ alignSelf: "flex-end", maxWidth: "82%", backgroundColor: theme.userBubbleBg, color: theme.userText, fontSize: 36, lineHeight: 1.32, padding: "16px 26px", borderRadius: theme.bubbleRadius, boxSizing: "border-box", wordBreak: "break-word", opacity: rowOp, transformOrigin: "right bottom", transform: `translateY(${(1 - pop) * 18}px) scale(${0.92 + 0.08 * pop})` }}>
                    {renderInlineMixed(m.text, 40)}
                  </div>
                );
              }

              const spk = m.speaker || "chatgpt", thinkSec = m.thinkSec ?? 0.55;
              const replyStart = m.startSec + thinkSec, replyEnd = replyStart + Math.max(0.01, m.typeSec), stage2At = replyEnd + STAGE2_DELAY;
              if (tSec < replyStart) {
                return (
                  <div key={m.id} style={{ alignSelf: "flex-start", minHeight: AI_LINE_H + ACTION_H, display: "flex", flexDirection: "column", opacity: rowOp }}>
                    <SpeakerBadge speaker={spk} /><ThinkingDots color={spk === "gemini" ? "#8ab4f8" : theme.thinkingDot} tSec={tSec} />
                  </div>
                );
              }
              const { body, emoji } = splitTrailingEmoji(m.text);
              const gs = splitGraphemes(body), prog = Math.min(1, (tSec - replyStart) / Math.max(0.01, m.typeSec));
              const shownBody = gs.slice(0, Math.min(gs.length, Math.max(1, Math.ceil(prog * (gs.length + (emoji ? 1 : 0)))))).join("");
              const showEmoji = Boolean(emoji && prog >= 0.90), done = tSec >= replyEnd;
              const emojiAppear = showEmoji ? spring({ frame: Math.max(0, Math.round((tSec - (replyStart + 0.90 * m.typeSec)) * fps)), fps, config: { damping: 11, stiffness: 300, mass: 0.6 } }) : 0;
              const inS2 = m.zoom !== "wide" && tSec >= stage2At;
              const s2Pop = inS2 ? spring({ frame: Math.max(0, Math.round((tSec - stage2At) * fps)), fps, config: { damping: 10, stiffness: 250, mass: 0.7 } }) : 0;
              const mood = detectMood(m);
              let rot = 0, ex = 0, ey = 0;
              if (inS2) {
                const dt = tSec - stage2At;
                if (mood === "laugh_bounce") { rot = Math.sin(dt * 18) * 9 * Math.exp(-1.4 * dt); ey = -Math.abs(Math.sin(dt * 14)) * 10 * Math.exp(-1.2 * dt); }
                else if (mood === "angry_hit" || mood === "bass_boom") { rot = Math.sin(dt * 38) * 8 * Math.exp(-2.2 * dt); ex = Math.sin(dt * 45) * 4 * Math.exp(-2.5 * dt); }
                else if (mood === "cry_fail") { rot = Math.sin(dt * 12) * 5; ey = interpolate(dt, [0, 0.5], [0, 6], { extrapolateRight: "clamp" }); }
                else if (mood === "cool_flex" || mood === "smug_pop") { rot = -6 * s2Pop + Math.sin(dt * 5) * 2; }
                else if (mood === "gasp_shock") { rot = Math.sin(dt * 28) * 6 * Math.exp(-2.0 * dt); }
              }
              const iconsOp = done && !inS2 ? interpolate(tSec - replyEnd, [0, 0.22], [0, 0.72], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
                : inS2 ? interpolate(tSec - stage2At, [0, 0.16], [0.72, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
              return (
                <div key={m.id} style={{ alignSelf: "flex-start", display: "flex", flexDirection: "column", alignItems: "flex-start", opacity: rowOp }}>
                  <SpeakerBadge speaker={spk} />
                  <div style={{ height: AI_LINE_H, display: "inline-flex", alignItems: "center", color: spk === "gemini" ? "#edf3ff" : theme.aiText, fontSize: AI_FONT_SIZE, fontWeight: 500, lineHeight: `${AI_LINE_H}px`, letterSpacing: "-0.015em", whiteSpace: "nowrap" }}>
                    <span>{shownBody}</span>
                    {!showEmoji && !done && <span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 5, backgroundColor: theme.aiText, opacity: 0.7, marginLeft: 8 }} />}
                    {emoji && showEmoji && <span style={{ marginLeft: EMOJI_BASE_GAP + EMOJI_EXTRA_GAP * s2Pop, display: "inline-flex", alignItems: "center" }}><EmojiGraphic emoji={emoji} size={EMOJI_BASE_SIZE} scale={emojiAppear * (1.06 + 0.60 * s2Pop)} rotateDeg={rot} shiftX={ex} shiftY={ey} /></span>}
                  </div>
                  <ActionIcons color={spk === "gemini" ? "#7e96bd" : theme.iconColor} opacity={iconsOp} />
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 150, background: `linear-gradient(to bottom, ${theme.bg} 12%, rgba(0,0,0,0) 100%)`, pointerEvents: "none" }} />

        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 214, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", paddingBottom: 56, boxSizing: "border-box", opacity: composerOpacity, pointerEvents: "none" }}>
          {siriInterrupt && (
            <div style={{ marginBottom: 10, padding: "6px 18px", borderRadius: 999, backgroundColor: "rgba(255,77,79,0.18)", border: "1px solid rgba(255,77,79,0.65)", color: "#ffb3b3", fontSize: 19, fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 8 }}>
              <ChatGPTIcon size={16} color="#ff8585" /><span>ChatGPT is interrupting...</span>
            </div>
          )}
          <div style={{ marginBottom: 10, fontSize: 19, color: theme.disclaimerColor }}>{theme.disclaimer}</div>
          <div style={{ width: "100%", maxWidth: FEED_MAX_W, boxSizing: "border-box" }}>
            <div style={{ width: "100%", height: 96, borderRadius: theme.inputRadius, backgroundColor: theme.inputBg, border: `1.5px solid ${siriInterrupt ? "#ff4d4f" : theme.inputBorder}`, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 18px 0 26px", boxSizing: "border-box", gap: 16 }}>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={theme.plusColor} strokeWidth="2.2" strokeLinecap="round" style={{ flexShrink: 0 }}><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              <div style={{ flex: 1, fontSize: 31, lineHeight: 1.2, color: isTyping ? theme.inputText : theme.inputPlaceholder, whiteSpace: "nowrap", overflow: "hidden", display: "flex", alignItems: "center" }}>
                <span>{isTyping ? renderInlineMixed(activeInput, 32) : geminiJoined ? "Message ChatGPT & Gemini" : theme.placeholderText}</span>
                {isTyping && <span style={{ display: "inline-block", width: 3, height: 34, backgroundColor: siriInterrupt ? "#ff4d4f" : theme.inputText, marginLeft: 4, opacity: cursorOn ? 1 : 0, flexShrink: 0 }} />}
              </div>
              <div style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: isTyping ? theme.sendActiveBg : theme.sendIdleBg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transform: `scale(${sendPulse})` }}>
                <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke={isTyping ? theme.sendActiveIcon : theme.sendIdleIcon} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="19" x2="12" y2="5" /><polyline points="5 12 12 5 19 12" /></svg>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Real ChatGPT Dark Mode Top Header */}
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 74, padding: "0 36px", display: "flex", alignItems: "center", justifyContent: "space-between", background: "linear-gradient(to bottom, rgba(0,0,0,0.92), rgba(0,0,0,0.55), rgba(0,0,0,0))", opacity: headerOpacity, pointerEvents: "none" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#cfcfcf" strokeWidth="2" strokeLinecap="round"><line x1="4" y1="7" x2="20" y2="7" /><line x1="4" y1="12" x2="15" y2="12" /><line x1="4" y1="17" x2="20" y2="17" /></svg>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "7px 16px", borderRadius: 12, backgroundColor: "rgba(33,33,33,0.9)", border: "1px solid #303030", color: "#ececec", fontSize: 22, fontWeight: 600 }}>
            <ChatGPTIcon size={20} /><span>ChatGPT</span>
            {geminiJoined && <><span style={{ color: "#666" }}>+</span><GeminiIcon size={18} /><span style={{ color: "#8ab4f8" }}>Gemini</span></>}
          </div>
        </div>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#cfcfcf" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
      </div>

      {/* Full-Screen Dramatic Story Cards */}
      {activeCard && (() => {
        const { body, emoji } = splitTrailingEmoji(activeCard.text);
        const pop = spring({ frame: Math.max(0, Math.round((tSec - activeCard.startSec) * fps)), fps, config: { damping: 11, stiffness: 250, mass: 0.7 } });
        const isEnd = activeCard.sfx === "terminated";
        return (
          <AbsoluteFill style={{ background: isEnd ? "radial-gradient(circle, rgba(160,28,28,0.42) 0%, rgba(0,0,0,0.96) 70%)" : "radial-gradient(circle, rgba(120,62,255,0.34) 0%, rgba(0,0,0,0.94) 70%)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, pointerEvents: "none" }}>
            <div style={{ fontSize: isEnd ? 68 : 96, fontWeight: 800, letterSpacing: isEnd ? 2.5 : 4, color: "#ffffff", textAlign: "center", padding: "0 90px", lineHeight: 1.15, transform: `scale(${0.76 + 0.24 * pop})`, textShadow: "0 10px 38px rgba(0,0,0,0.75)" }}>{body}</div>
            {emoji && <EmojiGraphic emoji={emoji} size={isEnd ? 150 : 170} scale={0.5 + 0.5 * pop} rotateDeg={Math.sin((tSec - activeCard.startSec) * 14) * 5 * Math.exp(-(tSec - activeCard.startSec) * 1.4)} />}
          </AbsoluteFill>
        );
      })()}

      {(() => {
        const hk = (scriptData as any).hookCard;
        if (!hk || !hk.text) return null;
        const dur = Number(hk.durationSec ?? 1.6);
        if (tSec >= dur) return null;
        const pop = interpolate(tSec, [0, 0.14, Math.max(0.15, dur - 0.12), dur], [0.88, 1.04, 1.0, 1.0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const op = interpolate(tSec, [0, 0.08, Math.max(0.09, dur - 0.08), dur], [0, 1, 1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <AbsoluteFill
            style={{
              backgroundColor: hk.bgColor ?? "#5C0A0A",
              background: `radial-gradient(circle at 50% 50%, ${hk.bgColor ?? "#7A0D0D"} 0%, #1F0202 85%)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              opacity: op,
              zIndex: 999,
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                color: hk.textColor ?? "#FFFFFF",
                fontSize: 132,
                fontWeight: 900,
                letterSpacing: 3,
                textAlign: "center",
                padding: "0 60px",
                textShadow: "0 0 42px rgba(255,255,255,0.45), 0 10px 30px rgba(0,0,0,0.75)",
                transform: `scale(${pop})`,
                fontFamily: theme.fontFamily,
              }}
            >
              {hk.text}
            </div>
          </AbsoluteFill>
        );
      })()}
      {flashOpacity > 0.005 && <AbsoluteFill style={{ backgroundColor: flashColor, opacity: flashOpacity, pointerEvents: "none" }} />}
    </AbsoluteFill>
  );
};
