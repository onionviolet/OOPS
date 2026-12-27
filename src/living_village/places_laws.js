// Places, part three: how magic and matter run a little differently somewhere else. A row is a few numbers laid
// over the spell and matter packs' own, the accident that taught people about it, the rule they made, and the habit
// a stranger would notice first. One place gets one of these. Nothing here is a new kind of magic: every number
// already exists in SPELL_LAWS or in the matter pack's settings. `craft` is what the rule does to somebody who knows how: a use it
// is never put to, or that somebody must be there (seen), or nobody (alone). A rule without one changes nothing and is not kept.
export const LAWS = Object.freeze({
    open_hands: {why: 'the bed that was warmed', suits: l => l.sky === 'cold' ? 6 : 2, spells: {own: 1}, truth: 'Warmth leaves a person here as easily as it leaves a kettle.',
        story: (p, q) => `${q.name} took the chill off a bed for ${p.name}, out of ${q.they[2]} own two hands, the way you might lend a coat. ${q.They} ${q.were} cold until June.`,
        craft: {never: 'leg'}, rule: 'Nobody draws anything out of a person, not even one who offers.', sight: 'People here say good morning with their hands up their sleeves.'},
    wet_clay: {why: 'the winter of the wet pots', suits: l => l.soil === 'clay' ? 7 : 0, spells: {cling: [{stuff: 'water', material: 'clay', times: 4}]}, truth: 'Clay here holds on to its water. A spell can get it out, at four times the work.',
        story: (p, q) => `${q.name} told ${p.name} a floor of wet pots could be dried in a breath. It could. ${p.name} had to be carried home, and lost the winter to it.`,
        craft: {never: 'larder'}, rule: 'No spells on wet clay, and every larder floor is clay.', sight: 'Every cup you can see is wood or horn. The clay ones are outside, full, with leaves over them to keep the wet in.'},
    heat_goes_home: {why: 'the split stove', suits: l => ['peat', 'stone'].includes(l.soil) ? 5 : 2, spells: {stuffs: {heat: {falls: 'back'}}}, truth: 'Heat you forget to put down goes back where you got it.',
        story: (p, q) => `${q.name} warmed a room out of ${p.name}’s stove, lost hold of it, and it all went home at once. The stove split down the middle with ${p.name} in front of it.`,
        craft: {seen: 1}, rule: 'Before you draw anything out of a thing you say whose it is, and somebody has to hear it.', sight: 'There is a name chalked over every hearth you can see into.'},
    kept_sounds: {why: 'what was in the jar', suits: l => l.rise === 'flat' ? 5 : l.sky === 'windy' ? 5 : 1, spells: {stuffs: {sound: {ease: 12}}, jar: 72}, truth: 'A sound goes into a pot here as easily as water does, and three times as much of it.',
        story: (p, q) => `${q.name} kept a quarrel in a jar for a year, meaning to laugh about it. ${p.name} took the lid off at a burial.`,
        rule: 'You say what is in a jar before you open it in company.', sight: 'Every jar on every sill has its lid tied down with string.'},
    loose_rot: {why: 'the hand that will not close', suits: l => l.sky === 'wet' || l.water === 'marsh' ? 6 : 0, spells: {stuffs: {rot: {ease: 200, falls: 'me'}}}, truth: 'Rot comes off things easily here. What you do not put down stays on you.',
        story: (p, q) => `${q.name} took the mould off a whole winter’s food for ${p.name} in one evening, and was proud of it. By the end of the week ${q.they[0]} could not close ${q.they[2]} left hand.`,
        craft: {seen: 1}, rule: 'Mould goes into the ash bucket, and you say so out loud, to somebody.', sight: 'There is a bucket of old ash by each door, and people push their hands into it before they go in.'},
    dear_words: {why: 'the question in the middle of a spell', suits: l => l.sky === 'windy' ? 5 : l.sky === 'dry' ? 5 : 1, spells: {word: 200}, truth: 'Each word of a spell costs twice the breath here.',
        story: (p, q) => `${q.name} asked ${p.name} a question in the middle of a long spell. ${p.name} answered it, and then there was no breath left for the end.`,
        craft: {alone: 1}, rule: 'Nobody casts with anybody there who might speak.', sight: 'People here stop halfway through a sentence and wait to see if you have got the rest.'},
    one_knot: {why: 'the barred door', suits: () => 3, spells: {standing: 1, bar: {hours: 9}}, truth: 'A spell left standing here stands three times as long, and nobody can keep more than one.',
        story: (p, q) => `${q.name} barred a door against the cold and went to bed. It held until noon. ${p.name} was on the wrong side of it.`,
        rule: 'Nothing is left standing on a door somebody else uses.', sight: 'Some of them wear a red thread round one wrist. It seems to come and go.'},
    lent_hurts: {why: 'the borrowed wrist', suits: () => 3, spells: {stuffs: {hurt: {ease: 20}}}, truth: 'A hurt passes from hand to hand here four times as easily, if both people say yes.',
        story: (p, q) => `${p.name} agreed to carry ${q.name}’s broken wrist for one night. ${q.name} slept so well that nobody liked to wake ${q.they[1]}, and by morning it had set in the wrong arm.`,
        craft: {seen: 1}, rule: 'A hurt is lent for one night, and somebody else watches.', sight: 'You put your hand out to be shaken, and they look at it, and then at how you are standing.'},
    quick_salt: {why: 'the salt in the ground', suits: l => l.water === 'sea' ? 7 : 0, spells: {stuffs: {salt: {ease: 160}}}, matter: {salt: {keeps: 32, harms: 60}}, truth: 'Salt comes to your hand here if you so much as ask, and it keeps food longer than it should.',
        story: (p, q) => `${q.name} drew the salt out of ${p.name}’s ground in one afternoon and put it down by the old well, not thinking.`,
        rule: 'Salt goes back in the sea, in daylight, where people can see you do it.', sight: 'There is a line of salt across each doorstep, and it looks like this morning’s.'},
});
// Open-air warmth for each hour from midnight, by the sky. Matter reads it by the minute.
const HOURS = {wet: [11, 11, 10, 10, 10, 10, 11, 12, 13, 14, 15, 15, 16, 16, 16, 15, 15, 14, 13, 13, 12, 12, 12, 11], dry: [12, 11, 10, 9, 9, 9, 11, 14, 17, 20, 23, 25, 26, 27, 27, 26, 25, 22, 20, 18, 16, 15, 14, 13],
    cold: [-3, -4, -4, -5, -5, -5, -4, -2, 0, 2, 4, 5, 6, 6, 6, 5, 3, 1, 0, -1, -1, -2, -2, -3], windy: [8, 8, 7, 7, 7, 7, 8, 9, 10, 11, 12, 13, 13, 13, 13, 12, 12, 11, 10, 10, 9, 9, 9, 8]};
export const airOf = sky => minute => HOURS[sky][Math.floor(minute % 1440 / 60)];
