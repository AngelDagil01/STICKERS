FROM node:22-bookworm-slim
ENV PUPPETEER_SKIP_DOWNLOAD=true CHROME_PATH=/usr/bin/chromium DATA_DIR=/data NODE_ENV=production NODE_OPTIONS=--max-old-space-size=256 WHATSAPP_ENGINE=baileys
RUN apt-get update && apt-get install -y --no-install-recommends chromium ffmpeg ca-certificates fonts-liberation fonts-dejavu-core python3 python3-venv python3-pil python3-docx libreoffice-writer poppler-utils ghostscript qpdf && rm -rf /var/lib/apt/lists/*
RUN python3 -m venv /opt/ytdlp && /opt/ytdlp/bin/pip install --no-cache-dir --upgrade --pre "yt-dlp[default,curl-cffi]" && /opt/ytdlp/bin/yt-dlp --version && /usr/local/bin/node --version && ffmpeg -version
RUN /opt/ytdlp/bin/python -c "import curl_cffi; print('curl_cffi:', curl_cffi.__version__)" && /opt/ytdlp/bin/yt-dlp --list-impersonate-targets
WORKDIR /app
COPY package*.json ./
COPY scripts ./scripts
RUN npm ci --omit=dev
COPY . .
RUN node scripts/apply-v7.cjs && node scripts/apply-branding.cjs && node scripts/apply-connection.cjs && node scripts/restore-v711.cjs && node scripts/apply-selector-v712.cjs && node scripts/apply-compact-v713.cjs && node scripts/apply-v714.cjs && node scripts/apply-v715.cjs && node scripts/apply-worker-v720.cjs && node scripts/apply-v723.cjs && node scripts/apply-v724.cjs && node scripts/apply-qr-v725.cjs && node scripts/apply-chiqui-v726.cjs && node --check chiqui-v726.js && node --check consent-v724.js && node --check command-help-v723.js && node --check worker-bridge-v720.js && node --check search-v718.js && node --check peertube-v717.js && node --check multimedia-v716.js && node --check humor-v715.js && node --check extras.js && node --check sound-sticker.js && node --check sources-v714.js && node --check pending-v714.js && node --check selector-v712.js && node --check server.js && node --check baileys.js && node --check interactive.js && node --check documents-v7.js && node --check public/app.js && node --check public/branding.js && node --check sender.js && node --check core.js
CMD ["node","server.js"]
