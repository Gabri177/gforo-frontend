# 装到服务器上时用，后端的 server/setup.sh 会来构建。只留下运行要用的，约 95 MB，不含 Node 自己
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 GFORO_STANDALONE=1
RUN npm run build

FROM node:22-alpine
WORKDIR /app
# 网站自己最多用 256 MB，几十个人同时看也够。容器的上限要比它多留一些，见 docker-compose.server.yml
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 NODE_OPTIONS=--max-old-space-size=256
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO /dev/null http://127.0.0.1:3000/llms.txt || exit 1
CMD ["node", "server.js"]
