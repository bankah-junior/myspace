// MySpace website: the demo desktop, "Focus this page", feature tabs, the small demos and the download
// button. No libraries and no requests: everything here runs in the page.
'use strict';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- The demo desktop: the window you pick stays sharp ----------
(() => {
  const desk = document.getElementById('desk');
  if (!desk) return;
  const wins = [...desk.querySelectorAll('[data-win]')];
  const hint = document.getElementById('desk-hint');
  let mode = 'click';
  let dwell = 0;

  const focus = (win) => {
    for (const w of wins) w.classList.toggle('is-focus', w === win);
  };

  for (const win of wins) {
    win.addEventListener('click', () => focus(win));
    win.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        focus(win);
      }
    });
    // Hover mode rests 300 ms on a window before it takes focus, like the app.
    win.addEventListener('pointerenter', () => {
      if (mode !== 'hover') return;
      clearTimeout(dwell);
      dwell = setTimeout(() => focus(win), 300);
    });
    win.addEventListener('pointerleave', () => clearTimeout(dwell));
  }

  for (const btn of document.querySelectorAll('[data-mode-btn]')) {
    btn.addEventListener('click', () => {
      mode = btn.dataset.modeBtn;
      desk.dataset.mode = mode;
      for (const b of document.querySelectorAll('[data-mode-btn]')) b.setAttribute('aria-pressed', String(b === btn));
      hint.textContent = mode === 'hover' ? 'Rest your mouse on a window.' : 'Click any window. It stays sharp.';
    });
  }

  // Until someone touches it, focus wanders from window to window to show what it does.
  if (reduceMotion) return;
  let i = 0;
  let touched = false;
  desk.addEventListener('pointerdown', () => (touched = true), { once: true });
  desk.addEventListener('pointerenter', () => (touched = true), { once: true });
  const tour = setInterval(() => {
    if (touched || document.hidden) {
      if (touched) clearInterval(tour);
      return;
    }
    i = (i + 1) % wins.length;
    focus(wins[i]);
  }, 2600);
})();

// ---------- "Focus this page": blur every section except the one you're reading ----------
(() => {
  const toggle = document.getElementById('page-focus');
  const sections = [...document.querySelectorAll('[data-focus]')];
  if (!toggle || !sections.length) return;

  const pick = () => {
    const mid = window.innerHeight * 0.45;
    let best = sections[0];
    let bestDist = Infinity;
    for (const s of sections) {
      const r = s.getBoundingClientRect();
      const dist = r.top <= mid && r.bottom >= mid ? 0 : Math.min(Math.abs(r.top - mid), Math.abs(r.bottom - mid));
      if (dist < bestDist) {
        bestDist = dist;
        best = s;
      }
    }
    for (const s of sections) s.classList.toggle('in-focus', s === best);
  };

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      pick();
      ticking = false;
    });
  };

  const set = (on) => {
    document.documentElement.classList.toggle('page-focus', on);
    toggle.setAttribute('aria-pressed', String(on));
    try {
      localStorage.setItem('myspace-page-focus', on ? '1' : '0');
    } catch {
      /* private mode: just don't remember */
    }
    if (on) {
      pick();
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
    } else {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    }
  };

  toggle.addEventListener('click', () => set(toggle.getAttribute('aria-pressed') !== 'true'));
  try {
    if (localStorage.getItem('myspace-page-focus') === '1') set(true);
    // The browser may restore the scroll position after this runs: choose again once it has.
    window.addEventListener('load', () => setTimeout(onScroll, 50));
  } catch {
    /* ignore */
  }
})();

// ---------- Feature tabs (WAI-ARIA tabs pattern, arrow keys included) ----------
(() => {
  const list = document.querySelector('[role="tablist"]');
  if (!list) return;
  const tabs = [...list.querySelectorAll('[role="tab"]')];

  const select = (tab, moveFocus) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    }
    if (moveFocus) tab.focus();
  };

  for (const tab of tabs) {
    tab.addEventListener('click', () => select(tab, false));
    tab.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(tab);
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      select(tabs[(next + tabs.length) % tabs.length], true);
    });
  }
})();

// ---------- Try website blocking ----------
(() => {
  const form = document.getElementById('try-block');
  if (!form) return;
  const input = document.getElementById('try-site');
  const url = document.getElementById('try-url');
  const page = document.getElementById('try-page');

  const clean = (value) =>
    value
      .trim()
      .toLowerCase()
      .replace(/^[a-z]+:\/\//, '')
      .replace(/^www\./, '')
      .replace(/[/?#].*$/, '')
      .replace(/[^a-z0-9.-]/g, '')
      .slice(0, 60) || 'youtube.com';

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const site = clean(input.value);
    input.value = site;
    url.textContent = `https://${site}`;
    page.classList.add('blocked');
    page.replaceChildren();
    const title = document.createElement('strong');
    title.textContent = 'This site can’t be reached';
    const note = document.createElement('p');
    note.textContent = `${site} is blocked by MySpace until 17:00. Back to work: you've got this.`;
    page.append(title, note);
  });
})();

// ---------- A 20-second eye break ----------
(() => {
  const btn = document.getElementById('break-btn');
  if (!btn) return;
  const ring = document.getElementById('break-ring');
  const count = document.getElementById('break-count');
  const note = document.getElementById('break-note');
  const full = 276.5;
  let timer = 0;

  const reset = () => {
    clearInterval(timer);
    timer = 0;
    count.textContent = '20';
    ring.style.strokeDashoffset = '0';
  };

  btn.addEventListener('click', () => {
    if (timer) {
      reset();
      note.textContent = 'Press to take a 20-second break now. Look at something far away.';
      return;
    }
    let left = 20;
    note.textContent = 'Look at something about 6 metres away. Blink slowly.';
    timer = setInterval(() => {
      left -= 1;
      count.textContent = String(left);
      ring.style.strokeDashoffset = String(full * (1 - left / 20));
      if (left <= 0) {
        reset();
        count.textContent = '✓';
        note.textContent = 'Nice. That was your 20 seconds. Press to go again.';
      }
    }, 1000);
  });
})();

// ---------- The film: the portrait cut on tall screens ----------
(() => {
  const video = document.getElementById('film-video');
  if (!video || !window.matchMedia('(max-aspect-ratio: 3/4)').matches) return;
  video.querySelector('source').src = video.dataset.portrait;
  video.poster = video.dataset.portraitPoster;
  video.width = 1080;
  video.height = 1920;
  video.parentElement.classList.add('portrait');
  video.load();
})();

// ---------- Download: name the visitor's system ----------
(() => {
  const ua = navigator.userAgent;
  const os = /Mac|iPhone|iPad/.test(ua) ? 'macOS' : /Linux|X11/.test(ua) && !/Android/.test(ua) ? 'Linux' : 'Windows';
  for (const a of document.querySelectorAll('[data-download]')) {
    a.textContent = os === 'Windows' ? 'Download for Windows' : `Download for ${os} (preview)`;
    a.href = 'https://github.com/bankah-junior/myspace/releases/latest';
  }
})();

// ---------- Sections rise in as you reach them ----------
(() => {
  if (reduceMotion || !('IntersectionObserver' in window)) return;
  const items = document.querySelectorAll('.section-head, .tabs, .film-frame, .card, .download-card, .faq-list');
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('shown');
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: '0px 0px -10% 0px' },
  );
  for (const el of items) {
    el.classList.add('reveal');
    io.observe(el);
  }
})();
