export type ThemeId = "chatgpt" | "gemini" | "claude" | "meta";

export type ChatTheme = {
  id: ThemeId;
  bg: string;
  userBubbleBg: string;
  userText: string;
  aiText: string;
  inputBg: string;
  inputBorder: string;
  inputText: string;
  inputPlaceholder: string;
  placeholderText: string;
  disclaimer: string;
  disclaimerColor: string;
  plusColor: string;
  sendActiveBg: string;
  sendActiveIcon: string;
  sendIdleBg: string;
  sendIdleIcon: string;
  thinkingDot: string;
  iconColor: string;
  fontFamily: string;
  bubbleRadius: number;
  inputRadius: number;
};

export const THEMES: Record<ThemeId, ChatTheme> = {
  chatgpt: {
    id: "chatgpt",
    bg: "#000000",
    userBubbleBg: "#2f2f2f",
    userText: "#f7f7f7",
    aiText: "#f3f3f3",
    inputBg: "#212121",
    inputBorder: "#343434",
    inputText: "#ffffff",
    inputPlaceholder: "#8e8e8e",
    placeholderText: "Ask ChatGPT",
    disclaimer: "ChatGPT can make mistakes. Check important info.",
    disclaimerColor: "#808080",
    plusColor: "#d6d6d6",
    sendActiveBg: "#ffffff",
    sendActiveIcon: "#000000",
    sendIdleBg: "#3d3d3d",
    sendIdleIcon: "#949494",
    thinkingDot: "#e0e0e0",
    iconColor: "#9c9c9c",
    fontFamily: "Inter, Roboto, 'Liberation Sans', sans-serif",
    bubbleRadius: 32,
    inputRadius: 52,
  },
  gemini: {
    id: "gemini",
    bg: "#0e1118",
    userBubbleBg: "#1e2738",
    userText: "#f0f4ff",
    aiText: "#e6ecf7",
    inputBg: "#171c28",
    inputBorder: "#324466",
    inputText: "#ffffff",
    inputPlaceholder: "#8b9ab8",
    placeholderText: "Ask Gemini",
    disclaimer: "Gemini can make mistakes, so double-check it.",
    disclaimerColor: "#7e8ca8",
    plusColor: "#8ab4f8",
    sendActiveBg: "#8ab4f8",
    sendActiveIcon: "#0b111e",
    sendIdleBg: "#28334a",
    sendIdleIcon: "#7f8fa8",
    thinkingDot: "#8ab4f8",
    iconColor: "#8ea0bf",
    fontFamily: "Roboto, Inter, 'Liberation Sans', sans-serif",
    bubbleRadius: 30,
    inputRadius: 48,
  },
  claude: {
    id: "claude",
    bg: "#1f1e1b",
    userBubbleBg: "#2f2c27",
    userText: "#f4efe6",
    aiText: "#ede6da",
    inputBg: "#292722",
    inputBorder: "#454038",
    inputText: "#f7f2ea",
    inputPlaceholder: "#9c9588",
    placeholderText: "Reply to Claude...",
    disclaimer: "Claude can make mistakes. Please double-check responses.",
    disclaimerColor: "#8f887b",
    plusColor: "#d97757",
    sendActiveBg: "#d97757",
    sendActiveIcon: "#ffffff",
    sendIdleBg: "#3d3932",
    sendIdleIcon: "#8c8578",
    thinkingDot: "#d97757",
    iconColor: "#9c9588",
    fontFamily: "Inter, Roboto, 'Liberation Sans', sans-serif",
    bubbleRadius: 22,
    inputRadius: 28,
  },
  meta: {
    id: "meta",
    bg: "#0a0f1a",
    userBubbleBg: "#1b2842",
    userText: "#f2f6ff",
    aiText: "#e9effb",
    inputBg: "#151d2e",
    inputBorder: "#294066",
    inputText: "#ffffff",
    inputPlaceholder: "#8699b8",
    placeholderText: "Ask Meta AI...",
    disclaimer: "AI responses may be inaccurate.",
    disclaimerColor: "#788aa8",
    plusColor: "#38a3ff",
    sendActiveBg: "#0082fb",
    sendActiveIcon: "#ffffff",
    sendIdleBg: "#25344f",
    sendIdleIcon: "#8699b8",
    thinkingDot: "#38a3ff",
    iconColor: "#8ca0bd",
    fontFamily: "Roboto, Inter, 'Liberation Sans', sans-serif",
    bubbleRadius: 30,
    inputRadius: 48,
  },
};
