# Middleware Architecture for SwiftLogistics (SwiftTrack)

## 1. Introduction

Swift Logistics requires a middleware-centric platform to integrate three heterogeneous systems:

- CMS (legacy SOAP/XML)
- ROS (cloud REST/JSON)
- WMS (proprietary TCP messaging)

This prototype demonstrates a robust integration model with asynchronous processing, real-time updates, and recovery behaviors for partial failures.

---

## 2. Proposed Final Architecture

### 2.1 Conceptual Architecture

**Channels and clients**
- Web Client Portal (React)
- Driver-facing interactions (API endpoints + events, minimal mock)

**Middleware Core (Node.js)**
- API Gateway layer (`Express` REST API)
- Auth service (`JWT`)
- Integration adapters:
  - CMS SOAP adapter
  - ROS REST adapter
  - WMS TCP adapter
- Order Orchestrator (Saga-style state transitions)
- Message Queue + Worker (async job processing + retry)
- Event Publisher + WebSocket server (`Socket.IO`)
- Persistent store (`store.json`) for orders, queue, and event log

**External/legacy systems (mocked for prototype)**
- CMS SOAP server
- ROS REST server
- WMS TCP server

### 2.2 Implementation Architecture (Current Prototype)

- `backend/src/index.js`: app bootstrap, security middleware, websocket, worker, mocks
- `backend/src/api/routes.js`: auth, order, driver actions, events
- `backend/src/core/orderSaga.js`: distributed transaction state model
- `backend/src/core/worker.js`: asynchronous execution and retries
- `backend/src/integration/*`: protocol adapters
- `frontend/src/App.jsx`: login, order submission, order view, live event stream

---

## 3. Two Alternative Architectures

### Alternative A: ESB-Centric Mediation (Apache Camel / WSO2 style)

**Description**
- Use a centralized ESB for all protocol mediation, routing, and transformation.

**Pros**
- Strong central governance and transformation tooling.
- Mature connectors for SOAP/REST/legacy protocols.

**Cons**
- Higher operational complexity for student-scale prototype.
- Potential centralized bottleneck and steeper learning curve.

### Alternative B: Event-Driven Microservices with Broker (Kafka/RabbitMQ)

**Description**
- Split orchestration into services (Order, Routing, WMS, Notification) communicating over broker topics/queues.

**Pros**
- Excellent scalability and decoupling.
- Better throughput for very high order volumes.

**Cons**
- More components to deploy and coordinate.
- Increased distributed observability and debugging complexity.

### Rationale for Final Choice (Node.js Middleware + Adapters + Worker)

- Balances assignment scope and practical deliverability.
- Clearly demonstrates core middleware concepts: mediation, protocol translation, async orchestration, and real-time notifications.
- Fast to implement with open-source tooling and suitable for prototype evaluation.

---

## 4. Architectural & Integration Patterns Used

1. **Adapter Pattern**
   - Each external system is wrapped behind a dedicated adapter to normalize access and hide protocol specifics.

2. **Message Queue (Competing Consumer-ready foundation)**
   - Orders create background jobs for CMS/WMS/ROS tasks.
   - UI request path remains non-blocking.

3. **Saga (Orchestration style)**
   - Multi-step order lifecycle tracked through step states.
   - Step failures trigger retries and eventual dead-letter marking.

4. **Event-Driven Notification Pattern**
   - Domain status events are emitted and streamed to clients via WebSocket.

5. **Retry with Exponential Backoff**
   - Improves resilience against transient failures.

6. **Dead-letter Handling (Minimal)**
   - Exhausted jobs move to `dead` state for operational inspection.

---

## 5. Prototype Scope and Functional Coverage

### Implemented
- Client login (JWT)
- Order submission
- Asynchronous processing of CMS, WMS, ROS steps
- Real-time order updates on the portal
- Driver update endpoints:
  - mark delivered
  - mark failed

### Minimal Mocking
- CMS: SOAP/XML endpoint
- ROS: REST endpoint
- WMS: custom TCP message endpoint

### Real-time Tracking and Notifications
- Architecturally implemented end-to-end using event bus + Socket.IO.
- Minimal UI shows near-real-time state/event updates.

---

## 6. Distributed Transaction & Recovery Strategy

A single order fans out into three steps (`cms`, `wms`, `ros`).

### Consistency Strategy
- Order is persisted first.
- Step jobs are enqueued durably before processing.
- Each step updates a persistent step-state.

### Failure Recovery
- On failure, step is retried with exponential backoff.
- On retry exhaustion, job transitions to dead-letter state.
- Order status becomes `PARTIAL_FAILURE`.
- Operationally, failed steps can be replayed manually (future extension: admin endpoint for requeue).

---

## 7. Scalability and Resilience Considerations

- API and worker are logically separable for horizontal scale.
- Async queue decouples request ingestion from processing speed.
- Retry/backoff handles transient dependency outages.
- Event streaming avoids polling overhead for active clients.
- Future upgrade path: replace file store with PostgreSQL + RabbitMQ/Kafka for production grade throughput.

---

## 8. Security Considerations

- JWT-based API authentication.
- Helmet security headers.
- CORS allowlist origin control.
- Input validation for required order fields.
- No hardcoded production secrets (provided via `.env`).
- Recommended next steps:
  - TLS everywhere
  - API rate limiting
  - role-based authorization refinement
  - audit logging and SIEM integration
  - encrypted proof-of-delivery storage

---

## 9. How to Demonstrate in Presentation (<10 mins)

1. Brief business problem and heterogeneity challenge.
2. Explain final architecture and why chosen over two alternatives.
3. Show order flow from portal -> middleware -> CMS/WMS/ROS.
4. Demonstrate asynchronous behavior and live UI updates.
5. Trigger/describe a failure case and retry behavior.
6. Summarize security and scalability strategy.
