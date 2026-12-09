const MARKDOWN_MIME_TYPES = new Set([
  'text/markdown',
  'text/x-markdown',
  'application/markdown',
  'application/x-markdown',
]);

/** 只保留 mime，去掉 charset 等参数 */
export function normalizeMime(contentType: string | null): string {
  return contentType?.split(';')[0]?.trim().toLowerCase() ?? '';
}

/** 静态服务器常把 .md 当 text/plain 返回，用扩展名兜底 */
export function looksLikeMarkdownFile(url: string): boolean {
  try {
    return /\.(md|markdown|mdown|mkd)$/i.test(new URL(url).pathname);
  } catch {
    return false;
  }
}

export function isMarkdownResponse(contentType: string | null, url: string): boolean {
  const mime = normalizeMime(contentType);
  if (MARKDOWN_MIME_TYPES.has(mime)) return true;
  if (looksLikeMarkdownFile(url) && (!mime || mime === 'text/plain' || mime === 'application/octet-stream')) {
    return true;
  }
  return false;
}

export type CaptureResult =
  | { kind: 'markdown'; url: string; contentType: string | null; markdown: string }
  | { kind: 'text'; url: string; contentType: string | null; text: string }
  | { kind: 'html'; url: string; contentType: string | null }
  | { kind: 'other'; url: string; contentType: string | null };

export interface CaptureOptions {
  signal?: AbortSignal;
}

/**
 * 重新请求当前标签页的 URL，读取响应头里的 content-type：
 * - Markdown（text/markdown 等）→ 原样取回文本交给渲染器
 * - 其他 text/* 或 JSON → 纯文本预览
 * - text/html → 仅提示不支持自动解析
 */
export async function capturePage(url: string, options: CaptureOptions = {}): Promise<CaptureResult> {
  if (!/^https?:/i.test(url)) {
    throw new Error('仅支持 http/https 页面');
  }

  const res = await fetch(url, {
    credentials: 'include',
    cache: 'no-store',
    redirect: 'follow',
    signal: options.signal,
  });

  if (!res.ok) {
    throw new Error(`请求失败：HTTP ${res.status} ${res.statusText}`.trim());
  }

  const contentType = res.headers.get('content-type');
  const mime = normalizeMime(contentType);
  // 重定向后以最终地址判断 .md 后缀
  const finalUrl = res.url || url;

  if (mime === 'text/html' || mime === 'application/xhtml+xml') {
    return { kind: 'html', url: finalUrl, contentType };
  }

  if (isMarkdownResponse(contentType, finalUrl)) {
    const markdown = await res.text();
    return { kind: 'markdown', url: finalUrl, contentType, markdown };
  }

  if (!mime || mime.startsWith('text/') || mime === 'application/json') {
    const text = await res.text();
    return { kind: 'text', url: finalUrl, contentType, text };
  }

  return { kind: 'other', url: finalUrl, contentType };
}
