FROM node:22-alpine
RUN apk add --no-cache git
WORKDIR /app

# Ambil kode backend dari GitHub, lalu build.
RUN git clone --depth 1 https://github.com/Mercuriallz/bucket-storage.git /src \
 && cp -r /src/backend/. /app/ \
 && rm -rf /src
RUN npm ci --include=dev && npm run build && npm prune --omit=dev

ENV NODE_ENV=production \
    PORT=7860 \
    STORAGE_DRIVER=supabase
EXPOSE 7860
CMD ["node", "dist/main.js"]
