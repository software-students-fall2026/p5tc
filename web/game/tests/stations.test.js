import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { setImmediate as settle } from "node:timers/promises";

// Drive the lobby listeners and real page renderer without a browser or backend.
class Element extends EventTarget {
    children = [];
    style = { setProperty(name, value) { this[name] = value; } };
    setAttribute(name, value) { this[name] = value; }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = nodes; }
    querySelector(selector) {
        return selector === "[type=submit]" ? this.children.find(child => child.type === "submit") : null;
    }
    focus() {}
}

test("native station buttons and E use the same nearby station and open it only once", async t => {
    const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
    const prompts = [...html.matchAll(/<button [^>]*data-station="(\w+)"[^>]*>E<\/button>/g)]
        .map(([, station]) => Object.assign(new Element(), { dataset: { station }, hidden: true }));
    assert.deepEqual(prompts.map(button => button.dataset.station), ["archive", "compose"]);
    const [archive, compose] = prompts;
    const nodes = new Map([...html.matchAll(/id="(\w+)"/g)].map(([, id]) => ["#" + id, new Element()]));
    const lobby = nodes.get("#lobby");
    const scene = nodes.get("#scene");
    const logout = nodes.get("#logout");
    assert(!nodes.has("#username"));
    logout.hidden = true;
    lobby.querySelectorAll = () => prompts;
    const doc = Object.assign(new EventTarget(), {
        querySelector: selector => nodes.get(selector),
        getElementById: id => nodes.get("#" + id),
        createElement: () => new Element(),
        createElementNS: () => new Element(),
    });
    const player = nodes.get("#player");
    const pad = nodes.get("#stick");
    const knob = nodes.get("#knob");
    const sheets = new Set(), frames = [];
    Object.assign(lobby, { clientWidth: 1920, clientHeight: 1080 });
    Object.assign(player, { clientWidth: 235, clientHeight: 314 });
    Object.assign(pad, {
        offsetLeft: 1560, offsetTop: 720, offsetWidth: 300,
        getBoundingClientRect: () => ({ left: 780, top: 360, width: 150 }),
        setPointerCapture(id) { this.pointer = id; },
        hasPointerCapture(id) { return this.pointer === id; },
        releasePointerCapture() { this.pointer = null; },
    });
    knob.offsetWidth = 120;
    nodes.get("#sprite").getContext = () => ({
        clearRect() {},
        drawImage(sheet, x, y, w, h, dx, dy, width, height) {
            assert.deepEqual([w, h, width, height], [384, 512, 384, 512]);
            assert(x + w <= sheet.naturalWidth && y + h <= sheet.naturalHeight);
            frames.push(sheet.clip);
        },
    });
    const film = nodes.get("#composeFilm");
    const draws = [];
    let fades = 0, failDecode = false;
    film.hidden = true;
    nodes.get("#stage").animate = () => { fades++; };
    film.getContext = () => ({
        save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
        clearRect() {}, fillRect() {}, beginPath() {}, rect() {}, clip() {},
        moveTo() {}, lineTo() {}, stroke() {},
        createRadialGradient: () => ({ addColorStop() {} }),
        drawImage(image, x, y, width, height, ...destination) {
            draws.push({ path: image.src, x, y, width, height, destination, image });
        },
    });
    class Image {
        async decode() {
            if (failDecode) throw Error("Missing sheet");
        }
        get src() { return this.path; }
        set src(path) {
            this.path = path;
            if (!this.onload) {
                const data = readFileSync(new URL(path.replace(/^\/art\/(character|lobby)\//,
                    "../../../Assets/$1/final/"), import.meta.url));
                this.naturalWidth = data.readUInt32BE(16);
                this.naturalHeight = data.readUInt32BE(20);
                return;
            }
            assert.match(path, /^\/art\/character\/naturalist_(walk_[a-z]+|turn)_sprite_v\d{3}\.png$/);
            this.clip = path.split("naturalist_")[1].split("_sprite")[0];
            sheets.add(this.clip);
            const data = readFileSync(new URL("../../../Assets/character/final/" + path.split("/").at(-1),
                import.meta.url));
            this.naturalWidth = data.readUInt32BE(16);
            this.naturalHeight = data.readUInt32BE(20);
            this.onload();
        }
    }
    let tick, clock = 0, reads = 0;
    const view = Object.assign(new EventTarget(), {
        document: doc, innerWidth: 960, innerHeight: 540, Image,
        performance: { now: () => clock },
        requestAnimationFrame(callback) { assert(!tick); tick = callback; return 1; },
        cancelAnimationFrame() { tick = null; },
    });
    const heard = [];
    view.fetch = async url => ({ ok: true, arrayBuffer: async () => url });
    view.AudioContext = class {
        state = "running";
        decodeAudioData(path) { return path; }
        createGain() { return { gain: { setTargetAtTime() {} }, connect() {} }; }
        createBufferSource() {
            return { connect() {}, stop() {}, start() { heard.push(this.buffer); } };
        }
    };
    const items = [
        { id: "fox", name: "Fox", archive_number: 1, portrait: "lantern_fox_portrait_v001.png",
            tags: [], outgoing: [{ source: "fox", target: "moth", description: "Follows" }] },
        { id: "moth", name: "Moth", archive_number: 2, portrait: "glimmer_moth_portrait_v001.png",
            tags: [], outgoing: [] },
    ];
    const writes = [], redirects = [], logoutRequests = [];
    let failNextRead = false;
    const globals = {
        document: doc, window: view,
        location: { assign: url => redirects.push(url) },
        confirm: () => true,
        async fetch(path, options) {
            if (path === "/auth/logout") {
                logoutRequests.push(options);
                if (logoutRequests.length === 1) {
                    return { ok: false, json: async () => ({ error: "Try again" }) };
                }
                return { ok: true, json: async () => ({ ok: true }) };
            }
            if (path === "/api/creatures") {
                assert.equal(options.method, "POST");
                assert.equal(options.headers["X-CSRF-Token"], "fixture");
                const values = JSON.parse(options.body);
                writes.push(values);
                items.push({ ...values, id: "jay", creator_id: "test", archive_number: 3, tags: [],
                    outgoing: values.links.map(link => ({ ...link, source: "jay" })) });
                return { ok: true, json: async () => ({ items, key: "jay", actor: "test", username: "Test" }) };
            }
            assert.equal(path, "/api/archive");
            reads++;
            if (failNextRead) {
                failNextRead = false;
                return { ok: false, json: async () => ({ error: "Offline" }) };
            }
            return { ok: true, json: async () => ({ items, username: "Test", csrf: "fixture" }) };
        },
    };
    for (const [name, value] of Object.entries(globals)) {
        const previous = Object.getOwnPropertyDescriptor(globalThis, name);
        t.after(() => {
            if (previous) Object.defineProperty(globalThis, name, previous);
            else delete globalThis[name];
        });
        globalThis[name] = value;
    }
    await import("../../../Assets/character/walking.js");
    await import("../app.js");
    await settle();
    assert.equal(logout.hidden, false);
    assert.deepEqual([...sheets].sort(), ["turn", "walk_back", "walk_front", "walk_left", "walk_right"]);
    assert.equal(frames[0], "turn");
    function key(key, type = "keydown", repeat = false) {
        for (const target of [doc, view]) target.dispatchEvent(Object.assign(new Event(type), { key, repeat }));
    }
    function pointer(type, dx) {
        pad.dispatchEvent(Object.assign(new Event(type), {
            pointerId: 1, button: 0, buttons: 1, pointerType: "touch", clientX: 855 + dx, clientY: 435,
        }));
    }
    function run(count) {
        for (let i = 0; i < count; i++) {
            const callback = tick;
            tick = null;
            clock += 50;
            callback?.(clock);
        }
    }
    function find(matches) {
        const queue = [scene];
        while (queue.length) {
            const node = queue.shift();
            if (matches(node)) return node;
            queue.push(...node.children.filter(child => child instanceof Element));
        }
        assert.fail("Missing element in scene");
    }
    function click(label) {
        const node = find(node => node["aria-label"] === label || node.children.includes(label));
        node.dispatchEvent(new Event("click"));
    }
    function approach(direction, prompt) {
        key(direction);
        for (let i = 0; prompt.hidden && i < 240; i++) run(1);
        key(direction, "keyup");
        assert.equal(prompt.hidden, false);
    }
    archive.dispatchEvent(new Event("click"));
    key("e");
    assert.equal(reads, 1);

    approach("a", archive);
    key("ArrowDown");
    run(50);
    key("ArrowDown", "keyup");
    assert(archive.hidden);
    archive.hidden = false;
    archive.dispatchEvent(new Event("click"));
    key("e");
    assert.equal(reads, 1);
    archive.hidden = true;
    approach("w", archive);
    compose.dispatchEvent(new Event("click"));
    // Even a stale visible button must match the player's current station.
    compose.hidden = false;
    compose.dispatchEvent(new Event("click"));
    compose.hidden = true;
    assert.equal(reads, 1);
    archive.dispatchEvent(new Event("click"));
    key("e");
    await settle();
    assert.equal(reads, 2);
    assert(!film.hidden && archive.hidden);
    run(52);
    assert.equal(scene.children.length, 0);
    key("Escape");
    await settle();
    assert(film.hidden && !archive.hidden && !tick);
    key("e");
    await settle();
    key("e");
    run(83);
    assert.equal(scene.children.length, 0);
    run(1);
    await settle();
    assert(film.hidden && !tick);
    assert.deepEqual(heard.filter(path => path.includes("page")),
        ["./audio/page0.wav", "./audio/page0.wav", "./audio/page1.wav"]);
    const pages = draws.filter(d => d.path.includes("archive_pages"));
    assert.equal(pages.at(-1).y, 800);
    assert(pages.some(d => d.y === 0));
    draws.length = 0;
    assert.equal(scene.children[0].class, "page archive");
    click("001 Fox");
    assert.equal(scene.children[0].class, "page overview");
    click("Explore relationships");
    assert.equal(scene.children[0].class, "page relations");
    key("Escape");
    click("Read full entry");
    assert.equal(scene.children[0].class, "page reading");
    click("Archive");
    assert.equal(scene.children[0].class, "page archive");
    key("Escape");

    // At half scale, dragging 45 screen pixels moves the knob 90 stage pixels.
    pointer("pointerdown", 45);
    assert.equal(knob.style.transform, "translate(90px, 0px)");
    run(200);
    assert.equal(pad.style.opacity, "0.3");
    assert.equal(pad.pointer, 1);
    assert(!compose.hidden);
    assert(archive.hidden);
    key("d");
    compose.dispatchEvent(new Event("click"));
    assert.equal(pad.pointer, null);
    assert.equal(knob.style.transform, "");
    assert(!tick);
    await settle();
    assert.equal(film.hidden, false);
    run(30);
    key("Escape");
    await settle();
    assert(film.hidden && !compose.hidden && !tick);
    assert.equal(nodes.get("#stage").style.opacity, "");
    assert.equal(scene.children.length, 0);
    key("e");
    await settle();
    assert(!film.hidden && compose.hidden);
    key("e");
    key("a");
    run(80);
    assert.equal(scene.children.length, 0);
    run(80);
    await settle();
    assert(film.hidden && !tick);
    assert.equal(fades, 1);
    assert.equal(heard.filter(path => path.includes("quill")).length, 1);
    for (const { image, x, y, width, height, destination } of draws) {
        assert(x >= 0 && x + width <= image.naturalWidth);
        assert(y >= 0 && y + height <= image.naturalHeight);
        assert(destination.every(Number.isFinite));
    }
    const poses = draws.filter(d => d.path.includes("compose_sprite"));
    assert.deepEqual([...new Set(poses.map(d => d.x / 384 + 4 * d.y / 512))],
        [0, 1, 2, 3, 4, 7, 5, 6]);
    assert(draws.some(d => d.path.includes("compose_props") && d.x === 384));
    assert.equal(scene.children[0].class, "page compose");
    const position = [player.style.left, player.style.top];
    key("a");
    pointer("pointerdown", -45);
    run(50);
    assert(!tick);
    assert.equal(pad.pointer, null);
    click("+ Add connection");
    click("002 Moth");
    click("Edit notes");
    assert.equal(scene.children[0].class, "page note");
    key("e");
    await settle();
    assert.equal(reads, 5);
    key("Escape");
    assert.equal(scene.children[0].class, "page compose");
    for (const [name, value] of Object.entries({
        name: "Weather Jay", habitat: "Peaks", habits: "Follows storms", description: "Blue feathers",
    })) {
        const input = find(node => node.name === name);
        input.value = value;
        input.dispatchEvent(new Event("input"));
    }
    find(node => node.class === "editor").dispatchEvent(new Event("submit"));
    await settle();
    assert.equal(writes.length, 1);
    assert.equal(writes[0].name, "Weather Jay");
    assert.deepEqual(writes[0].links, [{ target: "moth", description: "" }]);
    assert.equal(scene.children[0].class, "page overview");
    key("Escape");
    assert.equal(lobby.hidden, false);
    key("a", "keydown", true);
    pointer("pointermove", -45);
    run(30);
    assert.deepEqual([player.style.left, player.style.top], position);
    // Escape cancels a pending visit. A failed visit must also unlock the walker.
    key("e");
    key("Escape");
    await settle();
    assert.equal(lobby.hidden, false);
    failNextRead = true;
    key("e");
    await settle();
    assert.equal(nodes.get("#status").textContent, "Offline");
    failDecode = true;
    key("e");
    await settle();
    assert.equal(scene.children[0].class, "page compose");
    assert(film.hidden && !tick);
    key("Escape");
    key("ArrowLeft");
    run(80);
    assert(parseFloat(player.style.left) < parseFloat(position[0]));
    assert.equal(pad.style.opacity, "");
    assert.deepEqual(new Set(frames), sheets);

    logout.dispatchEvent(new Event("click"));
    assert.equal(logout.disabled, true);
    await settle();
    assert.equal(logout.disabled, false);
    assert.equal(nodes.get("#status").textContent, "Try again");
    assert.deepEqual(redirects, []);
    logout.dispatchEvent(new Event("click"));
    await settle();
    assert.equal(logoutRequests.length, 2);
    for (const options of logoutRequests) {
        assert.equal(options.method, "POST");
        assert.equal(options.headers["X-CSRF-Token"], "fixture");
    }
    assert.deepEqual(redirects, ["/auth/login"]);
});
