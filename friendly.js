// The friendly version of the portfolio ("Slides" layout). Keeps the dock, the address and the walking cat in step with the
// slide on screen, and lets the arrow keys, the mouse wheel and the dock move between slides.
(() => {
  const deck = document.querySelector('.deck'),
    slides = [...document.querySelectorAll('.slide')],
    dots = [...document.querySelectorAll('.track a')],
    track = document.querySelector('.track'),
    prev = document.querySelector('.prev'),
    next = document.querySelector('.next');
  const FLY = 3; // a trip of this many slides or more and the cat flies instead of hopping
  let cur = -1,
    target = -1, // the slide we are scrolling to, so the cat goes there in one go
    walkTimer = 0,
    targetTimer = 0;

  const go = (i) => {
    i = Math.max(0, Math.min(slides.length - 1, i));
    if (i === cur) return;
    target = i;
    clearTimeout(targetTimer);
    targetTimer = setTimeout(() => (target = -1), 1500); // in case the scroll gets interrupted
    mark(i);
    deck.scrollTo({ left: i * deck.clientWidth });
  };
  function mark(i) {
    if (i === cur) return;
    const fly = cur >= 0 && Math.abs(i - cur) >= FLY;
    cur = i;
    track.style.setProperty('--i', i);
    document.body.classList.toggle('on-dark', slides[i].classList.contains('s-contact'));
    track.classList.remove('walking', 'flying');
    void track.offsetWidth; // restart the animation
    track.classList.add(fly ? 'flying' : 'walking');
    clearTimeout(walkTimer);
    walkTimer = setTimeout(() => track.classList.remove('walking', 'flying'), fly ? 1200 : 700);
    dots.forEach((d, j) =>
      j === i ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current'),
    );
    prev.disabled = i === 0;
    next.disabled = i === slides.length - 1;
    history.replaceState(null, '', '#' + slides[i].id);
  }
  // swiping moves the cat slide by slide; a jump (buttons, dock, keys) is ignored until it lands
  deck.addEventListener(
    'scroll',
    () => {
      const i = Math.round(deck.scrollLeft / deck.clientWidth);
      if (target >= 0) {
        if (i === target) target = -1;
        return;
      }
      mark(i);
    },
    { passive: true },
  );
  deck.addEventListener('scrollend', () => (target = -1));

  prev.addEventListener('click', () => go(cur - 1));
  next.addEventListener('click', () => go(cur + 1));
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    const i = a ? slides.findIndex((s) => '#' + s.id === a.hash) : -1;
    if (i < 0) return;
    e.preventDefault();
    go(i);
  });
  addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') go(cur + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(cur - 1);
    else return;
    e.preventDefault();
  });
  // a vertical mouse wheel turns the page, unless the slide itself can still scroll
  let wheelLock = 0;
  deck.addEventListener(
    'wheel',
    (e) => {
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      const inner = e.target.closest('.inner');
      if (inner && inner.scrollHeight > inner.clientHeight + 2) {
        const atTop = inner.scrollTop <= 0,
          atEnd = inner.scrollTop + inner.clientHeight >= inner.scrollHeight - 2;
        if ((e.deltaY < 0 && !atTop) || (e.deltaY > 0 && !atEnd)) return;
      }
      e.preventDefault();
      if (Date.now() < wheelLock || Math.abs(e.deltaY) < 8) return;
      wheelLock = Date.now() + 700;
      go(cur + (e.deltaY > 0 ? 1 : -1));
    },
    { passive: false },
  );
  addEventListener('resize', () =>
    deck.scrollTo({ left: cur * deck.clientWidth, behavior: 'instant' }),
  );

  const start = Math.max(
    0,
    slides.findIndex((s) => '#' + s.id === location.hash),
  );
  deck.scrollTo({ left: start * deck.clientWidth, behavior: 'instant' });
  mark(start);
})();

// Contact form: sends to the same inbox as the playful version (see config.js).
(() => {
  const form = document.getElementById('form');
  if (!form) return;
  const st = document.getElementById('fstat'),
    btn = form.querySelector('button[type=submit]'),
    KEY = 'friendlyLastMsg';
  const say = (t, cls) => {
    st.textContent = t;
    st.className = 'fstat' + (cls ? ' ' + cls : '');
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = form.elements,
      body = f.cbody.value.trim();
    if (f.website.value) return; // filled in by a bot
    if (body.length < 2) {
      say('Please write a message first.', 'bad');
      f.cbody.focus();
      return;
    }
    if (Date.now() - (+localStorage.getItem(KEY) || 0) < 30000) {
      say(
        'Thank you, your last message has just been sent. Please wait a moment before sending another.',
        'bad',
      );
      return;
    }
    if (typeof LB === 'undefined' || !LB.url || !LB.key) {
      say('The message inbox is not available yet. Please reach me on GitHub instead.', 'bad');
      return;
    }
    btn.disabled = true;
    say('Sending…');
    try {
      const r = await fetch(LB.url + '/rest/v1/' + LB.msgTable, {
        method: 'POST',
        headers: {
          apikey: LB.key,
          Authorization: 'Bearer ' + LB.key,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          kind: f.kind.value || 'hi',
          name: f.cname.value.trim().slice(0, 40),
          reply: f.creply.value.trim().slice(0, 80),
          body: body.slice(0, 1000),
        }),
      });
      if (!r.ok) throw 0;
      localStorage.setItem(KEY, Date.now());
      form.reset();
      say(
        'Your message has been sent. Thank you! I will reply if you left a way to reach you.',
        'good',
      );
    } catch (err) {
      say('Something went wrong while sending. Please try again in a moment.', 'bad');
    }
    btn.disabled = false;
  });
})();
