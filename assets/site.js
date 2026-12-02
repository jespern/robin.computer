"use strict";
document.documentElement.classList.add("js");

// Locally captured real cards, never a connection to a Robin instance.
const gallery = document.querySelector('[data-gallery]');
const tabs = [...document.querySelectorAll('[data-panel]')];
let index = 0, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let visible = false, hovered = false;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const play = gallery?.querySelector('.gallery-play');
function updatePlayback() {
  gallery?.classList.toggle('is-playing', playing && visible && !hovered && !document.hidden && !reduced.matches);
  if (play) { play.hidden = reduced.matches; play.textContent = playing ? 'Pause' : 'Play'; play.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} card slideshow`); }
}
function selectTab(tab, manual = true) {
  index = tabs.indexOf(tab);
  if (manual) playing = false;
  for (const item of tabs) {
    const selected = item === tab;
    item.setAttribute('aria-selected', String(selected));
    item.tabIndex = selected ? 0 : -1;
    document.getElementById(item.getAttribute('aria-controls')).hidden = !selected;
  }
  gallery.querySelector('.gallery-position').textContent = `${index + 1} / ${tabs.length}`;
  // Restart the CSS progress animation; its completion advances the slide.
  const progress = gallery.querySelector('.gallery-progress span');
  progress.replaceWith(progress.cloneNode());
  if (manual) gallery.querySelector('.gallery-announcement').textContent = `${tab.textContent} example, ${index + 1} of ${tabs.length}`;
  updatePlayback();
}
for (const tab of tabs) {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const at = tabs.indexOf(tab);
    const next = event.key === 'ArrowRight' ? (at + 1) % tabs.length : event.key === 'ArrowLeft' ? (at - 1 + tabs.length) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault(); selectTab(tabs[next]); tabs[next].focus();
  });
}
if (gallery) {
  const stage = gallery.querySelector('.gallery-stage');
  play.hidden = reduced.matches;
  play.addEventListener('click', () => { playing = !playing; hovered = false; updatePlayback(); });
  for (const button of gallery.querySelectorAll('[data-step]')) button.addEventListener('click', () => selectTab(tabs[(index + Number(button.dataset.step) + tabs.length) % tabs.length]));
  gallery.addEventListener('animationend', event => { if (event.animationName === 'gallery-next' && playing) selectTab(tabs[(index + 1) % tabs.length], false); });
  stage.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') { hovered = true; updatePlayback(); } });
  stage.addEventListener('pointerleave', () => { hovered = false; updatePlayback(); });
  gallery.addEventListener('focusin', event => { if (event.target !== play) { playing = false; updatePlayback(); } });
  let touch;
  stage.addEventListener('touchstart', event => { touch = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : undefined; playing = false; updatePlayback(); }, { passive: true });
  stage.addEventListener('touchcancel', () => { touch = undefined; }, { passive: true });
  stage.addEventListener('touchend', event => {
    if (!touch || event.touches.length || event.changedTouches.length !== 1) { touch = undefined; return; }
    const dx = event.changedTouches[0].clientX - touch.x, dy = event.changedTouches[0].clientY - touch.y; touch = undefined;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) selectTab(tabs[(index + (dx < 0 ? 1 : -1) + tabs.length) % tabs.length]);
  }, { passive: true });
  new IntersectionObserver(entries => { visible = entries[0].intersectionRatio >= .35; updatePlayback(); }, { threshold: .35 }).observe(stage);
  document.addEventListener('visibilitychange', updatePlayback);
  reduced.addEventListener('change', () => { if (reduced.matches) playing = false; updatePlayback(); });
  updatePlayback();
}
const toggle = document.querySelector('.menu-toggle');
const nav = document.getElementById('site-nav');
if (toggle && nav) {
  toggle.hidden = false;
  function closeMenu() { toggle.setAttribute('aria-expanded', 'false'); }
  toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true')));
  nav.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { closeMenu(); toggle.focus(); } });
}
