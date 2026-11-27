// Studio rule (user, 2026-11-18): every FAQ opens and closes smoothly, and clicking the answer text closes it too.
// Markup: <details class="qa"><summary>Question…</summary><div class="qa__a">Answer…</div></details>
// CSS: .qa__a{overflow:hidden;cursor:pointer}  (keep the open/closed icon rotating with a transition on [open] / .is-closing)
// Usage: import { initFaq } from './faq-accordion'; initFaq();   (selectors are parameters)
export function initFaq(itemSel = '.qa', bodySel = '.qa__a') {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = 'cubic-bezier(0.22, 1, 0.36, 1)';
  document.querySelectorAll<HTMLDetailsElement>(itemSel).forEach((d) => {
    const sum = d.querySelector('summary');
    const body = d.querySelector<HTMLElement>(bodySel);
    if (!sum || !body) return;
    let anim: Animation | null = null;
    const closing = () => d.classList.contains('is-closing');
    const open = () => {
      anim?.cancel();
      d.classList.remove('is-closing');
      d.open = true;
      if (reduce) return;
      anim = body.animate(
        [{ height: '0px', opacity: 0, transform: 'translateY(-6px)' }, { height: body.scrollHeight + 'px', opacity: 1, transform: 'none' }],
        { duration: 420, easing: ease },
      );
      anim.onfinish = () => { anim = null; };
    };
    const close = () => {
      if (reduce) { d.open = false; return; }
      anim?.cancel();
      d.classList.add('is-closing');
      anim = body.animate([{ height: body.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 320, easing: ease });
      anim.onfinish = () => { d.open = false; d.classList.remove('is-closing'); anim = null; };
    };
    sum.addEventListener('click', (e) => { e.preventDefault(); d.open && !closing() ? close() : open(); });
    // the answer text closes it too, but not when the user selects text or clicks a link/button inside
    body.addEventListener('click', (e) => {
      if ((e.target as Element).closest('a,button,input,select,textarea')) return;
      if (String(getSelection() ?? '').length) return;
      if (d.open && !closing()) close();
    });
  });
}
