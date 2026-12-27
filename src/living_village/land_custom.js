// The land, part five: what the place is short of, and the custom that grew round asking for it. Every house has its own
// little stock of the short thing, it runs down, and somebody has to go to a door. The custom says who may ask, and how. Then
// people do what people do with a rule: keep it, get round it, break it, hide behind it, or sit in judgement on it.
// A custom is a row: a line, when it stands in the way (`bars`), what it remembers (`after`), and what each act looks like.
// Marks in the text: [some] [mass] [gift] are the short thing and what is carried to doors; {X} and {y} are filled by word.js.
const DAY = 1440, HELD = 9 * DAY;
const q = (T, k) => T.view.has('v.land', `land:${k}`) ? T.qty('v.land', `land:${k}`) : 0;
export const rec = T => T.view.holder('v.land') ? T.record('land') : null, cap = s => s[0].toUpperCase() + s.slice(1), no = reason => ({ok: false, no: reason, rests: []});
const tie = (C, x) => C.m.ties[x]?.l ?? 0, pair = (C, x) => `${C.m.h}>${C.T.who(x).h}`;
const bad = T => q(T, 'blows') || q(T, 'over') || q(T, 'snowed') || q(T, 'damp') >= 4 || q(T, 'low') > 1;
/** What a place can be short of. `hard` is the sky that uses it up faster. */
export const SHORTS = Object.freeze({
    fuel: {hard: ['frost', 'snow', 'gale'], of: n => ({some: `an armful of ${n.fuel}`, mass: n.fuel}), out: ['had nothing left to burn', 'was down to the last stick', 'had let the fire go out'],
        without: ['{X} ate it cold, in {his} coat.', '{X} burned the bench, and stood up to eat.', '{X} burned the broom, then swept up with {his} foot.', '{X} went to bed at dusk with the hens on top of the blanket.'],
        far: ['{X} went out all day for [mass] and came home with enough for one night.', '{X} came back after dark with [some], and it was wet.'],
        want: ['There was no more [mass] to be had within an hour of the houses. What people had by the door was what there was.', 'People began to bring the [mass] indoors at night and count it.'], again: ['The [mass] was nearly gone again, and people had started looking at each other’s fences.', 'There was smoke from two chimneys, and everybody could have told you whose.']},
    water: {hard: ['heat', 'still'], of: () => ({some: 'a can of water', mass: 'water'}), out: ['had not a drop in the house', 'had only what was in the kettle', 'was down to the green end of the barrel'],
        without: ['{X} washed nothing and boiled nothing, and ate it dry.', '{X} drank what the beans had been soaking in.', '{X} wiped the plates on the cat.', '{X} washed {his} face in the dew, a bit at a time.'],
        far: ['{X} walked half a day with two cans, and came home with one and a half.', '{X} went so far for [mass] that they asked {him} where {he} was from.'],
        want: ['The water by the houses went brown, and then it went. After that you had what was in your own barrel.', 'People stopped lending buckets.'], again: ['The barrels were low again. You could hear it, when somebody knocked on one.', 'The water gave out a second time, and nobody said so, and everybody shut their lids.']},
    dry: {hard: ['rain', 'mist', 'gale'], of: () => ({some: 'a dry blanket', mass: 'dry bedding'}), out: ['had not a dry thing in the house', 'had wrung out the last of the blankets', 'was down to one dry sock'],
        without: ['{X} slept sitting up, on the table.', '{X} slept in a sack that was only damp.', '{X} turned the mattress over, and then turned it back.', '{X} went to bed in an oilskin.'],
        far: ['{X} carried everything {he} owned up the hill to air it, and got one blanket dry.', '{X} held a blanket over a candle for most of a night.'],
        want: ['There was hardly a dry blanket left in the place, and the houses that had one did not hang it where it could be seen.', 'Everything smelled of dog by then. A dry blanket was worth having.'], again: ['The bedding was wet through again, in every house but one or two.', 'Nobody had slept warm for days, and it had begun to show in how they said good morning.']},
    coin: {hard: [], of: () => ({some: 'a handful of small change', mass: 'small change'}), out: ['had nothing smaller than a ten', 'had no small change left', 'had only money that nobody could split'],
        without: ['{X} bought nothing, with the money in {his} hand.', '{X} paid a whole ten for a candle, and sat looking at it.', '{X} cut a coin in half with a chisel. Neither half was worth anything.', '{X} paid for a needle with an egg.'],
        far: ['{X} walked to the next place to get a ten changed, and it cost {him} one.', '{X} sold {his} hat for the change.'],
        want: ['There was no small change to be had anywhere. People had money and could not spend it.', 'Somebody paid for a candle with nine buttons and a coin.'], again: ['The small change had gone again. It had to be in somebody’s house.', 'People were weighing jars in their hands when they thought nobody was looking.']},
    food: {hard: [], of: () => ({some: 'a jar of dripping', mass: 'dripping'}), out: ['had nothing to put in the pan', 'had scraped the last jar', 'was eating it with nothing on it'],
        without: ['{X} fried it in water, and told everybody it was fine.', '{X} rubbed the pan with the string the ham used to hang on.', '{X} ate it dry, thinking about something else.', '{X} licked the lid, and was seen.'],
        far: ['{X} walked to three farms for [mass], and two of them had dogs.', '{X} set a snare and got a very thin one.'],
        want: ['Nobody had killed a pig since autumn, and there was no fat left to cook with. There was bread, and there was nothing to have with it.', 'The [mass] was going from the shelves, and people began to eat with the door shut.'], again: ['There was nothing in the jars again. You could smell frying from one house, and everybody stood still.', 'People had begun to talk about butter.']},
});
const GIFTS = ['a jar of pears', 'a brass spoon', 'a lame hen', 'half a candle', 'a left glove', 'a pot of honey', 'a clean egg'];

export const CUSTOMS = Object.freeze({
    once: {suits: l => l.short === 'coin' ? 1 : 3, line: 'A thing is asked for once. So nobody says no quickly.', sight: 'Somebody asks somebody for something, and then neither of them speaks for so long that you look away.', no: 'it had been asked for once already',
        bars: (C, x, c) => c.asked[pair(C, x)] > C.now - 12 * DAY, after: (T, m, x, c) => { c.asked[`${m.h}>${T.who(x).h}`] = T.clock; }, did: ['asked {to} twice for the same thing', 'the asking twice'], hid: ['let {to} ask, and said nothing at all', 'the answer that never came'],
        keep: ['{X} asked {y} for [some]. {Y} gave it. That was {his} one time.', '{X} asked {y} for [some], having practised it on the way, and got it.', '{X} walked past {ys} door three times before {he} used up {his} one time on [some].'],
        hide: ['{X} asked {y} for [some]. {Y} said nothing for so long that {he} went home. That counts as having asked.', '{X} asked {y} for [some]. {Y} said {yhe} would think about it, and went on thinking, and there was no asking again.'],
        bend: ['{X} had already asked {y} once, so {he} stood in the yard and asked the dog for [some]. {Y} gave it to the dog.', '{X} could not ask {y} twice, so {he} only asked what [some] would weigh, and kept {his} arms out until {he} had it.', '{X} asked {y} what {he} had asked for last time, since {he} had forgotten. {Y} told {him}, and then had to give it.'],
        fail: ['{X} had used up {his} one time with {y}, and asked the doorpost for [some], loudly. {Y} said the doorpost had none.'],
        brk: ['{X} asked {y} for [some] a second time, in so many words. {Y} gave it and shut the door, and everybody knew by supper.', '{X} asked {y} again. There was a silence in which people two houses away put down their spoons. {He} got [some].'],
        take: ['{X} had asked {y} once already, so {he} did not ask. {He} took [some] from {ys} house in the night.', '{X} went into {ys} in the dark for [some], which was easier than asking twice.'],
        judge: ['{X} told {y}, in front of people, that anybody who asks twice is asking for something else.', '{X} said good morning to {y} twice, and waited for it to sink in.'], side: '{X} said {y} had asked once with each hand, and that it was a fair reading.', amends: '{X} went to every door and asked for nothing, once at each.'},
    stone: {suits: l => ['wet', 'cold'].includes(l.sky) ? 4 : 2, line: 'What is owed is never spoken of. The lender puts a stone on the wall.', sight: 'There are stones along the tops of the walls, set down one at a time, and some of them have been turned over.', no: 'there was a stone on the wall already',
        bars: (C, x, c) => c.owe[pair(C, x)] > 0, after: (T, m, x, c) => { const k = `${m.h}>${T.who(x).h}`; c.owe[k] = (c.owe[k] ?? 0) + 1; }, did: ['said out loud what was owed', 'the thing said out loud'], hid: ['pointed at the wall when {to} came', 'the look along the wall'],
        keep: ['{X} got [some] from {y}. {Y} waited until {he} was out of sight, and put a stone on the wall.', '{X} came away from {ys} with [some]. There was a new stone on {ys} wall by dark, and everybody who went past counted.', '{X} was given [some] by {y}, who then spent some time choosing a stone.'],
        hide: ['{X} went to {y} for [some]. {Y} looked along {yhis} wall at the stones on it, and {he} went home.', '{X} went to {y} for [some]. {Y} said the wall would not take any more weight.'],
        bend: ['{X} had a stone on {ys} wall already, so {he} took it down, carried it round the house, and set it up again as if it were new. {Y} gave {him} [some], for the walk.', '{X} leaned on {ys} wall until a stone fell off the far side, and then asked for [some].', '{X} brought {y} a much smaller stone, and pointed out how alike they were, and got [some].'],
        fail: ['{X} took {his} stone down off {ys} wall in the dark, and put it on somebody else’s. {Y} knew {yhis} own stones.'],
        brk: ['{X} told {y} out loud that {he} owed {yhim}, and was going to owe {yhim} more, and wanted [some]. {Y} gave it to make {him} stop.', '{X} said the word “owe” in {ys} kitchen, with people there. {He} got [some]. Somebody opened a window.'],
        take: ['{X} had a stone on {ys} wall already, so {he} took [some] in the night, and put up a second stone for it.', '{X} came over {ys} wall in the dark for [some], and brought two of the stones down with {him}.'],
        judge: ['{X} walked slowly past {y} with a stone in {his} hand, so that everybody could see whose it was.', '{X} put a stone on {ys} doorstep, where {yhe} would have to step over it.'], side: '{X} took one of {ys} stones off {his} own wall, in daylight, and said the wall had been leaning.', amends: '{X} went out before light and put back every stone {he} had ever moved.'},
    days: {suits: l => l.short === 'coin' ? 7 : 2, line: 'What is owed is paid in days of work, and the lender picks the work.', sight: 'By each door there are notches cut in the post, in twos and threes, and some of them have been filled with wax.', no: 'there was a day still owing',
        bars: (C, x, c) => c.owe[pair(C, x)] > 0, after: (T, m, x, c) => { c.owe[`${m.h}>${T.who(x).h}`] = 1; }, did: ['put coins down in place of a day', 'the coins put down for a day'], hid: ['had no work {to} was good enough for', 'the work that was too good for them'],
        keep: ['{X} got [some] from {y} for a day of work, and {y} picked the work, and it was the ditch.', '{X} got [some] from {y}. {Y} cut a notch in the doorpost and asked how {he} was with pigs.', '{X} asked {y} for [some], and {y} said Thursday, and handed it over. {He} did not like the sound of Thursday.'],
        hide: ['{X} asked {y} for [some]. {Y} said there was no work left that {he} had not already done badly.', '{X} asked {y} for [some]. {Y} said {yhe} had days enough owing to last until spring.'],
        bend: ['{X} still owed {y} a day, so {he} did half of one on {ys} step, and was given [some] for the half.', '{X} paid off a day to {y} by sitting up with {yhis} hens, at night, when {he} would only have been asleep, and got [some] besides.', '{X} did the day {he} owed {y} so slowly that {y} gave {him} [some] to go home.'],
        fail: ['{X} sent {his} coat to work off a day for {y}, on a broom, at the far end of the garden. {Y} went over and spoke to it.'],
        brk: ['{X} owed {y} a day. {He} put coins down for it instead, and picked up [some]. {Y} left the coins where they were.', '{X} told {y} {he} would not do the day, and would take [some] all the same, and did.'],
        take: ['{X} still owed {y} a day, and could not face another, and took [some] in the night.', '{X} was in {ys} yard after midnight. {He} finished the day {he} owed, by lamplight, and then took [some].'],
        judge: ['{X} cut a notch for {y} in the post by the road, where a notch is read by everybody.', '{X} offered {y} a coin for saying good morning.'], side: '{X} did {ys} day for {yhim}, and said {he} had been going that way.', amends: '{X} worked a whole day for anybody who pointed.'},
    empty: {suits: l => l.sky === 'cold' ? 5 : 3, line: 'Nobody comes to a door empty-handed, and least of all to ask.', sight: 'There is a basket by each door with one thing in it, and the things do not match.', no: 'there was nothing in the house to take along',
        bars: (C, x, c) => !c.gift[C.m.h], after: (T, m, x, c) => { c.gift[m.h] = 0; c.gift[T.who(x).h] = 1; }, did: ['came to the door with nothing in their hands', 'the empty hands'], hid: ['would not take what {to} had brought', 'the present handed back'],
        keep: ['{X} took [gift] to {ys} door and came away with [some]. Neither was mentioned.', '{X} carried [gift] over to {y}, and got [some], and [gift] stayed there until {y} needed something.', '{X} gave {y} [gift]. {Y} said {yhe} remembered it, and fetched [some].'],
        hide: ['{X} took [gift] to {ys} door. {Y} held it up to the light, and gave it back.', '{X} brought [gift] to {y}, who said {yhe} already had one. {He} took it home again.'],
        bend: ['{X} had nothing to bring, so {he} carried an empty basket to {ys} with a cloth over it, walking as if it were heavy. {Y} did not lift the cloth, and gave {him} [some].', '{X} picked a handful of nettles at {ys} own gate, brought them to {ys} own door, and got [some].', '{X} came to {ys} door with {his} hands cupped, and said it was a butterfly. {Y} took {his} word for it, and gave {him} [some].'],
        fail: ['{X} brought {y} a stone wrapped in a clean cloth. {Y} unwrapped it on the step, and kept the cloth.'],
        brk: ['{X} stood at {ys} door with both hands open and nothing in them, and asked for [some]. {Y} gave it without asking {him} in.', '{X} came to {ys} with {his} hands in {his} pockets, and took them out only to be given [some].'],
        take: ['{X} had nothing to bring to {ys} door, so {he} went to the window, and brought away [some].', '{X} went into {ys} at night with empty hands, and came out with [some] in them.'],
        judge: ['{X} met {y} on the road, and looked at {yhis} hands.', '{X} brought {y} an empty basket, and said {yhe} would know what it was.'], side: '{X} put an egg into {ys} hand before {yhe} went anywhere, so that it would not be empty.', amends: '{X} went round every house with a full basket and did not ask for one thing.'},
    truce: {bad: T => bad(T), suits: l => l.sky === 'windy' ? 9 : 1, line: 'No quarrel holds while the weather is bad. It can be picked up again after.', sight: 'There is a nail by each door with nothing on it. “For grudges,” somebody says. “In a wind.”', no: 'they were not speaking, and it was a fine day',
        bars: (C, x) => (tie(C, x) < 1 || (C.T.mind(x).ties[C.id]?.l ?? 0) < 1) && !bad(C.T), after: () => {}, sour: 1, did: ['picked up a quarrel and asked a favour in one breath', 'the favour asked in fine weather'], hid: ['said it was clearing up, and shut the door on {to}', 'the door shut in bad weather'],
        keep: ['{X} and {y} had things to say to each other, but not in that weather, so {he} went in and got [some], and they talked about roofs.', '{X} came in to {ys} out of the weather for [some], and hung what was between them on the nail with {his} hat.', '{X} got [some] from {y}, who told {him} it would have been a different answer on a nice day.'],
        hide: ['{X} asked {y} for [some]. {Y} put {yhis} head out, said it seemed to be clearing up, and shut the door.', '{X} asked {y} for [some]. {Y} said {yhe} would have to see what the sky did.'],
        bend: ['{X} wet a finger, held it up outside {ys} door, and said it was blowing. It was not, very. {Y} gave {him} [some] and said that would do until supper.', '{X} threw a bucket of water at {ys} window and then knocked, as if out of the rain, and got [some].', '{X} said it had been bad weather yesterday, and that {he} had been on {his} way since then. {Y} gave {him} [some].'],
        fail: ['{X} told {y} through the door that there was a storm coming. {Y} came out, sat down in the sun, and waited for it.'],
        brk: ['{X} was not speaking to {y}, and it was a fine day, and {he} asked for [some] all the same. {Y} gave it to {him} and told {him} what {yhe} thought of {him}, one thing to each step.', '{X} asked {y} for [some] in broad sunshine, with everything still between them. {He} got it, and people talked about the nerve of it.'],
        take: ['{X} could not go to {y} on a fine day with things as they were, so {he} went at night, and took [some].', '{X} waited for bad weather to ask {y} for [some], and it did not come, and {he} stopped waiting, and took it.'],
        judge: ['{X} said that {y} would quarrel with a drowning man about the water.', '{X} told everybody {y} had made peace in the wrong weather.'], side: '{X} said it had looked like wind from where {he} was standing, and that {y} had done right.', amends: '{X} waited for a bad night, and then went and sat with the people {he} owed it to.'},
    cupboard: {suits: l => l.short === 'food' ? 7 : 3, line: 'Nobody is given a thing until somebody has looked into their cupboard.', sight: 'The cupboards here have no doors, or have them tied back, and people stand a little in front of them.', no: 'the cupboard would not have stood being looked into',
        bars: C => C.days() >= 24 || C.own('stool') >= 2, after: () => {}, did: ['would not let the cupboard be looked into', 'the cupboard nobody was let see'], hid: ['looked in {of} cupboard and called it full', 'what was said about the cupboard'],
        keep: ['{X} opened {his} cupboard for {y}, who looked into it for longer than it takes to look into an empty one, and gave {him} [some].', '{X} had {his} cupboard looked into by {y}, and got [some], and a remark about the dust.', '{X} showed {y} three bare shelves and got [some]. {Y} asked what the hook was for.'],
        hide: ['{X} had {y} in to look at the cupboard. {Y} found a button, and said people with buttons could not be so very short.', '{X} showed {y} the inside of {his} cupboard. {Y} said {yhe} had seen emptier.'],
        bend: ['{X} carried everything {he} had put by across to the hen house, had {y} in to see the bare shelf, got [some], and carried it all back.', '{X} turned {his} cupboard to the wall and showed {y} the back of it, which was quite empty, and got [some].', '{X} borrowed an empty cupboard, and had {y} look into that, and got [some].'],
        fail: ['{X} hid a sack under the bed and had {y} in to see the cupboard. {Y} sat down on the bed.'],
        brk: ['{X} stood in front of {his} cupboard with {his} arms out, and told {y} to take {his} word for it. {He} got [some], and it was the talk of the place.', '{X} asked {y} for [some], and would not open the cupboard, and would not say why. {Y} gave it to {him} at arm’s length.'],
        take: ['{X} did not want {his} own cupboard looked into, so {he} went into {ys}, at night, and took [some].', '{X} looked into {ys} cupboard at midnight, by {himself}, and gave {himself} [some].'],
        judge: ['{X} asked {y}, at the top of {his} voice, how the back of the cupboard was.', '{X} opened every cupboard {he} owned, left the front door wide, and said {y} was welcome to do the same.'], side: '{X} said {he} had looked in {ys} cupboard, and that it was nobody’s business.', amends: '{X} took the door off {his} cupboard and stood it in the yard.'},
    third: {suits: () => 3, line: 'Nothing is asked for or given without a third person standing by.', sight: 'You see two people waiting at a gate, not talking. When you come up they both look pleased. “Just stand there,” one of them says.', no: 'there was nobody to stand by',
        bars: (C, x) => C.T.at(C.T.mindHouse(x).at).filter(y => y !== x && y !== C.id).length < 1, after: () => {}, did: ['took a thing with nobody standing by', 'the two accounts of it'], hid: ['would not count who was there', 'the pity that there were only two of them'],
        keep: ['{X} asked {y} for [some] with a third person standing by, who said afterward that it had been very dull.', '{X} fetched somebody in off the road to stand there while {y} gave {him} [some].', '{X} got [some] from {y}, and the one standing by was thanked by both of them.'],
        hide: ['{X} came to {y} for [some]. {Y} looked all round the room and said what a pity it was that there were only two of them.', '{X} came to {y} for [some], with somebody to stand by. {Y} said that one did not count.'],
        bend: ['{X} had nobody to stand by, so {he} brought {his} hat to {ys} door on a broom. {Y} gave {him} [some], and nodded to the hat.', '{X} held a looking glass up beside {his} own face until {y} agreed that it made three, and got [some].', '{X} got [some] from {y} with a baby standing by. It had to be held up.'],
        fail: ['{X} brought a goose to {ys} to be the third person. {Y} asked it what it had seen, and it would not say.'],
        brk: ['{X} got [some] from {y} with nobody there to see it. By the next day there were two accounts of how much it had been.', '{X} and {y} did it alone, behind a door, and {he} came out with [some]. People could not have been more shocked.'],
        take: ['{X} could find nobody to stand by, so {he} did not trouble {y} either, and took [some] in the night.', '{X} took [some] from {ys} in the dark. {He} said later that at least nobody had been asked to watch.'],
        judge: ['{X} stood next to {y} all morning, and said that {yhe} plainly needed somebody to.', '{X} would not hand {y} so much as a cup until a child had been sent for to watch.'], side: '{X} swore {he} had been standing by the whole time, behind {ys} door.', amends: '{X} did the whole thing over again with {y}, giving and taking, in front of everybody.'},
    eldest: {suits: l => l.rise === 'steep' ? 4 : 3, line: 'Whoever has been here longest goes first.', sight: 'There is a bench, and people get up from it and sit down again as others come along, always in the same order.', no: 'an older house was still waiting',
        bars: (C, x, c) => c.order.slice(0, c.order.indexOf(C.m.h)).some(h => h !== C.T.who(x).h && q(C.T, `s.${h}`) < 1), after: () => {}, did: ['walked in ahead of an older house', 'the pushing in front'], hid: ['sent {to} away for being new', 'being told how new they were'],
        keep: ['{X} waited until every older house had what it needed, and then got [some] from {y}, off the bottom.', '{X} had been there long enough to go first, and got [some] from {y}, and took {his} time about it.', '{X} got [some] from {y} when {his} turn came. It had been coming since Tuesday.'],
        hide: ['{X} came to {y} for [some]. {Y} said it would not be right, with older people about, and went on having plenty.', '{X} came to {y} for [some]. {Y} asked how long {his} people had been here, and counted it on one hand.'],
        bend: ['{X} sent {his} grandmother’s chair to {ys} door with {his} grandmother’s shawl on it, and got [some].', '{X} borrowed a walking stick, went very slowly to {ys}, and was given [some] ahead of people twice {his} age.', '{X} told {y} it was for somebody older. {He} got [some], and was older by the time {he} got home.'],
        fail: ['{X} told {y} {he} had been born early. {Y} asked how early.'],
        brk: ['{X} walked past every older house to {ys} door, got [some], and did not look round.', '{X} did not wait for the older houses. {He} had [some] from {y} before they had their boots on.'],
        take: ['{X} was a long way down the order for [some], so {he} went to {ys} at night, when there is no order.', '{X} took [some] from {ys} in the dark, ahead of everybody.'],
        judge: ['{X} let everybody through the gate ahead of {y}, including a dog, which was ten.', '{X} got up and offered {y} the old people’s bench, and stood there until {yhe} sat on it.'], side: '{X} said that {y} had been tired longer than anybody.', amends: '{X} carried every old person’s bag for a day, and some of them had not been going anywhere.'},
    hint: {suits: () => 3, line: 'Nobody says they are short of a thing. They ask after it.', sight: '“And how is your woodpile?” somebody asks. The other one says it is well, thank you, and goes a little red.', no: 'the hint had not been taken the first time',
        bars: (C, x, c) => c.asked[pair(C, x)] > C.now - 9 * DAY, after: () => {}, slow: (T, m, x, c) => { c.asked[`${m.h}>${T.who(x).h}`] = T.clock; }, did: ['said in plain words what they were short of', 'the thing said in plain words'], hid: ['would not understand {to}', 'the hint nobody took'],
        keep: ['{X} asked {y} how {yhis} [mass] was keeping. {Y} said it was keeping well, and sent {him} home with [some].', '{X} told {y} about a dream with [mass] in it. {Y} got up and fetched [some].', '{X} remarked to {y} that some people must have a good deal of [mass]. {He} went home with [some].'],
        hide: ['{X} asked {y} whether {yhe} had much [mass] this year. {Y} said plenty, thank you, and how kind of {him} to ask.', '{X} sat in {ys} kitchen admiring the [mass]. {Y} said yes, wasn’t it.'],
        bend: ['{X} had hinted once already, so {he} sent {y} a note to say that {he} was not short of [mass]. {Y} brought [some] round that night.', '{X} drew [some] on {ys} door in chalk, life size, and got it.', '{X} asked after {ys} [mass], and then after {yhis} mother’s, and then after [mass] in general, until {he} was given [some].'],
        fail: ['{X} sighed outside {ys} house until it got dark. {Y} lit the lamp.'],
        brk: ['{X} told {y} {he} had no [mass], just like that, in a room with people in it. {Y} gave {him} [some] so that it would be over.', '{X} said it to {y} in plain words, and got [some]. {Y} had to sit down.'],
        take: ['{X} had asked after {ys} [mass] and got nowhere, so {he} went back for [some] in the night.', '{X} took [some] from {ys} in the dark, and next day asked after it.'],
        judge: ['{X} asked after {y} in a loud voice, as if {yhe} were ill.', '{X} told {y} that {he} was cold, tired and forty, since they were all just saying things now.'], side: '{X} said {he} had been there, and had not heard {y} say anything at all.', amends: '{X} went round and asked after everybody, and wanted nothing.'},
});
/** The custom this ground would have taught people: a leaning, and then luck, so that two wet places need not agree. */
export const customFor = (land, seed) => { const rows = Object.entries(CUSTOMS).map(([id, c]) => [id, c.suits(land)]); let at = (Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1) >>> 8) % rows.reduce((n, r) => n + r[1], 0); return rows.find(r => (at -= r[1]) < 0)[0]; };
/** What a place starts with: one house with plenty, the rest with a day or two. */
export function startCustom(id, land, houses, seed) {
    const rich = houses[(seed >>> 2) % houses.length]; if (!SHORTS[land.short]) return {c: null, stock: {}};
    return {c: {id, short: land.short, rich, gift: Object.fromEntries(houses.map((h, i) => [h, (i + seed) % 3 === 0 ? 1 : 0])), giftIs: GIFTS[seed % GIFTS.length], order: [...houses], asked: {}, owe: {}, out: {}, br: [], n: 0}, stock: Object.fromEntries(houses.map((h, i) => [h, h === rich ? 9 : 1 + (seed + i * 5) % 4]))};
}

// ---- telling it ----
export const salted = (salt, key) => { let n = salt >>> 0; for (const ch of key) n = Math.imul(n ^ ch.charCodeAt(0), 0x01000193) >>> 0; return n >>> 7; };
/** One of several ways of telling a thing: each place starts at its own, and none is used twice in a month, nor more than `most` told, nor two of a kind within `gap` days. */
export function line(T, key, ways, most = 2, gap = 0) {
    if (!ways.length) return null;
    const L = T.edit('land'), u = (L.said ??= {})[key] ?? [0, T.clock, -HELD * 9], n = T.clock - u[1] > 34 * DAY ? 0 : u[0]; if (n >= Math.min(most, ways.length) || n && T.clock - u[2] < gap * DAY) return null;
    L.said[key] = [n + 1, n ? u[1] : T.clock, T.clock]; return  ways[(salted(L.salt ?? 0, key) + n) % ways.length];
}
const fill = (T, c, s) => { const S = SHORTS[c.short].of(rec(T).n); return s.replaceAll('[some]', S.some).replaceAll('[mass]', S.mass).replaceAll('[gift]', c.giftIs); };
/** What it was for, said once in each stretch of trouble, and then what was done. */
const because = (T, c, m, s) => { if (!s) return null; const L = T.edit('land'), k = `why.${m.id}`, was = (L.said ??= {})[k]; if (was && T.clock - was[1] < 6 * DAY || !s.startsWith('{X} ') || s.startsWith('{X} and ')) return fill(T, c, s); L.said[k] = [1, T.clock]; const outs = SHORTS[c.short].out; return fill(T, c, `{X} ${outs[(salted(L.salt ?? 0, 'out') + L.c.n++) % outs.length]}, and ${s.slice(4)}`); };
export const selves = (m, s) => s?.replaceAll('{himself}', {him: 'himself', her: 'herself', them: 'themself'}[m.they[1]] ?? 'themself').replaceAll('{He}', cap(m.they[0]));
const tell = (T, c, m, act, ways, {why = false, most = 3} = {}) => { const s = line(T, `c.${act}`, ways, most, ['judge', 'side'].includes(act) ? 1 : 5); return selves(m, why ? because(T, c, m, s) : s && fill(T, c, s)) ?? null; };
const end = (H, T, m, ok, say, facts, w) => H.finish(T, m, ok, say ? {...facts, say} : facts, say ? w : 0);
const stock = (T, h) => q(T, `s.${h}`), pour = (T, from, to, n) => { T.add('v.land', `land:s.${from}`, -n, 'people'); T.add('v.land', `land:s.${to}`, n, 'people'); };
export const people = T => T.people().filter(y => T.mindHouse(y).mouths && !T.mindHouse(y).beyond && !T.mindHouse(y).player);
const at = (C, x, mod) => { const to = C.T.mindHouse(x).at, t = C.day * DAY + mod + (C.mod > mod - 60 ? DAY : 0); return {at: to, t: Math.max(t, C.now + C.walk(to))}; };
/** The short thing of a place, if it is that sort of place, for somebody who lives there. */
const c_ = C => { const c = rec(C.T)?.c; return c && !C.m.hurt && C.H.mouths > 0 && !C.H.beyond && !C.H.player ? c : null; };
export const broke = (T, c, m, x, how, d, th) => { c.br = [...c.br.slice(-5), {id: d, by: m.id, x, how, at: T.clock, n: 0, th}]; };

const ROWS = {
    want: {way: {
        options: C => {
            const c = c_(C); if (!c || stock(C.T, C.m.h) > 0 || C.now - (C.m.xp.want?.[1] ?? -HELD) < 30 * 60) return [];
            const K = CUSTOMS[c.id], full = C.friends().filter(x => { const h = C.T.who(x).h; return h !== C.m.h && C.T.house(h).members[0] === x && !C.T.house(h).beyond && !C.T.house(h).player && stock(C.T, h) >= 2; });
            const pick = full.sort((a, b) => (K.sour ? tie(C, a) - tie(C, b) : stock(C.T, C.T.who(b).h) - stock(C.T, C.T.who(a).h) || tie(C, b) - tie(C, a)) || (a < b ? -1 : 1)).slice(0, 2);
            return pick.flatMap(x => { const barred = K.bars(C, x, c) ? 1 : 0, told = C.now - (C.m.xp[`no.${x}`]?.[1] ?? -HELD) < 6 * DAY; return (barred || told ? ['keep', 'bend', 'brk', 'take'] : ['keep']).map(how => ({x, how, barred: barred || told ? 1 : 0})); });
        },
        quote: (C, o, K) => {
            const c = c_(C), R = CUSTOMS[c.id], {tr} = C.m, out = c.out[C.m.h] > C.now, need = 30, to = o.how === 'take' ? at(C, o.x, 90 + C.T.seedOf(C.id) % 100) : K.meeting(C, o.x), l = tie(C, o.x); if (!to) return no('they are away');
            const step = (p, fx, bad) => ({ok: true, p, fx: {dream: need, ...fx}, bad, rests: [], steps: [{do: 'want', ...(o.how === 'take' ? {} : {who: o.x}), ...to}]});
            if (o.how === 'keep') return o.barred ? no(R.no) : step(out ? 35 : 70 + 3 * l, {owe: 4}, {stand: -4});
            if (o.how === 'bend') return step(40 + 4 * tr.craft, {wrong: 7, stand: -7, pride: 2}, {stand: -10});
            if (o.how === 'brk') return step(85, {wrong: 5, stand: -20 + 2 * tr.bold, owe: 3}, {stand: -10});
            return step(72, {wrong: 13, hurt: 5, to: {[o.x]: -6}}, {stand: -12, wrong: 6});
        }},
        step: (T, m, plan, s, H) => {
            const {x, how} = plan.o, L = T.edit('land'), c = L.c, R = CUSTOMS[c.id], h = T.who(x).h, X = T.mind(x); if (how !== 'take' && !H.present(T, x, m)) return {again: 1};
            m.xp.want = [0, T.clock]; const th = `d.want.${m.h}.${Math.floor(T.clock / (6 * DAY))}`, f = {x, th}; if (stock(T, h) < 1) return end(H, T, m, false, null, f, 0);
            const got = Math.min(2, stock(T, h)), l = H.tieOf(X, m.id).l, some = SHORTS[c.short].of(L.n).some, mass = SHORTS[c.short].of(L.n).mass, seen = () => people(T).filter(y => y !== m.id);
            if (how === 'take') {
                const near = T.at(T.placeOf(m.id)).filter(y => y !== m.id && T.who(y).h === h), heard = near.length && T.draw('latch', m.id, T.clock) % 100 < 45; pour(T, h, m.h, got); m.xp[`did:${x}`] = [0, T.clock];
                const d = T.deed({k: 'slight', by: m.id, to: x, does: `took ${some} from {of} house in the night`, sore: `the ${mass} that went in the night`}, {knows: heard ? T.house(h).members : [], hidden: true}); const say = tell(T, c, m, 'take', R.take, {why: true}); if (heard && say) broke(T, c, m, x, 'take', d, th); return end(H, T, m, true, say && say + (heard ? ` ${T.who(x).name} was awake, and lay there listening to it.` : ''), {...f, deed: d}, 11);
            }
            if (how === 'keep') {
                const mean = l < 0 ? 3 : X.tr.thrift >= 7 || X.tr.spite >= 7 ? 1 : 0, sure = 3 * l + 2 * X.tr.warm - 8 * mean + (c.out[m.h] > T.clock ? -14 : 0) + T.draw('want', x, m.id, T.clock) % 14 - 7;
                if (sure > 0) { R.after(T, m, x, c); pour(T, h, m.h, got); const say = tell(T, c, m, 'keep', R.keep, {why: true, most: 3}); return end(H, T, m, true, say, {...f, deed: say ? T.deed({k: 'good', by: x, to: m.id, does: `let {to} have ${some}`}, {knows: [x, m.id]}) : null}, 7); }
                (R.slow ?? R.after)(T, m, x, c.id === 'empty' || c.id === 'stone' || c.id === 'days' ? {asked: {}, owe: {}, gift: {}} : c); m.xp[`no.${x}`] = [0, T.clock];
                const say = tell(T, c, m, 'hide', R.hide, {why: true}); return end(H, T, m, false, say, {...f, deed: say ? T.deed({k: 'slight', by: x, to: m.id, does: R.hid[0], sore: R.hid[1]}, {knows: [x, m.id]}) : null}, 9);
            }
            if (how === 'bend') {
                if (l < -4 || T.draw('trick', m.id, T.clock) % 100 > 60 + 3 * m.tr.craft) { m.xp[`no.${x}`] = [0, T.clock]; const say = tell(T, c, m, 'fail', R.fail, {why: true, most: 1}), d = say ? T.deed({k: 'slight', by: m.id, to: x, does: `tried to get round {to} for ${some}`, sore: 'being taken for a fool'}, {knows: seen()}) : null; if (say) broke(T, c, m, x, 'bend', d, th); return end(H, T, m, false, say, {...f, deed: d}, 9); }
                pour(T, h, m.h, got); return end(H, T, m, true, tell(T, c, m, 'bend', R.bend, {why: true}), f, 9);
            }
            pour(T, h, m.h, got); const say = tell(T, c, m, 'brk', R.brk, {why: true}), d = say ? T.deed({k: 'slight', by: m.id, to: x, does: R.did[0], sore: R.did[1]}, {knows: seen()}) : null; if (say) broke(T, c, m, x, 'brk', d, th);
            return end(H, T, m, true, say, {...f, deed: d}, 10);
        }},
    // Somebody else has an opinion about it. Whoever broke it is served last, or not at all, until they put it right.
    judge: {way: {
        options: C => { const c = c_(C); return c ? c.br.filter(b => b.by !== C.id && C.T.who(b.by).h !== C.m.h && b.n < 2 && C.now - b.at < 5 * DAY && !C.m.xp[`judge.${b.id}`] && C.m.deeds.some(d => d.id === b.id && d.by)).slice(-1).map(b => ({id: b.id, x: b.by, side: tie(C, b.by) >= 4 ? 1 : 0})) : []; },
        quote: (C, o, K) => { const to = K.meeting(C, o.x); return to ? {ok: true, p: 88, fx: o.side ? {to: {[o.x]: 12}, stand: 3, dream: 6} : {stand: 9, wrong: -12, dream: 5, to: {[o.x]: -3}}, bad: {}, rests: [], steps: [{do: 'judge', who: o.x, ...to}]} : no('they are away'); }},
        step: (T, m, plan, s, H) => {
            const {id, x, side} = plan.o, L = T.edit('land'), c = L.c, R = CUSTOMS[c.id], b = c.br.find(b => b.id === id); if (!H.present(T, x, m)) return {again: 1}; m.xp[`judge.${id}`] = [0, T.clock]; if (!b || b.n > 1) return end(H, T, m, false, null, {}, 0); b.n++;
            const h = T.who(x).h; if (side) { c.out[h] = 0; return end(H, T, m, true, tell(T, c, m, 'side', [R.side], {most: 1}), {x, th: b.th, deed: T.deed({k: 'good', by: m.id, to: x, does: 'stood up for {to}'}, {knows: [x]})}, 8); }
            c.out[h] = T.clock + 6 * DAY; return end(H, T, m, true, tell(T, c, m, 'judge', R.judge), {x, th: b.th, deed: T.deed({k: 'slight', by: m.id, to: x, does: 'said what everybody thought of {to}', sore: 'what was said in front of people'}, {knows: [x]})}, 8);
        }},
    amends: {way: {
        options: C => { const c = c_(C), b = c && c.out[C.m.h] > C.now && c.br.findLast(b => b.by === C.id && !b.done); return b && C.now - b.at > DAY && C.m.tr.honest + C.m.tr.warm >= 9 ? [{id: b.id, x: b.x}] : []; },
        quote: (C, o, K) => { const to = K.meeting(C, o.x); return to ? {ok: true, p: 90, fx: {stand: 14, wrong: -10, tired: 5, dream: 6}, bad: {}, rests: [], steps: [{do: 'amends', who: o.x, ...to}]} : no('they are away'); }},
        step: (T, m, plan, s, H) => {
            const {id, x} = plan.o, c = T.edit('land').c, b = c.br.find(b => b.id === id); if (!H.present(T, x, m)) return {again: 1}; if (!b) return end(H, T, m, false, null, {}, 0); b.done = 1; b.n = 9; c.out[m.h] = 0;
            return end(H, T, m, true, tell(T, c, m, 'amends', [CUSTOMS[c.id].amends], {most: 1}), {x, th: b.th, deed: T.deed({k: 'good', by: m.id, to: x, does: 'put it right with {to}'}, {knows: people(T)})}, 8);
        }},
    // Nobody to ask, or nobody they will ask: go a long way for a little, or do without.
    far: {way: {options: C => { const c = c_(C); return c && stock(C.T, C.m.h) < 1 && C.now - (C.m.xp.far?.[1] ?? -HELD) > 5 * DAY ? [{}] : []; },
        quote: (C, o, K) => ({ok: true, p: 90, fx: {dream: 15, tired: 8, mins: 300}, bad: {tired: 8}, rests: [], steps: [{do: 'far', ...K.next(C, 'field', 380, 860), mins: 280}]})},
        step: (T, m, plan, s, H) => { m.xp.far = [0, T.clock]; const c = T.edit('land').c; T.add('v.land', `land:s.${m.h}`, 1, 'people'); return end(H, T, m, true, tell(T, c, m, 'far', SHORTS[c.short].far, {why: true, most: 1}), {th: `d.want.${m.h}.${Math.floor(T.clock / (6 * DAY))}`}, 6); }},
    without: {way: {options: C => { const c = c_(C); return c && stock(C.T, C.m.h) < 1 && C.mod > 1080 && C.H.at === C.here && C.now - (C.m.xp.without?.[1] ?? -HELD) > 6 * DAY ? [{}] : []; },
        quote: C => ({ok: true, p: 99, fx: {dream: 9}, bad: {}, rests: [], steps: [{do: 'without', at: C.H.at, t: C.now}]})},
        step: (T, m, plan, s, H) => { m.xp.without = [0, T.clock]; const c = T.edit('land').c; return end(H, T, m, true, tell(T, c, m, 'without', SHORTS[c.short].without, {why: true, most: 2}), {th: `d.want.${m.h}.${Math.floor(T.clock / (6 * DAY))}`}, 6); }},
};
export const CUSTOM_WAYS = Object.fromEntries(Object.entries(ROWS).map(([k, r]) => [k, r.way]));
export const CUSTOM_STEPS = Object.fromEntries(Object.entries(ROWS).map(([k, r]) => [k, r.step]));
/** Part of a day's work goes, in a house that has run out: nothing boils, or washes, or dries, or can be paid for. */
export const shortOf = (T, h) => !!rec(T)?.c && T.view.has('v.land', `land:s.${h}`) && stock(T, h) < 1;

/** Each evening the short thing goes down. Called from the land's own look, with the amounts it may read and set. */
export function useShort(G, c) {
    if (!c || G.look !== 2) return; const S = SHORTS[c.short], words = s => s.replaceAll('[mass]', S.of(G.n).mass), hard = S.hard.includes(G.kind);
    G.houses.forEach((h, i) => { const n = G.q(`s.${h.id}`); if (h.id === c.rich) G.set(`s.${h.id}`, Math.min(9, n + 1)); else if (hard || (G.day + i) % 2 === 0) G.set(`s.${h.id}`, n - 1); });
    if (G.day === 1 + G.salt % 3 || G.day - (G.last('want') ?? 99) === 13) { G.keep('want', G.day); G.turned('want', words(S.want[G.salt % S.want.length]), `there is hardly any ${S.of(G.n).mass} left`, {w: 8, again: words(S.again[G.salt % S.again.length])}); }
}
