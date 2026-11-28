/** Adds .is-in to [data-reveal] elements as they enter the viewport (once). Children of [data-reveal-group] get a stagger index. */
export function initReveal() {
  document.querySelectorAll<HTMLElement>('[data-reveal-group]').forEach((g) => {
    g.querySelectorAll<HTMLElement>(':scope [data-reveal]').forEach((el, i) => el.style.setProperty('--i', String(i % 8)));
  });
  const els = document.querySelectorAll<HTMLElement>('[data-reveal]');
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) { els.forEach((e) => e.classList.add('is-in')); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10px 0px', threshold: 0 } /* studio rule: start once ~10px is on screen */);
  els.forEach((e) => io.observe(e));
}

/** Prev/next buttons for a .rail: [data-rail] wraps the rail and its [data-rail-prev]/[data-rail-next]. */
/** Primary buttons: remember where the pointer entered so the hover wave starts there. */
export function initButtonWaves() {
  document.querySelectorAll<HTMLElement>('.btn--primary').forEach((b) => {
    const set = (e: PointerEvent) => { const r = b.getBoundingClientRect(); b.style.setProperty('--bx', `${e.clientX - r.left}px`); b.style.setProperty('--by', `${e.clientY - r.top}px`); };
    b.addEventListener('pointerenter', set);
    b.addEventListener('pointerleave', set);
  });
}

export function initRails() {
  document.querySelectorAll<HTMLElement>('[data-rail]').forEach((root) => {
    const rail = root.querySelector<HTMLElement>('.rail');
    const prev = root.querySelector<HTMLButtonElement>('[data-rail-prev]');
    const next = root.querySelector<HTMLButtonElement>('[data-rail-next]');
    if (!rail) return;
    const step = () => { const c = rail.firstElementChild as HTMLElement | null; return c ? c.getBoundingClientRect().width + 12 : rail.clientWidth; };
    const update = () => {
      if (prev) prev.disabled = rail.scrollLeft < 4;
      if (next) next.disabled = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 4;
      const wrap = rail.parentElement;
      wrap?.classList.toggle('is-start', rail.scrollLeft < 4);
      wrap?.classList.toggle('is-end', rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 4);
    };
    prev?.addEventListener('click', () => rail.scrollBy({ left: -step(), behavior: 'smooth' }));
    next?.addEventListener('click', () => rail.scrollBy({ left: step(), behavior: 'smooth' }));
    rail.addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    update();
  });
}
