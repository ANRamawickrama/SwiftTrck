# SwiftLogistics - Middleware Architecture Prototype (React + Node.js)

This repository contains a working prototype for the SCS2314 assignment scenario.

## Stack

- Frontend: React (Vite)
- Middleware/API: Node.js + Express + Socket.IO
- Mock CMS: SOAP/XML endpoint (Express + XML parser)
- Mock ROS: REST/JSON endpoint (Express)
- Mock WMS: Proprietary TCP/IP messaging endpoint (`net` server)
- Async processing: Durable file-backed queue + worker + retry with exponential backoff

## Project Structure

- `backend/` - middleware API, worker, integrations, mocks
- `frontend/` - SwiftTrack client portal prototype

## Run

```bash
npm install
npm run dev:backend
npm run dev:frontend
```

- Frontend: http://localhost:5173
- Middleware API: http://localhost:4000/api

## Demo Credentials

- `client / client123`
- `driver / driver123`

## Key Demo Flow

1. Login to portal.
2. Submit order.
3. Order is persisted and queued immediately (non-blocking).
4. Worker asynchronously executes CMS SOAP, WMS TCP, ROS REST steps.
5. Status updates are broadcast to UI in real-time via Socket.IO.
6. Order eventually becomes `READY_FOR_DISPATCH` when all steps succeed.

## Assignment Mapping

- Heterogeneous integration: SOAP + REST + TCP adapters in `backend/src/integration`.
- Real-time updates: event bus + Socket.IO in `backend/src/index.js`.
- High-volume async: queue + worker in `backend/src/core/queueRepo.js` and `backend/src/core/worker.js`.
- Transaction consistency: saga-style step status tracking and retries in `backend/src/core/orderSaga.js`.
- Scalability/resilience: stateless API pattern, async decoupling, retries, dead-letter state.
- Security: JWT auth, CORS controls, Helmet headers.
