import { queueRepo } from './queueRepo.js';
import { orderRepo } from './orderRepo.js';
import { markStepFailure, markStepSuccess } from './orderSaga.js';
import { createOrderInCms } from '../integration/cmsSoapClient.js';
import { createRoutePlan } from '../integration/rosRestClient.js';
import { registerPackageInWms } from '../integration/wmsTcpClient.js';
import { config } from '../config.js';

const stepHandlers = {
  cms: createOrderInCms,
  ros: createRoutePlan,
  wms: registerPackageInWms,
};

function backoffMs(attempts) {
  return Math.min(1000 * 2 ** attempts, 30000);
}

async function processJob(job) {
  const order = orderRepo.findById(job.orderId);
  if (!order) {
    queueRepo.updateJob(job.jobId, (existing) => ({ ...existing, status: 'dead', error: 'Order not found' }));
    return;
  }

  queueRepo.updateJob(job.jobId, (existing) => ({ ...existing, status: 'processing' }));

  try {
    const handler = stepHandlers[job.step];
    const details = await handler(order);

    queueRepo.updateJob(job.jobId, (existing) => ({
      ...existing,
      status: 'completed',
      completedAt: new Date().toISOString(),
      result: details,
    }));

    markStepSuccess(order.orderId, job.step, details);
  } catch (error) {
    const attempts = job.attempts + 1;

    if (attempts >= config.maxRetries) {
      queueRepo.updateJob(job.jobId, (existing) => ({
        ...existing,
        status: 'dead',
        attempts,
        error: error.message,
        deadAt: new Date().toISOString(),
      }));
      markStepFailure(order.orderId, job.step, error.message);
      return;
    }

    queueRepo.updateJob(job.jobId, (existing) => ({
      ...existing,
      status: 'retrying',
      attempts,
      error: error.message,
      nextRunAt: new Date(Date.now() + backoffMs(attempts)).toISOString(),
    }));
  }
}

export function startWorker() {
  const timer = setInterval(async () => {
    const pending = queueRepo.listPending(new Date().toISOString());
    const job = pending[0];
    if (!job) {
      return;
    }
    await processJob(job);
  }, config.queuePollMs);

  return () => clearInterval(timer);
}
