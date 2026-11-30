/**
 * Gradients look (src/styles/gradients.css): gives every gradient card its own pace for the idle drift, and on
 * mouse devices makes the hovered card answer the pointer — its washes lean after it (--g-mx/--g-my, eased by CSS
 * transitions on the registered properties) and a soft light follows it (--g-px/--g-py, --g-lit).
 */
const SEL = '.pep__cell, .prod__text, .prd, .promo__row, .rev, .ftr__cta';

export function initGradients() {
  const cards = [...document.querySelectorAll<HTMLElement>(SEL)];
  // different lengths and phases, so the cards never drift in step
  cards.forEach((el) => {
    el.style.animationDuration = `${(16 + Math.random() * 12).toFixed(1)}s`;
    el.style.animationDelay = `${(-Math.random() * 24).toFixed(1)}s`;
  });
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let active: HTMLElement | null = null, last: PointerEvent | null = null, raf = 0;
  const rest = (el: HTMLElement) => { el.style.setProperty('--g-lit', '0'); el.style.setProperty('--g-mx', '0%'); el.style.setProperty('--g-my', '0%'); };
  const frame = () => {
    raf = 0;
    if (!last) return;
    const hit = (last.target instanceof Element ? last.target.closest<HTMLElement>(SEL) : null);
    if (active && active !== hit) rest(active);
    active = hit;
    if (!hit) return;
    const r = hit.getBoundingClientRect();
    const x = (last.clientX - r.left) / r.width, y = (last.clientY - r.top) / r.height;
    hit.style.setProperty('--g-px', `${(x * 100).toFixed(1)}%`);
    hit.style.setProperty('--g-py', `${(y * 100).toFixed(1)}%`);
    hit.style.setProperty('--g-mx', `${((x - 0.5) * 30).toFixed(1)}%`);
    hit.style.setProperty('--g-my', `${((y - 0.5) * 30).toFixed(1)}%`);
    hit.style.setProperty('--g-lit', '1');
  };
  addEventListener('pointermove', (e) => { last = e; if (!raf) raf = requestAnimationFrame(frame); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { if (active) rest(active); active = null; });
}
