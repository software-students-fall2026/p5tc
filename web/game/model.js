export const WIDTH = 1920;
export const HEIGHT = 1080;
export const STATIONS = { archive: 340, compose: 1565 };
export const FIELDS = { name: 60, habitat: 60, habits: 500, description: 4000, tags: 300 };

export function nearby(x) {
    return Object.keys(STATIONS).find(name => Math.abs(STATIONS[name] - x) <= 190);
}

export function advance(player, keys, seconds) {
    const direction = Number(keys.has("d")) - Number(keys.has("a"));
    if (!direction) return player;
    const x = Math.max(90, Math.min(1830, player.x + direction * 510 * seconds));
    return { x, facing: direction };
}

export function connections(items, id) {
    const pairs = new Map();
    for (const item of items) {
        for (const edge of item.outgoing) {
            if (edge.source !== id && edge.target !== id) continue;
            const other = edge.source === id ? edge.target : edge.source;
            if (!pairs.has(other)) pairs.set(other, []);
            pairs.get(other).push(edge);
        }
    }
    return pairs;
}

export function owns(item, actor) {
    return Boolean(item && actor && item.creator_id === actor);
}

export function createDraft(item) {
    const fields = Object.fromEntries(Object.keys(FIELDS).map(field => [field, item?.[field] ?? ""]));
    return {
        ...fields, tags: (item?.tags ?? []).join(", "),
        portrait: item?.portrait ?? "unknown_portrait_v001.png",
        links: (item?.outgoing ?? []).map(({ target, description }) => ({ target, description })),
    };
}

export class Navigation {
    pages = [{ name: "lobby", scroll: 0 }];
    get page() { return this.pages.at(-1); }
    push(name, key) {
        this.pages.push({ name, key, scroll: 0, index: 0 });
    }
    back() {
        if (this.pages.length > 1) this.pages.pop();
    }
    archive() {
        while (this.pages.length > 1 && this.page.name !== "archive") this.back();
        if (this.page.name !== "archive") this.push("archive");
    }
}

export function graphPositions(count) {
    if (count <= 2) return [[198, 430], [802, 210]].slice(0, count);
    if (count <= 4) return [[200, 190], [170, 450], [800, 190], [830, 450]].slice(0, count);
    return [[200, 145], [800, 145], [200, 475], [800, 475],
        [500, 125], [500, 495], [130, 310], [870, 310]].slice(0, count);
}
