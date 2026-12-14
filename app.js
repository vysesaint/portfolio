// Page scripts for the bubble header.
// The live-reload server refreshes the browser automatically on save.

const toggle = document.querySelector('.nav-toggle');
const mobileMenu = document.getElementById('mobile-menu');

/* ---- burger menu (mobile) ---- */
function closeMenu() {
  if (!toggle || !mobileMenu) return;
  mobileMenu.classList.remove('is-open');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-label', 'Menu');
}

function openMenu() {
  mobileMenu.classList.add('is-open');
  toggle.setAttribute('aria-expanded', 'true');
  toggle.setAttribute('aria-label', 'Close menu');
}

if (toggle && mobileMenu) {
  toggle.addEventListener('click', (event) => {
    event.stopPropagation();
    const open = mobileMenu.classList.contains('is-open');
    if (open) closeMenu();
    else openMenu();
  });

  // tapping a link closes the panel (the link itself still navigates)
  mobileMenu.addEventListener('click', (event) => {
    if (event.target.closest('a')) closeMenu();
  });

  // outside click
  document.addEventListener('click', (event) => {
    if (!mobileMenu.classList.contains('is-open')) return;
    if (mobileMenu.contains(event.target) || toggle.contains(event.target)) return;
    closeMenu();
  });

  // Escape
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMenu();
  });
}

/* ---- nav links: smooth scroll + active pill ---- */
function markActive(hash) {
  document.querySelectorAll('.nav a, .mobile-menu a').forEach((a) => {
    if (a.getAttribute('href') === hash) {
      a.classList.add('active');
      a.setAttribute('aria-current', 'page');
    } else {
      a.classList.remove('active');
      a.removeAttribute('aria-current');
    }
  });
}

document.querySelectorAll('.nav a, .mobile-menu a').forEach((link) => {
  link.addEventListener('click', (event) => {
    const hash = link.getAttribute('href');
    if (!hash || !hash.startsWith('#')) return;

    const target = document.querySelector(hash === '#home' ? 'body' : hash);
    if (!target) return;

    event.preventDefault();
    history.replaceState(null, '', hash);
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    markActive(hash);
  });
});

/* ---- scroll spy: keep the active pill in sync with the visible section ---- */
const sections = [...document.querySelectorAll('section[id], .layout[id]')].filter(
  (section) => document.querySelector(`.nav a[href="#${section.id}"]`)
);

let spyQueued = false;

function syncActive() {
  spyQueued = false;
  if (!sections.length) return;

  const line = window.scrollY + Math.min(window.innerHeight * 0.3, 200);
  let current = sections[0];

  for (const section of sections) {
    if (section.getBoundingClientRect().top + window.scrollY <= line) current = section;
  }

  markActive('#' + current.id);
}

window.addEventListener(
  'scroll',
  () => {
    if (spyQueued) return;
    spyQueued = true;
    requestAnimationFrame(syncActive);
  },
  { passive: true }
);

window.addEventListener('resize', syncActive);
syncActive();

/* ---- entrance reveals as the About block scrolls in ---- */
const revealNodes = [
  '.about-eyebrow',
  '.about-title',
  '.about-copy',
  '.about-photo',
  '.journey-visual',
  '.journey-body',
  '.about-cards .about-card',
  '.skills-eyebrow',
  '.skills-title',
  '.skills-copy',
  '.skills-grid .skill-card',
  '.projects-eyebrow',
  '.projects-title',
  '.projects-copy',
  '.project-list .project-row',
].flatMap((selector) => [...document.querySelectorAll(selector)]);

if (revealNodes.length) {
  revealNodes.forEach((node) => node.classList.add('reveal'));

  function revealVisible() {
    const limit = window.innerHeight * 0.92;
    for (const node of revealNodes) {
      if (node.classList.contains('is-in')) continue;
      // anything at or above the limit is shown, so jumping straight to a
      // section can never leave an element stuck invisible
      if (node.getBoundingClientRect().top < limit) node.classList.add('is-in');
    }
  }

  window.addEventListener('scroll', revealVisible, { passive: true });
  window.addEventListener('resize', revealVisible);
  window.addEventListener('load', revealVisible);
  revealVisible();

  // safety net: if a scroll event is ever missed early on (throttled tab,
  // restored scroll position), keep checking for a few seconds, then stop
  let watchdogTicks = 0;
  const revealWatchdog = setInterval(() => {
    revealVisible();
    watchdogTicks += 1;
    const allShown = revealNodes.every((node) => node.classList.contains('is-in'));
    if (allShown || watchdogTicks > 12) clearInterval(revealWatchdog);
  }, 900);
}
