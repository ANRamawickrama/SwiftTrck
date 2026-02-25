import express from 'express';
import { login, authMiddleware } from '../core/auth.js';
import { orderRepo } from '../core/orderRepo.js';
import { submitOrder, markDelivered, markFailedDelivery, claimOrder } from '../core/orderSaga.js';
import { store } from '../core/store.js';

export const apiRouter = express.Router();

function filterOrdersForUser(user, orders) {
  if (user.role === 'driver') {
    return orders.filter(
      (order) => order.assignedDriverId === user.sub || (!order.assignedDriverId && order.status === 'PENDING')
    );
  }
  if (user.role === 'client') {
    return orders.filter((order) => order.clientId === user.sub);
  }
  return orders;
}

function canAccessOrder(user, order) {
  if (user.role === 'driver') {
    return order.assignedDriverId === user.sub || (!order.assignedDriverId && order.status === 'PENDING');
  }
  if (user.role === 'client') {
    return order.clientId === user.sub;
  }
  return true;
}

apiRouter.post('/auth/login', (req, res) => {
  const { username, password } = req.body;
  const token = login(username, password);
  if (!token) {
    res.status(401).json({ message: 'Invalid credentials' });
    return;
  }
  res.json({ token });
});

apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'swiftlogistics-middleware' });
});

apiRouter.post('/orders', authMiddleware, (req, res) => {
  const { deliveryAddress, packageCount, priority, vehicleType } = req.body;
  if (!deliveryAddress) {
    res.status(400).json({ message: 'deliveryAddress is required' });
    return;
  }

  if (req.user.role !== 'client') {
    res.status(403).json({ message: 'Only client users can submit orders' });
    return;
  }

  const order = submitOrder({
    clientId: req.user.sub,
    deliveryAddress,
    packageCount,
    priority,
    vehicleType,
  });
  res.status(202).json(order);
});

apiRouter.get('/orders', authMiddleware, (req, res) => {
  res.json(filterOrdersForUser(req.user, orderRepo.list()));
});

apiRouter.get('/orders/:orderId', authMiddleware, (req, res) => {
  const order = orderRepo.findById(req.params.orderId);
  if (!order) {
    res.status(404).json({ message: 'Order not found' });
    return;
  }

  if (!canAccessOrder(req.user, order)) {
    res.status(403).json({ message: 'Not allowed to access this order' });
    return;
  }

  res.json(order);
});

apiRouter.post('/driver/orders/:orderId/delivered', authMiddleware, (req, res) => {
  if (req.user.role !== 'driver') {
    res.status(403).json({ message: 'Only driver users can update delivery status' });
    return;
  }

  const order = orderRepo.findById(req.params.orderId);
  if (!order) {
    res.status(404).json({ message: 'Order not found' });
    return;
  }

  if (order.assignedDriverId !== req.user.sub) {
    res.status(403).json({ message: 'Not allowed to update this order' });
    return;
  }

  const { signature, photoUrl } = req.body;
  const updated = markDelivered(req.params.orderId, { signature: Boolean(signature), photoUrl: photoUrl || null });
  if (!updated) {
    res.status(404).json({ message: 'Order not found' });
    return;
  }
  res.json(updated);
});

apiRouter.post('/driver/orders/:orderId/failed', authMiddleware, (req, res) => {
  if (req.user.role !== 'driver') {
    res.status(403).json({ message: 'Only driver users can update delivery status' });
    return;
  }

  const order = orderRepo.findById(req.params.orderId);
  if (!order) {
    res.status(404).json({ message: 'Order not found' });
    return;
  }

  if (order.assignedDriverId !== req.user.sub) {
    res.status(403).json({ message: 'Not allowed to update this order' });
    return;
  }

  const updated = markFailedDelivery(req.params.orderId, req.body.reason || 'Unknown reason');
  if (!updated) {
    res.status(404).json({ message: 'Order not found' });
    return;
  }
  res.json(updated);
});

apiRouter.post('/driver/orders/:orderId/claim', authMiddleware, (req, res) => {
  if (req.user.role !== 'driver') {
    res.status(403).json({ message: 'Only driver users can claim orders' });
    return;
  }

  const result = claimOrder(req.params.orderId, req.user.sub);
  if (result.error) {
    res.status(result.code).json({ message: result.error });
    return;
  }

  res.status(200).json(result.order);
});

apiRouter.get('/events', authMiddleware, (_req, res) => {
  const state = store.getState();
  res.json(state.events.slice(-200));
});
