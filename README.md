# Solid Geometry backend

NestJS API for the study site. Deploy this repo on the VPS. The frontend is on Vercel.

## Local

```bash
copy .env.example .env
npm install
npm run start:dev
```

API: http://localhost:3000  
Swagger: http://localhost:3000/api

## VPS

The Vercel frontend is HTTPS, so this API must be served over HTTPS too.

1. Point a domain such as `api.example.com` to the VPS.
2. Open ports 80 and 443.
3. Allow the VPS IP in MongoDB Atlas Network Access.
4. Create `.env` from `.env.example` and set:
   - `NODE_ENV=production`
   - `MONGO_URI` for Atlas
   - a strong `JWT_SECRET` and `ADMIN_PASSWORD`
   - `CORS_ORIGIN=https://your-app.vercel.app`
   - `PUBLIC_ORIGIN=https://your-app.vercel.app`
   - `API_DOMAIN=api.example.com`
5. Start:

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

Caddy requests the HTTPS certificate and proxies to the Nest container. Uploaded quiz files stay in the `uploads_data` volume.

On first start, if the database is empty, the API seeds the admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Restore a backup before first start if you need the current study data.

Health check: `https://api.example.com/health`
