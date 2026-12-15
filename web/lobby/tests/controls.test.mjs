import assert from "node:assert/strict";
import { test } from "node:test";
import { walkingControls } from "../controls.js";

// Drive the real input listeners with a deterministic animation clock.
function lobby(pad) {
  const view = new EventTarget();
  view.document = new EventTarget();
  const pending = new Map();
  let clock = 0, id = 0, walker;
  view.performance = { now: () => clock };
  view.requestAnimationFrame = callback => {
    pending.set(++id, callback);
    return id;
  };
  view.cancelAnimationFrame = handle => pending.delete(handle);
  walkingControls(view, state => { walker = state; }, pad);

  function key(type, key, options) {
    const event = Object.assign(new Event(type, { cancelable: true }), { key }, options);
    view.dispatchEvent(event);
    return event.defaultPrevented;
  }

  function run(count, ms = 1000 / 60) {
    for (let i = 0; i < count; i++) {
      clock += ms;
      assert(pending.size <= 1);
      const callbacks = [...pending.values()];
      pending.clear();
      for (const tick of callbacks) tick(clock);
    }
  }

  return {
    view, walker, run, pending,
    press: (k, options) => key("keydown", k, options),
    release: k => key("keyup", k)
  };
}

function withJoystick(pointerType = "touch") {
  const pad = new EventTarget();
  const knob = { offsetWidth: 80, style: {} };
  const captures = new Set();
  pad.getBoundingClientRect = () => ({ left: 600, top: 300, width: 200 });
  pad.querySelector = selector => selector === ".knob" ? knob : null;
  pad.classList = { add() {}, remove() {} };
  pad.setPointerCapture = id => captures.add(id);
  pad.hasPointerCapture = id => captures.has(id);
  pad.releasePointerCapture = id => captures.delete(id);

  function pointer(type, x = 0, y = 0, pointerId = 1, options = {}) {
    if (type === "lostpointercapture") captures.delete(pointerId);
    pad.dispatchEvent(Object.assign(new Event(type), {
      pointerType, pointerId, button: 0, buttons: 1, clientX: 700 + x, clientY: 400 + y,
      ...options
    }));
  }

  return { ...lobby(pad), pointer, captures, knob };
}

test("mouse and touch drags use the same walking speed, floor and landing as keys", () => {
  for (const type of ["mouse", "touch"]) {
    const stick = withJoystick(type), keys = lobby();
    stick.pointer("pointerdown");
    assert(stick.captures.has(1));
    stick.pointer("pointermove", -300, 0);
    assert.equal(stick.knob.style.transform, "translate(-60px, 0px)");
    keys.press("a");
    for (const frames of [50, 400]) {
      stick.run(frames);
      keys.run(frames);
      assert.deepEqual(stick.walker, keys.walker);
    }
    stick.pointer("pointerup");
    assert.equal(stick.knob.style.transform, "");
    assert.equal(stick.captures.size, 0);
    keys.release("a");
    stick.run(40);
    keys.run(40);
    assert.deepEqual(stick.walker, keys.walker);
    assert.equal(stick.pending.size, 0);
  }
});

test("the center stays neutral and radial distance controls diagonal speed", () => {
  const { pointer, run, walker, pending } = withJoystick();
  pointer("pointerdown", 6, 8);
  run(30);
  assert.equal(walker.facing, "study");
  assert.equal(pending.size, 0);
  // The knob travels 60px, with 12px neutral. A 36px drag gives half speed.
  pointer("pointermove", -28.8, 21.6);
  run(45);
  assert(Math.abs(walker.speed - .5) < .001);
  assert(Math.abs(walker.dx + .8) < .001 && Math.abs(walker.dy - .6) < .001);
  pointer("pointermove");
  run(40);
  assert(walker.resting && pending.size === 0);
  pointer("pointermove", 0, -80);
  run(50);
  assert.equal(walker.facing, "back");
});

test("one drag owns movement until release, then only still-held keys resume", () => {
  const { pointer, press, release, run, walker, captures } = withJoystick();
  press("w");
  pointer("pointerdown", -60);
  press("ArrowRight");
  release("w");
  pointer("pointerdown", 60, 0, 2);
  pointer("pointermove", 60, 0, 2);
  pointer("pointerup", 60, 0, 2);
  run(40);
  assert(walker.dx < 0 && walker.dy === 0);
  assert.deepEqual([...captures], [1]);
  pointer("pointerup");
  run(80);
  assert(walker.dx > 0 && walker.dy === 0);
});

test("only the primary mouse button starts and sustains a drag", () => {
  const { pointer, captures, run, walker } = withJoystick("mouse");
  pointer("pointerdown", 60, 0, 1, { button: 2, buttons: 2 });
  assert.equal(captures.size, 0);
  pointer("pointerdown", -60);
  run(20);
  assert(walker.speed > 0);
  pointer("pointermove", -60, 0, 1, { buttons: 2 });
  assert.equal(captures.size, 0);
  run(40);
  assert(walker.resting);
});

test("interrupted gestures recenter and late moves cannot restart the walker", () => {
  for (const type of ["pointercancel", "lostpointercapture", "resize", "blur", "pagehide", "visibilitychange"]) {
    const { pointer, run, walker, view, captures, knob, pending } = withJoystick();
    pointer("pointerdown", -60);
    run(30);
    assert(walker.speed > 0);
    if (type === "visibilitychange") {
      view.document.hidden = true;
      view.document.dispatchEvent(new Event(type));
      pointer("pointerdown", 60);
      view.document.hidden = false;
    } else if (type === "blur" || type === "pagehide" || type === "resize") {
      view.dispatchEvent(new Event(type));
    } else {
      pointer(type);
    }
    assert.equal(captures.size, 0);
    assert.equal(knob.style.transform, "");
    if (["blur", "pagehide", "visibilitychange"].includes(type)) assert.equal(pending.size, 0);
    pointer("pointermove", -60);
    run(40);
    assert(walker.resting && pending.size === 0);
  }
});

test("WASD and arrows travel the same route and settle without an idle loop", () => {
  for (const [letter, arrow, facing] of [
    ["A", "ArrowLeft", "left"], ["D", "ArrowRight", "right"],
    ["w", "ArrowUp", "back"], ["s", "ArrowDown", "front"]
  ]) {
    const a = lobby(), b = lobby();
    assert(a.press(letter) && b.press(arrow));
    a.run(51);
    b.run(51);
    assert.equal(a.walker.facing, facing);
    assert(a.walker.speed > 0);
    assert.deepEqual(a.walker, b.walker);
    a.release(letter.toLowerCase());
    a.run(1);
    assert(a.walker.landing);
    a.run(40);
    assert(a.walker.resting);
    assert.equal(a.pending.size, 0);
  }
});

test("overlapping aliases count once and opposing keys cancel independently", () => {
  const { press, release, run, walker } = lobby();
  press("a");
  press("ArrowLeft");
  press("d");
  run(50);
  assert.equal(walker.x, 1086);
  release("d");
  run(25);
  const x = walker.x;
  release("a");
  run(25);
  assert(walker.x < x && x < 1086);
  press("ArrowDown");
  run(25);
  assert(walker.dy > .6 && walker.dx < -.6);
});

test("blur, page hide and tab changes cancel strides, turns and landings immediately", () => {
  for (const event of ["blur", "visibilitychange", "pagehide"]) {
    for (const phase of ["stride", "turn", "landing"]) {
      const { view, walker, run, press, release, pending } = lobby();
      press(phase === "turn" ? "d" : "a");
      run(phase === "turn" ? 10 : 60);
      if (phase === "landing") { release("a"); run(3); }
      const { x, y } = walker.gait ?? walker;
      if (event === "visibilitychange") {
        view.document.hidden = true;
        view.document.dispatchEvent(new Event(event));
        assert(!press("a"));
        view.document.hidden = false;
        view.document.dispatchEvent(new Event(event));
      } else {
        view.dispatchEvent(new Event(event));
      }
      assert.equal(pending.size, 0);
      assert.equal(walker.speed, 0);
      assert(walker.resting && !walker.gait && !walker.turn && !walker.landing);
      press("a", { repeat: true });
      run(100);
      assert.deepEqual([walker.x, walker.y], [x, y]);
      press("ArrowRight");
      run(65);
      assert(walker.x > x);
    }
  }
});

test("ignore browser shortcuts, composition and unrelated keys, and bound long frames", () => {
  const { press, run, pending, walker } = lobby();
  for (const modifier of ["ctrlKey", "metaKey", "altKey", "isComposing"]) {
    assert(!press("a", { [modifier]: true }));
  }
  assert(!press("Enter"));
  assert.equal(pending.size, 0);
  press("a");
  run(1, 0);
  run(1, 5000);
  assert(walker.x < 1086 && walker.x > 1078);
});
