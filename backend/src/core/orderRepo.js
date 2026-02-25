import { store } from './store.js';

export const orderRepo = {
  create(order) {
    const state = store.getState();
    state.orders.push(order);
    store.saveState(state);
    return order;
  },
  update(orderId, updater) {
    const state = store.getState();
    const index = state.orders.findIndex((item) => item.orderId === orderId);
    if (index < 0) {
      return null;
    }

    const next = updater(state.orders[index]);
    state.orders[index] = next;
    store.saveState(state);
    return next;
  },
  findById(orderId) {
    const state = store.getState();
    return state.orders.find((item) => item.orderId === orderId) || null;
  },
  list() {
    return store.getState().orders;
  },
};
