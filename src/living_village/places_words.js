// Places, part six: words. How each person there takes news, what the place calls its goods, and what a stranger sees
// coming in. The packs keep a slot for each kind of goods; the nouns say what is really in it (curd, millstones, turf).
import {dice} from './places_land.js';
import {LAWS} from './places_laws.js';
import {NUM, cap, poss} from './places_past.js';

// ---- voices: how somebody puts a thing, by the temper that is strongest in them. {d} is what happened, {D} the same
// at the start of a sentence, {src} whose word it is (the shape people.js reads out of a scene).
const TONGUES = {
    spite: {ill: ['{D}. Are you surprised? I’m not surprised.', 'I’ve got it written down: {d}.', '{D}. They were always going to.'], excuse: ['{D}. I’ll let it go. For now.'], kind: ['{D}. About time.', '{D}. I’ll believe it twice.'], hungry: ['{D}. There’s some would call that fair.'], bare: ['{D}. Ask them where it went.'], heap: ['{D}. And not a word about it, naturally.'],
        news: ['{D}, and I wasn’t told.', 'You’ll say you knew, but {d}.'], self: ['{D}. Tell them that.'], guess: ['Who else? {D}.'], src: [' That’s {src} talking, so halve it.']},
    warm: {ill: ['I hope somebody asked if they were all right. {D}.', '{D}. It’s a shame. It’s just a shame.'], excuse: ['{D}. You’d have done it. I’d have done it.'], kind: ['{D}. I could have kissed them.', '{D}, and you don’t forget that.'], hungry: ['{D}. I’m putting a bit extra on tonight, that’s all.', '{D}, and never said. They never say.'], bare: ['{D}. We’ll have to look out for each other.'], heap: ['{D}. So nobody need go without, is what I’m saying.'],
        news: ['Did anybody tell you? {D}.', '{D}, poor things.'], self: ['It was nothing, only {d}.'], guess: ['I don’t like to think it, but {d}.'], src: [' {src} was quite upset.', ' {src} told me, over the wall.']},
    proud: {ill: ['One doesn’t like to repeat it. {D}.', '{D}. My mother would have walked out.'], excuse: ['{D}. There were reasons. I won’t go into them.'], kind: ['{D}. As it should be.', '{D}. I would have done it sooner, but yes.'], hungry: ['{D}. We would have managed it better.'], bare: ['{D}. I didn’t go in. I could see from the path.'], heap: ['{D}. One notices.'],
        news: ['I was told, I didn’t ask: {d}.', '{D}. I thought you ought to have it from me.'], self: ['{D}. Somebody had to set an example.'], guess: ['I shall only say this once. {D}.'], src: [' {src} came to me about it.']},
    mouth: {ill: ['Sit down. {D}! And that’s not even the good part.', 'You didn’t get this from me, but {d}. You did get it from me.', 'I had to sit down myself. {D}.'], excuse: ['{D}, and between us, I’ve done worse.'], kind: ['{D}. I’ve told four people already.', 'This’ll get you right here: {d}.'], hungry: ['{D}, and I wouldn’t say anything, except I am.'], bare: ['Guess what’s left. Go on. {D}.'], heap: ['Guess how much. No, higher. {D}.'],
        news: ['{D}, and wait till you hear the rest, when there is some.', 'Oh, and {d}, did I say?'], self: ['{D}, and I’ll tell you exactly how.'], guess: ['Everybody’s thinking it, so: {d}.'], src: [' {src} told me, and {src} was practically there.']},
    thrift: {ill: ['{D}. And who pays for that? We do.', '{D}. That’ll cost them.'], excuse: ['Call it a loan and it looks different. {D}.'], kind: ['{D}. That wasn’t free, either.', '{D}. That’s worth something.'], hungry: ['{D}. It was coming. You can’t eat what you’ve sold.'], bare: ['{D}. And the price will go up tomorrow, you watch.'], heap: ['{D}. I’d want to see the bottom of the sack.'],
        news: ['{D}. I don’t know yet what it’ll cost.', 'For what it’s worth, {d}.'], self: ['{D}. I counted it out and I counted it back.'], guess: ['Do the sum yourself. {D}.'], src: [' I had it off {src}.']},
    bold: {ill: ['{D}. Somebody should go round there.', '{D}! To their face, I’d say it.'], excuse: ['{D}. At least they did something.'], kind: ['Ha! {D}.', '{D}. That took some doing.'], hungry: ['{D}. Well? Are we just going to stand here?'], bare: ['{D}. I looked in every tub.'], heap: ['{D}. Why wouldn’t I look? The door was open.'],
        news: ['{D}. There. Now you know.', 'Listen. {D}.'], self: ['{D}. And I’d do it again.'], guess: ['I’ll say it if nobody will. {D}.'], src: [' Ask {src}.']},
    honest: {ill: ['I’d sooner not have known. {D}.', '{D}. That’s wrong, however you turn it.'], excuse: ['It isn’t right, but I see how it went. {D}.'], kind: ['It ought to be said out loud. {D}.', '{D}. That was well done.'], hungry: ['{D}. I should have seen it.'], bare: ['{D}. That’s what I saw, no more than that.'], heap: ['{D}. I may have the number wrong.'],
        news: ['As far as I know, {d}.', '{D}. I wasn’t there for all of it.'], self: ['{D}. You’d have heard it anyway.'], guess: ['I can’t prove this and I may be wrong. {D}.'], src: [' I only have {src}’s word.']},
    craft: {ill: ['{D}. Shoddy.', '{D}. You can tell a lot from how a person shuts a gate.'], excuse: ['{D}. Tired hands.'], kind: ['{D}. Neat.', '{D}. Proper work.'], hungry: ['{D}. You can’t work on that.'], bare: ['{D}. Swept, at least.'], heap: ['{D}. Stacked badly. It’ll spoil like that.'],
        news: ['{D}. Right. Where was I.', '{D}, while I had my hands full.'], self: ['{D}. Could have been better.'], guess: ['It fits. {D}.'], src: [' So {src} says.']},
};
const SAWS = {salt: ['{D}. It all comes out in the boiling.', '{D}. Worth their salt, then.'], eels: ['{D}. You can’t hold that one by the tail.', '{D}. Straight as a weir post.'], wool: ['{D}. There’s one in each flock.', '{D}. Good long staple, that family.'], charcoal: ['{D}. That’s been smouldering a while.', '{D}. They burn slow, but they burn.'], stone: ['{D}. There was a crack in it from the start.', '{D}. Rings true, that.'],
    reeds: ['{D}. Bends whichever way it blows.', '{D}. You could put a roof on that.'], pots: ['{D}. Cracked in the firing, that one.', '{D}. No holes in that.'], glass: ['{D}. I can see right through it.', '{D}. Clear as anything.'], wax: ['{D}. You don’t kick a hive and then complain.', '{D}. Sweet of them.'], rope: ['{D}. Give it enough rope.', '{D}. That’ll hold.']};
export function voicesFor(S, folk, people, trader) {
    const d = dice(S.seed), out = {}, taken = new Set();
    for (const p of [...folk, trader]) {
        const tr = people[p.id].tr, at = Object.keys(TONGUES).map(k => ({k, v: tr[k] * 10 + d.n(9, 'voice', p.id, k) - (taken.has(k) ? 45 : 0)})).sort((a, b) => b.v - a.v)[0].k; taken.add(at); if (taken.size === Object.keys(TONGUES).length) taken.clear();
        const saw = p !== trader && d.n(3, 'voice', p.id, 'saw') === 0 ? SAWS[S.land.living] : null;
        out[p.id] = {...TONGUES[at], ...(saw ? {ill: [...TONGUES[at].ill, saw[0]], kind: [...TONGUES[at].kind, saw[1]]} : {})};
    }
    return out;
}

// ---- the place's own nouns ----
const COMFORT = {cloth: ['bolt of cloth', 'bolts of cloth', 'cloth'], oil: ['jar of lamp oil', 'jars of lamp oil', 'lamp oil'], tea: ['twist of tea', 'twists of tea', 'tea'], cider: ['jug of cider', 'jugs of cider', 'cider'], honey: ['pot of honey', 'pots of honey', 'honey']};
/** The scene's `nouns` (word.js NOUNS): what the packs' slots are called here. A stool is a millstone, or a blanket. */
export function nounsOf(S, comfort) {
    const {L, ST, land} = S, curd = ST.cooks !== 'baked', [limb, hurt] = L.night && !S.dues?.night ? L.hurt : ['ankle', '{xs} ankle turned on the night round'];
    return {goods: {bread: ST.food, flour: ST.mid, grain: ST.raw, wood: L.raw(land), stool: L.made, cloth: COMFORT[comfort]}, lane: 'the place', oven: curd ? 'cheese press' : 'oven', baked: ST.cooks, baking: curd ? 'making cheese' : 'baking', limb,
        say: {hurt, hurtLong: `${hurt}, and that was a week close to home.`, poor: ST.badly, poorLong: ST.bad, stalled: `${ST.part} gave out`,
            unpaid: S.dues?.night ? '{X} did not pay the watch money, {n}{had}, and {to} stopped walking past {his} door at night.' : `{X} did not pay ${S.dues?.name ?? 'what was owed'}, {n}{had}, and {to} made a note of it.`}};
}

// ---- coming in ----
// The first thing about a place is its work, met from a long way off.
const FIRST = {
    salt: ['You smell the smoke before you smell the sea. Then the road comes over the last bank and there are the pans, long and low, with steam standing up off them in a row.', 'Everything is white for the last half mile: the grass, the fence posts, a boot somebody lost. You lick a finger, and it is salt.'],
    eels: ['The last hour is planks. The water on both sides is brown and quite still, and every few yards something under it turns over.', 'Somebody has hung a coat to dry on a line between two posts. When you get closer it is not a coat. It is about forty eels.'],
    wool: ['The sheep notice you a good while before any person does. They all stop eating at once.', 'You hear it from below, a clack and a thump, a clack and a thump, and then a gap where somebody is looking out of a window at you.'],
    charcoal: ['You walk in under the trees at noon and come out from under them at dusk, and the whole way there has been a thread of smoke ahead that never got any closer.', 'There are three black mounds in a clearing, breathing a little. A stool with one leg stands beside each, so that whoever sits there cannot fall asleep.'],
    stone: ['There is a tapping. For the first mile you took it for a bird. It is two hammers, not quite together.', 'The road up is lined with millstones that cracked, one every fifty yards or so. You are well past the twentieth before you see a roof.'],
    reeds: ['The reeds are taller than you and they close up behind. You find the place by walking toward the sound of somebody cutting.', 'The ground gives a little at each step, and it goes on giving after you have moved on. Somebody has laid mats over the worst of it.'],
    pots: ['Half a mile out the path turns red and starts to crunch. It is paved with broken pots.', 'You meet the pots first, hundreds of them, upside down along both sides of the road with nobody near them.'],
    glass: ['The first thing you see is a light, low down and orange, in the middle of the afternoon.', 'Something keeps flashing at you from the ditch. It is bottle ends, heaps of them, ground smooth by the weather.'],
    wax: ['Bees come past you at shoulder height, all going the way you are going.', 'You come up through heather that hums. A row of straw hives stands along the top with old hats on, against the rain.'],
    rope: ['Something brown is stretched along the bank for three hundred yards, and at the far end of it a person is walking backwards.', 'The smell gets to you a mile off, sweet and rotten. It is only hemp, sunk in the ponds with stones on it.'],
};
const SKY = {wet: ['It has been raining so lightly, for so long, that you only notice when it stops.', 'Everything drips, including you.'], dry: ['Your boots have been raising dust since morning, and it hangs behind you all the way back down the road.', 'The one tree has a bench round it, worn on the shady side.'], cold: ['Your breath has been going ahead of you all day.', 'There is ice in the ruts, and somebody has thrown ash on it, but only as far as their own door.'], windy: ['The wind gets into your mouth when you try to say hello.', 'All the trees lean one way, and so does the first person you see.']};
const DOING = {shop: ['is on a doorstep, picking stones out of a sieve', 'is wiping down a counter that has nothing on it', 'is writing something in a book, and shuts it'], mill: ['is sitting on an upturned bucket with one hand flat on the wall, feeling whether something is still running', 'is hitting a piece of iron, listening to it, and hitting it again'],
    made: ['is walking up and down in front of a row of finished work, not touching any of it', 'comes out to look at you, blinking, with sleeves tied back', 'is burning something that did not come out right'], raw: ['is coming down the path under a load twice as wide as the path', 'is sitting with both boots off, looking into one of them'], other: ['is mending a chair with a piece of another chair', 'is standing at a gate, not going through it', 'is counting hens, and has to start again when you come up']};
const says = {
    food: [(N, p) => `“You’ll have eaten,” ${N} says. It is not a question, and ${p.they[0]} ${p.g === 't' ? 'look' : 'looks'} at your bag while saying it.`, N => `“How long are you stopping?” ${N} asks, and you can see the sum being done.`, N => `“There’s supper,” ${N} says. “I’m not saying there’s much. I’m saying don’t talk about it.”`],
    fuel: [N => `“Shut that behind you,” ${N} says, about a door you have not opened yet. “We only heat it the once.”`, N => `${N} looks at your walking stick for longer than is polite. “Is that ash?”`, N => `“Sit there,” ${N} says. “No. There. That’s where the warm comes through the wall.”`],
    water: [(N, p, S) => S.owns.water ? `“Not that one,” ${N} says, when you look toward the well. “That one’s only for looking at.”` : `“You can have a cup,” ${N} says, and thinks about it. “A small cup.”`, (N, p) => `${N} pours water over your hands and catches it in a bowl, and carries the bowl away with great care.`, N => `“You can wash on ${['Thursday', 'the seventh'][N.length % 2]},” ${N} says, as if you had asked.`],
    coin: [N => `“If you’re selling, we’re not,” ${N} says. “If you’re buying, sit down.”`, N => `“Is that a whole one?” ${N} says, when you take out a coin. Two more people come over to see it.`, N => `“We don’t see many on foot,” ${N} says. “Or many.”`],
    dry: [N => `“It’ll stop,” ${N} says, and looks up. “It won’t. But you have to say it.”`, N => `“Hold this,” ${N} says. It is the end of a line with wet things on it, and there is nowhere left to tie it.`, N => `“Two days,” ${N} says. “That’s all I want. Two dry days together. I’m not greedy.”`],
};
const share = (d, list, ...at) => d.pick(list, 'arrive', ...at);

/** What anyone could see from the path, each with the event behind it. The reasons are for finding out. */
export function plainSights(S, scene) {
    const law = LAWS[S.law?.id], out = S.sights.map(s => ({line: s.line, from: s.from})), ovens = scene.folk.filter(h => scene.data.houses[h.key].oven).length;
    if (S.thing) out.push({line: S.thing.sight(S.here.find(f => f.id === S.thing.at)?.label ?? 'the last house'), from: S.thing.from});
    if (ovens < scene.folk.length) out.push({line: `${cap(NUM[ovens])} of the ${NUM[scene.folk.length]} chimneys ${ovens === 1 ? 'has' : 'have'} smoke.`, from: 'land'});
    return out.map(s => ({...s, law: law?.sight === s.line}));
}
// Where you could sleep, by how the place came to be empty.
function lodging(S, scene, d, p) {
    const gone = S.empty && S.events.find(e => e.id === S.empty.from), old = gone && poss(S.empty.label), years = gone && `${NUM[gone.ago] ?? gone.ago} years`, foe = S.empty?.foe && S.here.find(f => f.id === S.empty.foe);
    if (gone?.kind === 'leave') return share(d, [`One house has no smoke and a good door. “That was ${old},” ${p.name} says. “It’s all right. They left the bed made.” You go and look. They did. It has been made for ${years}.`,
        `${cap(old)} house is empty. There is a coat behind the door. “They’ll be back for that,” ${p.name} says, in the voice of somebody who has been saying so for ${years}.`,
        `At the end stands an empty house with a better roof than most. You ask why nobody has moved in. “You are,” ${p.name} says.`,
        ...(foe ? [`“You can have ${old},” ${p.name} says, and gives you the key. “I wouldn’t mention it to ${foe.label}. They’ll know.”`] : [])], 'bed');
    if (gone) return share(d, [`One house is shut up, and the step has been swept. “${poss(S.empty.name)},” ${p.name} says. “Nobody’s said you can’t.”`, `“There’s ${poss(S.empty.name)},” ${p.name} says. Somebody still lights the stove there when it is damp. Nobody will tell you who.`, `You can have ${poss(S.empty.name)} old room. There is a list on the wall of things to do before winter, and all of them are crossed out except the last.`], 'bed');
    return share(d, [`There is a loft you can have. Whoever slept there last kept count of the days on a beam, in chalk. They got to ${NUM[7 + d.n(6, 'arrive', 'marks')]}.`, `“There’s the loft,” ${p.name} says. “Mind the third step. It isn’t there.”`], 'bed');
}
// How it is left. A quarrel or a debt that is really there comes to meet you if there is one.
function parting(S, scene, d, p) {
    const people = scene.data.people, ties = scene.data.ties.filter(([a, b, l]) => l <= -5 && people[a].house !== people[b].house && people[b].keeps !== 'cart' && a !== p.id).sort((a, b) => a[2] - b[2]), debt = scene.data.promises.find(([by, to]) => by !== p.id && to !== p.id), first = scene.data.cart.first + 1, R = S.route, rows = [];
    if (ties[0]) { const [a, b] = ties[0]; rows.push(`“Where will you be eating?” ${people[a].name} asks, quite lightly. Across the way ${people[b].name} has stopped sweeping, to hear what you say.`, `${people[a].name} and ${people[b].name} pass each other while you are standing there. Neither says a word. Both of them slow down, so that you can see it.`); }
    if (debt) rows.push(`On the way there somebody steps out from behind a wall. “If ${people[debt[1]].name} asks,” says ${people[debt[0]].name}, “you haven’t seen me.” Until then you had not.`);
    rows.push(`“What can you do?” It is the first thing anybody has asked you, and ${NUM[3 + d.n(2, 'arrive', 'ears')]} people have stopped work to hear the answer.`, `“${R.name} is through in ${NUM[first]} day${first === 1 ? '' : 's'}, if ${R.they[0]} ${R.g === 't' ? 'come' : 'comes'},” ${p.name} says. “You can decide then.”`);
    return share(d, rows, 'parting');
}
/** Coming in: a short passage. It says what is there and leaves the why alone. */
export function arrivalOf(S, scene) {
    const d = dice(S.seed), sights = plainSights(S, scene), law = sights.find(s => s.law), kindOf = s => S.events.find(e => e.id === s.from)?.kind, people = scene.data.people, short = S.land.short;
    const talk0 = d.n(3, 'arrive', 'talk'), top = sights.filter(s => !s.law && !(short === 'water' && talk0 === 0 && /lid on it/.test(s.line))).map(s => ({s, v: ({quarrel: 8, jilt: 8, foreclose: 6, hazard: 6, well: 5, bin: 5})[kindOf(s)] ?? 5})).map(r => ({...r, v: r.v * (10 + d.n(20, 'arrive', r.s.line))})).sort((a, b) => b.v - a.v).map(x => x.s);
    const out = [...scene.folk].map(h => ({h, v: people[h.out[0].id].tr.mouth * 6 + d.n(50, 'meets', h.key)})).sort((a, b) => b.v - a.v), {h: host} = out[0], p = host.out[0], q = out[1]?.h.out[0] ?? p;
    const kind = host === scene.shop ? 'shop' : host === scene.mill ? 'mill' : scene.makers.includes(host) ? 'made' : scene.fetchers.includes(host) ? 'raw' : 'other', meets = `${p.name} ${share(d, DOING[kind], 'doing')}.`, talk = says[short][talk0](p.name, p, S);
    const met = [meets, talk], one = top[0]?.line, two = top[1]?.line, sky = share(d, SKY[S.land.sky], 'sky'), odd = law?.line, bed = lodging(S, scene, d, q), end = parting(S, scene, d, q);
    const shapes = [[[one, ...met], [odd, bed, end]], [[sky, ...met], [one, odd], [bed, end]], [[odd, one], [...met, bed], [end]], [[...met, one], [odd, end], [bed]], [[sky, one, two], [...met], [odd, bed, end]]];
    const [a, ...rest] = share(d, shapes, 'shape');
    return [[share(d, FIRST[S.land.living], 'first'), ...a], ...rest].map(x => x.filter(Boolean).join(' ')).filter(Boolean).join('\n\n');
}
