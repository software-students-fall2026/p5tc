// Run with Playwright installed as a development tool. Requests stay in-process.
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { join } = require("node:path");
const { chromium } = require("playwright");

const root = join(__dirname, "..", "..", "..");
const base = "https://field-archives.test";
const sounds = ["step0", "step1", "step2", "step3", "page0", "page1", "quill", "room"]
    .map(name => `/game/audio/${name}.wav`);
const files = new Map([
    ["/game/", ["web/game/index.html", "text/html"]],
    ["/game/archive.js", ["web/game/archive.js", "application/javascript"]],
    ["/game/site.css", ["web/game/site.css", "text/css"]],
    ["/game/fonts/Mali-SemiBold.ttf", ["web/game/fonts/Mali-SemiBold.ttf", "font/ttf"]],
    ["/game/walking.css", ["Assets/character/walking.css", "text/css"]],
    ["/game/walking.js", ["Assets/character/walking.js", "application/javascript"]],
    ...["app", "compose", "model", "sound", "views"].map(name => [`/game/${name}.js`,
        [`web/game/${name}.js`, "application/javascript"]]),
    ...sounds.map(path => [path, ["web" + path, "audio/wav"]]),
]);

function row(id, name, creator, slot, outgoing = []) {
    return { id, name, creator_id: creator, author: creator, archive_number: slot,
        habitat: "Mistwood", habits: "Emerges at dusk", description: "A woodland specimen.",
        tags: [], portrait: "unknown_portrait_v001.png", revision: 1, outgoing };
}

async function resizeStage(page, width, height) {
    await page.setViewportSize({ width, height });
    // The archive uses the scaled stage. The lobby can reserve space for controls.
    await page.waitForFunction(({ width, height }) => {
        const box = document.querySelector("#stage").getBoundingClientRect();
        if (!document.querySelector("#lobby").hidden) {
            return box.width <= width + .5 && box.height <= height + .5 &&
                Math.abs(box.width / box.height - 16 / 9) < .001;
        }
        const scale = Math.min(width / 1920, height / 1080);
        return Math.abs(box.width - 1920 * scale) < 0.5 && Math.abs(box.height - 1080 * scale) < 0.5;
    }, { width, height });
}

async function run() {
    const browser = await chromium.launch(process.env.ARCHIVE_BROWSER_CHANNEL
        ? { channel: process.env.ARCHIVE_BROWSER_CHANNEL } : {});
    try {
        const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: true });
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        const loadedSounds = new Set();
        page.on("response", response => {
            const path = new URL(response.url()).pathname;
            if (response.ok() && response.headers()["content-type"] === "audio/wav") {
                loadedSounds.add(path);
            }
        });
        const items = [
            row("fox", "Lantern Fox", "player", 1, [{ source: "fox", target: "moth", description: "" }]),
            row("moth", "Glimmer Moth", "system", 2, [{ source: "moth", target: "fox", description: "Moth note" }]),
        ];
        let reads = 0;
        let writes = 0;
        let logouts = 0;
        let releaseArchive;
        const firstArchive = new Promise(resolve => { releaseArchive = resolve; });
        await page.route("**/*", async route => {
            const request = route.request();
            const url = new URL(request.url());
            if (url.origin !== base) return route.abort();
            if (url.pathname === "/auth/logout") {
                assert.equal(request.method(), "POST");
                assert.equal(request.headers()["x-csrf-token"], "fixture");
                logouts++;
                return route.fulfill({ json: { ok: true } });
            }
            if (url.pathname === "/auth/login") {
                return route.fulfill({ contentType: "text/html", body: "<h1>Sign in</h1>" });
            }
            let key = "";
            if (url.pathname === "/api/creatures") {
                assert.equal(request.method(), "POST");
                assert.equal(request.headers()["x-csrf-token"], "fixture");
                const { links, ...data } = request.postDataJSON();
                assert.deepEqual(links, [{ target: "fox", description: "" }]);
                key = "jay";
                items.push({
                    ...row(key, data.name, "player", 3), ...data, tags: [],
                    outgoing: links.map(link => ({ ...link, source: key })),
                });
                writes++;
            } else if (url.pathname === "/api/creatures/fox") {
                assert.equal(request.method(), "PUT");
                assert.equal(request.headers()["x-csrf-token"], "fixture");
                assert.equal(request.headers()["x-revision"], String(items[0].revision));
                const { links, ...data } = request.postDataJSON();
                assert.deepEqual(links.map(link => link.target), ["moth"]);
                Object.assign(items[0], data, {
                    tags: [], revision: items[0].revision + 1,
                    outgoing: links.map(link => ({ ...link, source: "fox" })),
                });
                key = "fox";
                writes++;
            }
            if (url.pathname === "/api/archive" || key) {
                if (!key && ++reads === 1) {
                    await firstArchive;
                }
                return route.fulfill({ json: { items, key, actor: "player", username: "Naturalist", csrf: "fixture" } });
            }
            if (url.pathname.startsWith("/art/") && url.pathname.endsWith(".png")) {
                const parts = url.pathname.slice(5).split("/");
                assert.ok(["lobby", "ui", "creatures", "character"].includes(parts[0]));
                assert.match(parts[1], /^[a-z0-9_]+\.png$/);
                const body = await readFile(join(root, "Assets", parts[0], "final", parts[1]));
                return route.fulfill({ contentType: "image/png", body });
            }
            if (files.has(url.pathname)) {
                const [file, contentType] = files.get(url.pathname);
                return route.fulfill({ contentType, body: await readFile(join(root, file)) });
            }
            return route.fulfill({ status: 404 });
        });

        await page.goto(base + "/game/", { waitUntil: "domcontentloaded" });
        await page.getByRole("img", { name: "Field naturalist" }).waitFor();
        await page.waitForFunction(() => document.querySelector("#player").style.left === "50%");
        assert.ok(await page.locator("#sprite").evaluate(canvas =>
            canvas.getContext("2d").getImageData(192, 230, 1, 1).data[3] > 0));
        assert.equal(await page.locator("[data-station]:visible").count(), 0);
        await page.keyboard.down("ArrowLeft");
        await page.locator('[data-station="archive"]').waitFor();
        await page.keyboard.up("ArrowLeft");
        await page.keyboard.down("s");
        await page.locator('[data-station="archive"]').waitFor({ state: "hidden" });
        await page.keyboard.up("s");
        await page.keyboard.press("e");
        await page.keyboard.down("w");
        await page.locator('[data-station="archive"]').waitFor();
        await page.keyboard.up("w");
        const logout = page.getByRole("button", { name: "Log out" });
        assert.equal(await logout.isVisible(), false);
        await page.getByRole("button", { name: "Open Archive" }).click();
        releaseArchive();
        await page.locator("#composeFilm").waitFor();
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: "Open Archive" }).waitFor();
        await page.locator(".station-archive label").tap();
        await page.locator("#composeFilm").waitFor();
        await page.getByRole("heading", { name: "Field Archives" }).waitFor();
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: "Open Archive" }).waitFor();
        assert.ok(await logout.isVisible());
        assert.ok(await page.evaluate(async () =>
            (await document.fonts.load("600 18px Mali", "Archive Compose")).length === 1));
        assert.equal(await page.locator("html").evaluate(el => getComputedStyle(el).backgroundColor),
            "rgb(41, 27, 20)");
        for (const [width, height] of [[320, 568], [390, 844], [480, 320], [568, 320], [844, 390],
            [768, 1024], [1024, 768], [1920, 810]]) {
            await resizeStage(page, width, height);
            const controls = [".station-archive", ".station-compose", "#stick", ".hints", "#logout",
                '[data-station="archive"]'];
            const boxes = [];
            for (const selector of controls) {
                const box = await page.locator(selector).boundingBox();
                assert.ok(box && box.x >= 0 && box.y >= 0 &&
                    box.x + box.width <= width && box.y + box.height <= height, selector);
                boxes.push(box);
            }
            const [archive, compose, pad, hints, exit, prompt] = boxes;
            for (const selector of [".station-archive", ".station-compose", "#logout"]) {
                const parent = page.locator(selector);
                const frame = await parent.boundingBox();
                const label = await parent.locator(":scope > :is(label, span)").boundingBox();
                for (const [axis, size] of [["x", "width"], ["y", "height"]]) {
                    const offset = label[axis] - frame[axis] + (label[size] - frame[size]) / 2;
                    assert.ok(Math.abs(offset) < 1, selector + " centered on " + axis);
                }
            }
            assert.ok(prompt.width >= 44 && prompt.height >= 44 && exit.height >= 44);
            if (height === 320) {
                const size = `${width}×${height}`;
                const text = await logout.locator("span").boundingBox();
                assert.ok(text.x >= exit.x + 8 && text.x + text.width <= exit.x + exit.width - 8,
                    `Log out label needs horizontal padding at ${size}`);
                assert.ok(exit.y + exit.height + 8 <= hints.y, `Log out crowds hints at ${size}`);
                assert.ok(hints.y + hints.height + 8 <= pad.y, `Hints crowd joystick at ${size}`);
            }
            assert.ok(archive.x + archive.width < compose.x);
            if (width <= 1024) {
                const hall = await page.locator("#lobby").boundingBox();
                for (const control of [pad, hints]) {
                    assert.ok(control.x >= hall.x + hall.width || control.y >= hall.y + hall.height);
                }
                assert.ok(hints.x + hints.width < pad.x || hints.y + hints.height < pad.y);
                const player = await page.locator("#player").boundingBox();
                assert.ok(prompt.y + prompt.height < player.y);
            }
        }
        await resizeStage(page, 1280, 720);
        assert.equal(await page.locator("#lobby").getByText("Naturalist", { exact: true }).count(), 0);
        await page.keyboard.press("e");
        await page.getByRole("button", { name: "001 Lantern Fox" }).click();
        const profile = page.locator(".overview-panels");
        const graph = profile.locator(".graph-preview");
        const record = profile.locator(".reading-preview");
        const headerBounds = await page.locator(".page-header").boundingBox();
        const graphBounds = await graph.boundingBox();
        const recordBounds = await record.boundingBox();
        assert.ok(graphBounds.y >= headerBounds.y + headerBounds.height);
        assert.ok(recordBounds.x >= graphBounds.x + graphBounds.width);
        assert.ok(graphBounds.height > 400 && recordBounds.height > 400);
        assert.equal(await profile.getByText("Moth note", { exact: true }).count(), 0);
        assert.equal(await profile.getByText("No record yet", { exact: true }).count(), 1);
        await page.getByRole("button", { name: "Explore relationships" }).click();
        const relationGraph = page.locator(".graph-page .graph");
        assert.equal(await relationGraph.locator("svg polygon").count(), 2);
        const middle = await relationGraph.locator("svg line").first().evaluate(line => {
            const x = (Number(line.getAttribute("x1")) + Number(line.getAttribute("x2"))) / 2;
            const y = (Number(line.getAttribute("y1")) + Number(line.getAttribute("y2"))) / 2;
            const box = line.ownerSVGElement.getBoundingClientRect();
            return [box.x + x / 1000 * box.width, box.y + y / 620 * box.height];
        });
        await page.mouse.click(...middle);
        assert.ok(await page.getByRole("heading", { name: "Relationships" }).isVisible());
        await page.getByRole("button", { name: "002 Glimmer Moth" }).click();
        await profile.getByText("Moth note", { exact: true }).waitFor();
        await profile.getByRole("button", { name: "Read full entry" }).click();
        await page.locator(".record .profile-connections").getByText("Moth note", { exact: true }).waitFor();
        await page.keyboard.press("Escape");
        assert.equal(await page.getByRole("button", { name: "Edit entry" }).count(), 0);
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: "Edit entry" }).click();
        await page.getByRole("button", { name: "Edit notes" }).click();
        await page.getByLabel("Description (optional)").fill("Travels with foxes.");
        await page.getByRole("button", { name: "Confirm", exact: true }).click();
        await page.getByRole("button", { name: "Save entry" }).click();
        await page.getByRole("heading", { name: "Field Notes" }).waitFor();
        await profile.getByText("Travels with foxes.", { exact: true }).waitFor();
        assert.equal(await profile.getByText("Moth note", { exact: true }).count(), 0);
        assert.equal(items[0].outgoing[0].description, "Travels with foxes.");
        assert.equal(items[1].outgoing[0].description, "Moth note");
        assert.equal(writes, 1);
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await resizeStage(page, 960, 540);
        const stick = await page.locator("#stick").boundingBox();
        await page.mouse.move(stick.x + stick.width / 2, stick.y + stick.height / 2);
        await page.mouse.down();
        await page.mouse.move(stick.x + stick.width, stick.y + stick.height / 2);
        await page.locator('[data-station="compose"]').waitFor();
        await page.mouse.up();
        assert.equal(await page.locator("#stick").evaluate(el => getComputedStyle(el).opacity), "1");
        await page.keyboard.press("e");
        const film = page.locator("#composeFilm");
        await film.waitFor();
        assert.equal(await page.locator("#player").isVisible(), false);
        await page.keyboard.press("Escape");
        await film.waitFor({ state: "hidden" });
        await page.getByRole("button", { name: "Open Compose" }).tap();
        await film.waitFor();
        await page.keyboard.press("e");
        await page.getByRole("heading", { name: "Compose a Field Record" }).waitFor();
        await page.getByLabel("Name", { exact: true }).fill("Weather Jay");
        await page.getByLabel("Habitat", { exact: true }).fill("Cloudstep Peaks");
        await page.getByLabel("Habits", { exact: true }).fill("Follows storms at dawn.");
        await page.getByLabel("Description", { exact: true }).fill("Feathers gather rain.");
        await page.getByRole("button", { name: "+ Add connection" }).click();
        await page.getByRole("button", { name: "001 Lantern Fox" }).click();
        await page.getByRole("button", { name: "Save entry" }).click();
        await page.getByRole("heading", { name: "Field Notes" }).waitFor();
        await page.getByRole("heading", { name: "Weather Jay" }).waitFor();
        assert.equal(writes, 2);
        await resizeStage(page, 900, 900);
        const box = await page.locator("#stage").boundingBox();
        assert.ok(Math.abs(box.width / box.height - 16 / 9) < 0.01);
        assert.ok(box.y > 0);
        const panels = await profile.boundingBox();
        assert.ok(panels.height > box.height * 0.75);
        await page.keyboard.press("Escape");
        assert.deepEqual(loadedSounds, new Set(sounds));
        const mute = page.getByRole("button", { name: "Mute lobby", exact: true });
        assert.equal(await mute.getAttribute("aria-pressed"), "false");
        await mute.click();
        assert.equal(await mute.getAttribute("aria-pressed"), "true");
        await page.reload();
        await logout.waitFor();
        assert.equal(await mute.getAttribute("aria-pressed"), "true");
        assert.equal(await mute.getAttribute("title"), "Unmute lobby");
        const room = page.waitForResponse(base + "/game/audio/room.wav");
        await mute.click();
        assert.equal(await mute.getAttribute("aria-pressed"), "false");
        assert.ok((await room).ok());
        await logout.click();
        await page.waitForURL(base + "/auth/login");
        assert.equal(logouts, 1);
        assert.deepEqual(errors, []);
        console.log("Browser checks passed for movement, stations, saving, resize, sound, mute reload and logout");
    } finally {
        await browser.close();
    }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
