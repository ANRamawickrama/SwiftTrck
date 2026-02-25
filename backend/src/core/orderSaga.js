import { v4 as uuidv4 } from 'uuid';
import { queueRepo } from './queueRepo.js';
import { orderRepo } from './orderRepo.js';
import { publishOrderEvent } from './statusPublisher.js';

function nowIso() {
  return new Date().toISOString();
}

export function submitOrder(payload) {
  const orderId = uuidv4();
  const order = {
    orderId,
    clientId: payload.clientId,
    assignedDriverId: null,
    deliveryAddress: payload.deliveryAddress,
    packageCount: Number(payload.packageCount || 1),
    priority: payload.priority || 'normal',
    vehicleType: payload.vehicleType || 'van',
    status: 'PENDING',
    createdAt: nowIso(),
    updatedAt: nowIso(),
    steps: {
      cms: { state: 'PENDING' },
      wms: { state: 'PENDING' },
      ros: { state: 'PENDING' },
    },
    tracking: {},
    failures: [],
  };

  orderRepo.create(order);
  publishOrderEvent(orderId, 'PENDING');

  queueRepo.enqueue({
    jobId: uuidv4(),
    orderId,
    step: 'cms',
    status: 'pending',
    attempts: 0,
    createdAt: nowIso(),
  });

  queueRepo.enqueue({
    jobId: uuidv4(),
    orderId,
    step: 'wms',
    status: 'pending',
    attempts: 0,
    createdAt: nowIso(),
  });

  queueRepo.enqueue({
    jobId: uuidv4(),
    orderId,
    step: 'ros',
    status: 'pending',
    attempts: 0,
    createdAt: nowIso(),
  });

  return order;
}

export function markStepSuccess(orderId, step, details) {
  const updated = orderRepo.update(orderId, (current) => ({
    ...current,
    updatedAt: nowIso(),
    steps: {
      ...current.steps,
      [step]: { state: 'DONE', at: nowIso(), details },
    },
    tracking: {
      ...current.tracking,
      ...details,
    },
  }));

  if (!updated) {
    return;
  }

  const allDone = Object.values(updated.steps).every((s) => s.state === 'DONE');

  if (allDone) {
    orderRepo.update(orderId, (current) => ({
      ...current,
      updatedAt: nowIso(),
      integrationReadyAt: nowIso(),
    }));
    publishOrderEvent(orderId, 'INTEGRATION_READY', details);
    return;
  }

  publishOrderEvent(orderId, `STEP_${step.toUpperCase()}_DONE`, details);
}

export function markStepFailure(orderId, step, reason) {
  orderRepo.update(orderId, (current) => ({
    ...current,
    status: 'PARTIAL_FAILURE',
    updatedAt: nowIso(),
    steps: {
      ...current.steps,
      [step]: { state: 'FAILED', at: nowIso(), reason },
    },
    failures: [...current.failures, { step, reason, at: nowIso() }],
  }));

  publishOrderEvent(orderId, `STEP_${step.toUpperCase()}_FAILED`, { reason });
}

export function claimOrder(orderId, driverId) {
  const order = orderRepo.findById(orderId);
  if (!order) {
    return { error: 'Order not found', code: 404 };
  }

  if (order.assignedDriverId && order.assignedDriverId !== driverId) {
    return { error: 'Order already claimed by another driver', code: 409 };
  }

  if (order.assignedDriverId === driverId) {
    return { order, code: 200 };
  }

  const updated = orderRepo.update(orderId, (current) => ({
    ...current,
    assignedDriverId: driverId,
    status: 'APPROVED',
    updatedAt: nowIso(),
    approvedAt: nowIso(),
  }));

  if (updated) {
    publishOrderEvent(orderId, 'APPROVED', { driverId });
  }

  return { order: updated, code: 200 };
}

export function markDelivered(orderId, proof) {
  const updated = orderRepo.update(orderId, (current) => ({
    ...current,
    status: 'DELIVERED',
    updatedAt: nowIso(),
    deliveryProof: proof,
  }));

  if (updated) {
    publishOrderEvent(orderId, 'DELIVERED', proof);
  }

  return updated;
}

export function markFailedDelivery(orderId, reason) {
  const updated = orderRepo.update(orderId, (current) => ({
    ...current,
    status: 'DELIVERY_FAILED',
    updatedAt: nowIso(),
    failedReason: reason,
  }));

  if (updated) {
    publishOrderEvent(orderId, 'DELIVERY_FAILED', { reason });
  }

  return updated;
}
