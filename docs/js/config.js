/**
 * Gesture Tree｜掌心聖誕 - 全域設定、配色主題與效能級距
 */

export const GDG_COLORS = {
  blue: '#4285F4',
  red: '#EA4335',
  yellow: '#FBBC04',
  green: '#34A853',
};

export const GDG_COLOR_LIST = [
  GDG_COLORS.blue,
  GDG_COLORS.red,
  GDG_COLORS.yellow,
  GDG_COLORS.green,
];

export const LIGHT_MODES = [
  { id: 'twinkle', label: '星光閃爍' },
  { id: 'wave', label: '四色流光' },
  { id: 'steady', label: '溫暖常亮' },
];

export const BRIGHTNESS_LEVELS = [
  {
    id: 'bright',
    label: '璀璨',
    bulbStrength: 1.25,
    haloOpacity: 0.68,
    starEmissive: 0.72,
    starGlowScale: 1.72,
    starGlowOpacity: 0.96,
    starLightIntensity: 2.2,
    sparkleOpacity: 0.95,
    isLit: true,
  },
  {
    id: 'soft',
    label: '柔和',
    bulbStrength: 0.72,
    haloOpacity: 0.34,
    starEmissive: 0.3,
    starGlowScale: 1.26,
    starGlowOpacity: 0.56,
    starLightIntensity: 1.05,
    sparkleOpacity: 0.52,
    isLit: true,
  },
  {
    id: 'off',
    label: '微暗',
    bulbStrength: 0.22,
    haloOpacity: 0.04,
    starEmissive: 0.05,
    starGlowScale: 0.75,
    starGlowOpacity: 0.12,
    starLightIntensity: 0.25,
    sparkleOpacity: 0.14,
    isLit: false,
  },
];

export const COLOR_THEMES = {
  classic: {
    id: 'classic',
    label: '經典聖誕',
    // 柔和可愛的抹茶鼠尾草綠＋奶油粉雪霜，與粉紅無名版面超搭
    foliage: ['#537f69', '#679880', '#7eb097', '#96c7ae', '#b2dcc4', '#cfead8'],
    frost: '#fff2f7',
    galaxyAccent: ['#ff7eb3', '#ffd166', '#8ce0c5', '#9cc8ff'],
    bulbs: ['#ff7eb3', '#ffd166', '#8ce0c5', '#9cc8ff'],
    coreColor: '#72a38a',
    starColor: '#ffe066',
    starEmissive: '#ffb830',
    starLight: '#ffe28a',
    sparkleColor: '#ffe38a',
    snowPalette: ['#ffffff', '#ffe3f0', '#ffd2e7'],
    moundColor: '#fff7fb',
    wireColor: '#f3b7cf',
    garlandColors: ['#ff7eb3', '#ffd166', '#8ce0c5', '#9cc8ff'],
    gifts: [
      { box: '#ff9ec4', ribbon: '#ffffff' },
      { box: '#9cc8ff', ribbon: '#fff3b0' },
      { box: '#ffe082', ribbon: '#ff6b9d' },
      { box: '#96d9b8', ribbon: '#ffffff' },
      { box: '#ffffff', ribbon: '#ff7eb3' },
      { box: '#c9b6ff', ribbon: '#fff5d6' },
      { box: '#ffb5a7', ribbon: '#ffffff' },
    ],
  },
  champagne: {
    id: 'champagne',
    label: '香檳星光',
    foliage: ['#9e7d7b', '#b8948e', '#cfa99e', '#e3c0b0', '#f1d7c4', '#faebd9'],
    frost: '#fff8ef',
    galaxyAccent: ['#f7d070', '#fff0cf', '#f4a896', '#e8c48c'],
    bulbs: ['#f7d06b', '#fff1cc', '#f2a28c', '#f5c26b'],
    coreColor: '#c9a399',
    starColor: '#ffe699',
    starEmissive: '#f5b041',
    starLight: '#ffe6a8',
    sparkleColor: '#ffedc0',
    snowPalette: ['#fffcf5', '#f7e7c6', '#f2d9c9'],
    moundColor: '#fdf8f2',
    wireColor: '#d9b59a',
    garlandColors: ['#f0bf62', '#f7dfb0', '#eb9b88', '#d9af6c'],
    gifts: [
      { box: '#f2c98a', ribbon: '#fffaf0' },
      { box: '#eb9e8e', ribbon: '#fce4b0' },
      { box: '#faf0e1', ribbon: '#d9a45b' },
      { box: '#d8b4a0', ribbon: '#fff6de' },
      { box: '#fff8ec', ribbon: '#e89982' },
      { box: '#e6c28e', ribbon: '#fff3d6' },
      { box: '#f2b8a2', ribbon: '#ffffff' },
    ],
  },
  aurora: {
    id: 'aurora',
    label: '極光雪夜',
    foliage: ['#4d5f99', '#5e78b8', '#6f96d1', '#7eb8db', '#9ad8e8', '#c8b8ff'],
    frost: '#f0ecff',
    galaxyAccent: ['#ff8fd4', '#72f0e6', '#94b8ff', '#c9a3ff'],
    bulbs: ['#ff8fd4', '#72f0e6', '#c9a3ff', '#8ef0c2'],
    coreColor: '#5e78b8',
    starColor: '#e8f6ff',
    starEmissive: '#8ce0ff',
    starLight: '#a6ebff',
    sparkleColor: '#c7f4ff',
    snowPalette: ['#ffffff', '#d9ecff', '#f0d9ff'],
    moundColor: '#ede8ff',
    wireColor: '#b39ee0',
    garlandColors: ['#ff8fd4', '#72f0e6', '#c9a3ff', '#8ef0c2'],
    gifts: [
      { box: '#8fb8ff', ribbon: '#ffffff' },
      { box: '#c49eff', ribbon: '#8ef5e8' },
      { box: '#7ce0d6', ribbon: '#fff0f8' },
      { box: '#ff9ed2', ribbon: '#ffffff' },
      { box: '#edf2ff', ribbon: '#9e8cff' },
      { box: '#a3b8ff', ribbon: '#ffe6f2' },
      { box: '#88d4f2', ribbon: '#ffffff' },
    ],
  },
};

export const THEME_LIST = [
  COLOR_THEMES.classic,
  COLOR_THEMES.champagne,
  COLOR_THEMES.aurora,
];

export const ORNAMENT_TYPES = [
  { id: 'bauble', label: '聖誕球', icon: '🔴', accent: '#EA4335' },
  { id: 'star', label: '星星', icon: '⭐', accent: '#FBBC04' },
  { id: 'bell', label: '鈴鐺', icon: '🔔', accent: '#F59E0B' },
  { id: 'candyCane', label: '糖果拐杖', icon: '🍬', accent: '#EA4335' },
  { id: 'gingerbread', label: '薑餅人', icon: '🍪', accent: '#C67D3B' },
  { id: 'stocking', label: '小襪子', icon: '🧦', accent: '#34A853' },
];

export const WISH_STORAGE_KEY = 'gesture_tree_wish_v1';
export const WISH_MAX_CHARS = 60;

// 固定版本 MediaPipe Tasks Vision（不使用 latest）
export const MEDIAPIPE_CONFIG = {
  version: '0.10.18',
  wasmBasePath: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm',
  handModelUrl:
    'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  maxHands: 2,
};

export function getPerformanceProfile() {
  const isSmallScreen = window.innerWidth <= 768;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 限制最高 1.5x DPR，兼顧 Retina 清晰度並大幅降低全寬 WebGL 舞台像素填充負擔
  const maxDpr = isSmallScreen ? 1.25 : 1.5;

  return {
    isSmallScreen,
    reducedMotion,
    pixelRatio: Math.min(window.devicePixelRatio || 1, maxDpr),
    treeParticleCount: reducedMotion ? 1100 : isSmallScreen ? 1350 : 2100,
    spiralBulbCount: isSmallScreen ? 64 : 84,
    starSparkleCount: reducedMotion ? 14 : isSmallScreen ? 18 : 26,
    snowCount: reducedMotion ? 8 : isSmallScreen ? 14 : 22,
    ambientSnowCount: reducedMotion ? 2 : isSmallScreen ? 3 : 5,
    maxOrnaments: isSmallScreen ? 18 : 24,
    handDetectIntervalMs: isSmallScreen ? 85 : 66,
  };
}
