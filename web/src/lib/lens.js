import gsap from 'gsap';
import { asset } from './route.js';
import { make, html } from './dom.js';

/**
 * A loupe over `host`. `view` is a copy of what's under it (an <img> or a cloned node) at the host's size.
 * Positions are pixels inside the host; only transforms move.
 */
export class Lens {
  constructor(host, view, { r = 110, zoom = 2.4, ring = true, onMove } = {}) {
    Object.assign(this, { host, r, zoom, onMove, x: 0, y: 0, s: 1 });
    this.el = make(html`<div class="lens" aria-hidden="true"><div class="lens-glass"><div class="lens-view"></div></div>${ring && html`<img class="lens-ring" src="${asset('img/loupe.webp')}" alt="">`}</div>`);
    this.el.style.setProperty('--lr', `${r}px`);
    this.view = this.el.querySelector('.lens-view');
    this.view.append(view);
    host.append(this.el);
    this.watch = new ResizeObserver(() => this.fit());
    this.watch.observe(host);
    this.fit();
  }
  fit() {
    this.w = this.host.clientWidth; this.h = this.host.clientHeight;
    this.view.style.width = `${this.w}px`; this.view.style.height = `${this.h}px`;
    this.draw();
  }
  size(r) { this.r = r; this.el.style.setProperty('--lr', `${r}px`); this.draw(); }
  draw() {
    this.el.style.transform = `translate3d(${this.x}px,${this.y}px,0) scale(${this.s})`;
    this.view.style.transform = `translate3d(${this.r - this.x * this.zoom}px,${this.r - this.y * this.zoom}px,0) scale(${this.zoom})`;
    this.onMove?.(this.x, this.y);
  }
  at(x, y) { gsap.killTweensOf(this); this.x = x; this.y = y; this.draw(); }
  to(x, y, duration = 0.5, ease = 'power3.out') { return gsap.to(this, { x, y, s: 1, duration, ease, overwrite: true, onUpdate: () => this.draw() }); }
  show() { gsap.to(this.el, { opacity: 1, duration: 0.2, overwrite: 'auto' }); }
  hide() { gsap.to(this.el, { opacity: 0, duration: 0.2, overwrite: 'auto' }); }
  kill() { gsap.killTweensOf(this); this.watch.disconnect(); this.el.remove(); }
}
