FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache python3 make g++
COPY package*.json ./
RUN npm ci --omit=dev && npm rebuild argon2
COPY --from=build /app/dist ./dist
COPY --from=build /app/seed-assets ./seed-assets
RUN mkdir -p uploads
EXPOSE 8000
CMD ["node", "dist/main.js"]
