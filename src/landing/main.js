// Landing page script — responsive mobile menu toggle and light/dark preference support.

import '../styles/tokens.css';
import '../styles/base.css';
import '../styles/components.css';
import '../styles/landing.css';

const menuBtn = document.querySelector('[data-site-menu]');
const nav = document.querySelector('#site-nav');

if (menuBtn && nav) {
  const closeNav = () => {
    nav.setAttribute('data-open', 'false');
    menuBtn.setAttribute('aria-expanded', 'false');
  };

  menuBtn.addEventListener('click', () => {
    const open = nav.getAttribute('data-open') === 'true';
    nav.setAttribute('data-open', open ? 'false' : 'true');
    menuBtn.setAttribute('aria-expanded', open ? 'false' : 'true');
  });

  nav.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', closeNav);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.getAttribute('data-open') === 'true') {
      closeNav();
      menuBtn.focus();
    }
  });
}
