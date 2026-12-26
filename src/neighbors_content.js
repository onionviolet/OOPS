// The Village neighbors' own undertakings (data only; src/neighbors.js runs them).
// Original frontier fiction over people the Village already has. Numbers are local
// defaults with a reason each: a first chapter lasts three or four days so a
// consequence lands inside one sitting, and every chapter has a way to help that
// needs no item (work, coin or a skill), so nobody is locked out by their pack.
//
// Chapter: {who, title, doing, days, rest?, arrives?, help: [option], alone: [rule]}
// `arrives` is news told the day the chapter opens.
// option: {id, label, coins?, items?: [[id, n]], skill?: [id, level], work?: minutes,
//          regard?: needed, gain: n, also?: {person: n}, xp?: {skill: n}, flags?: {name: days}, you, next?,
//          if?: {flag}, note?: a price no other field says, begin?: what is said as the work starts,
//          teaches?: true (Wend teaches whoever has worked with their hands beside him, or brought him the stuff to work with),
//          retired?: true (kept only so an old save's answer still means what it meant)}
// alone rule: {if?: {flag}|{not}|{regard: [person, n]}, news, gain?, also?, flags?, next?}
// The last alone rule has no `if`. `next` names the following chapter; none ends the arc.

export const NEIGHBORS = Object.freeze([
    {id: 'wend', name: 'Wend', role: 'the old craftsman', first: 'wend.roof', start: 0,
        lesson: {skill: 'Crafting', xp: 12, label: 'Cut a joint with Wend', line: 'Wend moves your thumb a finger’s width and says nothing else. The joint closes.'},
        tail: ['wend.commission', 'wend.tools']},
    {id: 'hesk', name: 'Old Hesk', role: 'the village elder', first: 'hesk.well', start: 0,
        lesson: {skill: 'Perception', xp: 8, label: 'Walk the lanes with Hesk', line: 'Hesk names every change since yesterday before you have seen one.'},
        tail: ['hesk.quarrel', 'hesk.roadpost']},
    {id: 'pennicks', name: 'the Pennicks', role: 'the millers', plural: true, first: 'pennicks.race', start: 1,
        lesson: {skill: 'Cooking', xp: 10, label: 'Bake with the Pennicks', line: 'Red shows you how the dough should push back. Gray eats the evidence.'},
        tail: ['pennicks.sacks', 'pennicks.wheel']},
    {id: 'harl', name: 'Harl', role: 'the village guard', first: 'harl.prowler', start: 2,
        lesson: {skill: 'Persistence', xp: 10, label: 'Stand a drill with Harl', line: 'Harl has you hold the spear level until your arms stop arguing.'},
        tail: ['harl.fence', 'harl.stray']},
    {id: 'dunstan', name: 'Dunstan', role: 'the village trader', first: 'dunstan.cart', start: 3,
        lesson: {skill: 'Haggling', xp: 10, label: 'Price goods with Dunstan', line: 'Dunstan lets you lose an argument about a kettle, slowly, so you can see where.'},
        tail: ['dunstan.stock', 'dunstan.weights']},
]);

export const CHAPTERS = Object.freeze({
    // ---- Wend ----
    'wend.roof': {who: 'wend', title: 'The leaking roof', days: 3,
        doing: 'Wend has a bucket under each of three leaks and keeps moving the same plane out of the wet.',
        help: [
            {id: 'shingle', label: 'Split shingles and lay them with him', work: 180, gain: 2, xp: {Woodworking: 20}, next: 'wend.chair',
                you: 'You and Wend shingled the workshop. He checked your third row twice and left it in.'},
            {id: 'timber', label: 'Bring him timber', items: [['Rough wood log', 3]], gain: 2, next: 'wend.chair',
                you: 'You brought Wend the timber. The roof held through the next shower, and the ash stayed dry.'},
            {id: 'slate', label: 'Pay for slate', coins: 25, gain: 1, next: 'wend.chair',
                you: 'You paid for slate. Wend laid it himself and grumbled about owing people.'},
        ],
        alone: [
            {if: {not: 'harlHurt'}, news: 'Harl patched Wend’s roof between watches. It holds, mostly.', also: {harl: 1}, next: 'wend.chair'},
            {news: 'Rain got into Wend’s seasoned ash. Half the good stock has split.', next: 'wend.salvage'},
        ]},
    'wend.chair': {who: 'wend', title: 'A chair for someone', days: 4,
        doing: 'Wend is building a chair with a curved back. He will not say who it is for. Hesk has been rubbing his spine all week.',
        help: [
            {id: 'sand', label: 'Sand it smooth', work: 120, gain: 1, also: {hesk: 1}, xp: {Woodworking: 12}, next: 'wend.apprentice', teaches: true,
                you: 'You sanded until the arms felt like river stones. Hesk has not stood up from it since.'},
            {id: 'cloth', label: 'Bring linen for the seat', items: [['Linen cloth', 1]], use: 'for the seat of a chair', gain: 2, also: {hesk: 1}, next: 'wend.apprentice', teaches: true,
                you: 'Your linen went on the seat. Hesk asked where it came from and Wend pointed at you.'},
            {id: 'pelts', label: 'Bring pelts to pad the seat', items: [['Rat pelt', 3]], use: 'to pad the seat of a chair', gain: 2, also: {hesk: 1}, next: 'wend.apprentice', teaches: true,
                you: 'Wend packed the seat with your pelts. Hesk calls it the rat chair and will not sit anywhere else.'},
        ],
        alone: [{news: 'Wend finished the chair alone and carried it to Hesk’s door after dark.', next: 'wend.apprentice'}]},
    'wend.salvage': {who: 'wend', title: 'The split boards', days: 3,
        doing: 'Wend is stacking cracked boards by the stove and saying it was only wood.',
        help: [
            {id: 'sort', label: 'Sort out what can be saved', teaches: true, work: 180, gain: 2, xp: {Woodworking: 20}, next: 'wend.apprentice',
                you: 'You found a winter’s worth of short lengths under the splits. Wend made spoons out of them and gave you the first look.'},
            {id: 'stock', label: 'Buy him new stock', coins: 30, gain: 2, next: 'wend.apprentice',
                you: 'You paid for new boards. Wend weighed them in his hands for a long time before saying thanks.'},
        ],
        alone: [{news: 'Wend burned the split boards. He has been short with everyone since.', next: 'wend.apprentice'}]},
    'wend.apprentice': {who: 'wend', title: 'Someone to teach', days: 5,
        doing: 'Gray from the mill keeps turning up at the workshop door. Wend says he is too old to take anyone on.',
        help: [
            {id: 'vouch', label: 'Tell him to try, and sit in on the first lesson', teaches: true, work: 90, regard: 2, gain: 2, also: {pennicks: 2},
                you: 'Wend took Gray on because you sat there and made it awkward to refuse.', flags: {apprentice: 9999}},
            {id: 'cover', label: 'Cover his orders so he can teach Gray', teaches: true, work: 240, gain: 2, also: {pennicks: 2}, flags: {apprentice: 9999}, xp: {Woodworking: 20},
                you: 'You planed and pegged through the afternoon so Wend had no excuse left. Gray started that day.'},
            {id: 'joint', label: 'Show Gray a joint yourself', skill: ['Crafting', 3], gain: 1, also: {pennicks: 2}, flags: {apprentice: 9999},
                you: 'You showed Gray the joint. Wend watched, snorted, and took over the lesson to correct you both.'},
        ],
        alone: [
            {if: {regard: ['pennicks', 1]}, news: 'Gray wore Wend down. The lessons are on, and Wend is pretending they were his idea.', also: {pennicks: 1}, flags: {apprentice: 9999}},
            {news: 'Gray gave up asking and went back to the mill. Wend watched the door for a while.'},
        ]},
    'wend.commission': {who: 'wend', title: 'A rushed order', days: 3,
        doing: 'Someone in Town wants six stools by the end of the week and Wend has cut four seats.',
        help: [
            {id: 'legs', label: 'Turn legs for him', teaches: true, work: 240, gain: 1, xp: {Woodworking: 20}, you: 'The stools went out whole. Wend split the thanks and kept the coin.'},
            {id: 'wood', label: 'Bring more timber', items: [['Rough wood log', 4]], gain: 1, you: 'Your timber got the order out on time.'},
        ],
        alone: [{news: 'Wend sent four stools and a long apology to Town.'}]},
    'wend.tools': {who: 'wend', title: 'Blunt edges', days: 4,
        doing: 'Every blade in the workshop wants a stone and Wend’s back will not take the long sit.',
        help: [
            {id: 'grind', label: 'Grind them for him', teaches: true, work: 120, gain: 1, xp: {Crafting: 12}, you: 'You put an edge on everything, including a spoon that did not need one.'},
            {id: 'stone', label: 'Pay for a new wheel', coins: 20, gain: 1, you: 'The new wheel spins true. Wend pretends he would have bought it himself.'},
        ],
        alone: [{news: 'Wend ground his own blades over three evenings and has been walking bent since.'}]},

    // ---- Old Hesk ----
    'hesk.well': {who: 'hesk', title: 'The taste of the well', days: 3,
        doing: 'Hesk says the well water tastes wrong. Nobody believes him, including the people who drink it.',
        help: [
            {id: 'look', label: 'Lower a lamp and look down the well', skill: ['Perception', 2], gain: 2, xp: {Perception: 6}, next: 'hesk.letter',
                you: 'You spotted the dead rat on the ledge and fished it out. Hesk told everyone he had been right, twice.'},
            {id: 'haul', label: 'Haul and boil water for the whole lane', work: 240, gain: 1, also: {pennicks: 1, harl: 1, wend: 1, dunstan: 1}, next: 'hesk.letter',
                you: 'You hauled and boiled water for every door on the lane. Near the end a drowned rat came up in the bucket. Nobody got the cramps, and they all know who carried it.'},
            {id: 'stand', label: 'Eat with him, then back him in front of the lane', work: 90, items: [['Stale bread', 2]], gain: 2, also: {pennicks: -1},
                note: 'no midday bread today or tomorrow · the millers will take it badly', flags: {wellShut: 2, vouched: 30}, next: 'hesk.ledge',
                begin: 'You break the bread on the well wall and ask him to start from the beginning. Stay idle in the Village until he’s done.',
                you: 'You ate with Hesk. Then you stood at the well and told the lane you believed him. They left it alone, and the Pennicks threw out their dough and blamed you. Harl says she’ll climb down and look tomorrow.'},
            {id: 'boil', retired: true, label: 'Haul and boil water for the lane', work: 240, gain: 2, next: 'hesk.letter',
                you: 'You kept the lane in boiled water until the well ran clean again. People noticed who carried it.'},
            {id: 'listen', retired: true, label: 'Sit with him over bread and take it seriously', items: [['Stale bread', 2]], gain: 1, next: 'hesk.letter',
                you: 'You ate with Hesk and believed him. He had the lane boil its water on your say so.'},
        ],
        alone: [
            {if: {not: 'harlHurt'}, news: 'Harl pulled a drowned rat out of the well. Half the lane had cramps first.', next: 'hesk.letter'},
            {news: 'The lane had cramps for days before anyone checked the well and found a rat in it. Hesk was right and nobody enjoyed it.', next: 'hesk.letter'},
        ]},
    // Only after the player gave their word at the well. Hesk's pride or the millers: helping one costs the other.
    'hesk.ledge': {who: 'hesk', title: 'What was in the well', days: 3,
        arrives: 'Harl climbed down the well on your word and brought up a drowned rat. The lane had left the water alone, so nobody got the cramps.',
        doing: 'Now Hesk wants the Pennicks to say sorry at the well, out loud, and he wants you beside him.',
        help: [
            {id: 'beside', label: 'Stand beside him while they say it', gain: 2, also: {pennicks: -1}, note: 'the millers won’t forget it', next: 'hesk.letter',
                you: 'Red said sorry at the well. Gray said it to his boots. Hesk has told it at every door since, with you in it.'},
            {id: 'spare', label: 'Talk him out of it', gain: 0, also: {pennicks: 3}, note: 'Hesk goes without his apology', next: 'hesk.letter',
                you: 'You talked Hesk out of it. He grumbled and went home without his apology. The Pennicks heard who to thank.'},
        ],
        alone: [{news: 'The Pennicks said sorry to Hesk at the well. He looked round for you, and you weren’t there.', next: 'hesk.letter'}]},
    'hesk.letter': {who: 'hesk', title: 'A letter to Town', days: 5,
        doing: 'Hesk has written and crossed out the same letter to Town about the washed out road.',
        help: [
            {id: 'sign', if: {flag: 'vouched'}, label: 'Sign it under his name', gain: 2, next: 'hesk.feast', flags: {roadHeard: 30},
                note: 'free · you gave your word at the well, and it held',
                you: 'You signed under Hesk. The carrier had heard about you two and the well, and took it for nothing. Town sent a man to look at the road inside the week.'},
            {id: 'carry', label: 'Carry it up to the road yourself', work: 240, gain: 2, xp: {Running: 20}, next: 'hesk.feast', flags: {roadHeard: 30},
                you: 'You put the letter in the carrier’s hand. Town sent a man to look at the road inside the week.'},
            {id: 'courier', label: 'Pay a courier to take it', coins: 20, gain: 1, next: 'hesk.feast', flags: {roadHeard: 30},
                you: 'You paid the courier. The letter left before Hesk could cross anything else out.'},
        ],
        alone: [{news: 'Hesk’s letter sat on the table until it was too late to matter. The road stays as it is.', next: 'hesk.feast'}]},
    'hesk.feast': {who: 'hesk', title: 'A harvest supper', days: 6,
        doing: 'Hesk wants a harvest supper, the first since the bad winter. He has a date and not much else.',
        help: [
            {id: 'bread', label: 'Bring bread for the table', items: [['Stale bread', 5]], gain: 2, also: {pennicks: 1, dunstan: 1, harl: 1, wend: 1}, flags: {feast: 2},
                you: 'The supper happened and your bread was on it. Harl sang, which nobody will discuss.'},
            {id: 'fund', label: 'Put coins toward it', coins: 40, gain: 2, also: {pennicks: 1, dunstan: 1, harl: 1, wend: 1}, flags: {feast: 2},
                you: 'Your coin bought the cider. The whole village knows it because Hesk announced it.'},
            {id: 'tables', label: 'Set the tables and tend the fire', work: 180, gain: 2, also: {wend: 1}, flags: {feast: 2},
                you: 'You built the fire and carried the benches. The supper ran past midnight.'},
        ],
        alone: [
            {if: {not: 'feud'}, news: 'The village held a small supper. Everyone brought what they had.', flags: {feast: 1}},
            {news: 'The supper was called off. Too many people were not speaking to each other.'},
        ]},
    'hesk.quarrel': {who: 'hesk', title: 'A boundary stone', days: 4,
        doing: 'Two households are arguing over a boundary stone and both want Hesk to agree with them.',
        help: [
            {id: 'walk', label: 'Walk the boundary with him', work: 90, gain: 1, you: 'You found the old socket in the grass. The stone went back where it had been.'},
            {id: 'eye', label: 'Read the old marks', skill: ['Perception', 3], gain: 2, you: 'You read the tool marks on the stone and settled it in one sentence.'},
        ],
        alone: [{news: 'Hesk split the difference on the boundary. Both households are equally annoyed.'}]},
    'hesk.roadpost': {who: 'hesk', title: 'The fallen waypost', days: 3,
        doing: 'The waypost on the road is down and travelers keep ending up in Hesk’s garden.',
        help: [
            {id: 'raise', label: 'Dig it back in', work: 120, gain: 1, xp: {Digging: 15}, you: 'The waypost stands. Hesk’s cabbages have gone unvisited since.'},
            {id: 'wood', label: 'Bring wood for a new post', items: [['Rough wood log', 2]], gain: 1, you: 'Your timber made a new post with room for one more arrow.'},
        ],
        alone: [{news: 'A traveler put the waypost back up, pointing slightly wrong.'}]},

    // ---- the Pennicks ----
    'pennicks.race': {who: 'pennicks', title: 'The silted millrace', days: 4,
        doing: 'Silt is filling the millrace and the Pennicks’ wheel keeps stalling.',
        help: [
            {id: 'dig', label: 'Dig out the race', work: 240, gain: 3, xp: {Digging: 25}, next: 'pennicks.price', flags: {freshFlour: 4},
                you: 'You dug the race down to clean stone. The wheel started while you were still standing in it.'},
            {id: 'hire', label: 'Pay for two diggers', coins: 30, gain: 2, next: 'pennicks.price', flags: {freshFlour: 4},
                you: 'You paid for diggers. The wheel never missed a day.'},
        ],
        alone: [
            {if: {not: 'harlHurt'}, news: 'Harl and Dunstan spent two days digging the millrace. It runs, and they will not stop mentioning it.', next: 'pennicks.price'},
            {news: 'The millrace choked and the wheel stopped. The Pennicks ground by hand for a week and look it.', next: 'pennicks.price'},
        ]},
    'pennicks.price': {who: 'pennicks', title: 'What flour is worth', days: 4,
        doing: 'The Pennicks and Dunstan are arguing about the price of a sack of flour. Loudly, at the well.',
        help: [
            {id: 'mill', label: 'Back the Pennicks', gain: 2, also: {dunstan: -1}, next: 'pennicks.ledger',
                you: 'You said the millers were right. They remembered. So did Dunstan.'},
            {id: 'trade', label: 'Back Dunstan', gain: -1, also: {dunstan: 2}, next: 'pennicks.ledger',
                you: 'You said Dunstan had a point. He gave you a nod and the Pennicks gave you a look.'},
            {id: 'broker', label: 'Work out a price both can live with', skill: ['Haggling', 2], gain: 2, also: {dunstan: 2}, xp: {Haggling: 15}, next: 'pennicks.ledger',
                you: 'You got them to a number and a handshake. Each of them thinks they won.'},
        ],
        alone: [{news: 'The Pennicks and Dunstan have stopped speaking. Flour goes through Town now, both ways.', flags: {feud: 14}, next: 'pennicks.ledger'}]},
    'pennicks.ledger': {who: 'pennicks', title: 'The old mill ledger', days: 5,
        doing: 'The Pennicks found an old mill ledger and the sums say somebody still owes somebody. They cannot tell who.',
        help: [
            {id: 'read', label: 'Work through it with them', work: 180, gain: 2, xp: {Literacy: 20},
                you: 'You found the debt: it was the mill that owed, to a neighbor who had quietly let it go. Gray cried a bit.'},
            {id: 'sharp', label: 'Read the old shorthand', skill: ['Literacy', 2], gain: 3,
                you: 'You read the old shorthand in an evening. Red and Gray paid back a kindness they never knew about.'},
        ],
        alone: [
            {if: {not: 'feud'}, news: 'Dunstan read the Pennicks’ ledger for them. They are friendlier for it.', also: {dunstan: 1}},
            {news: 'The ledger went back in its drawer with the sums still wrong.'},
        ]},
    'pennicks.sacks': {who: 'pennicks', title: 'Sacks in the rain', days: 2,
        doing: 'A full load of grain is sitting outside and the sky looks bad.',
        help: [
            {id: 'haul', label: 'Carry it in', work: 90, gain: 1, xp: {Weightlifting: 15}, you: 'You got the last sack in as the first drops hit.'},
            {id: 'cover', label: 'Bring linen to cover it', items: [['Linen cloth', 2]], gain: 1, you: 'Your linen kept the top sacks dry.'},
        ],
        alone: [{news: 'Some of the Pennicks’ grain sprouted in the sacks.'}]},
    'pennicks.wheel': {who: 'pennicks', title: 'A cracked paddle', days: 4,
        doing: 'One paddle on the mill wheel has split and the whole thing thumps.',
        help: [
            {id: 'fit', label: 'Cut and fit a new paddle', work: 150, gain: 1, flags: {freshFlour: 2}, xp: {Woodworking: 15}, you: 'The wheel turns quiet again.'},
            {id: 'pay', label: 'Pay Wend to make one', coins: 18, gain: 1, flags: {freshFlour: 2}, also: {wend: 1}, you: 'Wend made the paddle, you paid, the Pennicks noticed both.'},
        ],
        alone: [{news: 'The wheel thumped itself loose and the Pennicks spent two days hunting the pieces.'}]},

    // ---- Harl ----
    'harl.prowler': {who: 'harl', title: 'Something in the grain', days: 4,
        doing: 'Something has been getting into the Pennicks’ grain at night. Harl means to sit up for it alone.',
        help: [
            {id: 'sit', label: 'Sit up with her', evening: true, work: 240, gain: 3, also: {pennicks: 1}, xp: {'Night vision': 30}, flags: {prowlerDone: 9999}, next: 'harl.drill',
                you: 'You and Harl waited in the dark until a fat badger walked into your laps. She calls it a wolf whenever you are listening.'},
            {id: 'lead', label: 'Take the late watch so she sleeps', skill: ['Combat', 3], gain: 3, also: {pennicks: 1}, flags: {prowlerDone: 9999}, next: 'harl.drill',
                you: 'You chased the thing off while Harl slept. She patted your head and told nobody why.'},
            {id: 'trap', label: 'Pay for a trap', coins: 15, gain: 1, flags: {prowlerDone: 9999}, next: 'harl.drill',
                you: 'The trap you bought caught a badger on the second night.'},
        ],
        alone: [
            {if: {flag: 'runnerWarned'}, news: 'Harl had Corrie’s warning and waited by the right wall with her spear. The badger lost.', flags: {prowlerDone: 9999}, next: 'harl.drill'},
            {news: 'Harl sat up alone through a cold night and an old wound in her leg opened. She is limping and the watch could use cover.', flags: {harlHurt: 8, prowlerDone: 9999}, next: 'harl.limp'},
        ]},
    'harl.limp': {who: 'harl', title: 'The bad leg', days: 4,
        doing: 'Harl’s old wound will not close and she keeps saying it has.',
        help: [
            {id: 'dress', label: 'Bring clean linen and dress it', items: [['Linen cloth', 2]], gain: 3, xp: {Medicine: 20}, next: 'harl.drill',
                you: 'You cleaned the wound before it turned. Harl says you have rough hands and keeps the leg.', flags: {harlTended: 9999}},
            {id: 'healer', label: 'Pay for someone to look at it', coins: 35, gain: 2, next: 'harl.drill',
                you: 'You paid for the healer. Harl did not say a word about where the scar came from.'},
        ],
        alone: [{news: 'Harl’s leg healed badly. She walks her round slower now and says nothing about it.', next: 'harl.drill'}]},
    'harl.drill': {who: 'harl', title: 'Children with sticks', days: 5,
        doing: 'Harl wants to teach the older children to hold a stick without hitting each other. Mostly they hit each other.',
        help: [
            {id: 'help', label: 'Help her run the drill', work: 150, gain: 2, xp: {'Pest killer': 10}, you: 'Six children can now stand in a line. Harl calls it an army.'},
            {id: 'show', label: 'Show them a clean guard', skill: ['Combat', 4], gain: 3, you: 'They copy your guard badly and with great confidence.'},
        ],
        alone: [{news: 'Harl ran the drill alone. One broken window, no broken children.'}]},
    'harl.fence': {who: 'harl', title: 'The gap in the fence', days: 3,
        doing: 'A stretch of the north fence has gone over and Harl has been standing in the gap.',
        help: [
            {id: 'mend', label: 'Mend it with her', work: 120, gain: 1, xp: {Woodworking: 10}, you: 'The fence stands. Harl gets to sit down again.'},
            {id: 'timber', label: 'Bring posts', items: [['Rough wood log', 3]], gain: 1, you: 'Your logs became fence posts before the evening watch.'},
        ],
        alone: [{news: 'Harl propped the fence with a cart and called it done.'}]},
    'harl.stray': {who: 'harl', title: 'The thing by the gate', days: 3,
        doing: 'A half wild dog keeps coming to the gate and Harl cannot decide what to do about it.',
        help: [
            {id: 'feed', label: 'Feed it until it settles', items: [['Stale bread', 2]], gain: 1, you: 'The dog sleeps by the gatepost now. Harl claims it was her idea.'},
            {id: 'shoo', label: 'Walk it back to the hills', work: 90, gain: 1, you: 'You walked it far enough that it chose the hills.'},
        ],
        alone: [{news: 'The dog moved into Harl’s hut. She has stopped pretending to mind.'}]},

    // ---- Dunstan ----
    'dunstan.cart': {who: 'dunstan', title: 'A cracked axle', days: 4,
        doing: 'Dunstan’s cart broke on the Town road. Half his stock is in a ditch under a tarp.',
        help: [
            {id: 'guard', label: 'Sit with the goods until the cart is fixed', work: 180, gain: 2, next: 'dunstan.stall',
                you: 'You sat on a crate all afternoon and nothing walked off. Dunstan counted twice to be sure.'},
            {id: 'iron', label: 'Bring ore for a new axle pin', items: [['Low quality iron ore', 3]], gain: 3, next: 'dunstan.stall',
                you: 'Your ore became an axle pin. The cart came home with everything on it.'},
            {id: 'wright', label: 'Pay the wright', coins: 20, gain: 1, next: 'dunstan.stall',
                you: 'You paid the wright. Dunstan said he would pay you back and then changed the subject.'},
        ],
        alone: [{news: 'Half of Dunstan’s load walked off in the night. He has been counting coins with a long face.', next: 'dunstan.stall'}]},
    'dunstan.stall': {who: 'dunstan', title: 'A stall in Town', days: 5,
        doing: 'Dunstan wants to sell in Town twice a month and has nobody to mind the shop while he is gone.',
        help: [
            {id: 'mind', label: 'Mind the shop for a day', work: 300, gain: 2, xp: {Haggling: 25}, next: 'dunstan.note',
                you: 'You sold a pot, two ropes and something you could not name. Dunstan took the Town stall.'},
            {id: 'prices', label: 'Set his Town prices', skill: ['Haggling', 3], gain: 2, next: 'dunstan.note',
                you: 'Your prices sold out the stall by noon.'},
        ],
        alone: [{news: 'Dunstan shut the shop for a day to try Town. The Pennicks grumbled at the locked door.', next: 'dunstan.note'}]},
    'dunstan.note': {who: 'dunstan', title: 'The note he cannot pay', days: 4,
        doing: 'Dunstan owes a Town supplier more than he let on. He has stopped joking.',
        help: [
            {id: 'lend', label: 'Lend him the difference', coins: 60, gain: 4, you: 'You lent Dunstan the coin. He wrote your name in the front of his book, not the back.'},
            {id: 'check', label: 'Read the note closely', skill: ['Literacy', 2], gain: 3, xp: {Literacy: 15},
                you: 'You found the interest had been counted twice. Dunstan took that to Town and came back grinning.'},
        ],
        alone: [{news: 'Dunstan sold his best kettle and his mule to clear the note. The shop stays open, barely.'}]},
    'dunstan.stock': {who: 'dunstan', title: 'Empty shelves', days: 4,
        doing: 'Dunstan’s shelves are thin and the next cart is late.',
        help: [
            {id: 'pelts', label: 'Bring him pelts to sell on', items: [['Rat pelt', 4]], gain: 1, you: 'Your pelts gave Dunstan something to put in the window.'},
            {id: 'road', label: 'Walk out and meet the cart', work: 150, gain: 1, xp: {Running: 12}, you: 'You found the cart stuck at the ford and got it moving.'},
        ],
        alone: [{news: 'The cart came in late. Dunstan sold candle ends and excuses.'}]},
    'dunstan.weights': {who: 'dunstan', title: 'A light weight', days: 3,
        doing: 'Somebody says Dunstan’s scale runs light. Dunstan is deeply hurt and slightly worried.',
        help: [
            {id: 'test', label: 'Test his weights', skill: ['Perception', 3], gain: 2, you: 'One weight had a chip in it. Dunstan paid back the short measure and your word cleared him.'},
            {id: 'vouch', label: 'Buy from him in front of everyone', coins: 10, gain: 1, you: 'You bought loudly and often. The talk moved on.'},
        ],
        alone: [{news: 'Dunstan bought a new scale and made a great show of using it.'}]},

    // ---- the runner at the well (opened by the meal choice, never by the calendar) ----
    'runner.fed': {who: 'runner', title: 'The runner’s road', days: 2, doing: 'Corrie, the runner you fed, is somewhere up the road.', help: [],
        alone: [
            // Harl's badger can be dealt with before Corrie is back. Then there is nothing to warn her about.
            {if: {flag: 'prowlerDone'}, news: 'Corrie, the runner you fed, came back through and left a parcel for you with Hesk.', also: {hesk: 1}, flags: {runnerParcel: 9999}},
            {news: 'Corrie, the runner you fed, came back through. She warned Harl about tracks by the mill and left a parcel for you with Hesk.', also: {hesk: 1}, flags: {runnerWarned: 20, runnerParcel: 9999}}]},
    'runner.sent': {who: 'runner', title: 'The runner’s road', days: 2, doing: 'Corrie, the runner you waved on, is somewhere up the road.', help: [],
        alone: [{news: 'Word is that Corrie, the runner you waved on, slept hungry in the Pennicks’ loft. They fed her and heard the road news first.', also: {pennicks: 1}}]},
});

// What the runner leaves at Hesk’s for someone who fed them.
export const RUNNER_PARCEL = Object.freeze([['Golmoon leaf', 2], ['Stale bread', 1]]);

export const REGARD_BANDS = Object.freeze([
    [-99, 'is short with you', 'are short with you'], [0, 'hardly knows you', 'hardly know you'], [2, 'trusts you', 'trust you'],
    [4, 'counts you a friend', 'count you a friend'], [9, 'is always glad to see you', 'are always glad to see you'],
]);
export const FRIEND_REGARD = 4;
/** What stops a neighbour's job and what doesn't: only minutes with nothing else going on count (neighborAdvance). */
export const WORK_PAUSES = 'Other work, talk and trade pause it; looking through the Journal doesn’t.';
