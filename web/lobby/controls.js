import { advance, createWalker, stopImmediately } from "./walk.js";

const directions = new Map([
  ["a", "left"], ["arrowleft", "left"], ["d", "right"], ["arrowright", "right"],
  ["w", "up"], ["arrowup", "up"], ["s", "down"], ["arrowdown", "down"]
]);

function keyDirection(held) {
  // Aliases count once, and opposite keys cancel until one is released.
  const active = new Set([...held].map(key => directions.get(key)));
  return {
    x: active.has("right") - active.has("left"),
    y: active.has("down") - active.has("up")
  };
}

function connectJoystick(view, pad, change) {
  const knob = pad.querySelector(".knob");
  let pointer = null;

  function release() {
    if (pointer === null) return;
    const id = pointer;
    pointer = null;
    if (pad.hasPointerCapture(id)) pad.releasePointerCapture(id);
    pad.classList.remove("dragging");
    knob.style.transform = "";
    change(null);
  }

  function steer(event) {
    if (event.pointerId !== pointer) return;
    // Releasing the left button while another is down produces a move, not an up.
    if (event.pointerType === "mouse" && !(event.buttons & 1)) {
      release();
      return;
    }
    const { left, top, width } = pad.getBoundingClientRect();
    const x = event.clientX - left - width / 2;
    const y = event.clientY - top - width / 2;
    const distance = Math.hypot(x, y);
    const dx = x / (distance || 1);
    const dy = y / (distance || 1);
    const limit = (width - knob.offsetWidth) / 2;
    const travel = Math.min(distance, limit);
    knob.style.transform = `translate(${dx * travel}px, ${dy * travel}px)`;

    // Keep the first fifth of the knob's travel neutral, then ramp up to full speed.
    const deadZone = limit * .2;
    const strength = travel > deadZone ? (travel - deadZone) / (limit - deadZone) : 0;
    change({ x: dx * strength, y: dy * strength });
  }

  pad.addEventListener("pointerdown", event => {
    if (pointer !== null || event.button !== 0 || view.document.hidden) return;
    pad.setPointerCapture(event.pointerId);
    pointer = event.pointerId;
    pad.classList.add("dragging");
    steer(event);
  });
  pad.addEventListener("pointermove", steer);
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    pad.addEventListener(type, event => {
      if (event.pointerId === pointer) release();
    });
  }
  view.addEventListener("resize", release);
  return release;
}

export function walkingControls(view, paint, pad) {
  const walker = createWalker();
  const held = new Set();
  let stick = null;
  let frame = null, previous;
  paint(walker);

  function tick(time) {
    const dt = Math.min((time - previous) / 1000, .045);
    previous = time;
    const { x, y } = stick ?? keyDirection(held);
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
    releaseStick?.();
    if (frame === null) return;
    view.cancelAnimationFrame(frame);
    frame = null;
    stopImmediately(walker);
    paint(walker);
  }

  const releaseStick = pad && connectJoystick(view, pad, direction => {
    stick = direction;
    start();
  });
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
