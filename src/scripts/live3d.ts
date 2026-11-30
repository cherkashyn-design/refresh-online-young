/**
 * Starts the live 3D products (`canvas[data-product]`, src/scripts/products3d.ts initProductCards) inside
 * `root` once it nears the viewport: three.js and the models load then, not with the page. Every section
 * shares the same renderer and the same prepared model per kind.
 */
import { precacheModels } from './model-cache';

export function liveProductsNear(root: Element | null, margin = '600px 0px') {
  if (!root) return;
  precacheModels();
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    import('./products3d').then((m) => m.initProductCards(root)).catch(() => {});
  }, { rootMargin: margin });
  io.observe(root);
}
