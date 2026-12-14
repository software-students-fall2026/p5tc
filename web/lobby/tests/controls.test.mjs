import assert from "node:assert/strict";
import { test } from "node:test";
import { keyboard } from "../controls.js";

// Drive the real keyboard listeners with a deterministic animation clock.
function lobby() {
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
  keyboard(view, state => { walker = state; });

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
