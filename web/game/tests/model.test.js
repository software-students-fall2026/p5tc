import test from "node:test";
import assert from "node:assert/strict";
import { connections, createDraft, graphPositions, Navigation, nearby, owns } from "../model.js";

test("station access requires both feet position and depth at the correct furniture", () => {
    assert.equal(nearby({ x: 530, y: 864 }), "archive");
    assert.equal(nearby({ x: 531, y: 869 }), undefined);
    assert.equal(nearby({ x: 340, y: 905 }), undefined);
    assert.equal(nearby({ x: 148, y: 904 }), "archive");
    assert.equal(nearby({ x: 1375, y: 878 }), "compose");
    assert.equal(nearby({ x: 1772, y: 918 }), "compose");
    assert.equal(nearby({ x: 1565, y: 877 }), undefined);
    assert.equal(nearby({ x: 1565, y: 919 }), undefined);
    assert.equal(nearby({ x: 960, y: 869 }), undefined);
});

test("Back restores the original graph and cabinet scroll", () => {
    const nav = new Navigation();
    nav.push("archive");
    nav.page.scroll = 290;
    nav.push("overview", "a");
    nav.push("relations", "a");
    nav.page.index = 1;
    nav.push("overview", "b");
    nav.push("reading", "b");
    nav.back();
    nav.back();
    assert.deepEqual([nav.page.name, nav.page.key, nav.page.index], ["relations", "a", 1]);
    nav.archive();
    assert.equal(nav.page.scroll, 290);
    nav.back();
    nav.back();
    assert.equal(nav.page.name, "lobby");
});

test("the graph displays both directions while drafts only edit outgoing links", () => {
    const a = { id: "a", name: "Fox", creator_id: "one", author: "Author A", tags: ["Forest"],
        outgoing: [{ source: "a", target: "c", description: "" }] };
    const c = { id: "c", author: "Author C", creator_id: "two",
        outgoing: [{ source: "c", target: "a", description: "Follows in winter" }] };
    const [pair] = connections([a, c], "a").values();
    assert.deepEqual(pair.map(edge => edge.source), ["a", "c"]);
    const draft = createDraft(a);
    assert.equal(draft.tags, "Forest");
    assert.deepEqual(draft.links, [{ target: "c", description: "" }]);
    draft.links[0].description = "Changed";
    assert.equal(a.outgoing[0].description, "");
    assert.equal(owns(a, "one"), true);
    assert.equal(owns(a, "two"), false);
    assert.equal(createDraft().links.length, 0);
});

test("up to eight cards fit at distinct positions", () => {
    for (let n = 0; n <= 8; n++) {
        const points = graphPositions(n);
        assert.equal(new Set(points.map(String)).size, n);
        assert.ok(points.every(([x, y]) => x > 0 && y > 0 && x < 1000 && y < 620));
    }
});
