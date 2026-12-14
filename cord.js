// Pull cord: a cord hanging from the top edge of the page that switches to the other version
// of the portfolio. Load it in <head> (no defer) so the arrival cover shows before first paint:
// <script src="cord.js" data-href="friendly.html" data-side="left" data-color="#f5efe3"
//   data-label="Switch to the friendly version" data-tip="Pull me" data-look="nature"></script>
// data-look: "nature" (rope, wooden toggle and a chalky arrow) or "tag" (a bold hanging label).
// data-color-day (optional): the colour to use instead of data-color when the cat page will open
// in daytime, so the blind matches the sky it rolls up to.
// Switching pages: a roller blind drops over the page with the pixel cat on its rail (in one of
// seven poses, picked at random), and on the next page its slats tilt open and it rolls back up.
// Sounds: small synthesised noises (no files) for hover, grab, stretch, release and switch. They
// follow the cat page's "Sound volume" setting (shared localStorage), and are silent at 0.
(() => {
  const me = document.currentScript;
  // will the cat page open at night? If day/night was switched by hand during this visit, the
  // cat page remembers that (script.js, 'ronuvScene'); otherwise the same rule as script.js:
  // its "Night mode in the evening" setting (on unless turned off), from 19:00 until 06:00
  const catNight = () => {
    let auto = true;
    try {
      const sc = JSON.parse(sessionStorage.getItem('ronuvScene') || 'null');
      if (sc && typeof sc.night === 'boolean') return sc.night;
      auto = JSON.parse(localStorage.getItem('ronuv') || '{}').autotime !== false;
    } catch (e) {}
    const h = new Date().getHours();
    return auto && (h >= 19 || h < 6);
  };
  const cfg = {
      href: me.dataset.href,
      side: me.dataset.side === 'right' ? 'right' : 'left',
      // checked at the moment of pulling, so the colour stays right if the evening comes meanwhile
      get color() {
        return (
          (me.dataset.colorDay && !catNight() ? me.dataset.colorDay : me.dataset.color) || '#222'
        );
      },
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
    // the blind coming down (times match the drop in cord.css): the cord zips through the
    // lock, the slats rattle as they unstack, the bottom rail lands with a thunk and bounces,
    // and the slats settle
    blindDown() {
      const t = AC.currentTime,
        land = 0.385;
      // cord zipping through the ratchet: clicks that speed up as the blind falls
      for (let i = 0, at = 0; at < land - 0.02; i++) {
        noise(t + at, 0.012, rnd(3200, 4200), 9, 0.1 + 0.08 * (at / land));
        at += Math.max(0.014, 0.045 - i * 0.003);
      }
      // a soft rush of air and cord
      noise(t, land, 700, 0.8, 0.07, 'bandpass', 2600);
      // slats unstacking: loose, uneven little clacks
      for (let i = 0; i < 12; i++)
        noise(t + rnd(0.04, land), 0.018, rnd(1600, 3000), 5, rnd(0.06, 0.14));
      // the rail lands
      tone(t + land, 0.16, rnd(140, 160), 0.3, 'triangle', 85);
      noise(t + land, 0.08, 500, 1, 0.3, 'lowpass');
      // every slat knocks into the one below, then a small bounce and a last settle
      for (let i = 0; i < 9; i++)
        noise(
          t + land + 0.01 + i * rnd(0.012, 0.02),
          0.02,
          rnd(1800, 3200),
          5,
          0.22 / (1 + i * 0.4),
        );
      tone(t + 0.545, 0.08, rnd(170, 190), 0.1, 'triangle', 120);
      for (let i = 0; i < 4; i++) noise(t + 0.55 + i * 0.018, 0.015, rnd(2200, 3200), 5, 0.06);
    },
    // the blind going up (times match blind-open and blind-roll): the slats tilt open with a
    // quick ripple, then the cord ratchets as the blind is drawn up, slats clattering together
    blindUp() {
      const t = AC.currentTime;
      for (let i = 0; i < 10; i++) noise(t + i * 0.022, 0.015, 2400 + i * 60, 7, 0.1);
      noise(t, 0.3, 1500, 1.5, 0.04, 'bandpass', 3000);
      const t2 = t + 0.38;
      for (let i = 0, at = 0; at < 0.75; i++) {
        noise(t2 + at, 0.012, rnd(3000, 4000) + i * 25, 9, 0.12);
        at += 0.022 + i * 0.0025; // slowing down as it reaches the top
      }
      for (let i = 0; i < 14; i++)
        noise(t2 + rnd(0, 0.75), 0.02, rnd(1700, 3000), 5, rnd(0.05, 0.12));
      noise(t2, 0.75, 2400, 0.8, 0.05, 'bandpass', 900);
      noise(t2 + 0.8, 0.03, 2600, 4, 0.2); // the rail tucks in at the top
      tone(t2 + 0.8, 0.06, 420, 0.08, 'triangle', 300);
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
  // on a page that was just opened the browser may hold audio until it has woken up (or until
  // the visitor clicks): try to wake it, play if it does, and stay silent otherwise
  function sfxArrive(name) {
    try {
      if (vol() <= 0) return;
      if (!AC) audio();
      if (!AC) return;
      if (AC.state === 'running') return SFX[name]();
      const p = AC.resume();
      const t0 = performance.now();
      if (p)
        p.then(() => {
          if (AC.state === 'running' && performance.now() - t0 < 300) SFX[name]();
        }).catch(() => {});
    } catch (e) {}
  }

  // the roller blind used when switching pages: slats in the page's colour, a bottom rail with a
  // little pull ring on the cord's side, and the pixel cat on the rail in one of a few poses,
  // picked at random each time (the next page keeps the same pose for the roll up).
  // H is the cat's head and body from the friendly page's sprite, T its tail.
  const H =
      '<path fill="#2b1d14" d="M2 0h2v1h-2zM13 0h2v1h-2zM2 1h1v1h-1zM4 1h1v1h-1zM12 1h1v1h-1zM14 1h1v1h-1zM2 2h1v1h-1zM5 2h1v1h-1zM11 2h1v1h-1zM14 2h1v1h-1zM1 3h1v1h-1zM6 3h5v1h-5zM15 3h1v1h-1zM1 4h1v1h-1zM15 4h1v1h-1zM0 5h1v1h-1zM16 5h1v1h-1zM0 6h1v1h-1zM4 6h1v1h-1zM12 6h1v1h-1zM16 6h1v1h-1zM0 7h1v1h-1zM3 7h1v1h-1zM5 7h1v1h-1zM11 7h1v1h-1zM13 7h1v1h-1zM16 7h1v1h-1zM0 8h1v1h-1zM16 8h1v1h-1zM1 9h1v1h-1zM8 9h1v1h-1zM15 9h1v1h-1zM2 10h1v1h-1zM7 10h1v1h-1zM9 10h1v1h-1zM14 10h1v1h-1zM3 11h2v1h-2zM12 11h2v1h-2zM3 12h1v1h-1zM13 12h1v1h-1zM2 13h1v1h-1zM14 13h1v1h-1zM2 14h1v1h-1zM14 14h1v1h-1zM2 15h1v1h-1zM14 15h1v1h-1zM1 16h1v1h-1zM15 16h1v1h-1zM1 17h1v1h-1zM15 17h1v1h-1zM1 18h1v1h-1zM15 18h1v1h-1zM1 19h1v1h-1zM4 19h1v1h-1zM12 19h1v1h-1zM15 19h2v1h-2zM19 19h1v1h-1zM1 20h1v1h-1zM4 20h1v1h-1zM12 20h1v1h-1zM15 20h1v1h-1zM18 20h1v1h-1zM2 21h16v1h-16z"/><path fill="#c4a07c" d="M3 1h1v1h-1zM13 1h1v1h-1zM3 2h1v1h-1zM13 2h1v1h-1zM1 8h1v1h-1zM7 8h1v1h-1zM9 8h1v1h-1zM15 8h1v1h-1zM2 9h5v1h-5zM10 9h5v1h-5zM3 10h3v1h-3zM11 10h3v1h-3zM7 18h1v1h-1zM9 18h1v1h-1zM7 19h1v1h-1zM9 19h1v1h-1z"/><path fill="#8f6b4b" d="M4 2h1v1h-1zM12 2h1v1h-1zM2 3h4v1h-4zM11 3h4v1h-4zM2 4h4v1h-4zM7 4h1v1h-1zM9 4h1v1h-1zM11 4h4v1h-4zM1 5h5v1h-5zM7 5h1v1h-1zM9 5h1v1h-1zM11 5h5v1h-5zM1 6h3v1h-3zM5 6h7v1h-7zM13 6h3v1h-3zM1 7h2v1h-2zM4 7h1v1h-1zM6 7h5v1h-5zM12 7h1v1h-1zM14 7h2v1h-2zM2 8h5v1h-5zM10 8h5v1h-5zM4 12h2v1h-2zM11 12h2v1h-2zM3 13h1v1h-1zM5 13h1v1h-1zM11 13h1v1h-1zM13 13h1v1h-1zM3 14h2v1h-2zM6 14h1v1h-1zM10 14h1v1h-1zM12 14h2v1h-2zM4 15h3v1h-3zM10 15h3v1h-3zM2 16h2v1h-2zM5 16h2v1h-2zM10 16h2v1h-2zM13 16h2v1h-2zM2 17h1v1h-1zM4 17h3v1h-3zM10 17h3v1h-3zM14 17h1v1h-1zM2 18h3v1h-3zM6 18h1v1h-1zM10 18h1v1h-1zM12 18h3v1h-3zM2 19h2v1h-2zM5 19h2v1h-2zM10 19h2v1h-2zM13 19h2v1h-2zM18 19h1v1h-1zM5 20h7v1h-7zM16 20h2v1h-2z"/><path fill="#5b3f2b" d="M6 4h1v1h-1zM8 4h1v1h-1zM10 4h1v1h-1zM6 5h1v1h-1zM8 5h1v1h-1zM10 5h1v1h-1zM4 13h1v1h-1zM12 13h1v1h-1zM5 14h1v1h-1zM11 14h1v1h-1zM3 15h1v1h-1zM13 15h1v1h-1zM4 16h1v1h-1zM12 16h1v1h-1zM3 17h1v1h-1zM13 17h1v1h-1zM5 18h1v1h-1zM11 18h1v1h-1zM17 19h1v1h-1z"/><path fill="#d47f86" d="M8 8h1v1h-1z"/><path fill="#f1e4d0" d="M7 9h1v1h-1zM9 9h1v1h-1zM6 10h1v1h-1zM8 10h1v1h-1zM10 10h1v1h-1zM5 11h7v1h-7zM6 12h5v1h-5zM6 13h5v1h-5zM7 14h3v1h-3zM7 15h3v1h-3zM7 16h3v1h-3zM7 17h3v1h-3zM8 18h1v1h-1zM8 19h1v1h-1zM2 20h2v1h-2zM13 20h2v1h-2z"/>',
    T =
      '<path fill="#2b1d14" d="M17 15h2v1h-2zM17 16h1v1h-1zM19 16h1v1h-1zM17 17h1v1h-1zM19 17h1v1h-1zM17 18h1v1h-1zM19 18h1v1h-1z"/><path fill="#8f6b4b" d="M18 16h1v1h-1zM18 18h1v1h-1z"/><path fill="#5b3f2b" d="M18 17h1v1h-1z"/>';
  const POSES = {
    hang:
      '<svg class="cord-blind-cat" viewBox="0 0 23 32" aria-hidden="true"><path fill="#2b1d14" d="M0 0h4v1h-4zM19 0h4v1h-4zM0 1h1v1h-1zM3 1h1v1h-1zM19 1h1v1h-1zM22 1h1v1h-1zM0 2h1v1h-1zM3 2h1v1h-1zM19 2h1v1h-1zM22 2h1v1h-1zM0 3h1v1h-1zM3 3h1v1h-1zM19 3h1v1h-1zM22 3h1v1h-1zM0 4h1v1h-1zM3 4h1v1h-1zM19 4h1v1h-1zM22 4h1v1h-1zM0 5h1v1h-1zM3 5h1v1h-1zM19 5h1v1h-1zM22 5h1v1h-1zM0 6h1v1h-1zM3 6h1v1h-1zM19 6h1v1h-1zM22 6h1v1h-1zM0 7h1v1h-1zM3 7h1v1h-1zM19 7h1v1h-1zM22 7h1v1h-1zM0 8h1v1h-1zM3 8h1v1h-1zM19 8h1v1h-1zM22 8h1v1h-1zM0 9h1v1h-1zM3 9h1v1h-1zM19 9h1v1h-1zM22 9h1v1h-1zM0 10h1v1h-1zM3 10h1v1h-1zM19 10h1v1h-1zM22 10h1v1h-1zM0 11h1v1h-1zM3 11h1v1h-1zM19 11h1v1h-1zM22 11h1v1h-1zM0 12h1v1h-1zM3 12h1v1h-1zM19 12h1v1h-1zM22 12h1v1h-1zM0 13h1v1h-1zM3 13h1v1h-1zM19 13h1v1h-1zM22 13h1v1h-1zM6 15h1v1h-1zM16 15h1v1h-1zM6 16h1v1h-1zM16 16h1v1h-1zM6 17h1v1h-1zM16 17h1v1h-1zM6 18h1v1h-1zM16 18h1v1h-1zM6 19h1v1h-1zM16 19h1v1h-1zM6 20h1v1h-1zM16 20h1v1h-1zM6 21h1v1h-1zM16 21h1v1h-1zM6 22h1v1h-1zM9 22h5v1h-5zM16 22h1v1h-1zM7 23h1v1h-1zM9 23h2v1h-2zM12 23h2v1h-2zM15 23h1v1h-1zM7 24h1v1h-1zM9 24h2v1h-2zM12 24h2v1h-2zM15 24h1v1h-1zM7 25h1v1h-1zM9 25h2v1h-2zM12 25h2v1h-2zM15 25h1v1h-1zM7 26h4v1h-4zM12 26h4v1h-4zM10 27h1v1h-1zM12 27h1v1h-1zM10 28h1v1h-1zM12 28h1v1h-1zM11 29h1v1h-1zM13 29h1v1h-1zM11 30h1v1h-1zM13 30h1v1h-1zM12 31h2v1h-2z"/><path fill="#f1e4d0" d="M1 1h2v1h-2zM20 1h2v1h-2zM1 2h2v1h-2zM20 2h2v1h-2zM9 15h5v1h-5zM9 16h5v1h-5zM9 17h5v1h-5zM10 18h3v1h-3zM10 19h3v1h-3zM8 25h1v1h-1zM14 25h1v1h-1z"/><path fill="#8f6b4b" d="M1 3h2v1h-2zM20 3h2v1h-2zM1 4h2v1h-2zM20 4h2v1h-2zM1 5h2v1h-2zM20 5h2v1h-2zM1 6h2v1h-2zM20 6h2v1h-2zM1 7h2v1h-2zM20 7h2v1h-2zM1 8h2v1h-2zM20 8h2v1h-2zM1 9h2v1h-2zM20 9h2v1h-2zM1 10h2v1h-2zM20 10h2v1h-2zM1 11h2v1h-2zM20 11h2v1h-2zM1 12h2v1h-2zM20 12h2v1h-2zM1 13h2v1h-2zM20 13h2v1h-2zM7 15h2v1h-2zM14 15h2v1h-2zM7 16h1v1h-1zM15 16h1v1h-1zM7 17h2v1h-2zM14 17h2v1h-2zM8 18h2v1h-2zM13 18h2v1h-2zM7 19h3v1h-3zM13 19h3v1h-3zM7 20h1v1h-1zM9 20h5v1h-5zM15 20h1v1h-1zM7 21h9v1h-9zM7 22h2v1h-2zM14 22h2v1h-2zM8 23h1v1h-1zM11 23h1v1h-1zM14 23h1v1h-1zM8 24h1v1h-1zM11 24h1v1h-1zM14 24h1v1h-1zM11 26h1v1h-1zM11 27h1v1h-1zM12 29h1v1h-1zM12 30h1v1h-1z"/><path fill="#5b3f2b" d="M8 16h1v1h-1zM14 16h1v1h-1zM7 18h1v1h-1zM15 18h1v1h-1zM8 20h1v1h-1zM14 20h1v1h-1zM11 25h1v1h-1zM11 28h1v1h-1z"/><svg x="3" y="3" width="17" height="12" viewBox="0 0 17 12">' +
      H +
      '</svg></svg>', // hanging from the rail by both paws
    onepaw:
      '<svg class="cord-blind-cat" viewBox="0 0 23 32" aria-hidden="true"><path fill="#2b1d14" d="M0 0h4v1h-4zM0 1h1v1h-1zM3 1h1v1h-1zM0 2h1v1h-1zM3 2h1v1h-1zM0 3h1v1h-1zM3 3h1v1h-1zM0 4h1v1h-1zM3 4h1v1h-1zM0 5h1v1h-1zM3 5h1v1h-1zM0 6h1v1h-1zM3 6h1v1h-1zM0 7h1v1h-1zM3 7h1v1h-1zM0 8h1v1h-1zM3 8h1v1h-1zM0 9h1v1h-1zM3 9h1v1h-1zM0 10h1v1h-1zM3 10h1v1h-1zM0 11h1v1h-1zM3 11h1v1h-1zM0 12h1v1h-1zM3 12h1v1h-1zM0 13h1v1h-1zM3 13h1v1h-1zM6 15h1v1h-1zM16 15h2v1h-2zM19 15h1v1h-1zM6 16h1v1h-1zM16 16h2v1h-2zM19 16h1v1h-1zM6 17h1v1h-1zM16 17h2v1h-2zM19 17h1v1h-1zM6 18h1v1h-1zM16 18h2v1h-2zM19 18h1v1h-1zM6 19h1v1h-1zM16 19h2v1h-2zM19 19h1v1h-1zM6 20h1v1h-1zM16 20h2v1h-2zM19 20h1v1h-1zM6 21h1v1h-1zM16 21h2v1h-2zM19 21h1v1h-1zM6 22h1v1h-1zM9 22h5v1h-5zM16 22h2v1h-2zM19 22h1v1h-1zM7 23h1v1h-1zM9 23h2v1h-2zM12 23h2v1h-2zM15 23h1v1h-1zM17 23h3v1h-3zM7 24h1v1h-1zM9 24h2v1h-2zM12 24h2v1h-2zM15 24h1v1h-1zM7 25h1v1h-1zM9 25h2v1h-2zM12 25h2v1h-2zM15 25h1v1h-1zM7 26h4v1h-4zM12 26h4v1h-4zM10 27h1v1h-1zM12 27h1v1h-1zM10 28h1v1h-1zM12 28h1v1h-1zM11 29h1v1h-1zM13 29h1v1h-1zM11 30h1v1h-1zM13 30h1v1h-1zM12 31h2v1h-2z"/><path fill="#f1e4d0" d="M1 1h2v1h-2zM1 2h2v1h-2zM9 15h5v1h-5zM9 16h5v1h-5zM9 17h5v1h-5zM10 18h3v1h-3zM10 19h3v1h-3zM18 22h1v1h-1zM8 25h1v1h-1zM14 25h1v1h-1z"/><path fill="#8f6b4b" d="M1 3h2v1h-2zM1 4h2v1h-2zM1 5h2v1h-2zM1 6h2v1h-2zM1 7h2v1h-2zM1 8h2v1h-2zM1 9h2v1h-2zM1 10h2v1h-2zM1 11h2v1h-2zM1 12h2v1h-2zM1 13h2v1h-2zM7 15h2v1h-2zM14 15h2v1h-2zM18 15h1v1h-1zM7 16h1v1h-1zM15 16h1v1h-1zM18 16h1v1h-1zM7 17h2v1h-2zM14 17h2v1h-2zM18 17h1v1h-1zM8 18h2v1h-2zM13 18h2v1h-2zM18 18h1v1h-1zM7 19h3v1h-3zM13 19h3v1h-3zM18 19h1v1h-1zM7 20h1v1h-1zM9 20h5v1h-5zM15 20h1v1h-1zM18 20h1v1h-1zM7 21h9v1h-9zM18 21h1v1h-1zM7 22h2v1h-2zM14 22h2v1h-2zM8 23h1v1h-1zM11 23h1v1h-1zM14 23h1v1h-1zM8 24h1v1h-1zM11 24h1v1h-1zM14 24h1v1h-1zM11 26h1v1h-1zM11 27h1v1h-1zM12 29h1v1h-1zM12 30h1v1h-1z"/><path fill="#5b3f2b" d="M8 16h1v1h-1zM14 16h1v1h-1zM7 18h1v1h-1zM15 18h1v1h-1zM8 20h1v1h-1zM14 20h1v1h-1zM11 25h1v1h-1zM11 28h1v1h-1z"/><svg x="3" y="3" width="17" height="12" viewBox="0 0 17 12">' +
      H +
      '</svg></svg>', // hanging by one paw, waving the other
    sit: '<svg class="cord-blind-cat" viewBox="0 0 20 22" aria-hidden="true">' + H + T + '</svg>', // sitting on top of the rail
    sleep:
      '<svg class="cord-blind-cat" viewBox="0 0 24 19" aria-hidden="true"><path fill="#2b1d14" d="M15 8h6v1h-6zM14 9h1v1h-1zM21 9h1v1h-1zM13 10h1v1h-1zM22 10h1v1h-1zM12 11h1v1h-1zM23 11h1v1h-1zM2 12h1v1h-1zM23 12h1v1h-1zM1 13h1v1h-1zM23 13h1v1h-1zM1 14h1v1h-1zM23 14h1v1h-1zM1 15h1v1h-1zM23 15h1v1h-1zM1 16h1v1h-1zM5 16h1v1h-1zM9 16h1v1h-1zM23 16h1v1h-1zM1 17h9v1h-9zM22 17h1v1h-1zM10 18h12v1h-12z"/><path fill="#8f6b4b" d="M15 9h2v1h-2zM18 9h3v1h-3zM14 10h3v1h-3zM18 10h4v1h-4zM13 11h2v1h-2zM16 11h3v1h-3zM20 11h3v1h-3zM3 12h13v1h-13zM17 12h3v1h-3zM21 12h2v1h-2zM2 13h21v1h-21zM2 14h2v1h-2zM5 14h5v1h-5zM11 14h5v1h-5zM17 14h6v1h-6zM2 15h21v1h-21zM10 16h13v1h-13zM20 17h2v1h-2z"/><path fill="#5b3f2b" d="M17 9h1v1h-1zM17 10h1v1h-1zM15 11h1v1h-1zM19 11h1v1h-1zM16 12h1v1h-1zM20 12h1v1h-1zM4 14h1v1h-1zM10 14h1v1h-1zM16 14h1v1h-1zM10 17h10v1h-10z"/><path fill="#f1e4d0" d="M2 16h3v1h-3zM6 16h3v1h-3z"/><svg x="0" y="7" width="17" height="12" viewBox="0 0 17 12">' +
      H +
      '<path fill="#8f6b4b" d="M3 6h3v2h-3zM11 6h3v2h-3z"/><path fill="#2b1d14" d="M3 7h3v1h-3zM11 7h3v1h-3z"/></svg><path fill="#f1e4d0" d="M20 0h3v1h-3zM21 1h1v1h-1zM20 2h3v1h-3zM16 4h3v1h-3zM17 5h1v1h-1zM16 6h3v1h-3z"/></svg>', // curled up asleep on the rail
    chinup:
      '<svg class="cord-blind-cat" viewBox="0 0 17 14" aria-hidden="true"><svg x="0" y="0" width="17" height="12" viewBox="0 0 17 12">' +
      H +
      '</svg><path fill="#2b1d14" d="M1 11h5v1h-5zM11 11h5v1h-5zM1 12h1v1h-1zM5 12h1v1h-1zM11 12h1v1h-1zM15 12h1v1h-1zM1 13h5v1h-5zM11 13h5v1h-5z"/><path fill="#f1e4d0" d="M2 12h3v1h-3zM12 12h3v1h-3z"/></svg>', // pulling itself up, chin over the rail
    ceiling:
      '<svg class="cord-blind-cat" viewBox="0 0 20 22" aria-hidden="true"><g transform="rotate(180 10 11)">' +
      H +
      T +
      '</g></svg>', // standing upside down under the rail
    balance:
      '<svg class="cord-blind-cat" viewBox="0 0 23 23" aria-hidden="true"><path fill="#2b1d14" d="M6 12h1v1h-1zM16 12h1v1h-1zM0 13h7v1h-7zM16 13h7v1h-7zM0 14h1v1h-1zM22 14h1v1h-1zM0 15h7v1h-7zM16 15h7v1h-7zM6 16h1v1h-1zM16 16h1v1h-1zM6 17h1v1h-1zM16 17h1v1h-1zM6 18h1v1h-1zM10 18h3v1h-3zM16 18h1v1h-1zM7 19h1v1h-1zM9 19h1v1h-1zM13 19h1v1h-1zM15 19h1v1h-1zM7 20h1v1h-1zM9 20h1v1h-1zM13 20h1v1h-1zM15 20h1v1h-1zM6 21h1v1h-1zM9 21h1v1h-1zM13 21h1v1h-1zM16 21h1v1h-1zM6 22h4v1h-4zM13 22h4v1h-4z"/><path fill="#8f6b4b" d="M7 12h2v1h-2zM14 12h2v1h-2zM7 13h2v1h-2zM14 13h2v1h-2zM3 14h6v1h-6zM14 14h6v1h-6zM7 15h2v1h-2zM14 15h2v1h-2zM7 16h1v1h-1zM9 16h1v1h-1zM13 16h1v1h-1zM15 16h1v1h-1zM7 17h9v1h-9zM7 18h3v1h-3zM13 18h3v1h-3zM8 19h1v1h-1zM14 19h1v1h-1zM8 20h1v1h-1zM14 20h1v1h-1z"/><path fill="#f1e4d0" d="M9 12h5v1h-5zM9 13h5v1h-5zM1 14h2v1h-2zM9 14h5v1h-5zM20 14h2v1h-2zM9 15h5v1h-5zM10 16h3v1h-3zM7 21h2v1h-2zM14 21h2v1h-2z"/><path fill="#5b3f2b" d="M8 16h1v1h-1zM14 16h1v1h-1z"/><svg x="3" y="0" width="17" height="12" viewBox="0 0 17 12">' +
      H +
      '</svg></svg>', // balancing on the rail, arms out
  };
  function blind(color, side, pose) {
    if (!POSES[pose]) pose = 'hang';
    const w = document.createElement('div');
    w.className = 'cord-blind cord-blind-' + side + ' cord-pose-' + pose;
    w.style.setProperty('--blind', color);
    w.setAttribute('aria-hidden', 'true');
    w.innerHTML = '<span class="cord-blind-rail"><i></i>' + POSES[pose] + '</span>';
    document.body.appendChild(w);
    void w.offsetWidth;
    return w;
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
      const names = Object.keys(POSES),
        pose = names[Math.floor(Math.random() * names.length)];
      const dest = { side: cfg.side, color: cfg.color, pose };
      try {
        sessionStorage.setItem(KEY, JSON.stringify(dest));
      } catch (e) {}
      // a roller blind drops over the page (it is a pull cord, after all), with the cat hanging
      // from its bottom rail; the next page opens its slats and rolls it back up
      const w = blind(cfg.color, cfg.side, pose);
      w.classList.add('cord-blind-down');
      sfx('blindDown');
      setTimeout(() => (location.href = cfg.href), 720);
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

    // arriving: the blind is still down; its slats tilt open, then it rolls up and away
    if (arriving) {
      const w = blind(arriving.color, arriving.side, arriving.pose);
      w.classList.add('cord-blind-shut');
      root.classList.remove('cord-in');
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          w.classList.add('cord-blind-up');
          sfxArrive('blindUp');
          setTimeout(() => w.remove(), 1300);
        }),
      );
    } else root.classList.remove('cord-in');

    // coming back with the browser's back button restores the page as it was: undo the sweep
    addEventListener('pageshow', (e) => {
      if (!e.persisted) return;
      busy = false;
      a.classList.remove('cord-gone', 'cord-ready');
      set(0, true);
      document.querySelectorAll('.cord-blind').forEach((w) => w.remove());
      root.classList.remove('cord-in');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
