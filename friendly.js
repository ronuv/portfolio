// The friendly version of the portfolio: sections that open in place, and the contact form.
(() => {
  const $ = (s) => document.querySelector(s);

  // sections open in place of the tiles, so the whole portfolio stays on one screen
  const app = $('.app'),
    board = $('#board'),
    menu = $('#menu'),
    panels = [...document.querySelectorAll('.panel')],
    tabs = [...document.querySelectorAll('.ptabs a')];
  let opener = null; // the link that opened the section, to return focus to on close
  board.classList.add('js');

  function show(id, how, focus = true) {
    const p = panels.find((x) => x.id === id) || null;
    panels.forEach((x) => x.classList.toggle('on', x === p));
    board.classList.toggle('open', !!p);
    app.classList.toggle('open', !!p);
    tabs.forEach((a) =>
      p && a.hash === '#' + p.id
        ? a.setAttribute('aria-current', 'page')
        : a.removeAttribute('aria-current'),
    );
    const url = p ? '#' + p.id : location.pathname + location.search;
    if (how === 'push') history.pushState(null, '', url);
    else if (how === 'replace') history.replaceState(null, '', url);
    if (!focus) return;
    if (p) {
      p.scrollTop = 0;
      const h = p.querySelector('h2');
      h.setAttribute('tabindex', '-1');
      h.focus({ preventScroll: true });
    } else (opener && opener.isConnected ? opener : menu).focus({ preventScroll: true });
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const id = a.hash.slice(1);
    if (id === 'menu') {
      e.preventDefault();
      if (a.classList.contains('skip')) opener = null;
      show(null, 'replace');
    } else if (panels.some((x) => x.id === id)) {
      e.preventDefault();
      const wasOpen = board.classList.contains('open');
      if (!a.closest('.ptabs')) opener = a;
      show(id, wasOpen ? 'replace' : 'push');
    }
  });
  addEventListener('popstate', () => show(location.hash.slice(1), null));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && board.classList.contains('open')) show(null, 'replace');
  });
  show(location.hash.slice(1), null, false);

  // contact form: sends to the same inbox as the playful version (see config.js)
  const form = $('#form'),
    st = $('#fstat'),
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
