// Pull cord: a cord hanging from the top edge of the page that switches to the other version
// of the portfolio. Load it in <head> (no defer) so the arrival cover shows before first paint:
// <script src="cord.js" data-href="friendly.html" data-side="left" data-color="#f5efe3"
//   data-label="Switch to the friendly version" data-tip="Pull me" data-look="nature"></script>
// data-look: "nature" (rope, wooden toggle and a chalky arrow) or "tag" (a bold hanging label).
// Sounds: small synthesised noises (no files) for hover, grab, stretch, release and switch. They
// follow the cat page's "Sound volume" setting (shared localStorage), and are silent at 0.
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

  // ---- sounds ----
  let AC = null,
    out = null,
    nbuf = null;
  const rnd = (a, b) => a + Math.random() * (b - a),
    vol = () => {
      try {
        const v = JSON.parse(localStorage.getItem('ronuv') || '{}').vol;
        return typeof v === 'number' ? v : 0.8;
      } catch (e) {
        return 0.8;
      }
    };
  // the audio context only starts after the visitor has clicked or tapped something
  function audio() {
    const v = vol();
    if (v <= 0) return null;
    if (!AC) {
      try {
        AC = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        return null;
      }
      out = AC.createGain();
      out.connect(AC.destination);
      nbuf = AC.createBuffer(1, AC.sampleRate * 0.5, AC.sampleRate);
      const d = nbuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (AC.state === 'suspended') AC.resume();
    out.gain.value = 0.5 * v; // kept quiet: these are UI noises, not music
    // before any click or tap the browser keeps audio paused: skip rather than queue up
    const ua = navigator.userActivation;
    return AC.state === 'running' || (ua && ua.hasBeenActive) ? AC : null;
  }
  // a burst of filtered noise: clicks, knocks, rattles and whooshes
  function noise(t, dur, freq, q, gain, type, freq2) {
    const s = AC.createBufferSource(),
      f = AC.createBiquadFilter(),
      g = AC.createGain();
    s.buffer = nbuf;
    s.playbackRate.value = rnd(0.8, 1.2);
    f.type = type || 'bandpass';
    f.frequency.setValueAtTime(freq, t);
    if (freq2) f.frequency.exponentialRampToValueAtTime(freq2, t + dur);
    f.Q.value = q;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + Math.min(0.004, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, rnd(0, 0.3));
    s.stop(t + dur + 0.02);
  }
  // a short pitched tone that decays: the hollow "tok" of wood, or a springy wobble
  function tone(t, dur, freq, gain, type, freq2) {
    const o = AC.createOscillator(),
      g = AC.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (freq2) o.frequency.exponentialRampToValueAtTime(freq2, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  const pitch = cfg.look === 'tag' ? 1.35 : 1; // the label sounds a little lighter than wood
  const SFX = {
    // pointer drifts over the cord: the toggle sways and taps the rope
    hover() {
      const t = AC.currentTime;
      noise(t, 0.05, rnd(2200, 3200) * pitch, 6, 0.12);
      if (Math.random() < 0.5) noise(t + rnd(0.06, 0.1), 0.04, rnd(2600, 3600) * pitch, 6, 0.07);
    },
    // grabbing the toggle: a soft wooden knock
    grab() {
      const t = AC.currentTime;
      tone(t, 0.09, rnd(300, 360) * pitch, 0.35, 'triangle', rnd(220, 260) * pitch);
      noise(t, 0.03, 1800 * pitch, 2, 0.25);
    },
    // stretching: little rope creaks that rise as the cord gets tighter (k from 0 to 1)
    creak(k) {
      const t = AC.currentTime,
        f = (140 + 260 * k) * rnd(0.92, 1.08) * pitch;
      tone(t, rnd(0.05, 0.09), f, 0.05 + 0.05 * k, 'sawtooth', f * rnd(1.05, 1.2));
      noise(t, 0.05, f * 4, 8, 0.05 + 0.05 * k);
    },
    // crossing the switch point: a click as it catches, a lower one when it lets go again
    ready(on) {
      const t = AC.currentTime;
      noise(t, 0.025, (on ? 3800 : 2600) * rnd(0.95, 1.05), 4, 0.3);
      tone(t, 0.04, (on ? 1250 : 900) * rnd(0.97, 1.03), 0.12, 'square');
    },
    // let go past the switch point: a chunky click-clack, then a whoosh as the page sweeps over
    snap() {
      const t = AC.currentTime;
      noise(t, 0.03, rnd(3000, 3600), 3, 0.45);
      tone(t, 0.06, rnd(180, 210), 0.3, 'triangle');
      noise(t + rnd(0.07, 0.09), 0.035, rnd(2000, 2400), 3, 0.35);
      noise(t + 0.08, 0.45, 400, 0.7, 0.18, 'bandpass', 2600);
    },
    // let go too early: the cord springs back and the toggle rattles against the rope
    spring(k) {
      const t = AC.currentTime,
        n = 2 + Math.round(3 * k + Math.random());
      tone(t, 0.22, rnd(160, 190) * pitch, 0.18, 'sine', rnd(320, 380) * pitch);
      for (let i = 0; i < n; i++)
        noise(t + 0.06 + i * rnd(0.045, 0.07), 0.04, rnd(1600, 2600) * pitch, 5, 0.22 / (i + 1));
    },
  };
  function sfx(name, arg) {
    try {
      if (audio()) SFX[name](arg);
    } catch (e) {}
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
      busy = false,
      lastCreak = 0, // pull length at the last creak
      lastCreakT = 0;
    const set = (v, quiet) => {
      const was = pull >= GO;
      pull = v;
      a.style.setProperty('--pull', v + 'px');
      a.classList.toggle('cord-ready', v >= GO);
      if (!quiet && was !== v >= GO) sfx('ready', v >= GO);
    };
    const spring = () => {
      sfx('spring', pull / GO);
      a.classList.add('cord-spring');
      set(0, true);
      setTimeout(() => a.classList.remove('cord-spring'), 600);
    };

    function go() {
      if (busy) return;
      busy = true;
      sfx('snap');
      a.classList.add('cord-gone', 'cord-used');
      const dest = { side: cfg.side, color: cfg.color };
      try {
        sessionStorage.setItem(KEY, JSON.stringify(dest));
      } catch (e) {}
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
      lastCreak = 0;
      sfx('grab');
      e.preventDefault();
    });
    a.addEventListener('pointermove', (e) => {
      if (y0 === null) return;
      const d = Math.max(0, e.clientY - y0);
      if (d > 4) moved = true;
      // stretchy: easy at first, stiffer towards the end
      set(MAX * (1 - Math.exp(-d / MAX)));
      // creak every few pixels of stretch, but not too often
      const now = performance.now();
      if (Math.abs(pull - lastCreak) > rnd(14, 22) && now - lastCreakT > 70) {
        lastCreak = pull;
        lastCreakT = now;
        sfx('creak', pull / MAX);
      }
    });
    // a little tap when the mouse brushes past (not on touch, where hover comes with the tap)
    let lastHover = 0;
    a.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || y0 !== null || busy) return;
      const now = performance.now();
      if (now - lastHover < 600) return;
      lastHover = now;
      sfx('hover');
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
      sfx('creak', 0.6);
      a.classList.add('cord-spring');
      set(GO + 10, true);
      setTimeout(go, 260);
    });
    a.addEventListener('dragstart', (e) => e.preventDefault());

    // arriving: the cover continues its sweep and slides off the far side
    if (arriving) {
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
      set(0, true);
      document.querySelectorAll('.cord-wipe').forEach((w) => w.remove());
      root.classList.remove('cord-in');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
