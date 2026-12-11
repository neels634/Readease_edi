/**
 * Gentle automatic scrolling. Pauses on wheel, touch, keyboard or when the
 * pointer is pressed, and resumes after 2.5 s of inactivity. Space/Alt+Shift+P
 * shortcuts handled in shortcuts.js.
 */
import { toast } from '../ui/toast.js';

let speed = 0; // px/s
let running = false;
let paused = false;
let raf = 0;
let last = 0;
let resumeTimer = 0;
let carry = 0;

function frame(t) {
  if (!running) return;
  const dt = last ? (t - last) / 1000 : 0;
  last = t;
  if (!paused) {
    carry += speed * dt;
    const step = Math.trunc(carry);
    if (step) {
      carry -= step;
      const before = scrollY;
      scrollBy(0, step);
      if (scrollY === before && before > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
        stop();
        toast('Reached the end of the page.');
        return;
      }
    }
  }
  raf = requestAnimationFrame(frame);
}

function interrupt(e) {
  if (e.type === 'keydown' && (e.altKey || e.ctrlKey || e.metaKey)) return;
  paused = true;
  clearTimeout(resumeTimer);
  resumeTimer = setTimeout(() => { paused = false; last = 0; }, 2500);
}

const EVENTS = ['wheel', 'touchstart', 'keydown', 'pointerdown'];

export function startAutoScroll(pxPerSecond) {
  speed = pxPerSecond;
  if (running) return;
  running = true;
  paused = false;
  last = 0;
  EVENTS.forEach((t) => addEventListener(t, interrupt, { passive: true, capture: true }));
  raf = requestAnimationFrame(frame);
}

export function stop() {
  running = false;
  cancelAnimationFrame(raf);
  clearTimeout(resumeTimer);
  EVENTS.forEach((t) => removeEventListener(t, interrupt, { capture: true }));
}

export function setAutoScroll(cfg) {
  if (cfg) startAutoScroll(cfg.speed);
  else stop();
}

export function toggleAutoScroll(defaultSpeed) {
  if (running) { stop(); return false; }
  startAutoScroll(defaultSpeed);
  return true;
}

export const isAutoScrolling = () => running;
