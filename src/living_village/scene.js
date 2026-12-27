// The Village as data: places, homes, people, ties. Shared laws name none of them. The people are
// the ones neighbors_content.js already has; Corrie, who carries supplies through, drives the Town
// cart. Numbers are saved with the world (houses and minds carry their own), so changing one here
// changes new worlds only. Units: flour is the native Bread recipe's (5 to a loaf); a measure of
// grain grinds to a measure of flour; coin is the native small coin (a loaf is worth about 40).
import {DAY, PACKS, stock, want} from './vocabulary.js';

export const SCENE = Object.freeze({
    loaf: 5,                                   // flour in one loaf (native recipe)
    places: {
        lane: 'the well', shop: 'Dunstan’s shop', mill: 'the mill', field: 'the field', woods: 'the woods',
        workshop: 'Wend’s workshop', elder: 'Hesk’s house', gate: 'the gate', holding: 'your place', road: 'the Town road'},
    // Minutes on foot. Mill, field, woods and holding match the native travel times.
    links: [['lane', 'shop', 3], ['lane', 'elder', 3], ['lane', 'workshop', 5], ['lane', 'gate', 6], ['lane', 'mill', 30],
        ['lane', 'field', 15], ['lane', 'woods', 40], ['lane', 'holding', 10], ['field', 'mill', 25], ['gate', 'road', 240]],
    // A house: goods in the larder; `keep` what it likes to hold; `sells` {price}; `buys` {price}; `spend` a week's coin.
    // `works` are jobs its people can do: half a day turns `takes` into `gives`, up to `most` times over. `oven` lets flour become bread there.
    houses: {
        dunstan: {name: 'Dunstan', at: 'shop', members: ['dunstan'], oven: true, open: true, spend: 260,
            goods: {bread: 8, flour: 60, grain: 0, coin: 300, wood: 0, cloth: 3, stool: 0},
            keep: {bread: 10, flour: 70}, sells: {bread: 36, cloth: 95}, buys: {flour: 5}, piece: {does: 'a plaited loaf as long as his arm', needs: {flour: 10}},
            works: [{id: 'bake', at: 'shop', takes: {flour: 5}, gives: {bread: 1}, most: 8}]},
        pennicks: {name: 'the Pennicks', at: 'mill', members: ['red', 'gray'], oven: true, open: true, spend: 240,
            goods: {bread: 5, flour: 80, grain: 60, coin: 260, wood: 0, cloth: 1, stool: 0},
            keep: {flour: 110, grain: 90}, sells: {flour: 5}, buys: {grain: 2}, piece: {does: 'a sack of flour ground twice, fine as dust', needs: {grain: 10}},
            works: [{id: 'grind', at: 'mill', takes: {grain: 1}, gives: {flour: 1}, most: 50, tool: 'wheel', wear: 3},
                {id: 'bake', at: 'mill', takes: {flour: 5}, gives: {bread: 1}, most: 6}]},
        hesk: {name: 'Hesk', at: 'elder', members: ['hesk'], oven: true, spend: 90,
            goods: {bread: 2, flour: 15, grain: 40, coin: 160, wood: 0, cloth: 1, stool: 0},
            keep: {grain: 60}, sells: {}, buys: {}, tithe: 10,      // one measure in ten reaped goes to the elder's bin
            works: [{id: 'bake', at: 'elder', takes: {flour: 5}, gives: {bread: 1}, most: 4}]},
        wend: {name: 'Wend', at: 'workshop', members: ['wend'], spend: 260,
            goods: {bread: 2, flour: 0, grain: 0, coin: 120, wood: 6, cloth: 1, stool: 2},
            keep: {wood: 8}, makes: {stool: 5}, sells: {}, buys: {wood: 9}, piece: {does: 'a stool with a hare carved along the edge', needs: {wood: 2}},
            works: [{id: 'carve', at: 'workshop', takes: {wood: 2}, gives: {stool: 1}, most: 1},
                {id: 'fell', at: 'woods', takes: {}, gives: {wood: 1}, most: 6}]},
        harl: {name: 'Harl', at: 'gate', members: ['harl'], spend: 260,
            goods: {bread: 2, flour: 0, grain: 0, coin: 130, wood: 0, cloth: 1, stool: 0},
            keep: {}, sells: {}, buys: {}, works: [{id: 'fell', at: 'woods', takes: {}, gives: {wood: 1}, most: 5}]},
        cart: {name: 'the Town cart', at: 'road', members: ['corrie'], beyond: true, open: true, spend: 100,
            goods: {bread: 0, flour: 0, grain: 0, coin: 0, wood: 0, cloth: 0, stool: 0},
            keep: {}, sells: {flour: 7, cloth: 80, bread: 46}, buys: {stool: 95, flour: 4, wood: 8, bread: 26}, works: []},
        player: {name: 'you', at: 'holding', members: ['player'], player: true, spend: 100,
            goods: {bread: 0, flour: 0, grain: 0, coin: 0, wood: 0, cloth: 0, stool: 0}, keep: {}, sells: {}, buys: {}, works: []},
    },
    // The field grows for whoever reaps it. Rats and weather take from the growth, by the day's draw.
    // `weeks` is the crop's own year in small, in hundredths: full, falling off, the hungry gap before the new grain, then plenty.
    // Which week a world is met in is its own (people.js, fieldTurn).
    field: {ripe: 50, most: 110, grow: 48, weeks: [105, 95, 70, 40, 30, 55, 120, 130], reap: 36, poor: 100, rats: 16},
    // The only open edge. She comes, stays a day at the well and goes. Draws decide lateness.
    cart: {first: 4, every: 6, late: 3, load: {flour: 60, cloth: 4, bread: 4, coin: 900}, from: 600, to: 960,
        // What Town pays and asks this time, drawn each visit between these.
        pays: {bread: [22, 56], flour: [3, 7], stool: [60, 110], wood: [5, 9]}, asks: {flour: [6, 10], bread: [40, 56], cloth: [65, 95]}},
    // Coin owed each week to the watch, house by house.
    watch: {to: 'harl', every: 7, dues: {dunstan: 70, pennicks: 60, wend: 40, hesk: 60}},
    notes: {dunstan: 80, pennicks: 90},                  // owed to Town each cart: a supplier’s note, the rent on the mill
    // Owed on the first morning: [by, to, good, how much, due day]. The flour is what the quarrel is about.
    promises: [['dunstan', 'red', 'coin', 180, 8], ['harl', 'hesk', 'bread', 3, 6]],
    // Traits run 0 to 10. `mouth` is how freely a person talks. `they` are the words used of them.
    people: {
        dunstan: {name: 'Dunstan', house: 'dunstan', they: ['he', 'him', 'his'], keeps: 'shop',
            tr: {honest: 5, bold: 3, proud: 5, warm: 4, mouth: 6, thrift: 8, craft: 7, spite: 5}, dreams: ['stall', 'scale']},
        red: {name: 'Red', house: 'pennicks', they: ['they', 'them', 'their'], keeps: 'shop',
            tr: {honest: 7, bold: 5, proud: 7, warm: 5, mouth: 5, thrift: 7, craft: 8, spite: 7}, dreams: ['paddle', 'race']},
        gray: {name: 'Gray', house: 'pennicks', they: ['he', 'him', 'his'],
            tr: {honest: 4, bold: 7, proud: 3, warm: 7, mouth: 8, thrift: 3, craft: 5, spite: 3}, dreams: ['lessons', 'dog']},
        hesk: {name: 'Hesk', house: 'hesk', they: ['he', 'him', 'his'],
            tr: {honest: 7, bold: 2, proud: 8, warm: 6, mouth: 9, thrift: 5, craft: 4, spite: 6}, dreams: ['supper', 'waypost', 'letter']},
        wend: {name: 'Wend', house: 'wend', they: ['he', 'him', 'his'],
            tr: {honest: 6, bold: 4, proud: 9, warm: 4, mouth: 2, thrift: 5, craft: 9, spite: 5}, dreams: ['chair', 'roof']},
        harl: {name: 'Harl', house: 'harl', they: ['she', 'her', 'her'], keeps: 'night',
            tr: {honest: 8, bold: 9, proud: 6, warm: 5, mouth: 3, thrift: 3, craft: 5, spite: 4}, dreams: ['fence', 'drill']},
        corrie: {name: 'Corrie', house: 'cart', they: ['she', 'her', 'her'], keeps: 'cart',
            tr: {honest: 7, bold: 6, proud: 4, warm: 6, mouth: 8, thrift: 5, craft: 4, spite: 3}, dreams: []},
        player: {name: 'you', house: 'player', they: ['you', 'you', 'your'], keeps: 'player',
            tr: {honest: 5, bold: 6, proud: 5, warm: 5, mouth: 0, thrift: 5, craft: 5, spite: 5}, dreams: []},
    },
    // Who thinks what of whom before the first morning: [who, of, liking, trust, over what]. The reasons are the chapters'.
    ties: [
        ['wend', 'gray', 4, 2, 'he keeps turning up at the workshop door'], ['gray', 'wend', 6, 5, 'he never sends anyone away'],
        ['wend', 'hesk', 3, 4, 'they are the two oldest on the lane'], ['hesk', 'wend', 5, 5, 'they are the two oldest on the lane'],
        ['harl', 'wend', 3, 4, 'he lent her the ladder and never asked for it'], ['wend', 'harl', 4, 5, 'she patched his roof between watches'],
        ['red', 'dunstan', -4, 0, 'the price of a sack of flour'], ['dunstan', 'red', -3, 1, 'the price of a sack of flour'],
        ['gray', 'dunstan', -2, 1, 'the price of a sack of flour'], ['hesk', 'red', -3, 2, 'the week the mill laughed about the well'],
        ['red', 'hesk', -2, 3, 'what he told the lane about the mill'], ['red', 'gray', 8, 6, 'they are family'], ['gray', 'red', 8, 8, 'they are family'],
        ['harl', 'red', 2, 3, 'the mill leaves a lamp out for her'], ['red', 'harl', 4, 5, 'she sits up for the mill'],
        ['hesk', 'harl', 3, 5, 'she walks the lanes at night'], ['harl', 'hesk', 3, 4, 'he remembers everyone'],
        ['corrie', 'gray', 3, 3, 'he finds her a bed in the loft'], ['gray', 'corrie', 4, 3, 'she has seen Town'],
    ],
    // Things people mean to get done for their own sake. `needs` is spent when the work begins, `days` are half days of it.
    // `ask` wants company; `gives` says what is different after.
    dreams: {
        supper: {name: 'a harvest supper', does: 'laid a harvest supper at the well', needs: {bread: 6}, share: 'bread', days: 1, at: 'lane', gives: {all: 2}},
        waypost: {name: 'a new waypost', does: 'put the waypost back up, pointing the right way', needs: {wood: 2}, days: 1, at: 'gate', gives: {}},
        letter: {name: 'a letter to Town about the road', does: 'finished the letter to Town about the road', needs: {}, days: 2, at: 'elder', gives: {road: true}},
        chair: {name: 'a chair with a curved back', does: 'carried a finished chair to Hesk’s door after dark', needs: {wood: 4}, days: 3, at: 'workshop', gives: {like: ['hesk', 3]}},
        roof: {name: 'his leaking roof', does: 'got the last row of shingles on his roof', needs: {wood: 5}, days: 2, at: 'workshop', ask: true, gives: {}},
        lessons: {name: 'learning a joint from Wend', does: 'cut a joint Wend did not take apart', needs: {}, days: 3, at: 'workshop', teacher: 'wend', gives: {skill: 'carve'}},
        dog: {name: 'the half wild dog at the gate', does: 'got the half wild dog to take bread from his hand', needs: {bread: 1}, days: 2, at: 'gate', gives: {}},
        paddle: {name: 'a new paddle for the wheel', does: 'hung a new paddle on the mill wheel', needs: {wood: 3}, days: 1, at: 'mill', gives: {tool: ['wheel', 60]}},
        race: {name: 'the silted millrace', does: 'dug the millrace down to clean stone', needs: {}, days: 2, at: 'mill', ask: true, gives: {tool: ['wheel', 60]}},
        fence: {name: 'the gap in the north fence', does: 'closed the gap in the north fence', needs: {wood: 5}, days: 2, at: 'gate', ask: true, gives: {}},
        drill: {name: 'the drill with the older children', does: 'ran the drill with the older children and nobody lost a tooth', needs: {}, days: 1, at: 'lane', gives: {all: 1}},
        stall: {name: 'a stall in Town', does: 'paid for a stall in Town, twice a month', needs: {coin: 400}, days: 1, at: 'shop', gives: {}},
        scale: {name: 'a new scale', does: 'bought a new scale and weighed everything twice in front of people', needs: {coin: 120}, days: 1, at: 'shop', gives: {trust: 2}},
    },
    // How each of them puts a thing. {d} is what happened, {D} the same at the start of a sentence, {src} whose word it is.
    voices: {
        dunstan: {ill: ['Between ourselves, {d}. I name no names. Well, I just have.', '{D}. You’d want to know that before giving credit.', 'I’m only a shopkeeper, but {d}.'], excuse: ['{D}, and there’ll be a reason, there’s always a reason.'], kind: ['{D}. That cost somebody something, you know.', 'Now {d}. You don’t see that on every lane.'],
            hungry: ['{D}. I’d put something by, but you know what I’d get back.'], bare: ['{D}, and before you ask, no, I can’t.'], heap: ['{D}. You didn’t hear a figure from me.'], news: ['{D}. Make of that what you like. I’ve priced it in.', 'It’s all over my counter that {d}.'], self: ['{D}. I had my reasons, and I had my costs.', 'Yes, {d}. A man has to live.'], guess: ['I say nothing, but {d}. Add it up yourself.'], src: [' I have it from {src}, at no charge.']},
        red: {ill: ['{D}. I’d want it in writing next time.', 'Put it down in the book: {d}.', '{D}. You can’t leave a door on the latch any more.'], excuse: ['{D}. I’d have done the same, some weeks.'], kind: ['{D}. Credit where it’s due.', 'Fair’s fair, {d}.'], hungry: ['{D}. That’s nobody’s sums but ours to put right.'],
            bare: ['{D}. That’s a sum with nothing in it.'], heap: ['{D}. Count it yourself if you like.'], news: ['{D}. So that’s that.', 'You’ll have noticed {d}.'], self: ['{D}. It wanted doing.', 'I’ll say it myself: {d}.'], guess: ['It adds up to one thing: {d}.'], src: [' {src}’s word, not mine.']},
        gray: {ill: ['I nearly wasn’t going to say, but {d}. I know. I know.', '{D}! It’s been going round my head all day.', 'Don’t tell Red I told you, only {d}.'], excuse: ['{D}, and I’d not hold it against them, honestly.'], kind: ['{D}. That’s nice, that is. Isn’t that nice?', 'Did you hear? {D}!'], hungry: ['{D}. I keep thinking about it.'],
            bare: ['{D}! None! What are people meant to eat?'], heap: ['{D}. Imagine. Just sitting there.'], news: ['So, right, {d}.', '{D}, and that’s all I know, so don’t ask me anything.'], self: ['Guess what, {d}!', '{D}. Me!'], guess: ['I shouldn’t say this, but what if {d}?'], src: [' {src} said, and they’d know.', ' It was {src} told me, so don’t say it was me.']},
        hesk: {ill: ['Mark my words, I said this would come, and now {d}.', '{D}. Thirty years ago nobody would have dared.', 'I take no pleasure in it, but {d}. I said so at the time.'], excuse: ['{D}. People have forgotten what a bad winter is.'], kind: ['{D}, and I shall be mentioning it at the well.', 'There’s hope for this lane yet. {D}.'], hungry: ['{D}. In my day the whole lane would have known by nightfall. Well, now you do.'],
            bare: ['{D}. I have been saying it for weeks.'], heap: ['{D}. I notice these things.'], news: ['As I was telling the others, {d}.', 'You’ll have heard from me first that {d}.'], self: ['{D}, and I don’t say it to be thanked.', 'It fell to me, as usual. {D}.'], guess: ['I accuse nobody. But {d}, or I’m a turnip.'], src: [' {src} came to me with it, naturally.']},
        wend: {ill: ['{D}. Not right.', '{D}. Wouldn’t have thought it.'], excuse: ['{D}. Hungry is hungry.'], kind: ['{D}. Good.', '{D}. Didn’t have to.'], hungry: ['{D}. Somebody should see to that.'], bare: ['{D}. Pity.'], heap: ['{D}. That’s all I know.'], news: ['{D}. Hm.', '{D}. There it is.'], self: ['{D}. Nothing to it.', '{D}. Don’t go on about it.'], guess: ['Looks to me like {d}. Might be wrong.'], src: [' {src} says.']},
        harl: {ill: ['Bolt your door. {D}.', '{D}. I don’t like it.', 'For your ears only: {d}.'], excuse: ['{D}. I’m not chasing anybody over that.'], kind: ['{D}. Noted.', '{D}. That’s one I don’t have to worry about.'], hungry: ['{D}. Keep an eye out. Hungry people do stupid things.'], bare: ['{D}. Expect a queue tomorrow.'], heap: ['{D}. Keep that quiet.'], news: ['{D}. Thought you should know.', 'Word to the wise: {d}.'],
            self: ['{D}. Quiet otherwise.', '{D}. Somebody had to.'], guess: ['No proof. But {d}.'], src: [' {src} reported it.']},
        corrie: {ill: ['You’d hang for less in Town. {D}.', '{D}. I sleep with my boots on here now.'], excuse: ['{D}. I’ve slept hungry. You do odd things.'], kind: ['{D}. More of that and I’d stop driving and live here.', 'Tell you what I’m taking back to Town: {d}.'], hungry: ['{D}. I’ve done that road on an empty stomach. It’s a long road.'], bare: ['{D}. And me with a cart to turn round.'], heap: ['{D}. I’ve seen Town granaries with less.'],
            news: ['I turn my back, and {d}.', '{D}. That’ll be all the way to Town before I am.'], self: ['{D}. Not bad for somebody just passing through.'], guess: ['Everybody on the road thinks {d}.'], src: [' That’s how {src} had it, anyway.']}},
    dreamRest: 9,                              // days of ordinary life between one of these and the next
    tools: {wheel: {at: 'mill', of: 'pennicks', name: 'the mill wheel', sound: 55, stop: 20}},
});

const merge = (a, b) => {
    if (b === undefined) return a;
    if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b))
        return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, merge(a[k], b[k])]));
    return b;
};

/** Holders and links for a new Village. `change` overlays SCENE for one circumstance, plus:
 *  `word` [[who, house, good, n, from, root]], `promises` [[by, to, good, n, dueDay, 'broken'?]] on top of SCENE's (`owed` replaces those), `hurt` [person].
 *  `base` is the scene itself, in SCENE's shape: another place hands over its own people, houses and hours and nothing of the
 *  Village is left in it. Three place ids are parts every scene has to cast: `lane` where people meet, `field`, and `road`,
 *  the way out. `nouns` (word.js NOUNS) and `day` (people.js HOURS) are its own words and hours; without them it has the usual ones. */
export function createScene(change = {}, base = SCENE) {
    const s = merge(structuredClone(base), {...change, ties: undefined, promises: undefined});
    s.owed = change.owed ?? base.promises ?? [];
    const P = PACKS.people, first = 360;
    const holders = Object.keys(s.places).map(id => ({id, kind: 'place', tags: ['v.place'], quantities: {}, state: {[P]: {name: s.places[id]}}}));
    const thing = (id, at, tag, state, quantities = {}, properties = {}) => holders.push({id, kind: 'thing', place: at, tags: [tag], quantities, properties, state: {[P]: state}});
    for (const [id, h] of Object.entries(s.houses)) {
        const {goods, ...rest} = h, mouths = h.beyond || h.player ? 0 : h.members.length;
        const at0 = Object.fromEntries(Object.entries(goods).map(([g, n]) => [stock(g), n]));
        thing(`h.${id}`, h.at, 'v.house', {id, mouths, loaf: s.loaf, ration: 0, missed: 0, ...rest, count: {...goods}}, {...at0, [want('bread')]: mouths}, {flammable: true, perishable: true});
    }
    const ties = [...(s.ties ?? []), ...(change.ties ?? [])], promises = [];
    const owe = (by, to, g, n, due, kind, broken) => promises.push({id: `p${promises.length + 1}`, by, to, g, n, due, kind, ...(broken ? {broken: 1} : {})});
    for (const [by, to, g, n, day, broken] of [...s.owed, ...(change.promises ?? [])]) owe(by, to, g, n, day * DAY + 1080, 'loan', broken);
    for (const [id, p] of Object.entries(s.people)) {
        const mine = {};
        for (const [a, b, l, t, why] of ties) if (a === id) mine[b] = {l, t, why};
        const b = {};
        // Everyone has bought here before: they know who sells, for how much, and what was on the shelf.
        for (const [hid, h] of Object.entries(s.houses)) if (hid !== p.house && !h.player && !h.beyond) for (const [g, c] of Object.entries(h.sells))
            b[`${hid}:${g}`] = {n: h.goods[g], c, at: 0, from: 'eyes', root: id, sure: 80};
        for (const [who, hid, g, n, from = 'eyes', root = from] of change.word ?? []) if (who === id)
            b[`${hid}:${g}`] = {n, at: 0, from, root: root === 'eyes' ? id : root, sure: from === 'eyes' ? 95 : 75};
        holders.push({id, kind: 'body', place: s.houses[p.house].at, tags: ['person', 'v.person'],
            quantities: {vitality: (change.hurt ?? []).includes(id) ? 70 : 100, wake: p.keeps === 'player' ? 1_000_000_000 : p.keeps === 'cart' && s.cart ? s.cart.first * DAY + s.cart.from : first}, properties: {alive: true},
            state: {[P]: {id, name: p.name, h: p.house, they: p.they, keeps: p.keeps ?? 'day', tr: p.tr, ties: mine, b, deeds: [], xp: {}, talked: {},
                plan: null, busy: null, go: null, stir: [], ...((change.arts ?? {})[id] ? {arts: change.arts[id]} : {}), dreams: p.dreams, dream: {i: 0, done: 0, rest: 3 + Object.keys(s.people).indexOf(id) * 2},
                hurt: (change.hurt ?? []).includes(id) ? 8 * DAY : 0}}});
    }
    thing('field.crop', 'field', 'v.field', {...s.field}, {[stock('grain')]: s.field.ripe, wake: DAY});
    thing('field.heap', 'field', 'v.heap', {}, {[stock('grain')]: 0});
    for (const [id, t] of Object.entries(s.tools ?? {})) thing(id, t.at, 'v.tool', {id, ...t}, {condition: t.sound});
    // Shared records: who promised what, what came in and went out, what is being said, what waits for the player, what happened.
    thing('v.promises', 'lane', 'v.record', {next: promises.length + 1, list: promises});
    thing('v.books', 'lane', 'v.record', {in: {}, out: {}});
    thing('v.talk', 'lane', 'v.record', {list: []});
    thing('v.door', 'lane', 'v.record', {next: 1, list: []});
    thing('v.annals', 'lane', 'v.record', {next: 1, list: []});
    thing('v.voices', 'lane', 'v.record', s.voices ?? {});
    thing('v.dreams', 'lane', 'v.record', s.dreams ?? {});
    thing('v.scene', 'lane', 'v.record', {...(s.cart ? {cart: {...s.cart, next: s.cart.first}} : {}), watch: s.watch ?? {to: null, every: 7, dues: {}}, notes: s.notes ?? {}, ...(s.nouns ? {nouns: s.nouns} : {}), ...(s.day ? {day: s.day} : {}), dreamRest: s.dreamRest, loaf: s.loaf, tools: Object.entries(s.tools ?? {}).map(([id, t]) => ({id, of: t.of, name: t.name, stop: t.stop})), houses: Object.keys(s.houses), people: Object.keys(s.people)});
    // What never changes about who is who, small enough to read on every turn.
    thing('v.roster', 'lane', 'v.record', {...Object.fromEntries(Object.entries(s.people).map(([id, p]) => [id, {h: p.house, keeps: p.keeps ?? 'day', bold: p.tr.bold, name: p.name}])), ':places': Object.keys(s.places)});
    return {clock: 0, holders, links: s.links.map(([from, to, cost]) => ({id: `way.${from}.${to}`, kind: 'path', from, to, cost}))};
}
