FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv ffmpeg ca-certificates fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY requirements.lock.txt ./
RUN python3 -m venv /app/.venv && /app/.venv/bin/pip install --no-cache-dir -r requirements.lock.txt
COPY src ./src
COPY assets/test-tone.wav assets/test-music.wav ./assets/
ENV NODE_ENV=production FFMPEG_PATH=/usr/bin/ffmpeg YTDLP_PATH=/app/.venv/bin/yt-dlp
USER node
CMD ["node", "src/index.js"]
