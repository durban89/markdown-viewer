import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown, { defaultUrlTransform, type Components } from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import { browser } from 'wxt/browser';
import { capturePage, normalizeMime, type CaptureResult } from '@/lib/capture';
import { loadTheme, saveTheme, THEMES, type ThemeId } from '@/lib/themes';
import {
  DEFAULT_FONT_SIZE,
  FONT_SIZES,
  loadFontSize,
  saveFontSize,
} from '@/lib/font-size';

type ViewMode = 'rendered' | 'source';

type CaptureState =
  | { status: 'loading' }
  | { status: 'done'; result: CaptureResult }
  | { status: 'error'; message: string };

function hostnameOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5" aria-hidden="true">
      <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

function CodeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5" aria-hidden="true">
      <path d="m8 6-6 6 6 6" />
      <path d="m16 6 6 6-6 6" />
    </svg>
  );
}

function CopyIcon({ done }: { done?: boolean }) {
  return done ? (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5" aria-hidden="true">
      <path d="m4 12 5 5L20 6" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V5a2 2 0 0 1 2-2h10" />
    </svg>
  );
}

const markdownComponents: Components = {
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
  img: ({ node: _node, ...props }) => <img {...props} loading="lazy" />,
};

/** 把 Markdown 里的相对链接/图片解析到原页面地址，同时保留默认的协议安全过滤 */
function resolveUrl(url: string, base: string): string {
  const safe = defaultUrlTransform(url);
  if (!safe || !base) return safe;
  try {
    return new URL(safe, base).href;
  } catch {
    return safe;
  }
}

export default function App() {
  const [state, setState] = useState<CaptureState>({ status: 'loading' });
  const [tabUrl, setTabUrl] = useState<string>('');
  const [view, setView] = useState<ViewMode>('rendered');
  const [theme, setTheme] = useState<ThemeId>(loadTheme);
  const [fontSize, setFontSize] = useState<number>(loadFontSize);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const capture = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setState({ status: 'loading' });
    setView('rendered');

    try {
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      const url = tab?.url ?? '';
      setTabUrl(url);
      if (!url) throw new Error('无法获取当前标签页地址');
      const result = await capturePage(url, { signal: controller.signal });
      if (!controller.signal.aborted) setState({ status: 'done', result });
    } catch (err) {
      if (controller.signal.aborted) return;
      setState({
        status: 'error',
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }, []);

  useEffect(() => {
    void capture();
    return () => abortRef.current?.abort();
  }, [capture]);

  useEffect(() => {
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveFontSize(fontSize);
  }, [fontSize]);

  const stepFontSize = useCallback((delta: number) => {
    setFontSize((current) => {
      const index = FONT_SIZES.findIndex((size) => size === current);
      const base = index === -1 ? FONT_SIZES.indexOf(DEFAULT_FONT_SIZE) : index;
      const next = Math.min(FONT_SIZES.length - 1, Math.max(0, base + delta));
      return FONT_SIZES[next] ?? DEFAULT_FONT_SIZE;
    });
  }, []);

  const result = state.status === 'done' ? state.result : null;
  const contentType = result?.contentType ?? '';
  const mime = normalizeMime(contentType || null);

  const markdownText = useMemo(() => {
    if (!result) return '';
    if (result.kind === 'markdown') return result.markdown;
    if (result.kind === 'text') return result.text;
    return '';
  }, [result]);

  const stats = useMemo(
    () => ({ chars: markdownText.length, bytes: new Blob([markdownText]).size }),
    [markdownText],
  );

  const copy = useCallback(async () => {
    if (!markdownText) return;
    try {
      await navigator.clipboard.writeText(markdownText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* 忽略复制失败 */
    }
  }, [markdownText]);

  return (
    <div className="flex h-[600px] w-[420px] flex-col bg-white text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      {/* 头部 */}
      <header className="flex items-center gap-3 border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 font-mono text-sm font-bold text-white shadow-sm">
          M↓
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-sm font-semibold leading-tight">Markdown Capture</h1>
          <p className="truncate text-xs text-neutral-500 dark:text-neutral-400" title={tabUrl}>
            {tabUrl ? hostnameOf(tabUrl) : '正在读取当前标签页…'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void capture()}
          disabled={state.status === 'loading'}
          className="rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-600 transition hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
        >
          重新捕获
        </button>
      </header>

      {/* 元信息 / 工具栏 */}
      <div className="flex items-center gap-2 border-b border-neutral-200 px-4 py-2 dark:border-neutral-800">
        <span
          title={contentType || undefined}
          className={`max-w-[112px] truncate rounded-full px-2 py-0.5 font-mono text-[11px] ${
            result?.kind === 'markdown'
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
              : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300'
          }`}
        >
          {contentType ? mime || contentType : 'content-type 未知'}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <div className="flex items-center rounded-lg border border-neutral-200 text-[11px] font-medium text-neutral-600 dark:border-neutral-700 dark:text-neutral-300">
            <button
              type="button"
              onClick={() => stepFontSize(-1)}
              disabled={fontSize === FONT_SIZES[0]}
              title="减小字号"
              aria-label="减小字号"
              className="px-1.5 py-1 transition hover:bg-neutral-50 disabled:opacity-40 dark:hover:bg-neutral-800"
            >
              A−
            </button>
            <button
              type="button"
              onClick={() => setFontSize(DEFAULT_FONT_SIZE)}
              title={`恢复默认字号（${DEFAULT_FONT_SIZE}px）`}
              className="min-w-6 border-x border-neutral-200 px-0.5 py-1 text-[10px] tabular-nums transition hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-800"
            >
              {fontSize}
            </button>
            <button
              type="button"
              onClick={() => stepFontSize(1)}
              disabled={fontSize === FONT_SIZES[FONT_SIZES.length - 1]}
              title="增大字号"
              aria-label="增大字号"
              className="px-1.5 py-1 transition hover:bg-neutral-50 disabled:opacity-40 dark:hover:bg-neutral-800"
            >
              A+
            </button>
          </div>
          <select
            value={theme}
            onChange={(event) => setTheme(event.target.value as ThemeId)}
            aria-label="Markdown 主题"
            title="Markdown 主题"
            className="max-w-[108px] rounded-lg border border-neutral-200 bg-transparent px-1.5 py-1 text-[11px] font-medium text-neutral-600 outline-none transition hover:bg-neutral-50 focus:border-indigo-400 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            {THEMES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
          {result?.kind === 'markdown' && (
            <div className="flex rounded-lg bg-neutral-100 p-0.5 dark:bg-neutral-800">
              <button
                type="button"
                onClick={() => setView('rendered')}
                title="渲染视图"
                aria-label="渲染视图"
                aria-pressed={view === 'rendered'}
                className={`rounded-md p-1.5 transition ${
                  view === 'rendered'
                    ? 'bg-white text-neutral-900 shadow-sm dark:bg-neutral-700 dark:text-white'
                    : 'text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-200'
                }`}
              >
                <EyeIcon />
              </button>
              <button
                type="button"
                onClick={() => setView('source')}
                title="Markdown 源码"
                aria-label="Markdown 源码"
                aria-pressed={view === 'source'}
                className={`rounded-md p-1.5 transition ${
                  view === 'source'
                    ? 'bg-white text-neutral-900 shadow-sm dark:bg-neutral-700 dark:text-white'
                    : 'text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-200'
                }`}
              >
                <CodeIcon />
              </button>
            </div>
          )}
          {markdownText && (
            <button
              type="button"
              onClick={() => void copy()}
              title={copied ? '已复制' : '复制 Markdown 源码'}
              aria-label={copied ? '已复制' : '复制 Markdown 源码'}
              className={`rounded-lg border p-1.5 transition hover:bg-neutral-50 dark:hover:bg-neutral-800 ${
                copied
                  ? 'border-emerald-300 text-emerald-600 dark:border-emerald-500/40 dark:text-emerald-400'
                  : 'border-neutral-200 text-neutral-600 dark:border-neutral-700 dark:text-neutral-300'
              }`}
            >
              <CopyIcon done={copied} />
            </button>
          )}
        </div>
      </div>

      {/* 内容区 */}
      <main className={`markdown-scroll theme-${theme} scrollbar-thin min-h-0 flex-1 overflow-y-auto`}>
        {state.status === 'loading' && (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-neutral-400">
            <div className="size-6 animate-spin rounded-full border-2 border-neutral-200 border-t-indigo-500 dark:border-neutral-700 dark:border-t-indigo-400" />
            <p className="text-xs">正在捕获页面并检查 content-type…</p>
          </div>
        )}

        {state.status === 'error' && (
          <div className="m-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            <p className="font-medium">捕获失败</p>
            <p className="mt-1 break-words text-xs opacity-80">{state.message}</p>
            <p className="mt-3 text-xs opacity-70">
              浏览器内置页面（chrome://、扩展商店等）无法被扩展请求，请换一个 http/https 页面试试。
            </p>
          </div>
        )}

        {result?.kind === 'html' && (
          <div className="m-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <p className="font-medium">当前页面是 HTML</p>
            <p className="mt-1 text-xs leading-relaxed opacity-80">
              content-type 为 <code className="font-mono">{mime}</code>，不是 Markdown，因此没有自动解析。
              如果你在预览本地 .md 文件，请确认服务端返回 <code className="font-mono">text/markdown</code>，
              或直接访问以 <code className="font-mono">.md</code> 结尾的地址。
            </p>
            {tabUrl && (
              <a
                href={tabUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
              >
                打开原页面
              </a>
            )}
          </div>
        )}

        {result?.kind === 'other' && (
          <div className="m-4 rounded-xl border border-neutral-200 p-4 text-sm text-neutral-600 dark:border-neutral-700 dark:text-neutral-300">
            <p className="font-medium">暂不支持的内容类型</p>
            <p className="mt-1 font-mono text-xs opacity-70">{mime || '(空)'}</p>
            <p className="mt-2 text-xs opacity-70">
              目前只自动解析 <code className="font-mono">text/markdown</code>，其余文本类型会以纯文本显示。
            </p>
          </div>
        )}

        {result?.kind === 'text' && (
          <pre className="whitespace-pre-wrap break-words px-4 py-3 font-mono text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
            {result.text}
          </pre>
        )}

        {result?.kind === 'markdown' &&
          (view === 'source' ? (
            <pre className="whitespace-pre-wrap break-words px-4 py-3 font-mono text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
              {result.markdown}
            </pre>
          ) : (
            <article className="markdown-body" style={{ fontSize }}>
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[[rehypeHighlight, { detect: false, ignoreMissing: true }]]}
                components={markdownComponents}
                urlTransform={(url) => resolveUrl(url, result.url)}
              >
                {result.markdown}
              </ReactMarkdown>
            </article>
          ))}
      </main>

      {/* 底栏 */}
      <footer className="flex items-center justify-between gap-2 border-t border-neutral-200 px-4 py-2 text-[11px] text-neutral-400 dark:border-neutral-800">
        <span>
          {result?.kind === 'markdown'
            ? `${stats.chars.toLocaleString()} 字符 · ${formatBytes(stats.bytes)}`
            : '自动识别 text/markdown'}
        </span>
        {result?.url && result.url !== tabUrl && (
          <span className="truncate" title={result.url}>
            重定向 → {hostnameOf(result.url)}
          </span>
        )}
      </footer>
    </div>
  );
}
