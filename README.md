# ESPORTS ARENA — Online Multiplayer Ludo & Tournaments

Standalone, server-authoritative online multiplayer Ludo platform (2P & 4P, Private Rooms, Online Matchmaking, Knockout Tournaments, ELO & Match History). Zero real-money betting or gambling.

## Standalone Isolation
- **Independent Git Repository**: Initialized directly inside this directory (`Tournament app`).
- **Dedicated Ports**: Backend API & WebSocket server run on `PORT=4100`, Vite dev server on `5174` (isolated from port `4000`/`5173`).
- **Dedicated Storage & Config**: Uses its own `.env` and `data/arena-db.json` (or your own dedicated Supabase project via `supabase/migrations/`).

## Quick Start
```bash
pnpm build
pnpm start
# Server runs at http://localhost:4100
```

For development (Vite + API/WS):
```bash
pnpm dev
```

Run unit & two-account live multiplayer E2E tests:
```bash
pnpm test
```
