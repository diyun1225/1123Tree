import { COLOR_THEMES, GDG_COLORS } from '../config.js';
import { splitGraphemes } from './wishStore.js';

const CARD_WIDTH = 1200;
const CARD_HEIGHT = 1500;
const DEFAULT_WISH = '願程式碼零 Bug，聖誕星光與溫暖常伴左右 ✨';

// 預載去背奶蛋、初音、尼祿與芙莉蓮圖案，供聖誕卡背景裝飾使用
const naidanCardImg = new Image();
naidanCardImg.src = './assets/naidan.png';

const mikuCardImg = new Image();
mikuCardImg.src = './assets/miku.png';

const neroCardImg = new Image();
neroCardImg.src = './assets/nero.png';

const frierenCardImg = new Image();
frierenCardImg.src = './assets/frieren.png';

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * 依像素寬度安全換行繁體中文、英數與 Emoji（純文字繪製，絕不執行 HTML）
 */
function wrapCanvasText(ctx, text, maxWidth, maxLines = 3) {
  const paragraphs = text.split('\n');
  const lines = [];

  for (const para of paragraphs) {
    const chars = splitGraphemes(para);
    let currentLine = '';

    for (const ch of chars) {
      const testLine = currentLine + ch;
      if (ctx.measureText(testLine).width > maxWidth && currentLine.length > 0) {
        lines.push(currentLine);
        currentLine = ch;
        if (lines.length >= maxLines) break;
      } else {
        currentLine = testLine;
      }
    }

    if (currentLine && lines.length < maxLines) {
      lines.push(currentLine);
    }
    if (lines.length >= maxLines) break;
  }

  return lines.length > 0 ? lines : [DEFAULT_WISH];
}

function drawCardGarland(ctx, colors, isDark) {
  ctx.save();
  ctx.beginPath();
  const samples = 60;
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const x = t * CARD_WIDTH;
    const y = 38 + Math.abs(Math.sin(t * Math.PI * 3)) * 52;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = isDark ? 'rgba(210, 238, 255, 0.28)' : 'rgba(15, 41, 74, 0.18)';
  ctx.lineWidth = 3;
  ctx.stroke();

  const bulbCount = 14;
  for (let i = 0; i < bulbCount; i += 1) {
    const t = (i + 0.5) / bulbCount;
    const x = t * CARD_WIDTH;
    const y = 38 + Math.abs(Math.sin(t * Math.PI * 3)) * 52;
    const color = colors[i % colors.length];

    // 柔和光暈
    const glow = ctx.createRadialGradient(x, y + 12, 2, x, y + 12, 26);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y + 12, 26, 0, Math.PI * 2);
    ctx.fill();

    // 燈座與燈泡本體
    ctx.globalAlpha = 1;
    ctx.fillStyle = isDark ? '#7ca0c9' : '#3d5674';
    ctx.fillRect(x - 4, y - 2, 8, 7);

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y + 13, 9, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(x - 3, y + 9, 2.5, 4.5, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCardSnow(ctx, isDark) {
  ctx.save();
  const useNaidan = naidanCardImg.complete && naidanCardImg.naturalWidth > 0;
  const count = useNaidan ? 12 : 40;

  for (let i = 0; i < count; i += 1) {
    const x = ((i * 197.3 + 0.13) % 1) * (CARD_WIDTH - 120) + 60;
    const y = ((i * 311.7 + 0.07) % 1) * (CARD_HEIGHT - 360) + 110;
    if (useNaidan) {
      const size = 26 + ((i * 43.1) % 1) * 26;
      const tilt = (((i % 5) - 2) * 0.09);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.globalAlpha = 0.62 + (i % 3) * 0.12;
      ctx.drawImage(naidanCardImg, -size / 2, -size / 2, size, size);
      ctx.restore();
    } else {
      const r = 2.5 + ((i * 43.1) % 1) * 5.5;
      ctx.fillStyle = isDark
        ? `rgba(215, 240, 255, ${(0.18 + (i % 5) * 0.1).toFixed(2)})`
        : `rgba(148, 198, 248, ${(0.22 + (i % 4) * 0.1).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawGdgMiniEmblem(ctx, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  const bars = [
    { x: -16, y: -7, rot: -0.58, color: GDG_COLORS.blue },
    { x: -16, y: 7, rot: 0.58, color: GDG_COLORS.red },
    { x: 16, y: -7, rot: 0.58, color: GDG_COLORS.yellow },
    { x: 16, y: 7, rot: -0.58, color: GDG_COLORS.green },
  ];
  for (const b of bars) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);
    drawRoundedRect(ctx, -12, -3.5, 24, 7, 3.5);
    ctx.fillStyle = b.color;
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * 合成 1200 × 1500 直式聖誕卡 PNG（僅含 3D 聖誕樹、裝飾、願望與聖誕祝福）
 */
export function renderChristmasCard({ treeSnapshotCanvas, wishText, themeId = 'classic' }) {
  const theme = COLOR_THEMES[themeId] ?? COLOR_THEMES.classic;
  const isDark = themeId === 'aurora';

  const card = document.createElement('canvas');
  card.width = CARD_WIDTH;
  card.height = CARD_HEIGHT;
  const ctx = card.getContext('2d');

  // 1. 主題背景漸層
  const bgGrad = ctx.createRadialGradient(
    CARD_WIDTH * 0.5,
    CARD_HEIGHT * 0.36,
    60,
    CARD_WIDTH * 0.5,
    CARD_HEIGHT * 0.45,
    1150,
  );
  if (themeId === 'champagne') {
    bgGrad.addColorStop(0, '#fffdf8');
    bgGrad.addColorStop(0.55, '#f7eee0');
    bgGrad.addColorStop(1, '#e8d7bd');
  } else if (themeId === 'aurora') {
    bgGrad.addColorStop(0, '#1e3e68');
    bgGrad.addColorStop(0.55, '#112543');
    bgGrad.addColorStop(1, '#081426');
  } else {
    bgGrad.addColorStop(0, '#ffffff');
    bgGrad.addColorStop(0.52, '#edf6ff');
    bgGrad.addColorStop(1, '#d8ebfd');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // 極光主題柔和極光暈染
  if (isDark) {
    const aurora1 = ctx.createRadialGradient(340, 340, 20, 340, 340, 440);
    aurora1.addColorStop(0, 'rgba(56, 232, 214, 0.22)');
    aurora1.addColorStop(1, 'rgba(56, 232, 214, 0)');
    ctx.fillStyle = aurora1;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

    const aurora2 = ctx.createRadialGradient(890, 420, 20, 890, 420, 420);
    aurora2.addColorStop(0, 'rgba(168, 132, 255, 0.2)');
    aurora2.addColorStop(1, 'rgba(168, 132, 255, 0)');
    ctx.fillStyle = aurora2;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  }

  // 2. 卡片內框、飄雪與頂部四色燈串
  drawCardSnow(ctx, isDark);
  drawCardGarland(ctx, theme.garlandColors, isDark);

  drawRoundedRect(ctx, 38, 38, CARD_WIDTH - 76, CARD_HEIGHT - 76, 40);
  ctx.strokeStyle = isDark ? 'rgba(154, 224, 255, 0.24)' : 'rgba(66, 133, 244, 0.18)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // 3. 頁首標題與祝福標語
  const primaryText = isDark ? '#f2f9ff' : '#0f294a';
  const secondaryText = isDark ? '#b4d6f8' : '#3a597d';

  drawGdgMiniEmblem(ctx, CARD_WIDTH / 2, 148);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = primaryText;
  ctx.font = '800 54px "Plus Jakarta Sans", "Noto Sans TC", sans-serif';
  ctx.fillText('Gesture Tree', CARD_WIDTH / 2, 212);

  ctx.fillStyle = secondaryText;
  ctx.font = '600 26px "Noto Sans TC", sans-serif';
  ctx.fillText('掌心聖誕・Merry Christmas', CARD_WIDTH / 2, 260);

  // 4. 背後柔和光圈與置中 3D 聖誕樹（含裝飾）
  const haloGrad = ctx.createRadialGradient(600, 670, 30, 600, 670, 420);
  haloGrad.addColorStop(0, isDark ? 'rgba(116, 232, 235, 0.22)' : 'rgba(255, 255, 255, 0.94)');
  haloGrad.addColorStop(0.6, isDark ? 'rgba(102, 163, 255, 0.08)' : 'rgba(218, 238, 255, 0.42)');
  haloGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(600, 670, 420, 0, Math.PI * 2);
  ctx.fill();

  if (treeSnapshotCanvas) {
    const drawW = 860;
    const drawH = (treeSnapshotCanvas.height / treeSnapshotCanvas.width) * drawW;
    const drawX = (CARD_WIDTH - drawW) / 2;
    const drawY = 250;
    ctx.drawImage(treeSnapshotCanvas, drawX, drawY, drawW, drawH);
  }

  // 在聖誕樹周圍加上去背聖誕三巨頭吉祥物（尼祿、初音、芙莉蓮）
  const drawMascot = (img, x, bottomY, width) => {
    if (!img.complete || img.naturalWidth <= 0) return;
    const h = (img.naturalHeight / img.naturalWidth) * width;
    ctx.save();
    ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(15, 41, 74, 0.16)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    ctx.drawImage(img, x, bottomY - h, width, h);
    ctx.restore();
  };

  drawMascot(neroCardImg, 84, 1086, 195);
  drawMascot(mikuCardImg, CARD_WIDTH - 195 - 84, 1086, 195);
  drawMascot(frierenCardImg, 86, 520, 150);

  // 5. 底部願望與聖誕祝福卡（安全純文字繪製）
  const boxX = 96;
  const boxY = 1110;
  const boxW = CARD_WIDTH - 192;
  const boxH = 266;

  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 32);
  ctx.fillStyle = isDark ? 'rgba(13, 30, 56, 0.78)' : 'rgba(255, 255, 255, 0.84)';
  ctx.fill();
  ctx.strokeStyle = isDark ? 'rgba(136, 224, 255, 0.26)' : 'rgba(66, 133, 244, 0.18)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // 小標籤
  ctx.fillStyle = isDark ? '#7ef3df' : GDG_COLORS.blue;
  ctx.font = '700 22px "JetBrains Mono", "Noto Sans TC", sans-serif';
  ctx.fillText('< 聖誕願望 />', CARD_WIDTH / 2, boxY + 46);

  // 願望正文（自動換行，支援繁中與 Emoji）
  const displayWish = (wishText || '').trim() || DEFAULT_WISH;
  ctx.fillStyle = primaryText;
  ctx.font = '600 34px "Noto Sans TC", "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
  const lines = wrapCanvasText(ctx, displayWish, boxW - 96, 3);
  const lineHeight = 48;
  const blockStartY = boxY + 138 - ((lines.length - 1) * lineHeight) / 2;

  lines.forEach((line, index) => {
    ctx.fillText(line, CARD_WIDTH / 2, blockStartY + index * lineHeight);
  });

  // 祝福落款
  ctx.fillStyle = secondaryText;
  ctx.font = '500 22px "Noto Sans TC", sans-serif';
  ctx.fillText('祝你聖誕快樂，歲末暖心順遂 🎄', CARD_WIDTH / 2, boxY + boxH - 36);

  // 卡片底緣點綴
  ctx.fillStyle = isDark ? 'rgba(180, 214, 248, 0.72)' : 'rgba(58, 89, 125, 0.72)';
  ctx.font = '600 20px "JetBrains Mono", "Noto Sans TC", sans-serif';
  ctx.fillText('Gesture Tree · 掌心聖誕', CARD_WIDTH / 2, CARD_HEIGHT - 74);

  return {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    dataUrl: card.toDataURL('image/png'),
  };
}

export function triggerPngDownload(dataUrl, filename = 'gesture-tree-christmas-card.png') {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
