// The land, part six: hunger, under the same custom as everything else. In a place that has a custom nobody borrows a loaf,
// begs one, takes one or finds one gone in the usual way. They go through land_custom.js's rule: ask as one asks there, get
// round it, break it, take in the night, notice, and have it out in the only manner the place allows. Food is real goods in
// real houses and moves by hand. Nobody gives away what their own house will need this week. A place with no custom (the
// Village) never comes here.
// Marks: [food] is so many loaves, [bread] what it is made of, [gift] what is carried to doors.
import {CUSTOMS, broke, line, people, rec, salted, selves} from './land_custom.js';
const DAY = 1440, HELD = 9 * DAY, no = reason => ({ok: false, no: reason, rests: []});
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** The everyday ways that a custom takes the place of. */
export const USUAL = new Set(['borrow', 'beg', 'pool', 'steal', 'raid', 'waylay', 'give']);

const FOOD = {
    once: {keep: ['{X} asked {y} for [food], and chose the words, since there would not be another time. {Y} gave it.', '{X} had been saving {his} one time with {y}, and used it on [food].'],
        hide: ['{X} asked {y} for [bread]. {Y} went on sweeping. When the floor was done {he} had had {his} answer, and {his} one time.', '{X} asked {y} for something to eat. {Y} asked whether that was the one. {He} said it was. {Y} said {yhe} was sorry.'],
        bend: ['{X} had asked {y} once, so {he} sat down in {ys} kitchen and talked about other things until it was supper, and went home with [food].', '{X} could not ask {y} again, so {he} asked for a plate back that {he} had never lent, and it came with [food] on it.'], fail: '{X} asked {ys} cat whether it was getting enough. {Y} said it was.',
        brk: '{X} asked {y} for [bread] a second time, and got [food], and could hear {his} own boots all the way home.',
        take: ['{X} had had {his} one time with {y}, and was hungry again, and took [food] out of {ys} larder in the dark.', '{X} stood in {ys} larder at night, where there was nobody to ask, and took [food].'],
        found: ['{X} came up [food] short, and asked at the meeting place who had it. That was {his} one time of asking. Nobody spoke.', '{X} found [food] gone, and could think of eleven people to ask, and one time to do it in.'],
        charge: ['{X} asked {y} whether it had been {yhim}. It can only be asked once, so {he} asked it well, and {y} said yes.', '{X} asked {y}, “Was it good?” {Y} said it had been a little dry. That was the asking done.'], wrong: '{X} used up {his} one question about the [bread] on {y}, who had not taken it, and after that there was no asking anybody else.',
        offer: '{X} took [food] to {y} before {yhe} could ask, so that {yhe} would still have {yhis} one time.', starve: '{X} had had {his} one time wherever there was [bread] to be had, and went to bed on water.'},
    stone: {keep: ['{X} got [food] from {y}. The stone {y} put up for it was a big one.', '{X} ate that night on a stone: [food], from {y}, and nothing said.'],
        hide: ['{X} came to {y} for [bread]. {Y} took {him} out to look at the wall, and brought {him} back, and said good night.', '{X} came to {y} hungry. {Y} moved one of the stones a little to the left, and waited until {he} went.'],
        bend: ['{X} had a stone on {ys} wall already, so {he} sat down beside it and was hungry there until {y} brought out [food].', '{X} carried {his} own stone in to {y} and asked if it could be made to count double. {He} got [food].'], fail: '{X} put a stone up on {his} own wall and told {y} it was {yhis}, for [bread]. {Y} said {yhe} would have remembered.',
        brk: '{X} told {y} that {he} was hungry, and owed {yhim}, and would owe {yhim} more, all in one breath, and got [food].',
        take: ['{X} took [food] out of {ys} larder in the night, and left a stone on the shelf where it had been.', '{X} took [food] from {ys} at night, and put no stone up for it anywhere.'],
        found: ['{X} found [food] gone in the morning. {He} put a stone on the wall with nobody’s name to it, where everybody going past could wonder.', '{X} found [food] gone, and picked out a rough black stone for it, and stood it on the wall by itself.'],
        charge: ['{X} said nothing to {y} about the [bread]. {He} carried the stone with no name down the road and set it by {ys} gate. By dark {y} had put it up on the wall, among {yhis} own.', '{X} moved the black stone one place nearer {ys} house each evening, until {y} came out and took it in.'], wrong: '{X} set the stone with no name by {ys} gate. {Y} had taken nothing. {Y} carried it back, and put it down on {his} foot.',
        offer: '{X} left [food] on {ys} step, and turned the stone for it face down, which means that it is not counted.', starve: '{X} had a stone up already wherever there was [bread], and boiled the pan again to see if there was anything left in it.'},
    days: {keep: ['{X} got [food] from {y} for a day, and was told which day, and what to wear.', '{X} got [food] from {y}, and ate it knowing it was the pigs.'],
        hide: ['{X} asked {y} for [bread] against a day of work. {Y} felt {his} arm, and said not this week.', '{X} asked {y} for [bread]. {Y} said the work was all being done by people who had eaten.'],
        bend: ['{X} owed {y} a day already, so {he} got up at night and did it, and was sitting on {ys} step by breakfast. {Y} gave {him} [food].', '{X} sold {y} next Thursday, which {he} had sold once before, and got [food].'], fail: '{X} offered {y} a day in winter for [bread]. {Y} asked which winter.',
        brk: '{X} owed {y} a day, and was too hungry to do it, and said so, and got [food]. {Y} cut the second notch deeper than the first.',
        take: ['{X} took [food] from {ys} in the night, sooner than be given the ditch again.', '{X} took [food] out of {ys} larder at night, and stacked {ys} wood before {he} left.'],
        found: ['{X} found [food] gone from the larder, and cut a notch for it in {his} own doorpost, with nobody’s mark beside it.', '{X} came up [food] short, and wrote down a day against whoever it was, and left room for the name.'],
        charge: ['{X} asked {y} whose notch it was. {Y} looked at it for some time, and then asked where the spade was kept.', '{X} told {y} there was a day owing for the [bread], and that it was the well this time. {Y} did not ask which [bread].'], wrong: '{X} told {y} the notch was {yhis}, and handed {yhim} a spade. {Y} had taken nothing. {Y} dug one hole, and left the spade in it.',
        offer: '{X} gave {y} [food] for a day of work, and picked sitting down.', starve: '{X} had no days left to sell, and went to bed without supper.'},
    empty: {keep: ['{X} went hungry to {ys} door, and held out [gift] before {he} said anything. {Y} put [food] in the basket.', '{X} carried [gift] past people who could see what it meant, to {ys} door, and carried back [food].'],
        hide: ['{X} brought {y} [gift] and asked for [bread]. {Y} admired it, and gave it back, and admired it again as {he} left.', '{X} came to {y} for [bread], with [gift]. {Y} said that anybody with that to give away could not be so badly off.'],
        bend: ['{X} had nothing to bring, so {he} picked up {ys} own doormat, knocked, and presented it. {Y} gave {him} [food].', '{X} brought {y} a covered dish with nothing in it, and asked what {yhe} thought would go well under the cover. It was [food].'], fail: '{X} took off {his} shoes and offered them to {y} for [bread]. {Y} said {he} would need those to go home in.',
        brk: '{X} came to {ys} with nothing in {his} hands and asked for [bread]. {Y} passed [food] out through the window, so that it would not count as the door.',
        take: ['{X} had nothing left to take to a door, and took [food] from {ys} in the night.', '{X} went into {ys} larder in the dark and came out with [food]. {He} left a button on the shelf, so as not to have come empty-handed.'],
        found: ['{X} found [food] gone from the shelf, and went about looking into other people’s baskets.', '{X} came up [food] short, and set the empty dish out on the step, where it could be brought back full.'],
        charge: ['{X} knew it was {y} who had the [bread]. {He} did not go empty-handed: {he} brought {yhim} butter for it. {Y} could not look at the butter, and gave back what was left.', '{X} carried a pat of butter to {ys} and said it was to go with the [bread]. {Y} said there was not much left for it to go with, and gave back what was left.'], wrong: '{X} brought {y} an empty plate, and said {yhe} would know what belonged on it. {Y} had taken nothing, and kept the plate.',
        offer: '{X} took [food] to {y}, and when {yhe} had nothing to give back, asked for a cup of water, and carried it home.', starve: '{X} had nothing in the house to carry to a door, so nobody knew that {he} had had no supper.'},
    truce: {keep: ['{X} got [food] from {y} while the weather lasted. They ate some of it together, not looking at each other.', '{X} was hungry, and the weather was bad enough, so {he} went in to {y}, and got [food], and left when it dropped.'],
        hide: ['{X} asked {y} for [bread]. {Y} opened the shutter, looked at the sky for a while, and said {he} had missed it.', '{X} asked {y} for [bread]. {Y} said to come back when it was worse.'],
        bend: ['{X} told {y} {he} could hear thunder. It was a cart. {He} got [food].', '{X} stood in {ys} yard with {his} coat off, looking as rained on as {he} could, until {y} gave {him} [food].'], fail: '{X} shook a sheet of tin outside {ys} at suppertime until {y} came out and took the tin.',
        brk: '{X} went to {y} for [bread] under a blue sky, with nothing forgiven. {Y} gave {him} [food], and said it was the last thing {yhe} would ever say to {him}.',
        take: ['{X} could not ask {y} for [bread] in that weather, which was lovely, and took [food] in the night.', '{X} took [food] from {ys} at night, under a great many stars.'],
        found: ['{X} found [food] gone, and said that {he} would have it out with somebody on the first fine day.', '{X} came up [food] short, and hung nothing on the nail that night, and looked at the sky.'],
        charge: ['{X} waited for a clear morning, and went to {y} about the [bread]. {Y} said {yhe} had been wondering when the weather would turn, and owned to it.', '{X} went to {y} on the first dry morning with the count of what had gone. {Y} said it was right to within a crust.'], wrong: '{X} picked a clear morning to call {y} a thief. {Y} was not one, and now there were two quarrels to hang up.',
        offer: '{X} took [food] to {y}, and said it was only because of the weather.', starve: '{X} would not go hungry to a door {he} had quarrelled with, on a fine day, and lay awake listening for wind.'},
    cupboard: {keep: ['{X} had {y} in to look at the shelves. {Y} put {yhis} hand right to the back, and went home for [food].', '{X} opened the cupboard for {y}, and there was nothing in it but the paper. {He} got [food].'],
        hide: ['{X} had {y} in to look at the shelves, for [bread]. {Y} pointed to the salt.', '{X} opened the cupboard for {y}, who smelled it, and said there had been [bread] in there not long ago.'],
        bend: ['{X} put the one good thing {he} had inside the clock, had {y} in to see the shelf, and got [food].', '{X} let {y} look into the cupboard by the light of one match, and got [food].'], fail: '{X} told {y} the cupboard door had stuck. {Y} opened it with one finger.',
        brk: '{X} asked {y} for [bread], and said the cupboard was {his} own business. {Y} gave {him} [food], and after that it was everybody’s.',
        take: ['{X} had something on the shelf that {he} did not want seen, and nothing to eat, and took [food] from {ys} in the night.', '{X} took [food] out of {ys} cupboard in the dark, and shut the door after, which nobody there does.'],
        found: ['{X} found a gap on {his} shelf the size of [food], and left the cupboard open so that everybody could see the gap.', '{X} came up [food] short, and turned the bare shelf round so that it could be seen from the road.'],
        charge: ['{X} asked to be shown {ys} cupboard. They both stood and looked at the [bread] in it for a while, and {he} took home what was left.', '{X} stood in front of {ys} cupboard until {y} got tired of standing in front of it too, and opened it, and gave back what was left.'], wrong: '{X} had every shelf of {ys} cupboard out on the road. There was nothing in it that did not belong there, and {y} made {him} carry it all back.',
        offer: '{X} gave {y} [food], and looked at the ceiling the whole time {he} was near the cupboard.', starve: '{X} had one good thing in the cupboard and would not have it seen, and went to bed hungry beside it.'},
    third: {keep: ['{X} asked {y} for [bread] with somebody standing by, who counted it out loud. It came to [food].', '{X} got [food] from {y}. The one standing by had come in for the warmth, and had to be woken to see it.'],
        hide: ['{X} came hungry to {y}, who said {yhe} would have been glad to, if only there had been anybody there to see.', '{X} asked {y} for [bread]. {Y} said {yhe} would wait for a better witness.'],
        bend: ['{X} asked {y} for [bread] through the window, so that the road could stand by, and got [food].', '{X} drew a face on {ys} door with a burnt stick, asked in front of it, and got [food].'], fail: '{X} asked {y} for [bread], and said the two of them had always been as good as three people. {Y} did not see it.',
        brk: '{X} got [food] from {y} with the door shut and nobody by. {He} said afterward that it had been less.',
        take: ['{X} took [food] from {ys} in the night. There was nobody standing by, so nobody could say it had been taken.', '{X} cleared a shelf at {ys} in the dark, [food] of it, and met nobody.'],
        found: ['{X} came up [food] short, and went from door to door, asking not for the [bread] but for anybody who had been awake.', '{X} found [food] gone, and asked everybody who had slept badly.'],
        charge: ['{X} knew it was {y}, and had somebody who had been awake. {He} brought them to {ys} door to stand by and say so, and {y} gave back what was left.', '{X} came to {ys} door with the one who had lain awake, and let that one do the talking. {Y} gave back what was left.'], unseen: '{X} was sure it was {y}, and had nobody who had seen it. So it could not be said, and {he} wished {yhim} good morning, every morning, for a week.', silent: '{X} thought it was {y}, and looked for somebody who had seen it, and there was nobody. {He} told {y} so, and {y} said that was a pity.', wrong: '{X} brought two people to stand by while {he} called {y} a thief. {Y} had taken nothing, and the two people had heard it.',
        offer: '{X} gave {y} [food] in the middle of the road, where it could not be helped that people saw.', starve: '{X} could find nobody to stand by, and so could not be given anything, and went to bed on that.'},
    eldest: {keep: ['{X} got [food] from {y}, when the older houses had eaten.', '{X} stood in the right place in the line at {ys}, and got [food], and did not let anybody hold it for {him}.'],
        hide: ['{X} came to {y} hungry. {Y} said there were people here whose grandparents had been hungry first.', '{X} asked {y} for [bread]. {Y} said {he} was young, and that it would pass.'],
        bend: ['{X} went to {ys} with the oldest person {he} could find on {his} arm, got [food] for the pair of them, and ate most of it.', '{X} stood at {ys} door and counted {his} people back as far as a man with a goat, and was given [food] to stop.'], fail: '{X} went to {y} for [bread] in a borrowed beard. {Y} gave the beard back to its owner.',
        brk: '{X} took the first place at {ys} door, with older houses still waiting, and got [food].',
        take: ['{X} would have been fed last, and took [food] from {ys} in the night, and was first.', '{X} took [food] out of {ys} larder before light, when everybody is the same age.'],
        found: ['{X} found [food] gone, and asked the oldest house about it first. It took all day, since they like to be asked.', '{X} found [food] gone, and took it to the bench, where it was talked over from the oldest down, and {he} spoke last.'],
        charge: ['{X} went to {y} about the [bread], after everybody older had said what they thought. {Y} gave back what was left, and moved to the end of the bench.', '{X} let the bench ask {y} about the [bread], in order. By the third old person {y} had fetched what was left, and got up to sit at the end.'], wrong: '{X} called {y} a thief in front of people who had known {ys} grandmother. It had not been {y}. {He} sat at the end of the bench after that.',
        offer: '{X} took [food] to {y}, and said {he} had been told to by somebody much older.', starve: '{X} was behind everybody for [bread], and by the time it was {his} turn it was morning.'},
    hint: {keep: ['{X} asked {y} what {yhe} was having for supper. {Y} sent {him} home with [food].', '{X} said to {y} how thin the cat was looking. {Y} gave {him} [food], for the cat.'],
        hide: ['{X} asked {y} whether {yhe} had been cooking. {Y} said yes, and that it had come out very well.', '{X} told {y} {he} had been dreaming about [bread]. {Y} said {yhe} never dreamed.'],
        bend: ['{X} stood outside {ys} at suppertime, breathing in, until {y} came out with [food].', '{X} returned a plate to {y}, and pointed out how clean it was, and got [food].'], fail: '{X} laid {his} table with nothing on it, and asked {y} in to see the cloth. {Y} liked the cloth.',
        brk: '{X} told {y}, “I am hungry.” {Y} gave {him} [food], and neither of them knew where to look.',
        take: ['{X} had remarked on the [bread] at {ys} and nobody had taken it up, so {he} went back in the night and took up [food].', '{X} took [food] from {ys} at night, without a word, which was at least good manners.'],
        found: ['{X} found [food] gone, and went about saying how roomy {his} shelf was looking.', '{X} came up [food] short, and mentioned to a number of people that there must be mice, with thumbs.'],
        charge: ['{X} asked {y} whether {yhe} was enjoying the [bread]. {Y} went red, and brought back what was left.', '{X} brought {y} a clean cloth, to keep the [bread] in, in case {yhe} had any. {Y} gave back what was left, in the cloth.'], wrong: '{X} asked {y} whether {yhe} had been eating well lately. {Y} had not, and understood {him}, and shut the door.',
        offer: '{X} told {y} {he} had made far too much and that it would only go to waste, and left [food].', starve: '{X} had asked after other people’s cooking, and been told all about it, and went to bed on that.'},
};
// When the rule stands in the way of a loaf. Most say the same as for anything else; a bare shelf is no secret, but something to sell is.
const barred = (C, x, c) => c.id === 'cupboard' ? C.own('stool') >= 2 || C.own('coin') >= 90 : c.id === 'eldest' ? c.order.slice(0, c.order.indexOf(C.m.h)).some(h => h !== C.T.who(x).h && C.T.looksHungry(C.T.house(h).members[0])) : CUSTOMS[c.id].bars(C, x, c);
const tie = (C, x) => C.m.ties[x]?.l ?? 0, mine = C => { const c = rec(C.T)?.c; return c && !C.m.hurt && C.H.mouths > 0 && !C.H.beyond && !C.H.player ? c : null; };
const cut = (T, h, by) => (T.house(h).bars?.[by] ?? 0) > T.clock;      // a house that will not serve them does not feed them either
const say = (T, g, n) => { const w = rec(T).n.food[g]; return `${NUM[n] ?? n} ${n === 1 ? w[0] : w[1]}`; };
/** What a house could hand over and still eat this week itself. */
function spare(T, h, forOven) {
    const H = T.house(h), bread = T.held(h, 'bread'), flour = T.held(h, 'flour'), left = bread + (H.oven ? Math.floor(flour / H.loaf) : 0) - 5 * H.mouths;
    const loaves = Math.min(3, bread, left); if (loaves >= 2) return {g: 'bread', n: loaves, loaves}; const sacks = Math.min(3, Math.floor(flour / H.loaf), H.oven ? left : 99); return forOven && sacks >= 2 ? {g: 'flour', n: sacks * H.loaf, loaves: sacks} : null;
}
const larder = (T, h, forOven) => { const bread = T.amt(h, 'bread'), flour = T.amt(h, 'flour'), loaf = T.house(h).loaf; return bread >= 2 ? {g: 'bread', n: Math.min(4, bread)} : forOven && flour >= 2 * loaf ? {g: 'flour', n: Math.min(5 * loaf, flour)} : null; };
const words = (T, c, s, food = '') => s && s.replaceAll('[food]', food).replaceAll('[bread]', rec(T).n.food.bread[2]).replaceAll('[gift]', c.giftIs);
const OUT = {none: ['had nothing left to eat', 'had come to the end of the [bread]'], some: ['was nearly out of [bread]', 'had enough [bread] for one more supper']};
/** One telling, with what drove them to it the first time in a while. Nothing comes back when it has been told enough lately. */
function tell(T, c, m, act, ways, food, days = null) {
    let s = line(T, `f.${act}`, ways, 2, 4); if (!s) return null;
    const L = T.edit('land'), k = `ate.${m.id}`; if (days !== null && days < 15 && s.startsWith('{X} ') && !/hungry|nothing (left )?to eat/.test(s) && !(T.clock - (L.said[k]?.[1] ?? -HELD) < 5 * DAY)) { L.said[k] = [1, T.clock]; const w = OUT[days < 5 ? 'none' : 'some']; s = `{X} ${w[(salted(L.salt ?? 0, act) + m.id.length) % 2]}, and ${s.slice(4)}`; }
    return selves(m, words(T, c, s, food));
}
/** First one way, then the other: these are always told, so they must not be told alike. */
const turnabout = (T, act, ways) => { const L = T.edit('land'), k = `turn.${act}`, n = L.said?.[k]?.[0] ?? 0; (L.said ??= {})[k] = [n + 1, T.clock]; return ways[(n + salted(L.salt ?? 0, act)) % ways.length]; };
const end = (H, T, m, ok, s, facts, w) => H.finish(T, m, ok, s ? {...facts, say: s} : facts, s ? w : 0);
const night = (C, x) => { const to = C.T.mindHouse(x).at, mod = 70 + C.T.seedOf(C.id) % 120, t = C.day * DAY + mod + (C.mod > mod - 60 ? DAY : 0); return {at: to, t: Math.max(t, C.now + C.walk(to))}; };
const thread = (T, m) => `d.eat.${m.h}.${Math.floor(T.clock / (6 * DAY))}`;

const ROWS = {
    eat: {way: {
        options: C => {
            const c = mine(C); if (!c || C.days() >= 22 || C.now - (C.m.xp.eat?.[1] ?? -HELD) < 18 * 60) return [];
            const heads = C.friends().filter(x => { const h = C.T.who(x).h, H = C.T.house(h); return H.members[0] === x && H.mouths && !H.beyond && !H.player && C.now - (C.m.xp[`bare.${x}`]?.[1] ?? -HELD) > 3 * DAY; });
            const seems = x => { const h = C.T.who(x).h; return (C.know(h, 'bread')?.n ?? 0) + Math.floor((C.know(h, 'flour')?.n ?? 0) / C.H.loaf); };
            return heads.filter(x => seems(x) >= 3 || tie(C, x) >= 2).sort((a, b) => Math.min(20, seems(b)) + 2 * tie(C, b) - Math.min(20, seems(a)) - 2 * tie(C, a) || (a < b ? -1 : 1)).slice(0, 2)
                .flatMap(x => { const shut = barred(C, x, c) || C.now - (C.m.xp[`nofood.${x}`]?.[1] ?? -HELD) < 6 * DAY ? 1 : 0; return (shut ? ['keep', 'bend', 'brk', 'take'] : ['keep']).map(how => ({x, how, shut})); });
        },
        quote: (C, o, K) => {
            const c = mine(C), {tr} = C.m, to = o.how === 'take' ? night(C, o.x) : K.meeting(C, o.x), l = tie(C, o.x), n = 3; if (!to) return no('they are away'); if (o.how === 'keep' && o.shut) return no(CUSTOMS[c.id].no);
            const step = (p, fx, bad) => ({ok: true, p, fx: {goods: {bread: n}, dream: 8, ...fx}, bad, rests: [], steps: [{do: 'eat', ...(o.how === 'take' ? {} : {who: o.x}), ...to}]});
            return o.how === 'keep' ? step(66 + 3 * l, {owe: 4}, {stand: -4}) : o.how === 'bend' ? step(34 + 4 * tr.craft, {wrong: 7, stand: -7, pride: 2}, {stand: -10}) : o.how === 'brk' ? step(82, {wrong: 5, stand: -22 + 2 * tr.bold, owe: 3}, {stand: -10}) : step(74, {goods: {bread: 4}, wrong: 18, hurt: 6, to: {[o.x]: -6}}, {stand: -14, wrong: 6});
        }},
        step: (T, m, plan, s, H) => {
            const {x, how} = plan.o, c = T.edit('land').c, R = FOOD[c.id], K = CUSTOMS[c.id], h = T.who(x).h, X = T.mind(x), days = plan.want?.days ?? null, f = {x, th: thread(T, m)}; if (how !== 'take' && !H.present(T, x, m)) return {again: 1};
            m.xp.eat = [0, T.clock]; const oven = T.house(m.h).oven, r = how === 'take' ? larder(T, h, oven) : spare(T, h, oven); if (!r) { m.xp[`bare.${x}`] = [0, T.clock]; return end(H, T, m, false, null, f, 0); }
            const food = say(T, r.g, r.n), l = H.tieOf(X, m.id).l, all = people(T).filter(y => y !== m.id), hand = () => T.move(h, `@${m.id}`, r.g, r.n, how === 'take' ? 'taken' : 'given');
            const deed = (s, row, told) => s ? T.deed(row, told) : null;      // what nobody hears of leaves no grudge behind it
            if (how === 'take') {
                const t = tell(T, c, m, 'take', R.take, food, days); if (!t) return end(H, T, m, false, null, f, 0); hand(); m.xp[`did:${x}`] = [0, T.clock];
                const up = T.house(h).members.find(y => T.placeOf(y) === T.placeOf(m.id) && T.draw('stair', m.id, y, T.clock) % 100 < 40) ?? null, d = T.deed({k: 'slight', by: m.id, to: x, does: `took ${food} from {of} house in the night`, sore: `the ${rec(T).n.food.bread[2]} that went in the night`}, {knows: up ? [up] : [], hidden: true});
                c.gone = [...(c.gone ?? []).slice(-3), {id: d, by: m.id, h, x, g: r.g, n: r.n, at: T.clock, seen: up, state: up ? 1 : 0, ...(up ? {sus: m.id, from: x} : {}), th: f.th}]; return end(H, T, m, true, t + (up ? ` ${T.who(up).name} lay awake, and knew the step.` : ''), {...f, deed: d}, 11);
            }
            if (how === 'keep') {
                const mean = l < 0 ? 3 : X.tr.thrift >= 7 || X.tr.spite >= 7 ? 1 : 0, sure = 3 * l + 2 * X.tr.warm - 7 * mean + 4 * Math.min(3, T.house(m.h).missed ?? 0) + (c.out[m.h] > T.clock ? -14 : 0) + T.draw('eat', x, m.id, T.clock) % 14 - 12;
                if (sure > 0 && !cut(T, h, m.h)) { K.after(T, m, x, c); hand(); const t = tell(T, c, m, 'keep', R.keep, food, days); return end(H, T, m, true, t, {...f, deed: deed(t, {k: 'good', by: x, to: m.id, does: `gave {to} ${food}`}, {knows: [x, m.id]})}, 8); }
                if (['once', 'hint'].includes(c.id)) (K.slow ?? K.after)(T, m, x, c); m.xp[`nofood.${x}`] = [0, T.clock]; const t = tell(T, c, m, 'hide', R.hide, food, days);
                return end(H, T, m, false, t, {...f, deed: deed(t, {k: 'slight', by: x, to: m.id, does: 'sent {to} home hungry', sore: `the ${rec(T).n.food.bread[2]} that was not given`}, {knows: [x, m.id]})}, 9);
            }
            if (how === 'bend' && (l < -4 || cut(T, h, m.h) || T.draw('ruse', m.id, T.clock) % 100 > 48 + 3 * m.tr.craft)) { m.xp[`nofood.${x}`] = [0, T.clock]; const t = tell(T, c, m, 'fail', [R.fail], food, days), d = deed(t, {k: 'slight', by: m.id, to: x, does: `tried to get round {to} for ${rec(T).n.food.bread[2]}`, sore: 'being taken for a fool'}, {knows: all}); if (d) broke(T, c, m, x, 'bend', d, f.th); return end(H, T, m, false, t, {...f, deed: d}, 9); }
            hand(); const t = tell(T, c, m, how, how === 'bend' ? R.bend : [R.brk], food, days); if (how === 'bend') return end(H, T, m, true, t, f, 9);
            const d = deed(t, {k: 'slight', by: m.id, to: x, does: K.did[0], sore: K.did[1]}, {knows: all}); if (d) broke(T, c, m, x, 'brk', d, f.th); return end(H, T, m, true, t, {...f, deed: d}, 10);
        }},
    // The morning after: the shelf is short, and the place's own way of saying so.
    found: {way: {options: C => { const c = mine(C), g = c?.gone?.find(g => g.h === C.m.h && !g.state && C.now - g.at > 3 * 60 && C.mod > 330 && C.mod < 1200); return g && C.H.at === C.here && C.H.members[0] === C.id ? [{id: g.id}] : []; },
        quote: C => ({ok: true, p: 99, fx: {dream: 24}, bad: {}, rests: [], steps: [{do: 'found', at: C.H.at, t: C.now, mins: 20}]})},
        step: (T, m, plan, s, H) => {
            const c = T.edit('land').c, g = c.gone.find(g => g.id === plan.o.id); if (!g || g.state) return end(H, T, m, false, null, {}, 0); g.state = 1;
            const heads = people(T).filter(y => T.who(y).h !== m.h && T.house(T.who(y).h).members[0] === y); g.sus = g.seen ? g.by : heads.sort((a, b) => H.tieOf(m, a).l - (T.looksHungry(a) ? 4 : 0) - H.tieOf(m, b).l + (T.looksHungry(b) ? 4 : 0) || (a < b ? -1 : 1))[0]; g.from = m.id;
            return end(H, T, m, true, selves(m, words(T, c, turnabout(T, 'found', FOOD[c.id].found), say(T, g.g, g.n))), {th: g.th}, 8);
        }},
    charge: {way: {options: C => { const c = mine(C), g = c?.gone?.find(g => g.from === C.id && g.state === 1 && g.sus && C.now - g.at < 12 * DAY); return g && !(c.id === 'truce' && CUSTOMS.truce.bad(C.T)) ? [{id: g.id, x: g.sus}] : []; },
        quote: (C, o, K) => { const to = K.meeting(C, o.x); return to ? {ok: true, p: 80, fx: {dream: 18, stand: 4}, bad: {}, rests: [], steps: [{do: 'charge', who: o.x, ...to}]} : no('they are away'); }},
        step: (T, m, plan, s, H) => {
            const x = plan.o.x, c = T.edit('land').c, R = FOOD[c.id], g = c.gone.find(g => g.id === plan.o.id); if (!H.present(T, x, m)) return {again: 1}; if (!g || g.state !== 1) return end(H, T, m, false, null, {}, 0); g.state = 2;
            const f = {x, th: g.th}, h = T.who(x).h, told = x === g.by && (c.id !== 'third' || g.seen) ? turnabout(T, 'charge', R.charge) : '', bread = rec(T).n.food.bread[2], mark = s => selves(m, words(T, c, s));
            if (c.id === 'third' && !g.seen) return end(H, T, m, false, mark((c.silent = !c.silent) ? R.unseen : R.silent), {...f, deed: T.deed({k: 'slight', by: x, to: m.id, does: `was thought to have {of} ${bread}`, sore: `the ${bread} nobody saw go`}, {knows: [m.id]})}, 10);
            if (x !== g.by) { if (c.id === 'eldest') c.order = [...c.order.filter(k => k !== m.h), m.h]; return end(H, T, m, false, mark(R.wrong), {...f, deed: T.deed({k: 'slight', by: m.id, to: x, does: 'called {to} a thief for nothing', sore: `being blamed for the ${bread}`}, {knows: people(T)})}, 10); }
            const back = /what was left/.test(told) ? Math.min(Math.floor(g.n / 2), T.amt(h, g.g)) : 0; if (/what was left/.test(told) && !back) return end(H, T, m, true, mark('{X} went to {y} about the [bread]. It had been eaten, and there was only the asking left to do.'), f, 9);
            if (back) T.move(h, `@${m.id}`, g.g, back, 'given back'); else if (['stone', 'days'].includes(c.id)) c.owe[`${h}>${m.h}`] = (c.owe[`${h}>${m.h}`] ?? 0) + 1; if (c.id === 'eldest') c.order = [...c.order.filter(k => k !== h), h];
            c.out[h] = T.clock + 5 * DAY; return end(H, T, m, true, mark(told), {...f, deed: T.deed({k: 'slight', by: x, to: m.id, does: `had taken {of} ${bread}, and owned to it`, sore: `the ${bread} that went in the night`}, {knows: people(T)})}, 11);
        }},
    offer: {way: {options: C => { const c = mine(C); if (!c || C.days() < 50 || C.now - (C.m.xp.offer?.[1] ?? -HELD) < 4 * DAY) return []; return C.friends().filter(x => { const h = C.T.who(x).h; return C.T.house(h).members[0] === x && C.T.house(h).mouths && !C.T.house(h).player && !C.T.house(h).beyond && !cut(C.T, C.m.h, h) && !(c.out[h] > C.now) && C.T.looksHungry(x) && (tie(C, x) >= 2 || C.m.tr.warm >= 6 && tie(C, x) >= 0); }).slice(0, 1).map(x => ({x})); },
        quote: (C, o, K) => { const to = K.meeting(C, o.x), r = spare(C.T, C.m.h, false); return to && r ? {ok: true, p: 92, fx: {goods: {bread: -r.n}, to: {[o.x]: 16}, stand: 4, dream: 6}, bad: {}, rests: [], steps: [{do: 'offer', who: o.x, ...to}]} : no('there is none to spare'); }},
        step: (T, m, plan, s, H) => { const x = plan.o.x, c = T.edit('land').c, r = spare(T, m.h, false); if (!H.present(T, x, m)) return {again: 1}; m.xp.offer = [0, T.clock]; if (!r) return end(H, T, m, false, null, {}, 0); const n = Math.min(4, r.n); T.move(m.h, T.who(x).h, r.g, n, 'given');
            const t = tell(T, c, m, 'offer', [FOOD[c.id].offer], say(T, r.g, n)); return end(H, T, m, true, t, {x, deed: t ? T.deed({k: 'good', by: m.id, to: x, does: `took {to} ${say(T, r.g, n)}`}, {knows: [x]}) : null}, 8); }},
    // They could have eaten, but for the rule.
    starve: {way: {options: C => { const c = mine(C); if (!c || C.days() >= 5 || C.mod < 1080 || C.H.at !== C.here || C.now - (C.m.xp.starve?.[1] ?? -HELD) < 6 * DAY) return []; const full = C.friends().filter(x => C.T.mindHouse(x).members[0] === x && (C.know(C.T.who(x).h, 'bread')?.n ?? 0) >= 6); return full.length && full.every(x => barred(C, x, c)) ? [{}] : []; },
        quote: C => ({ok: true, p: 99, fx: {dream: 7}, bad: {}, rests: [], steps: [{do: 'starve', at: C.H.at, t: C.now}]})},
        step: (T, m, plan, s, H) => { m.xp.starve = [0, T.clock]; const c = T.edit('land').c; return end(H, T, m, true, tell(T, c, m, 'starve', [FOOD[c.id].starve]), {th: thread(T, m)}, 8); }},
};
export const HUNGER_WAYS = Object.fromEntries(Object.entries(ROWS).map(([k, r]) => [k, r.way]));
export const HUNGER_STEPS = Object.fromEntries(Object.entries(ROWS).map(([k, r]) => [k, r.step]));
