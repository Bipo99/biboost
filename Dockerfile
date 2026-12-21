# Biboost: un solo servizio Node che serve API + sito (web/dist). DB: file SQLite su volume (DB_PATH) oppure Turso (TURSO_DATABASE_URL + TURSO_AUTH_TOKEN).
FROM node:24-slim
WORKDIR /app

COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

ENV NODE_ENV=production
EXPOSE 8080
CMD ["node", "server/index.js"]
