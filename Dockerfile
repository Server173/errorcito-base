FROM node:20-alpine

# ffmpeg es necesario para stickers animados (.s con video/GIF)
RUN apk add --no-cache ffmpeg

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .

RUN mkdir -p /app/session /app/data && chown -R node:node /app

USER node

VOLUME ["/app/session", "/app/data"]

CMD ["node", "index.js"]
