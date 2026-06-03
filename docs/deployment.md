# Deployment Guide

## Frontend — Vercel (Next.js)

### Project Settings

| Setting | Value |
|---------|-------|
| Root Directory | `pigweigh-app` |
| Framework | Next.js |
| Install Command | `pnpm install` |
| Build Command | `pnpm build` |
| Output Directory | `.next` |
| Node.js Version | 20+ (LTS) |

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string (e.g. `postgresql://user:pass@host:5432/db`) |
| `JWT_SECRET` | Yes | Secret key for JWT signing (random 64-char string recommended) |
| `JWT_EXPIRES_IN` | No | JWT expiry duration (default: `7d`) |
| `BACKEND_URL` | Yes | URL of the Python inference backend (e.g. `https://pigweigh-ml.example.com`) |
| `NODE_ENV` | No | Set to `production` for secure cookies |

### Database Setup

1. Provision a PostgreSQL database (e.g. Supabase, Neon, Railway)
2. Set `DATABASE_URL` env var in Vercel
3. Run migrations before first deploy:
   ```bash
   npx prisma migrate deploy
   ```
4. Seed an initial admin:
   ```bash
   pnpm seed
   ```

### Deploy

When pushing to the `main` branch, Vercel auto-deploys. The build output goes to `.next/`.

---

## Backend — Docker (Python FastAPI)

### Build

```bash
cd pigweigh-ml
docker build -t pigweigh-ml .
```

### Run

```bash
docker run -d \
  --name pigweigh-ml \
  -p 8000:8000 \
  -e ALLOWED_ORIGINS="https://your-frontend.vercel.app" \
  pigweigh-ml
```

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | `8000` | Server port |
| `ALLOWED_ORIGINS` | No | `*` | Comma-separated CORS origins |

### Notes

- The model (`models/pigweigh.pt`) is baked into the Docker image
- CUDA is NOT included — runs on CPU. For GPU inference, use `nvidia/cuda:12.1-runtime` base image instead
- The `/predict` endpoint accepts multipart form data with an `image` field
- Supported formats: JPEG, PNG, WebP, BMP (max 10MB)

### Local Development

```bash
cd pigweigh-ml
uv run uvicorn main:app --reload --port 8000
```
