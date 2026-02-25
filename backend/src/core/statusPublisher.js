import { eventBus } from './eventBus.js';
import { store } from './store.js';

export function publishOrderEvent(orderId, status, details = {}) {
  const payload = {
    orderId,
    status,
    details,
    timestamp: new Date().toISOString(),
  };
  store.appendEvent(payload);
  eventBus.emit('order.status', payload);
}
