FROM node:22-bookworm-slim
ENV PUPPETEER_SKIP_DOWNLOAD=true CHROME_PATH=/usr/bin/chromium DATA_DIR=/data NODE_ENV=production NODE_OPTIONS=--max-old-space-size=256 WHATSAPP_ENGINE=baileys
RUN apt-get update && apt-get install -y --no-install-recommends chromium ffmpeg ca-certificates fonts-liberation python3 python3-venv && rm -rf /var/lib/apt/lists/*
RUN python3 -m venv /opt/ytdlp && /opt/ytdlp/bin/pip install --no-cache-dir "yt-dlp[default]==2026.11.23"
WORKDIR /app
COPY package*.json ./
COPY scripts ./scripts
RUN npm ci --omit=dev
COPY . .
CMD ["node","server.js"]
