# Solid Geometry backend

NestJS API for the study site. Deploy this repo on the VPS with Docker. The frontend is on Vercel. Nginx on the VPS already terminates HTTPS for `backend.nexgen-academy.com` and proxies to `127.0.0.1:8000`.

## Local

```bash
copy .env.example .env
npm install
npm run start:dev
```

API: http://localhost:8000  
Swagger: http://localhost:8000/api

## VPS

1. Keep `.env` in the app directory with `PORT=8000`, Atlas `MONGO_URI`, and the Vercel `CORS_ORIGIN` / `PUBLIC_ORIGIN`.
2. Start:

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

The container listens on `127.0.0.1:8000`. Nginx keeps serving `https://backend.nexgen-academy.com`. Uploaded quiz files stay in `./uploads`.

Health check: `https://backend.nexgen-academy.com/health`
