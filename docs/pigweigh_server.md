# pigweigh-server — Express Backend

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js, TypeScript 5.9 |
| Framework | Express 5 |
| ORM | Prisma 7 + PostgreSQL (via `@prisma/adapter-pg`) |
| Auth | JWT (`jsonwebtoken`), bcrypt |
| Validation | Zod 4 |
| Real-time | Socket.IO 4 |
| Linting | ESLint + Prettier |
| Dev | nodemon, tsx, husky |

---

## Routes

All routes mounted under `/api`.

### Auth (`/api/auth`)

| Method | Path | Middleware | Controller | Description |
|--------|------|-----------|------------|-------------|
| `POST` | `/login` | `validateRequest(LoginSchema)` | `login` | Authenticate admin → JWT + profile |
| `GET` | `/me` | `authenticate` | `me` | Get current admin profile |

### SRP (`/api/srp`)

| Method | Path | Middleware | Controller | Description |
|--------|------|-----------|------------|-------------|
| `POST` | `/` | `authenticate` + `validateRequest(CreateSrpSchema)` | `createSrp` | Create SRP (cascade + broadcast) |
| `GET` | `/` | `validateRequest(ListSrpQuerySchema)` | `listSrp` | Paginated list (public) |
| `GET` | `/active` | — | `getActiveSrp` | Current active SRP (public) |
| `GET` | `/:id` | `validateRequest(GetSrpParamsSchema)` | `getSrpById` | Single SRP record (public) |

### Health

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/health` | Health check |

---

## Controller Functions

### AuthController

| Function | Behavior |
|----------|----------|
| `login` | Extracts `{ username, password }`. Calls `loginAdmin()`. Returns `{ token, admin }` (201) or generic 401 to prevent user enumeration. |
| `me` | Reads `adminId` from `req` (attached by `authenticate` middleware). Returns `{ id, username, name }` or 401. Never leaks password. |

### SrpController

| Function | Behavior |
|----------|----------|
| `createSrp` | Reads `adminId` + body `{ price, reference, startDate }`. Calls `createSrpRecord()` inside a Prisma transaction. After commit, broadcasts `srp:new` to all Socket.IO clients. Returns 201. |
| `listSrp` | Parses `page`, `limit`, `isActive`, `from`, `to` from query. Returns `{ items, pagination: { page, limit, total, totalPages } }`. |
| `getActiveSrp` | Returns record with `isActive=true` and `endDate=null`, ordered by `startDate DESC`. Returns 404 if none. |
| `getSrpById` | Returns record by `:id` or 404 with `{ field: "id", message: "SRP record not found" }`. |

---

## Service Layer

### AuthService

| Function | Behavior |
|----------|----------|
| `loginAdmin(input)` | Finds admin by username, compares bcrypt hash. On success: signs JWT with payload `{ adminId }` and expiry (default 7d). Returns `{ token, admin }`. Returns null on failure. |
| `findAdminById(id)` | Queries admin by id, selects only `{ id, username, name }`. Never selects password. |

### SrpService

| Function | Behavior |
|----------|----------|
| `createSrpRecord(data, adminId)` | Runs in `prisma.$transaction`: (1) finds current active record (`isActive=true`, `endDate=null`), (2) closes it: sets `endDate` = new `startDate`, `isActive=false`, (3) creates new record `isActive=true`. Returns new record with `createdBy`. |
| `listSrpRecords(query)` | Builds `where` from `isActive`, `from` (gte), `to` (lte) on `startDate`. Runs `findMany` + `count` in parallel. Ordered by `startDate DESC`. |
| `getActiveSrpRecord()` | First record where `isActive=true AND endDate=null`, ordered by `startDate DESC`. Includes `createdBy`. |
| `getSrpRecordById(id)` | `findUnique` by id with `createdBy` include. |

---

## Middleware

### `authenticate` (JWT Bearer)
1. Read `Authorization: Bearer <token>`
2. Verify with `jwt.verify()` using `JWT_SECRET`
3. Attach `adminId` to `req`
4. Return 401 if missing/invalid/expired

### `validateRequest(schema)` (Zod)
1. Pass `{ body, query, params }` to `schema.parse()`
2. On ZodError → 422 with `[{ field, message }]`
3. On success → `next()`

---

## Response Envelope

All responses follow: `{ data: T, errors: ApiError[] }`

```typescript
type ApiError = { field?: string; message: string };
type ApiResponse<T> = { data: T; errors: ApiError[] };
```

Helpers: `sendSuccess(res, data, 200)`, `sendError(res, errors, 422)`, `sendSingleError(res, message, 400, "field")`.

---

## Prisma Schema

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

**Conventions:**
- All DateTime fields use `@db.Timestamptz` (UTC with timezone)
- Decimal(10, 2) for PHP prices
- CUIDs for primary keys
- SRP is append-only (no edit/delete)

---

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | `3000` | Server port |
| `LOG_LEVEL` | No | `DEBUG` | DEBUG / INFO / WARN / ERROR |
| `DATABASE_URL` | Yes | — | PostgreSQL connection string |
| `JWT_SECRET` | Yes | — | Secret key for JWT signing |
| `JWT_EXPIRES_IN` | No | `7d` | JWT expiry duration |

---

## Socket.IO

- Namespace: default (`/`)
- CORS: `origin: '*'`, transports: `['websocket', 'polling']`
- Events: `srp:new` (broadcast after every SRP create)
- Singleton: `initializeSocket(httpServer)` called once, `getIO()` used by controllers

---

## Seed

Creates default admin via `prisma/seed.ts`:
- Username: `admin`, Password: `admin123` (bcrypt), Name: `Default Admin`
- Idempotent (uses `upsert`)

---

## Key Patterns

1. **Controller → Service**: Controllers handle HTTP, services handle business logic + DB
2. **Cascade logic**: Creating a new SRP auto-closes the previous active one (single transaction)
3. **Immutable history**: No edit/delete on SRP — append-only audit trail
4. **Timestamptz**: All datetimes stored in UTC
