import { useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { claimOrder, listOrders, login, submitOrder } from './api';

const socket = io('http://localhost:4000', { autoConnect: false });

function parseJwt(token) {
  try {
    const payload = token.split('.')[1];
    return JSON.parse(atob(payload));
  } catch {
    return null;
  }
}

export default function App() {
  const [token, setToken] = useState('');
  const [session, setSession] = useState(null);
  const [username, setUsername] = useState('client');
  const [password, setPassword] = useState('client123');
  const [orders, setOrders] = useState([]);
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState({
    clientId: 'client-a',
    deliveryAddress: 'No 10, Galle Road, Colombo',
    packageCount: 1,
    priority: 'normal',
    vehicleType: 'van',
  });
  const [error, setError] = useState('');
  const [busyOrderId, setBusyOrderId] = useState('');

  useEffect(() => {
    if (!token) {
      return;
    }

    listOrders(token)
      .then(setOrders)
      .catch((err) => setError(err.message));

    socket.connect();
    const onOrderStatus = (event) => {
      setEvents((previous) => [event, ...previous].slice(0, 20));
      listOrders(token).then(setOrders).catch(() => {});
    };

    socket.on('order.status', onOrderStatus);
    return () => {
      socket.off('order.status', onOrderStatus);
      socket.disconnect();
    };
  }, [token]);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    try {
      const result = await login(username, password);
      setToken(result.token);
      setSession(parseJwt(result.token));
    } catch (err) {
      setError(err.message);
    }
  }

  function logout() {
    setToken('');
    setSession(null);
    setOrders([]);
    setEvents([]);
    setError('');
  }

  async function handleSubmitOrder(e) {
    e.preventDefault();
    setError('');
    try {
      await submitOrder(token, {
        ...form,
        packageCount: Number(form.packageCount),
      });
      const fresh = await listOrders(token);
      setOrders(fresh);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleClaim(orderId) {
    setError('');
    setBusyOrderId(orderId);
    try {
      await claimOrder(token, orderId);
      const fresh = await listOrders(token);
      setOrders(fresh);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyOrderId('');
    }
  }

  const activeOrders = useMemo(() => orders.slice().reverse(), [orders]);
  const isDriver = session?.role === 'driver';
  const isClient = session?.role === 'client';

  function statusClass(status) {
    if (status === 'APPROVED' || status === 'DELIVERED') return 'badge success';
    if (status === 'PENDING') return 'badge pending';
    if (status === 'DELIVERY_FAILED' || status === 'PARTIAL_FAILURE') return 'badge danger';
    return 'badge neutral';
  }

  if (!token) {
    return (
      <main className="container auth-page">
        <div className="brand-card">
          <p className="eyebrow">Swift Logistics</p>
          <h1>SwiftTrack</h1>
          <p className="subtitle">Middleware-powered real-time order orchestration</p>
        </div>
        <form className="card auth-card" onSubmit={handleLogin}>
          <h2>Sign In</h2>
          <label>
            Username
            <input value={username} onChange={(e) => setUsername(e.target.value)} />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button type="submit">Enter Dashboard</button>
          <p className="hint">Demo: client/client123 or driver/driver123</p>
        </form>
        {error && <p className="error">{error}</p>}
      </main>
    );
  }

  return (
    <main className="container">
      <header className="topbar card">
        <div>
          <p className="eyebrow">SwiftTrack Dashboard</p>
          <h1>{isDriver ? 'Driver Console' : 'Client Portal'}</h1>
        </div>
        <div className="session-box">
          <span className="role-pill">{session?.role}</span>
          <span>{session?.username}</span>
          <button className="ghost-btn" type="button" onClick={logout}>
            Logout
          </button>
        </div>
      </header>

      {isClient && (
        <form className="card" onSubmit={handleSubmitOrder}>
          <h2>Submit Order</h2>
          <label>
            Delivery Address
            <input
              value={form.deliveryAddress}
              onChange={(e) => setForm((prev) => ({ ...prev, deliveryAddress: e.target.value }))}
            />
          </label>
          <label>
            Package Count
            <input
              type="number"
              min="1"
              value={form.packageCount}
              onChange={(e) => setForm((prev) => ({ ...prev, packageCount: e.target.value }))}
            />
          </label>
          <label>
            Priority
            <select
              value={form.priority}
              onChange={(e) => setForm((prev) => ({ ...prev, priority: e.target.value }))}
            >
              <option value="normal">Normal</option>
              <option value="high">High</option>
            </select>
          </label>
          <button type="submit">Submit</button>
        </form>
      )}

      {isDriver && (
        <div className="card">
          <h2>Claim Pending Orders</h2>
          <p className="hint">Claim a pending order to approve it and take ownership for delivery updates.</p>
        </div>
      )}

      <section className="grid">
        <div className="card">
          <h2>Orders</h2>
          {activeOrders.map((order) => (
            <article key={order.orderId} className="order-item">
              <div className="order-head">
                <strong>Order #{order.orderId.slice(0, 8)}</strong>
                <span className={statusClass(order.status)}>{order.status}</span>
              </div>
              <span>{order.deliveryAddress}</span>
              <span>Assigned Driver: {order.assignedDriverId || 'Not claimed yet'}</span>
              <span>
                Integration: CMS {order.steps.cms.state} · WMS {order.steps.wms.state} · ROS {order.steps.ros.state}
              </span>
              {isDriver && !order.assignedDriverId && order.status === 'PENDING' && (
                <button
                  type="button"
                  className="claim-btn"
                  disabled={busyOrderId === order.orderId}
                  onClick={() => handleClaim(order.orderId)}
                >
                  {busyOrderId === order.orderId ? 'Claiming...' : 'Claim Order'}
                </button>
              )}
            </article>
          ))}
          {activeOrders.length === 0 && <p>No orders available.</p>}
        </div>

        <div className="card">
          <h2>Real-time Updates</h2>
          {events.map((event, index) => (
            <article key={`${event.orderId}-${event.status}-${index}`} className="event-item">
              <strong>{event.status}</strong>
              <span>Order: {event.orderId.slice(0, 8)}</span>
              <small>{new Date(event.timestamp).toLocaleTimeString()}</small>
            </article>
          ))}
          {events.length === 0 && <p>No events yet.</p>}
        </div>
      </section>

      {error && <p className="error">{error}</p>}
    </main>
  );
}
