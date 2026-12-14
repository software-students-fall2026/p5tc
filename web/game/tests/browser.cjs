// Run with Playwright installed as a development tool. Requests stay in-process.
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { join } = require("node:path");
const { chromium } = require("playwright");

const root = join(__dirname, "..", "..", "..");
const base = "https://field-archives.test";
const files = new Map([
    ["/game/", ["web/game/index.html", "text/html"]],
    ["/game/site.css", ["web/game/site.css", "text/css"]],
    ...["app", "model", "views"].map(name => [`/game/${name}.js`,
        [`web/game/${name}.js`, "application/javascript"]]),
]);

function row(id, name, creator, slot, outgoing = []) {
    return { id, name, creator_id: creator, author: creator, archive_number: slot,
        habitat: "Mistwood", habits: "Emerges at dusk", description: "A woodland specimen.",
        tags: [], portrait: "unknown_portrait_v001.png", revision: 1, outgoing };
}

async function run() {
    const browser = await chromium.launch(process.env.ARCHIVE_BROWSER_CHANNEL
        ? { channel: process.env.ARCHIVE_BROWSER_CHANNEL } : {});
    try {
        const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        const items = [
            row("fox", "Lantern Fox", "player", 1, [{ source: "fox", target: "moth", description: "" }]),
            row("moth", "Glimmer Moth", "system", 2, [{ source: "moth", target: "fox", description: "Moth note" }]),
        ];
        let reads = 0;
        let writes = 0;
        let releaseArchive;
        const firstArchive = new Promise(resolve => { releaseArchive = resolve; });
        await page.route("**/*", async route => {
            const request = route.request();
            const url = new URL(request.url());
            if (url.origin !== base) return route.abort();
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
        await page.keyboard.down("a");
        await page.locator('[data-station="archive"]').waitFor();
        await page.keyboard.up("a");
        assert.equal(await page.locator("#username").textContent(), "");
        assert.ok(await page.locator("#player").evaluate(node => node.complete && node.naturalWidth > 0));
        await page.keyboard.press("e");
        releaseArchive();
        await page.getByRole("heading", { name: "Field Archives" }).waitFor();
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
        await page.keyboard.down("d");
        await page.locator('[data-station="compose"]').waitFor();
        await page.keyboard.up("d");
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
        await page.setViewportSize({ width: 900, height: 900 });
        const box = await page.locator("#stage").boundingBox();
        assert.ok(Math.abs(box.width / box.height - 16 / 9) < 0.01);
        assert.ok(box.y > 0);
        const panels = await profile.boundingBox();
        assert.ok(panels.height > box.height * 0.75);
        assert.deepEqual(errors, []);
        console.log("Browser smoke passed: hall, arrows, ownership, creating, saving and resize");
    } finally {
        await browser.close();
    }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
