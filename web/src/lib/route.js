// Paths normally; #/paths when built with VITE_HASH=1 for hosts that can't serve a single-page site.
const HASH = import.meta.env.VITE_HASH === '1';
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
export const href = (path) => (HASH ? `#${path}` : BASE + path);
export const asset = (path) => import.meta.env.BASE_URL + path;
export const fullUrl = (path) => new URL(href(path), location.href).href;
export function where() {
  const p = HASH ? location.hash.slice(1) || '/' : location.pathname.slice(BASE.length) || '/';
  const [front, part] = p.split('#'), [path, query] = front.split('?');
  return { path: path.replace(/\/(index\.html)?$/, '') || '/', query: new URLSearchParams(HASH ? query : location.search), hash: HASH ? (part ? `#${part}` : '') : location.hash };
}
let go = () => {};
export function onRoute(fn) {
  go = fn;
  addEventListener(HASH ? 'hashchange' : 'popstate', () => fn());
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-go]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    navigate(a.dataset.go);
  });
}
export function navigate(path) {
  if (HASH) { if (location.hash === `#${path}`) go(); else location.hash = path; return; }
  if (BASE + path !== location.pathname + location.search + location.hash) history.pushState(null, '', BASE + path);
  go();
}
