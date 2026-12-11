// Pull cord: a cord hanging from the top edge of the page that switches to the other version
// of the portfolio. Load it in <head> (no defer) so the arrival cover shows before first paint:
// <script src="cord.js" data-href="friendly.html" data-side="left" data-color="#f5efe3"
//   data-label="Switch to the friendly version" data-tip="Pull me" data-look="nature"></script>
// data-look: "nature" (rope, wooden toggle and a chalky arrow) or "tag" (a bold hanging label).
(() => {
  const me = document.currentScript,
    cfg = {
      href: me.dataset.href,
      side: me.dataset.side === 'right' ? 'right' : 'left',
      color: me.dataset.color || '#222',
      label: me.dataset.label || 'Switch version',
      tip: me.dataset.tip || 'Pull me',
      look: me.dataset.look === 'tag' ? 'tag' : 'nature', // how the cord looks on this page
    },
    root = document.documentElement,
    calm = matchMedia('(prefers-reduced-motion: reduce)'),
    KEY = 'cordIn';
  let arriving = null;
  try {
    arriving = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    sessionStorage.removeItem(KEY);
  } catch (e) {}
  // cover the page straight away, in the colour the previous page swept in with
  if (arriving) {
    root.classList.add('cord-in');
    root.style.setProperty('--cord-cover', arriving.color);
  }

  function build() {
    const a = document.createElement('a');
    a.className = 'cord cord-' + cfg.side + ' cord-look-' + cfg.look;
    a.href = cfg.href;
    a.setAttribute('aria-label', cfg.label);
    a.innerHTML =
      '<span class="cord-line" aria-hidden="true"></span>' +
      (cfg.look === 'tag'
        ? '<span class="cord-bead cord-tag" aria-hidden="true"><b>pull</b><i>↓</i></span>'
        : '<span class="cord-bead" aria-hidden="true"></span>' +
          '<span class="cord-sign" aria-hidden="true"><svg viewBox="0 0 90 64">' +
          '<path d="M86 10C62 2 30 6 14 40" /><path d="M6 30l8 12 12-7" /></svg>' +
          '<b>pull</b></span>');
    // the playful page has its own cloud tooltips that read data-tip; elsewhere we show our own
    if (document.getElementById('tip')) a.dataset.tip = cfg.tip;
    else if (cfg.look !== 'tag') {
      const h = document.createElement('span');
      h.className = 'cord-hint';
      h.setAttribute('aria-hidden', 'true');
      h.textContent = cfg.tip;
      a.appendChild(h);
    }
    document.body.appendChild(a);

    const MAX = 150, // how far the cord stretches
      GO = 75; // pull past this and let go to switch
    let y0 = null,
      pull = 0,
      moved = false,
      busy = false;
    const set = (v) => {
      pull = v;
      a.style.setProperty('--pull', v + 'px');
      a.classList.toggle('cord-ready', v >= GO);
    };
    const spring = () => {
      a.classList.add('cord-spring');
      set(0);
      setTimeout(() => a.classList.remove('cord-spring'), 600);
    };

    function go() {
      if (busy) return;
      busy = true;
      a.classList.add('cord-gone', 'cord-used');
      const dest = { side: cfg.side, color: cfg.color };
      try {
        sessionStorage.setItem(KEY, JSON.stringify(dest));
      } catch (e) {}
      if (calm.matches) {
        location.href = cfg.href;
        return;
      }
      const w = document.createElement('div');
      w.className = 'cord-wipe cord-wipe-' + cfg.side;
      w.style.background = cfg.color;
      document.body.appendChild(w);
      void w.offsetWidth;
      w.classList.add('cord-wipe-on');
      setTimeout(() => (location.href = cfg.href), 560);
    }

    a.addEventListener('pointerdown', (e) => {
      if (busy || e.button > 0) return;
      y0 = e.clientY;
      moved = false;
      a.setPointerCapture(e.pointerId);
      a.classList.add('cord-held', 'cord-used');
      e.preventDefault();
    });
    a.addEventListener('pointermove', (e) => {
      if (y0 === null) return;
      const d = Math.max(0, e.clientY - y0);
      if (d > 4) moved = true;
      // stretchy: easy at first, stiffer towards the end
      set(MAX * (1 - Math.exp(-d / MAX)));
    });
    const release = () => {
      if (y0 === null) return;
      y0 = null;
      a.classList.remove('cord-held');
      if (pull >= GO) go();
      else if (moved) spring();
    };
    a.addEventListener('pointerup', release);
    a.addEventListener('pointercancel', () => {
      moved = true;
      release();
    });
    // a plain click, tap or Enter: give the cord a little tug, then switch
    a.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation(); // keep page-wide click handlers (like the weather toggle) out of it
      if (moved || busy) {
        moved = false;
        return;
      }
      if (calm.matches) return go();
      a.classList.add('cord-spring');
      set(GO + 10);
      setTimeout(go, 260);
    });
    a.addEventListener('dragstart', (e) => e.preventDefault());

    // arriving: the cover continues its sweep and slides off the far side
    if (arriving && !calm.matches) {
      const w = document.createElement('div');
      w.className = 'cord-wipe cord-wipe-' + arriving.side + ' cord-wipe-on';
      w.style.background = arriving.color;
      document.body.appendChild(w);
      root.classList.remove('cord-in');
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          w.classList.add('cord-wipe-off');
          setTimeout(() => w.remove(), 700);
        }),
      );
    } else root.classList.remove('cord-in');

    // coming back with the browser's back button restores the page as it was: undo the sweep
    addEventListener('pageshow', (e) => {
      if (!e.persisted) return;
      busy = false;
      a.classList.remove('cord-gone', 'cord-ready');
      set(0);
      document.querySelectorAll('.cord-wipe').forEach((w) => w.remove());
      root.classList.remove('cord-in');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
