# Concert Seat Booking

A focused full-stack assessment project for booking seats without double-selling them. The local app uses React/Vite, Express, MongoDB/Mongoose, JWT demo authentication, Socket.IO, and a simulated payment service.

## Quick start

1. Start MongoDB locally.
2. Copy `.env.example` to `.env` in the project root and, for the backend, either copy it to `backend/.env` or export the same values.
3. `npm install` at the root, then `npm run install:all`.
4. `npm --prefix backend run seed`
5. `npm run dev`, then open `http://localhost:5173`.

The frontend creates a demo user automatically. It is intentionally simple so the seat-locking behavior is easy to demonstrate.

## Features

- One seeded **Live Music Concert** at Ahmedabad Arena with 50 VIP, Premium, and Regular seats.
- Responsive seat grid, category pricing, five-minute server-issued hold timer, checkout, confirmation, and booking history.
- Socket.IO broadcasts seat changes; the database remains authoritative.
- Periodic expiry worker plus expiry checks during both holding and payment.
- Simulated successful or failed payment and idempotency keys.

## API

| Endpoint                         | Purpose                                           |
| -------------------------------- | ------------------------------------------------- |
| `GET /api/concerts`              | Concert list                                      |
| `GET /api/concerts/:id/seats`    | Seat inventory                                    |
| `POST /api/seats/:id/hold`       | Atomically hold an available/expired seat         |
| `POST /api/seats/:id/release`    | Release caller's hold                             |
| `POST /api/payments/simulate`    | Confirm active caller-owned hold after simulation |
| `GET /api/bookings/user/:userId` | Caller booking history                            |

Authenticated endpoints expect `Authorization: Bearer <token>`. `POST /api/auth/demo` returns a local demo token.

## Critical concurrency decision

`holdSeat` uses a single MongoDB `findOneAndUpdate` query whose condition permits only `AVAILABLE` seats or already-expired holds. The update installs the holder and expiry in the same atomic operation. Two simultaneous attempts can therefore never both get the seat: one gets the updated document and the other gets HTTP 409.

Payment similarly uses an atomic conditional update requiring `HELD`, the current user, and `holdExpiresAt > now` before changing the seat to `BOOKED`. The expiry worker only updates `HELD` records with an expired timestamp, so it cannot release a confirmed booking. A unique idempotency key makes a payment retry return the existing booking rather than charge/create twice.

For strict cross-document consistency in production, run MongoDB as a replica set and wrap seat + booking creation in a transaction. This assessment keeps the atomic seat transition as the ownership boundary and uses a compensating hold restore if booking insertion fails.

## Test scenarios to demonstrate

1. Browser A holds A1; Browser B receives 409 for A1.
2. Browser A pays successfully; A1 turns red/BOOKED.
3. Let a hold expire (set `HOLD_MINUTES=0.1` for demo); the worker returns it to AVAILABLE.
4. Retry the same payment request with the same `idempotencyKey`; it returns the first booking.
5. Fire two hold requests together; exactly one returns 200

## Scale note

- Load-balance stateless Node instances.
- MongoDB conditional writes, not cache/UI state, own seat correctness.
- Cache read-heavy concert metadata in Redis, never ownership state.
- Use the Socket.IO Redis adapter for multi-instance fan-out.
- Move expiration and reconciliation to dedicated workers/queues.
- Partition hot events and use replica-set transactions for payment/booking durability.

## Interview-ready answers

- **Race condition:** competing requests depend on timing. Here two users can click A1 together; the atomic query allows only one winner.
- **Atomicity:** an operation happens as one indivisible database action. `findOneAndUpdate` checks eligibility and writes the hold together.
- **Why `findOneAndUpdate`?** It avoids unsafe read-then-write logic and returns the winning seat document.
- **Temporary lock:** a `HELD` seat carries `heldBy` and `holdExpiresAt`; it prevents other buyers while checkout runs.
- **How does expiry work?** Every request validates the timestamp and a worker periodically conditionally returns expired HELD seats to AVAILABLE.
- **Why Socket.IO?** It makes other grids refresh promptly; it does not decide ownership.
- **Why Redis?** At scale it caches read data and distributes Socket.IO events, but never replaces MongoDB locking.
- **Idempotency:** retries with the same key return the original booking instead of making another one.
- **Payment succeeds then crash?** Persist/reconcile a payment reference and use a transaction/outbox in production; the simulation is deliberately isolated from verification.
- **500,000 users?** Horizontally scale API/workers, cache reads, distribute sockets, isolate hot concerts, and retain atomic writes for the final ownership decision.
- **Two users select the same seat?** Both may see it as green, but only one conditional hold update matches; the loser sees 409 and refreshed inventory.

## Limitations

The local demo has demo authentication, a simulated gateway, one-seat checkout, and compensating updates for standalone MongoDB. Production needs real identity, replica-set transactions/outbox reconciliation, monitoring, rate limits, and payment-provider webhooks.
