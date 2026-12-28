// The loupe character (public/loupe.riv, built by art/rive.mjs). Falls back to a drawing if Rive can't start.
import { asset } from './route.js';
import { html, make, still } from './dom.js';
export const MOODS = ['idle', 'looking', 'found', 'unsure', 'done', 'sorry'];

export function mascot(size = 112) {
  const el = make(html`<div class="mascot" style="width:${size}px;height:${size}px" aria-hidden="true"><img src="${asset('mascot.svg')}" alt="" width="${size}" height="${size}"></div>`);
  let mood = 'idle', input, player, dead = false;
  if (!still()) (async () => {
    try {
      const [{ default: R }, { default: wasm }] = await Promise.all([import('@rive-app/canvas-lite'), import('@rive-app/canvas-lite/rive.wasm?url')]);
      if (dead) return;
      R.RuntimeLoader.setWasmUrl(wasm);
      R.Rive.suppressDeprecationWarnings = ['state-machine-inputs'];
      const dpr = Math.min(3, devicePixelRatio || 1);
      const canvas = Object.assign(document.createElement('canvas'), { width: size * dpr, height: size * dpr });
      canvas.style.cssText = `width:${size}px;height:${size}px`;
      player = new R.Rive({
        src: asset('loupe.riv'), canvas, autoplay: true, stateMachine: 'Loupe',
        onLoad() {
          if (dead) return player.cleanup();
          input = player.stateMachineInputs('Loupe').find((i) => i.name === 'mood');
          input.value = MOODS.indexOf(mood);
          el.replaceChildren(canvas);
        },
      });
    } catch (e) { console.warn('mascot', e); }
  })();
  el.mood = (m) => { mood = m; el.dataset.mood = m; if (input) input.value = MOODS.indexOf(m); };
  el.kill = () => { dead = true; player?.cleanup(); };
  return el;
}
