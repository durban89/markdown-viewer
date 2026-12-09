# 用容器跑构建：输出在宿主机 .output/ 目录，再用 Chrome 加载
FROM node:24-slim

RUN corepack enable

WORKDIR /app

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

CMD ["pnpm", "build"]
