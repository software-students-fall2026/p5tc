import { advance, createWalker, stopImmediately } from "./walk.js";

const directions = new Map([
  ["a", "left"], ["arrowleft", "left"], ["d", "right"], ["arrowright", "right"],
  ["w", "up"], ["arrowup", "up"], ["s", "down"], ["arrowdown", "down"]
]);

export function keyboard(view, paint) {
  const walker = createWalker();
  const held = new Set();
  let frame = null, previous;
  paint(walker);

  function tick(time) {
    const dt = Math.min((time - previous) / 1000, .045);
    previous = time;
    // Aliases count once, and opposite keys cancel until one is released.
    const active = new Set([...held].map(key => directions.get(key)));
    const x = active.has("right") - active.has("left");
    const y = active.has("down") - active.has("up");
    const moving = dt <= 0 || advance(walker, x, y, dt);
    paint(walker);
    frame = moving ? view.requestAnimationFrame(tick) : null;
  }

  function start() {
    if (frame !== null) return;
    previous = view.performance.now();
    frame = view.requestAnimationFrame(tick);
  }

  function stop() {
    held.clear();
    if (frame === null) return;
    view.cancelAnimationFrame(frame);
    frame = null;
    stopImmediately(walker);
    paint(walker);
  }

  view.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();
    if (!directions.has(key) || event.ctrlKey || event.metaKey || event.altKey ||
        event.isComposing || event.defaultPrevented || view.document.hidden) return;
    event.preventDefault();
    if (event.repeat) return;
    held.add(key);
    start();
  });
  view.addEventListener("keyup", event => {
    if (held.delete(event.key.toLowerCase())) start();
  });
  view.addEventListener("blur", stop);
  view.addEventListener("pagehide", stop);
  view.document.addEventListener("visibilitychange", () => {
    if (view.document.hidden) stop();
  });
}
