// A shown cost or limit is everything the readers recorded. Rows below have the shape of the real reader rows where one ability
// (Compelling Fate) lost one of its two costs, and which one survived depended on row order.
import test from "node:test";
import assert from "node:assert/strict";
import {buildDossier} from "../prototypes/world-atlas/reader-dossier.mjs";
import {digestWorld} from "../prototypes/world-atlas/reader-findings.mjs";

const rule = (chapter, p, costs, extra = {}) => ({id: "coi.ability.compelling-fate", name: "Compelling Fate", kind: "ability", conditions: [], steps: [],
    inputs: [], products: [], costs, results: [], limits: [], consequences: [], who: [], label: "S", locator: `en b1 c${chapter} p${p}`, ...extra});
const UNSIZED = {what: "Spirituality", label: "T", locator: "en b1 c720 p17"};
const SIZED = {what: "Spirituality", amount: 0.33, unit: "spirituality", label: "T", locator: "en b1 c895 p35"};
const rows = () => [rule(720, 19, [UNSIZED]), rule(895, 34, [SIZED])];
const book = {key: "coi", world: "lotm", type: "html"};
const dossier = list => buildDossier(book, {rows: {census: [], fights: [], clues: [], threads: [], layers: [],
    rules: list.map((row, i) => ({row, src: {file: `coic${row.locator.match(/c(\d+)/)[1]}_rules.jsonl`, prefix: "coic", pass: "rules", kind: "rules"}}))}, coverage: {shards: 2}});
const seen = costs => costs.map(c => [c.amount ?? null, c.unit ?? null, c.locator]).sort((a, b) => a[2].localeCompare(b[2]));
const BOTH = [[null, null, "en b1 c720 p17"], [0.33, "spirituality", "en b1 c895 p35"]];

for (const [order, list] of [["as read", rows()], ["reversed", rows().reverse()]]) {
    test(`dossier keeps both recorded costs, rows ${order}`, () => {
        assert.deepEqual(seen(dossier(list).abilities[0].costs), BOTH);
    });
    test(`world record keeps both recorded costs, rows ${order}`, () => {
        const world = digestWorld({world: "lotm", shards: list.map((row, i) => ({prefix: "s" + i, census: [], rules: [row]}))});
        assert.deepEqual(seen(world.rules[0].costs), BOTH);
    });
}

test("dossier does not stop at twelve limits or counters, and row order does not change the page", () => {
    const list = Array.from({length: 20}, (_, i) => rule(100 + i, 1, [], {limits: ["limit " + i],
        ability: {counters: [{what: "counter " + i, locator: `en b1 c${100 + i} p1`}], rank: "rank " + i, locator: `en b1 c${100 + i} p1`}}));
    const a = dossier(list).abilities[0];
    assert.deepEqual([a.limits.length, a.counters.length, a.rank.length], [20, 20, 20]);
    assert.deepEqual(dossier([...list].reverse()).abilities, dossier(list).abilities);
});

test("world record keeps non-Latin ingredients, textual prices, worded wants and unsized recipe conflicts", () => {
    const ingredient = (p, qty) => ({id: "w.rule.ink", name: "Ink", kind: "craft", label: "S", locator: `zh b1 c1 p${p}`,
        inputs: [{item: "墨汁", qty, unit: "份"}], costs: [{what: "a long cost " + "word ".repeat(40)}], minutes: qty * 10, ritual: {needed: qty > 1}});
    const world = digestWorld({world: "w", shards: [{prefix: "a", census: [{id: "w.price.bun", kind: "price", amount: {value: "ten", unit: "coin"}, label: "Bun", firstMention: "en b1 c1 p1"}],
        rules: [ingredient(1, 1)], people: [{id: "w.person.a", wants: [{text: "a quiet week", label: "S", locator: "en b1 c1 p2"}], locator: "en b1 c1 p1"}]},
        {prefix: "b", census: [], rules: [ingredient(2, 3)]}]});
    const rule = world.rules.find(r => r.id === "w.rule.ink"), byId = id => world.entities.find(e => e.id === id);
    assert.equal(rule.inputs[0].label, "墨汁");
    assert.deepEqual([rule.inputs[0].qty, rule.inputs[0].also.map(v => v.qty)], [1, [3]]);
    assert.deepEqual([rule.minutes, rule.otherMinutes, rule.ritual], [10, [30], true]);
    assert.ok(rule.costs[0].what.endsWith("word") && rule.costs[0].what.length > 200);
    assert.equal(byId("w.price.bun").amountRecords[0].value, "ten");
    assert.deepEqual(byId("w.person.a").wants, [{what: "a quiet week", label: "S", locator: "en b1 c1 p2"}]);
});
