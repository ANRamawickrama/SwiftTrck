import { store } from './store.js';

export const queueRepo = {
  enqueue(job) {
    const state = store.getState();
    state.queue.push(job);
    store.saveState(state);
    return job;
  },
  updateJob(jobId, updater) {
    const state = store.getState();
    const index = state.queue.findIndex((job) => job.jobId === jobId);
    if (index < 0) {
      return null;
    }

    const next = updater(state.queue[index]);
    state.queue[index] = next;
    store.saveState(state);
    return next;
  },
  listPending(nowIso) {
    const now = new Date(nowIso).getTime();
    return store
      .getState()
      .queue.filter((job) => ['pending', 'retrying'].includes(job.status))
      .filter((job) => !job.nextRunAt || new Date(job.nextRunAt).getTime() <= now)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  },
};
