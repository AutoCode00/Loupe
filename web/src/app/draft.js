// The unfinished report, kept in this browser until it's published. Photos stay here too.
import { createStore, del, get, set } from 'idb-keyval';

const store = createStore('loupe', 'drafts');

export const fresh = (kind = null) => ({
  v: 1, step: 0, item: { id: null, kind, name: '', year: '' }, photos: [], marks: [], grade: null, looked: false, published: null, cid: null, hash: null,
});
export const read = () => get('draft', store).catch(() => null);

let last = Promise.resolve();
export const save = (d) => {
  last = last.then(() => set('draft', d, store)).catch((e) => console.warn('draft', e));
  return last;
};
export const clear = () => {
  last = last.then(() => del('draft', store)).catch(() => {});
  return last;
};
export const uid = () => crypto.randomUUID().slice(0, 8);
