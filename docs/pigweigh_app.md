# pigweigh_app — Flutter Mobile App

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Flutter 3.11+ (Dart SDK) |
| State Management | Riverpod 3.x (with code-gen) |
| Routing | go_router 17.x |
| HTTP Client | Dio 5.x |
| Auth | JWT Bearer + secure storage |
| ML Inference | ExecuTorch (executorch_flutter 0.3.3) |
| Real-time | Socket.IO client |
| Offline DB | Drift (SQLite ORM) |
| Local Storage | flutter_secure_storage + Hive |
| Code Gen | freezed, json_serializable, riverpod_generator, drift_dev |
| Linting | flutter_lints |

---

## Design Tokens

### Colors

| Token | Hex | Usage |
|-------|-----|-------|
| `cream` | `#F3EBDF` | Scaffold/screen background |
| `primaryRed` | `#A40000` | Buttons, highlights, table headers, tab bar |
| `darkRed` | `#6A1314` | AppBar headers, drawer gradient end |
| `inactiveTab` | `#BB8080` | Inactive tab background |

### Typography & Shapes
- **AppBar**: white text on darkRed, elevation 0
- **Buttons**: primaryRed bg, white bold 16px, 8px radius, 14v/24h padding
- **Inputs**: white fill, 8px radius, border `#CCC0B0`, focused primaryRed 2px
- **Drawer header**: linear gradient primaryRed → darkRed

---

## Screen Map

| Route | Screen | Auth | Description |
|-------|--------|------|-------------|
| `/` | HomeScreen | No | Role picker (User / Admin) |
| `/login` | LoginScreen | No | Admin login form |
| `/weight` | WeightEstimationScreen | No | 2-tab estimation UI |
| `/price-history` | PriceHistoryScreen | No | Public SRP price table |
| `/admin/srp` | SrpManagementScreen | Yes | Admin SRP CRUD (2 tabs) |

### Navigation Flow

```
/ (HomeScreen)
  ├── "User" → /weight (WeightEstimationScreen)
  │   ├── Tab 1: Estimate Weight (camera + ML inference)
  │   └── Tab 2: Total Price (result + price lookup)
  │       └── "See Price History" → /price-history
  └── "Admin" → /login → /admin/srp (SrpManagementScreen)
      ├── Tab: Record History (paginated table)
      ├── Tab: Manage Records (create SRP)
      └── Drawer: logout
```

---

## API Endpoints Consumed

All requests go through `Dio` with JWT interceptor (auto-attach Bearer, handle 401 → refresh → retry).

### REST (pigweigh-server)

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `POST` | `/api/auth/login` | Admin login → JWT |
| `GET` | `/api/auth/me` | Verify token, get profile |
| `POST` | `/api/auth/refresh` | Refresh expired token |
| `GET` | `/api/srp` | Paginated SRP list |
| `GET` | `/api/srp/active` | Currently active SRP |
| `GET` | `/api/srp/:id` | Single SRP record |
| `POST` | `/api/srp` | Create SRP (auth) |

### Real-time (Socket.IO)

| Event | Direction | Purpose |
|-------|-----------|---------|
| `srp:new` | Server → Client | Live SRP update push |

### ML (on-device)

- Model: `pig_weight_estimation.pte` (ExecuTorch, 640×640 input)
- Labels: `pig_weight_labels.txt` (34 labels: 17 weight classes × 2 views)
- Inference via `executorch_flutter`

---

## Offline Architecture

- **Drift (SQLite)**: caches SRP records locally
- **SyncQueue**: enqueues POST/PUT/PATCH/DELETE when offline, flushes on connectivity restore via `SyncCoordinator`
- **Connectivity monitoring**: `connectivity_plus` detects online/offline state
