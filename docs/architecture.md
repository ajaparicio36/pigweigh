# Architecture — PigWeigh Monorepo

## Rationale

Consolidate the 3 old repos (Flutter app, Express server, training scripts) into **one monorepo with 2 folders** for rapid development and deployment:

- **`frontend/`** — NextJS (UI + API routes, replaces both Flutter app and Express server)
- **`backend/`** — Python FastAPI (model inference only, replaces the TFLite/ExecuTorch chain)

---

## Directory Layout

```
pigweigh/
├── frontend/                    # NextJS App Router
│   ├── prisma.config.ts         # Prisma 7 configuration
│   ├── prisma/
│   │   ├── schema.prisma        # Database schema (Admin, SrpRecord)
│   │   └── migrations/          # Prisma migrations
│   ├── src/
│   │   ├── generated/prisma/    # Prisma client (auto-generated)
│   │   ├── app/                 # NextJS App Router
│   │   │   ├── page.tsx         # Landing (role picker)
│   │   │   ├── login/           # Admin login page
│   │   │   ├── weight/          # Weight estimation UI
│   │   │   ├── price-history/   # Public SRP price table
│   │   │   ├── admin/
│   │   │   │   └── srp/         # SRP management (protected)
│   │   │   └── api/
│   │   │       ├── auth/
│   │   │       │   ├── login/route.ts
│   │   │       │   ├── me/route.ts
│   │   │       │   └── refresh/route.ts
│   │   │       └── srp/
│   │   │           ├── route.ts          # GET (list) + POST (create)
│   │   │           ├── active/route.ts   # GET active
│   │   │           └── [id]/route.ts     # GET by id
│   │   ├── lib/
│   │   │   ├── prisma.ts        # PrismaClient + PrismaPg adapter
│   │   │   ├── auth.ts          # JWT helpers (sign, verify)
│   │   │   └── response.ts      # Standardized response envelope
│   │   ├── middleware.ts        # NextJS middleware (auth guard)
│   │   └── ...
│   ├── package.json             # "type": "module"
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   └── biome.json
│
├── backend/                     # Python FastAPI
│   ├── pyproject.toml           # uv project, ultralytics, torch
│   ├── main.py                  # FastAPI app, /predict endpoint
│   ├── model.py                 # Model loading & inference
│   └── ...
│
├── docs/                        # This folder
├── pigweigh_train/              # Kept for reference (training scripts)
├── best.onnx                    # Legacy (can be removed)
├── yolo26n.pt
└── yolo26s-cls.pt               # Production: moved to backend/
```

---

## Tech Choices

| Concern | Choice | Why |
|---------|--------|-----|
| UI framework | NextJS App Router | SSR, API routes colocated with pages, file-based routing |
| UI testing | vitest | Faster than Jest, native ESM, compatible with NextJS |
| Linting/formatting | biome | Fast, unified formatter + linter, replaces ESLint + Prettier |
| Database ORM | Prisma 7 | Type-safe, driver adapters, PostgreSQL support |
| Auth | JWT + bcrypt | Same pattern as legacy Express server |
| Validation | Zod | Type-safe, works with both forms and API routes |
| Model inference | Python FastAPI | Best for ML workloads (GIL-free with async, uv for package management) |
| ML framework | ultralytics + PyTorch | Loads `.pt` directly, no conversion needed |
| Package manager | pnpm (frontend), uv (backend) | Fast, deterministic |

---

## Frontend — NextJS Setup

### Dependencies

```bash
# Prisma 7 (PostgreSQL)
pnpm add prisma @types/pg --save-dev
pnpm add @prisma/client @prisma/adapter-pg pg dotenv

# Auth
pnpm add bcrypt jsonwebtoken
pnpm add @types/bcrypt @types/jsonwebtoken --save-dev

# Validation
pnpm add zod

# Testing (vitest replaces jest)
pnpm add vitest @vitejs/plugin-react --save-dev

# Linting + formatting (biome replaces eslint + prettier)
pnpm add @biomejs/biome --save-dev
```

### Prisma 7 Configuration

**`prisma.config.ts`** (project root):
```typescript
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
```

**`prisma/schema.prisma`**:
```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
}

model Admin {
  id         String      @id @default(cuid())
  username   String      @unique
  password   String
  name       String
  createdAt  DateTime    @default(now()) @db.Timestamptz
  updatedAt  DateTime    @updatedAt @db.Timestamptz
  srpRecords SrpRecord[]
}

model SrpRecord {
  id          String    @id @default(cuid())
  price       Decimal   @db.Decimal(10, 2)
  reference   String
  startDate   DateTime  @db.Timestamptz
  endDate     DateTime? @db.Timestamptz
  isActive    Boolean   @default(true)
  createdById String
  createdBy   Admin     @relation(fields: [createdById], references: [id])
  createdAt   DateTime  @default(now()) @db.Timestamptz
  updatedAt   DateTime  @updatedAt @db.Timestamptz
}
```

**Prisma Client instantiation** (`src/lib/prisma.ts`):
```typescript
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const connectionString = `${process.env.DATABASE_URL}`;
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

export { prisma };
```

**ESM setup** — `package.json` must include:
```json
{
  "type": "module"
}
```

And `tsconfig.json`:
```json
{
  "compilerOptions": {
    "module": "ESNext",
    "moduleResolution": "bundler",
    "target": "ES2023",
    "strict": true,
    "esModuleInterop": true
  }
}
```

### Prisma Commands

```bash
# Initialize (first time)
pnpm dlx prisma init --datasource-provider postgresql --output ../generated/prisma

# Create migration
pnpm dlx prisma migrate dev --name init

# Generate client
pnpm dlx prisma generate

# Studio (visual DB browser)
pnpm dlx prisma studio
```

### Auth Flow (NextJS)

| Action | Implementation |
|--------|---------------|
| Login | `POST /api/auth/login` → verify bcrypt → sign JWT → set HTTP-only cookie |
| Verify | `src/middleware.ts` checks JWT cookie, protects `/admin/*` routes |
| Profile | `GET /api/auth/me` reads `adminId` from cookie → Prisma query |
| Refresh | `POST /api/auth/refresh` uses refresh token cookie |

### SRP API Routes (NextJS)

| Route | Method | Source Behavior Preserved |
|-------|--------|--------------------------|
| `GET /api/srp` | List | Paginated, filterable by `isActive`/`from`/`to` |
| `GET /api/srp/active` | Active | Returns current active record or 404 |
| `GET /api/srp/[id]` | By ID | Single record lookup |
| `POST /api/srp` | Create | Auth required, cascade logic (close previous active), response standardized |

The **cascade logic** (auto-close previous active SRP) from the Express `srpService.createSrpRecord()` will be implemented in the NextJS API route handler using `prisma.$transaction()`.

---

## Backend — Python FastAPI Setup

### Dependencies (`backend/pyproject.toml`)

```toml
[project]
name = "pigweigh-inference"
version = "0.1.0"
requires-python = ">=3.11"
dependencies = [
    "fastapi>=0.115",
    "uvicorn[standard]>=0.34",
    "ultralytics>=8.3",
    "torch>=2.5",
    "Pillow>=11",
    "python-multipart>=0.0.20",
]

[tool.uv]
dev-dependencies = [
    "pytest>=8",
    "httpx>=0.28",
]
```

### Inference Endpoint

```
POST /predict
Content-Type: multipart/form-data
Body: image (file)

Response:
{
  "weight_class": "85kg",
  "confidence": 0.92,
  "top_5": [
    {"class": "85kg", "confidence": 0.92},
    {"class": "84kg", "confidence": 0.03},
    ...
  ]
}
```

### Model Loading

```python
from ultralytics import YOLO

model = YOLO("yolo26s-cls.pt")

# Inference
results = model.predict(source=image_bytes, imgsz=224)
probs = results[0].probs
```

### Startup

```bash
cd backend
uv run uvicorn main:app --reload --port 8000
```

---

## Data Flow

```
User (Browser/Mobile)
        │
        ▼
┌──────────────────────┐
│   NextJS (frontend/)  │  Port 3000
│   ┌────────────────┐  │
│   │ Pages (UI)     │  │
│   └───────┬────────┘  │
│   ┌───────▼────────┐  │
│   │ API Routes     │  │
│   │ Auth | SRP     │  │  ← Prisma → PostgreSQL
│   │ Proxy /predict │──┼── HTTP → FastAPI (port 8000)
│   └────────────────┘  │
└──────────────────────┘
        │
        ▼
┌──────────────────────┐
│   FastAPI (backend/)  │  Port 8000
│   POST /predict      │
│   Loads yolo26s-cls.pt│  ← ultralytics + PyTorch
└──────────────────────┘
```

- NextJS serves UI pages + handles **auth** and **SRP CRUD** via Prisma
- SRP creation includes the same **cascade + broadcast** logic from the old Express server
- NextJS API route proxies image upload to Python backend
- Python backend is **stateless inference only** — no auth, no database

---

## Migration Notes

| Old (3 apps) | New (monorepo) |
|-------------|----------------|
| Flutter app (`pigweigh_app/`) | NextJS pages (`frontend/src/app/`) |
| Express server (`pigweigh-server/`) | NextJS API routes (`frontend/src/app/api/`) |
| ExecuTorch TFLite inference | Python FastAPI (`backend/main.py`) |
| Prisma w/ old generator syntax | Prisma 7 w/ `prisma-client` generator + driver adapter |
| Jest (if used) | vitest |
| ESLint + Prettier | biome |
| npm | pnpm |
| No Python dependency management | uv (`backend/pyproject.toml`) |

### Things to Port Carefully

1. **SRP cascade logic** — the `prisma.$transaction` that auto-closes the previous active SRP when creating a new one
2. **Standardized response envelope** — `{ data, errors }` format across all API routes
3. **Color scheme/design tokens** — `#F3EBDF` cream, `#A40000` primaryRed, `#6A1314` darkRed
4. **Socket.IO real-time** — if needed, use Server-Sent Events or WebSocket in NextJS instead
