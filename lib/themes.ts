export const THEMES = [
  { id: 'github-auto', label: 'GitHub 自动' },
  { id: 'github-light', label: 'GitHub 浅色' },
  { id: 'github-dark', label: 'GitHub 深色' },
  { id: 'vue', label: 'Vue' },
  { id: 'one-dark', label: 'One Dark' },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];

export const DEFAULT_THEME: ThemeId = 'github-auto';

export const THEME_STORAGE_KEY = 'markdown-capture:theme';

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && THEMES.some((theme) => theme.id === value);
}

export function loadTheme(): ThemeId {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeId(saved) ? saved : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function saveTheme(theme: ThemeId): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* 隐私模式等场景下忽略 */
  }
}
