import { MongoClient } from 'mongodb';
import { config } from '../config.js';

const initialState = {
  orders: [],
  queue: [],
  events: [],
};

let currentState = structuredClone(initialState);
let stateCollection;
let mongoClient;
let persistChain = Promise.resolve();

function normalizeState(stateLike) {
  return {
    orders: Array.isArray(stateLike?.orders) ? stateLike.orders : [],
    queue: Array.isArray(stateLike?.queue) ? stateLike.queue : [],
    events: Array.isArray(stateLike?.events) ? stateLike.events : [],
  };
}

function cloneState(stateLike) {
  return JSON.parse(JSON.stringify(stateLike));
}

function persistSnapshot() {
  if (!stateCollection) {
    return;
  }

  const snapshot = cloneState(currentState);
  persistChain = persistChain
    .then(() =>
      stateCollection.updateOne(
        { _id: 'swiftlogistics-state' },
        {
          $set: {
            ...snapshot,
            updatedAt: new Date().toISOString(),
          },
        },
        { upsert: true }
      )
    )
    .catch((error) => {
      console.error('MongoDB persist failed:', error.message);
    });
}

export const store = {
  async init() {
    mongoClient = new MongoClient(config.mongoUri);
    await mongoClient.connect();

    const db = mongoClient.db(config.mongoDbName);
    stateCollection = db.collection('state_snapshots');

    const stored = await stateCollection.findOne({ _id: 'swiftlogistics-state' });
    if (stored) {
      currentState = normalizeState(stored);
      return;
    }

    currentState = structuredClone(initialState);
    await stateCollection.updateOne(
      { _id: 'swiftlogistics-state' },
      {
        $set: {
          ...currentState,
          updatedAt: new Date().toISOString(),
        },
      },
      { upsert: true }
    );
  },
  getState() {
    return cloneState(currentState);
  },
  saveState(nextState) {
    currentState = normalizeState(nextState);
    persistSnapshot();
  },
  appendEvent(event) {
    currentState.events.push(event);
    if (currentState.events.length > 5000) {
      currentState.events = currentState.events.slice(currentState.events.length - 5000);
    }
    persistSnapshot();
  },
  async close() {
    await persistChain;
    if (mongoClient) {
      await mongoClient.close();
    }
  },
};
