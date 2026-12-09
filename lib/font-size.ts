export const FONT_SIZES = [11, 12, 13, 14, 15, 16] as const;

export const DEFAULT_FONT_SIZE = 13;

export const FONT_SIZE_STORAGE_KEY = 'markdown-capture:font-size';

export function loadFontSize(): number {
  try {
    const saved = Number(window.localStorage.getItem(FONT_SIZE_STORAGE_KEY));
    return FONT_SIZES.includes(saved as (typeof FONT_SIZES)[number]) ? saved : DEFAULT_FONT_SIZE;
  } catch {
    return DEFAULT_FONT_SIZE;
  }
}

export function saveFontSize(size: number): void {
  try {
    window.localStorage.setItem(FONT_SIZE_STORAGE_KEY, String(size));
  } catch {
    /* 忽略隐私模式下的写入失败 */
  }
}
