import { WISH_MAX_CHARS, WISH_STORAGE_KEY } from '../config.js';

const graphemeSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' })
    : null;

/**
 * 將字串拆為視覺字元（正確計算繁體中文與複合 Emoji，不截斷代理對）
 */
export function splitGraphemes(text) {
  const safe = typeof text === 'string' ? text : '';
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(safe), (seg) => seg.segment);
  }
  return Array.from(safe);
}

/**
 * 清理換行與控制字元並安全截斷至上限字數（純文字處理，絕不當作 HTML 執行）
 */
export function normalizeWishText(raw, maxChars = WISH_MAX_CHARS) {
  const cleaned = String(raw ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');

  const graphemes = splitGraphemes(cleaned);
  if (graphemes.length <= maxChars) {
    return { text: cleaned, count: graphemes.length, max: maxChars };
  }
  const sliced = graphemes.slice(0, maxChars).join('');
  return { text: sliced, count: maxChars, max: maxChars };
}

export function loadSavedWish() {
  try {
    const stored = window.localStorage.getItem(WISH_STORAGE_KEY);
    return normalizeWishText(stored ?? '').text;
  } catch {
    return '';
  }
}

export function saveWish(rawText) {
  const normalized = normalizeWishText(rawText);
  try {
    window.localStorage.setItem(WISH_STORAGE_KEY, normalized.text);
  } catch {
    // 忽略隱私模式或儲存空間限制
  }
  return normalized;
}
