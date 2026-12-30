export type ThemeId =
  | "crimsonGlass"
  | "obsidianViolet"
  | "roseQuartz"
  | "emeraldGold"
  | "arcticCyan"
  | "matrixRain"
  | "nocturneChampagne"
  | "glacierDune"
  | "bronzeCipher";

export type PatternId = "none" | "dots" | "grid" | "waves" | "geometry" | "matrix";

export interface PatternOption {
  id: PatternId;
  label: string;
}

export const PATTERNS: PatternOption[] = [
  { id: "geometry", label: "Геометрія" },
  { id: "dots", label: "Крапки" },
  { id: "grid", label: "Сітка" },
  { id: "waves", label: "Хвилі" },
  { id: "matrix", label: "Матриця" },
  { id: "none", label: "Без фону" },
];

export interface AppTheme {
  id: ThemeId;
  label: string;
  isDark: boolean;
  defaultPattern: PatternId;
  bgGradient: [string, string, string];
  drawerSurface: string;
  modalSurface: string;
  orbA: string;
  orbB: string;
  glassBg: string;
  glassBorder: string;
  inputBg: string;
  userBubble: string;
  aiBubble: string;
  text: string;
  textMuted: string;
  accent: string;
  danger: string;
  patternColor: string;
}

export const THEMES: Record<ThemeId, AppTheme> = {
  crimsonGlass: {
    id: "crimsonGlass",
    label: "Crimson Glass",
    isDark: true,
    defaultPattern: "geometry",
    bgGradient: ["#120509", "#3A0B19", "#17070D"],
    drawerSurface: "#260914",
    modalSurface: "#320D1B",
    orbA: "rgba(255, 48, 92, 0.36)",
    orbB: "rgba(150, 18, 52, 0.28)",
    glassBg: "rgba(255, 228, 235, 0.09)",
    glassBorder: "rgba(255, 205, 218, 0.22)",
    inputBg: "rgba(48, 12, 23, 0.72)",
    userBubble: "rgba(214, 36, 76, 0.68)",
    aiBubble: "rgba(26, 9, 15, 0.78)",
    text: "#FFF3F6",
    textMuted: "rgba(255, 226, 233, 0.68)",
    accent: "#FF3B6B",
    danger: "#FF85A1",
    patternColor: "rgba(255, 196, 212, 0.16)",
  },
  obsidianViolet: {
    id: "obsidianViolet",
    label: "Obsidian Violet",
    isDark: true,
    defaultPattern: "waves",
    bgGradient: ["#070812", "#1B1138", "#0A1629"],
    drawerSurface: "#191033",
    modalSurface: "#231647",
    orbA: "rgba(124, 58, 237, 0.34)",
    orbB: "rgba(14, 165, 233, 0.24)",
    glassBg: "rgba(226, 232, 255, 0.08)",
    glassBorder: "rgba(196, 181, 253, 0.22)",
    inputBg: "rgba(18, 16, 42, 0.76)",
    userBubble: "rgba(109, 40, 217, 0.72)",
    aiBubble: "rgba(12, 15, 29, 0.8)",
    text: "#F4F5FF",
    textMuted: "rgba(216, 222, 255, 0.66)",
    accent: "#8B5CF6",
    danger: "#F472B6",
    patternColor: "rgba(167, 139, 250, 0.16)",
  },
  roseQuartz: {
    id: "roseQuartz",
    label: "Rose Quartz",
    isDark: false,
    defaultPattern: "dots",
    bgGradient: ["#FADCE6", "#F4C2D4", "#ECC7DF"],
    drawerSurface: "#E8CEC2",
    modalSurface: "#EFD9CE",
    orbA: "rgba(236, 72, 153, 0.24)",
    orbB: "rgba(251, 113, 133, 0.22)",
    glassBg: "rgba(232, 206, 194, 0.86)",
    glassBorder: "rgba(190, 24, 93, 0.24)",
    inputBg: "rgba(232, 206, 194, 0.88)",
    userBubble: "rgba(190, 24, 93, 0.9)",
    aiBubble: "rgba(255, 208, 225, 0.92)",
    text: "#2A101B",
    textMuted: "rgba(76, 22, 46, 0.68)",
    accent: "#DB2777",
    danger: "#BE123C",
    patternColor: "rgba(190, 24, 93, 0.18)",
  },
  emeraldGold: {
    id: "emeraldGold",
    label: "Emerald Gold",
    isDark: true,
    defaultPattern: "grid",
    bgGradient: ["#06110D", "#0E2A21", "#14180B"],
    drawerSurface: "#122B20",
    modalSurface: "#1C3422",
    orbA: "rgba(16, 185, 129, 0.28)",
    orbB: "rgba(234, 179, 8, 0.22)",
    glassBg: "rgba(236, 253, 245, 0.08)",
    glassBorder: "rgba(253, 224, 71, 0.24)",
    inputBg: "rgba(234, 179, 8, 0.12)",
    userBubble: "rgba(5, 150, 105, 0.72)",
    aiBubble: "rgba(9, 20, 16, 0.82)",
    text: "#F3FBF7",
    textMuted: "rgba(209, 250, 229, 0.72)",
    accent: "#EAB308",
    danger: "#F87171",
    patternColor: "rgba(253, 224, 71, 0.14)",
  },
  arcticCyan: {
    id: "arcticCyan",
    label: "Arctic Cyan",
    isDark: true,
    defaultPattern: "waves",
    bgGradient: ["#051018", "#0A273B", "#081726"],
    drawerSurface: "#0D2B3E",
    modalSurface: "#13364D",
    orbA: "rgba(34, 211, 238, 0.3)",
    orbB: "rgba(59, 130, 246, 0.24)",
    glassBg: "rgba(224, 242, 254, 0.09)",
    glassBorder: "rgba(125, 211, 252, 0.24)",
    inputBg: "rgba(34, 211, 238, 0.12)",
    userBubble: "rgba(2, 132, 199, 0.75)",
    aiBubble: "rgba(7, 19, 30, 0.82)",
    text: "#F0F9FF",
    textMuted: "rgba(186, 230, 253, 0.72)",
    accent: "#06B6D4",
    danger: "#FB7185",
    patternColor: "rgba(125, 211, 252, 0.16)",
  },
  matrixRain: {
    id: "matrixRain",
    label: "Matrix Rain",
    isDark: true,
    defaultPattern: "matrix",
    bgGradient: ["#020603", "#051409", "#010402"],
    drawerSurface: "#092111",
    modalSurface: "#102E19",
    orbA: "rgba(34, 197, 94, 0.2)",
    orbB: "rgba(21, 128, 61, 0.14)",
    glassBg: "rgba(74, 222, 128, 0.08)",
    glassBorder: "rgba(74, 222, 128, 0.26)",
    inputBg: "rgba(34, 197, 94, 0.12)",
    userBubble: "rgba(22, 163, 74, 0.68)",
    aiBubble: "rgba(3, 12, 6, 0.88)",
    text: "#DCFCE7",
    textMuted: "rgba(134, 239, 172, 0.72)",
    accent: "#22C55E",
    danger: "#F87171",
    patternColor: "rgba(74, 222, 128, 0.36)",
  },
  nocturneChampagne: {
    id: "nocturneChampagne",
    label: "Nocturne Champagne",
    isDark: true,
    defaultPattern: "waves",
    bgGradient: ["#110B1A", "#24152E", "#19121C"],
    drawerSurface: "#1D1326",
    modalSurface: "#291B34",
    orbA: "rgba(139, 92, 246, 0.28)",
    orbB: "rgba(245, 196, 130, 0.26)",
    glassBg: "rgba(245, 222, 196, 0.09)",
    glassBorder: "rgba(245, 196, 130, 0.28)",
    inputBg: "rgba(245, 196, 130, 0.12)",
    userBubble: "rgba(194, 146, 86, 0.74)",
    aiBubble: "rgba(22, 15, 31, 0.84)",
    text: "#FDF6EC",
    textMuted: "rgba(240, 219, 194, 0.72)",
    accent: "#E5B87A",
    danger: "#FB7185",
    patternColor: "rgba(196, 181, 253, 0.16)",
  },
  glacierDune: {
    id: "glacierDune",
    label: "Glacier Dune",
    isDark: true,
    defaultPattern: "dots",
    bgGradient: ["#0A151D", "#1B242B", "#262019"],
    drawerSurface: "#142029",
    modalSurface: "#1E2C36",
    orbA: "rgba(34, 211, 238, 0.24)",
    orbB: "rgba(232, 185, 116, 0.28)",
    glassBg: "rgba(235, 225, 210, 0.09)",
    glassBorder: "rgba(165, 225, 235, 0.25)",
    inputBg: "rgba(232, 185, 116, 0.13)",
    userBubble: "rgba(14, 116, 144, 0.74)",
    aiBubble: "rgba(17, 24, 30, 0.84)",
    text: "#F5F2EB",
    textMuted: "rgba(216, 210, 200, 0.72)",
    accent: "#E2B06B",
    danger: "#FDA4AF",
    patternColor: "rgba(125, 211, 252, 0.16)",
  },
  bronzeCipher: {
    id: "bronzeCipher",
    label: "Bronze Cipher",
    isDark: true,
    defaultPattern: "matrix",
    bgGradient: ["#120B06", "#26180E", "#0B1911"],
    drawerSurface: "#1D130C",
    modalSurface: "#291B12",
    orbA: "rgba(217, 119, 6, 0.3)",
    orbB: "rgba(34, 197, 94, 0.22)",
    glassBg: "rgba(253, 230, 196, 0.08)",
    glassBorder: "rgba(245, 158, 11, 0.28)",
    inputBg: "rgba(217, 119, 6, 0.14)",
    userBubble: "rgba(180, 83, 9, 0.76)",
    aiBubble: "rgba(15, 18, 14, 0.86)",
    text: "#FEF3E2",
    textMuted: "rgba(238, 210, 174, 0.72)",
    accent: "#F59E0B",
    danger: "#F87171",
    patternColor: "rgba(74, 222, 128, 0.26)",
  },
};