FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build
ENV NODE_ENV=production PORT=4321 API_PORT=3001 HOST=0.0.0.0 SUBIDAS=no AVISAR_TUNEL=no
EXPOSE 4321
CMD ["sh","-c","node database/importar.mjs --si-vacia && exec node server.mjs"]
