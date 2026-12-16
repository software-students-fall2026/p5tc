import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate as settle } from "node:timers/promises";
import { readFile } from "node:fs/promises";
import { footfalls, lobbySound } from "../sound.js";

test("footfalls follow contacts, ignoring idle, settling and repeated frames", () => {
    const heard = [];
    const move = footfalls(name => heard.push(name));
    for (const phase of [.2, .49, .51, .6, .92, .01]) move({ walking: true, phase });
    move({ walking: true, settling: .03, phase: .7 });
    move({ walking: false, phase: 0 });
    move({ walking: true, phase: .375 });
    assert.deepEqual(heard, ["step", "step"]);
});

test("mute survives reload and hidden or interrupted scenes stop playing", async () => {
    const storage = new Map();
    const started = [];
    function setup() {
        const view = new EventTarget(), doc = new EventTarget(), button = new EventTarget();
        button.setAttribute = (name, value) => { button[name] = value; };
        view.localStorage = { getItem: key => storage.get(key), setItem: (k, v) => storage.set(k, v) };
        view.fetch = async path => ({ ok: true, arrayBuffer: async () => path });
        view.AudioContext = class {
            state = "suspended";
            resume() { this.state = "running"; }
            decodeAudioData(path) { return path; }
            createGain() { return { gain: { setTargetAtTime() {} }, connect() {} }; }
            createBufferSource() {
                return {
                    connect() {},
                    start() { started.push(this); },
                    stop() { this.stopped = true; },
                };
            }
        };
        return { view, doc, button, sound: lobbySound(view, doc, button) };
    }
    const first = setup();
    first.view.dispatchEvent(new Event("keydown"));
    await settle();
    first.sound.play("step");
    assert.match(started[0].buffer, /room.wav/);
    assert.match(started[1].buffer, /step[0-3].wav/);
    first.button.dispatchEvent(new Event("click"));
    assert(started.every(source => source.stopped));
    const { sound, view, doc, button } = setup();
    assert.equal(button["aria-pressed"], "true");
    view.dispatchEvent(new Event("pointerdown"));
    await settle();
    assert.equal(started.length, 2);
    button.dispatchEvent(new Event("click"));
    await settle();
    sound.play("page0");
    sound.stopEffects();
    assert(started.at(-1).stopped && !started.at(-2).stopped);
    doc.hidden = true;
    doc.dispatchEvent(new Event("visibilitychange"));
    sound.play("quill");
    assert.equal(started.length, 4);
    assert(started.every(source => source.stopped));
    doc.hidden = false;
    doc.dispatchEvent(new Event("visibilitychange"));
    sound.setActive(false);
    assert.equal(started.length, 5);
    assert(started.at(-1).stopped);
    for (const source of started) {
        const wav = await readFile(new URL("../" + source.buffer, import.meta.url));
        assert.equal(wav.toString("ascii", 8, 12), "WAVE");
        assert.equal(wav.readUInt32LE(40), wav.length - 44);
    }
});
