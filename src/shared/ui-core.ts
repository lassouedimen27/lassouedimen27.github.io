// Hooks: .site-header, #site-nav, and the reveal selectors below.
// Small interface behaviours:
//   1. header: "scrolled" state + a thin reading-progress line
//   2. scrollspy: marks the home-page section in view (About / Path / Contact) in the menu
//   3. reveal: sections ease in as they enter the screen
// Everything is progressive: without JavaScript (or with "reduce motion") the page is simply static and fully visible.
//
// initUi() can be called again after the page content has been replaced (the academic site re-renders
// itself when newer content is published): call the function it returns first, to detach the old listeners.

const REVEAL = [
  '.tl-item',
  '.skill-card',
  '.language',
  '.card',
  '.item',
  '.quote-card',
  '.invite',
  '.detail-text',
  '.detail-shots',
  '[data-reveal]', // any other site can opt in with this attribute
].join(',');

export function initUi(options: { reveal?: boolean } = {}): () => void {
  const root = document.documentElement;
  const header = document.querySelector<HTMLElement>('.site-header');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── Menu links that point to a section of the page we are on ──
  const spy = Array.from(document.querySelectorAll<HTMLAnchorElement>('#site-nav a'))
    .map((a) => {
      const u = new URL(a.href, location.href);
      const el = u.hash ? document.getElementById(decodeURIComponent(u.hash.slice(1))) : null;
      return { a, el, samePage: u.pathname === location.pathname };
    })
    .filter((x): x is { a: HTMLAnchorElement; el: HTMLElement; samePage: boolean } => !!x.el && x.samePage);

  let frame = 0;
  function update() {
    frame = 0;
    const y = window.scrollY;
    const max = root.scrollHeight - window.innerHeight;

    header?.classList.toggle('is-scrolled', y > 8);
    header?.style.setProperty('--progress', max > 0 ? String(Math.min(1, Math.max(0, y / max))) : '0');

    if (spy.length) {
      const line = (header?.offsetHeight ?? 64) + window.innerHeight * 0.25;
      const atEnd = max > 0 && y >= max - 4;
      let current: (typeof spy)[number] | undefined;
      // Nothing is "current" at the very top (the hero comes before every menu section).
      if (y > 8) for (const s of spy) if (s.el.getBoundingClientRect().top <= line) current = s;
      if (atEnd) current = spy[spy.length - 1];
      for (const s of spy) {
        if (s === current) s.a.setAttribute('aria-current', 'location');
        else s.a.removeAttribute('aria-current');
      }
    }
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  update();

  // ── Reveal on scroll ──
  let io: IntersectionObserver | undefined;
  if (options.reveal !== false && !reduceMotion && 'IntersectionObserver' in window) {
    const found = new Set(Array.from(document.querySelectorAll<HTMLElement>(REVEAL)));

    // Never reveal something that sits inside another revealed block, nor anything already on screen.
    const targets = Array.from(found).filter((el) => {
      for (let p = el.parentElement; p; p = p.parentElement) if (found.has(p)) return false;
      return el.getBoundingClientRect().top > window.innerHeight * 0.92;
    });

    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          observer.unobserve(el);
          el.classList.add('is-in');
          // Once shown, hand the element back to its own hover transitions.
          setTimeout(() => el.classList.remove('reveal', 'is-in'), 1000);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.06 },
    );
    io = observer;

    targets.forEach((el) => {
      // Items that enter together (a grid row, a list) are staggered a little.
      const siblings = el.parentElement ? Array.from(el.parentElement.children).filter((c) => c.matches(REVEAL)) : [];
      const i = Math.max(0, siblings.indexOf(el));
      el.style.setProperty('--d', `${Math.min(i, 4) * 70}ms`);
      el.classList.add('reveal');
      observer.observe(el);
    });
  }

  return () => {
    removeEventListener('scroll', schedule);
    removeEventListener('resize', schedule);
    if (frame) cancelAnimationFrame(frame);
    io?.disconnect();
  };
}
