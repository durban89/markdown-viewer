# Markdown Capture

[English](README.en.md) | 中文

捕获当前页面并通过 `content-type` 自动识别 Markdown 的浏览器扩展。

- WXT（最新版）MV3 扩展框架
- React 19 + TypeScript
- Tailwind CSS v4（`@tailwindcss/vite`）
- react-markdown + remark-gfm 渲染 Markdown（表格、任务列表、删除线等）
- rehype-highlight 代码语法高亮
- 内置流行 Markdown 主题：GitHub（自动 / 浅色 / 深色）、Vue、One Dark，可在 popup 内切换并记住选择
- 字号按比例缩放：11–16px 六档，用 A−/A+ 调节，标题、代码、表格等一起缩放；默认 13px

## 工作方式

点击扩展图标后，popup 自动获取当前标签页的 URL，用带 host 权限的 `fetch` 重新请求该地址并读取响应头：

| `content-type` | 行为 |
| --- | --- |
| `text/markdown` / `text/x-markdown` / `application/markdown` | 自动解析并按所选主题渲染 Markdown，可切换「渲染 / 源码」、切换主题、调节字号、一键复制 |
| 以 `.md` 结尾但被服务端以 `text/plain`、`application/octet-stream` 或空类型返回 | 同样按 Markdown 渲染 |
| 其他 `text/*`、JSON | 纯文本预览 |
| `text/html` | 提示页面是 HTML，不做解析（附原页面入口） |
| 其他二进制类型 | 提示暂不支持 |
| `chrome://`、扩展商店等受限页面 | 提示无法捕获 |

权限说明：

- `tabs`：读取当前标签页 URL
- `host_permissions: <all_urls>`：允许向页面发起带 cookie 的请求以读取真实响应头
- `storage`：预留（当前版本未使用）

## 本地开发

需要 Node 22+（本项目在 Node 24.12 / pnpm 12 下验证）。

```bash
pnpm install
pnpm dev          # 启动开发模式，自动打开 Chrome 并加载扩展
pnpm build        # 生产构建，产物在 .output/chrome-mv3
pnpm compile      # tsc 类型检查
pnpm zip          # 打包成可上传的 zip
```

手动加载：打开 `chrome://extensions` → 开启开发者模式 → 「加载已解压的扩展程序」→ 选择 `.output/chrome-mv3`。

Firefox：`pnpm build:firefox`，产物在 `.output/firefox-mv2`。

## 用 Docker 构建

Dockerfile 只是把构建环境固定在 `node:24-slim` 里。`wxt dev` 需要往外拉起浏览器，容器内一般只做构建，产物挂载回宿主机：

```bash
docker build -t markdown-capture .
docker run --rm -v "$PWD/.output:/app/.output" markdown-capture
```

或者不构建镜像，直接挂载源码：

```bash
docker run --rm -it \
  -v "$PWD":/app -w /app \
  -v markdown-capture_modules:/app/node_modules \
  node:24-slim \
  sh -c "corepack enable && pnpm install && pnpm build"
```

然后同样用 Chrome 加载宿主机的 `.output/chrome-mv3`。

## 目录结构

```
entrypoints/popup/   popup 页面（React）
lib/capture.ts       获取页面内容 + content-type 判断
lib/themes.ts        主题列表与本地持久化
lib/font-size.ts     字号档位与本地持久化
assets/app.css       Tailwind v4 入口 + Markdown 主题样式
wxt.config.ts        manifest / 权限 / 插件配置
public/icon/         扩展图标
```

## Markdown 主题

- **GitHub 自动**：跟随系统浅色/深色，用 `light-dark()` 实现
- **GitHub 浅色 / 深色**：固定的 GitHub 排版与配色
- **Vue**：经典 vue.css 风格，绿色强调
- **One Dark**：Atom One Dark 配色

主题只作用于 Markdown 正文区域，通过 CSS 变量（`--md-*` 与 `--hl-*`）定义；新增主题只需在 `assets/app.css` 里加一段变量并在 `lib/themes.ts` 注册。代码高亮 token 颜色同样由主题变量控制。

字号（11–16px）通过 popup 工具栏的 A−/A+ 调节，点击中间数字恢复默认 13px；正文内标题、代码块、表格、行内代码均使用 `em` 单位，因此会随之等比缩放。

## 已知限制

- 捕获的是「重新请求 URL」得到的响应，客户端渲染（CSR）的单页应用会拿到 HTML 外壳，而不是渲染后的内容。
- 需要登录的页面依赖请求时携带 cookie（已设置 `credentials: 'include'`），但依赖页面内 JS 生成的内容不会被捕获。
- 目前只自动解析 Markdown，HTML 页面只做提示。
