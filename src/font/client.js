// The page's side of the workers: call a job, get a promise.
import { tier } from '../ui/settings.js';

const size = tier.lite ? 1 : Math.min(3, Math.max(1, (navigator.hardwareConcurrency ?? 2) >> 1));
const pool = [];
const waiting = new Map();
let nextId = 0;

function spawn() {
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  const slot = { worker, busy: 0 };
  worker.onmessage = ({ data }) => settle(slot, data.id, data);
  worker.onerror = () => {
    // The worker itself died. Fail its jobs and start fresh next time.
    pool.splice(pool.indexOf(slot), 1);
    for (const [id, job] of waiting) if (job.slot === slot) settle(slot, id, { error: 'The converter stopped. Please try again.' });
  };
  pool.push(slot);
  return slot;
}

function settle(slot, id, { result, error }) {
  const job = waiting.get(id);
  if (!job) return;
  waiting.delete(id);
  slot.busy--;
  if (error) job.reject(new Error(error));
  else job.resolve(result);
}

export function run(job, payload) {
  const idle = pool.find((slot) => !slot.busy);
  const slot = idle ?? (pool.length < size ? spawn() : pool.reduce((a, b) => (b.busy < a.busy ? b : a)));
  slot.busy++;
  return new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject, slot });
    slot.worker.postMessage({ id, job, payload });
  });
}
