// The land, part two: what each kind of ground does when the weather moves it. A row belongs to a place because of its slope,
// water, sky or trade. `look` runs three times a day and says when something has turned: a path under water, a slope down, a
// dry day at last. It changes amounts and paths only. What anybody does about it is in land_ways.js, and up to them.

const DRIES = ['pots', 'reeds', 'rope', 'wool', 'wax', 'salt', 'glass', 'charcoal', 'eels'];
const HEARTHS = ['pots', 'glass', 'salt', 'charcoal', 'eels'];
const WASHES = ['pots', 'rope', 'wool', 'glass', 'reeds'];
export const ROWS = Object.freeze({
    loft: {suits: l => (l.sky === 'wet' || l.short === 'dry') && DRIES.includes(l.living) ? 9 : 0,
        look: G => {
            const damp = G.q('damp') > 0; G.set('sun', !damp && (G.was('damp') >= 3 || G.q('sun') && G.look > 0) ? 1 : 0);
            if (damp && G.was('damp') === 2) G.turned('loft', `It had rained since before anybody could remember it starting, and nothing would dry. There was one dry loft in the place, over ${G.n.loft}, with room in it for what one household had made.`, 'nothing will dry, and there is only the one loft', {or: `The rain settled in. Whatever people had made or ground began to feel like bread left out. Only one roof in the place kept everything under it dry, over ${G.n.loft}, and there was one floor under that.`, again: `The rain came back, and everything that had been put out was brought in again in a hurry, and there was still only the one dry loft.`, w: 8});
            if (damp && G.was('damp') === 6) G.turned('rot', `What had been left standing at ${G.n.shed} went soft and had to be thrown out, and there was blue fur on the ${G.n.mid} in every house that had not got it up to the loft.`, `what was left at ${G.n.shed} has gone soft`, {again: `There was blue fur on the ${G.n.mid} again, in the houses that had not got it up to the loft, and what stood at ${G.n.shed} could be pushed in with a thumb.`, w: 5, take: G.houses.filter(h => !G.dryIn(h.id)).flatMap(h => [...(h.makes ? [{h: h.id, g: 'wood', percent: 50, why: 'ruined by the damp'}] : []), {h: h.id, g: 'flour', percent: 25, why: 'gone to mould'}])});
            if (!damp && G.was('damp') >= 3 && G.turned('dry', `The sun came out. By noon there ${/s$/.test(G.n.made) ? 'were' : 'was'} ${G.n.made} on every wall, step and gatepost in the place, and nobody was answering a door.`, 'there was a whole dry day, and everything was out in it', {or: `In the morning there was a shadow on the ground, and people came out to look at it. Then they brought out ${G.n.made}, and beds, and an old man in a chair.`, again: `It stopped raining, and people walked round and round what they had set out to dry, turning it over.`, w: 8})) { G.everyone('in', 0); G.set('sits', 0); }
        }},
    flood: {suits: l => ['marsh', 'river', 'lake'].includes(l.water) && l.rise !== 'steep' && l.sky !== 'dry' || l.water === 'sea' && l.rise === 'flat' && l.sky === 'wet' ? 8 : 0,
        look: G => {
            const up = G.q('river'), over = G.q('over');
            if (!over && up >= 60 && !G.q('rising') && G.day - (G.last('went') ?? -9) > 8) { G.set('rising', 1); G.set('hands', 0); G.turned('rising', `The water was over the second post at ${G.n.meet} and still coming up.`, 'the water is over the second post', {or: `Somebody put a stick in at the edge of the water at noon. By dusk nobody could find the stick.`, again: `The water was up to the second post at ${G.n.meet} again, and this time people went to look at it without being called.`, w: 6}); }
            if (up < 50 && G.q('rising')) { if (!over) G.turned('fell', `The water went back down past the second post without coming in.`, 'the water has gone back down', {stir: 0, w: 3}); G.set('rising', 0); if (!over) G.everyone('up', 0); }
            if (!over && up >= 78) {
                if (G.q('hands') >= 3) { if (!G.q('held')) { G.set('held', 1); G.turned('held', `The water came to the top of the bank and stopped a hand short of going over.`, 'the bank held', {again: `The water stood level with the top of the bank all night, and by morning there was a hand of wet mud showing.`, stir: 0, w: 9}); } return; }
                const low = G.houses.filter(h => !G.upstairs(h.id)); G.set('over', 1); G.shut('woods', true); G.set('road', 1);
                G.turned('over', `The water came over in the night. ${G.cap(G.n.spot)} went under, and the bottom step of every house, and nothing got in or out by the road.${low.length ? ` What ${G.names(low)} had left on the floor was spoiled.` : ' Nobody had left anything on the floor.'}`, `the water came in, and ${G.n.spot} is under it`, {or: `${G.cap(G.n.meet)} was under water by morning, and ${G.n.spot}, and something was knocking against the stairs in every house. The road was somewhere underneath.${low.length ? ` ${G.cap(G.names(low))} had not moved anything.` : ''}`, again: `The water got in again. ${G.cap(G.n.spot)} went, and then the road, and people talked to each other out of upstairs windows.${low.length ? ` ${G.cap(G.names(low))} had left food on the floor.` : ''}`, w: 9, take: low.flatMap(h => ['flour', 'grain'].map(g => ({h: h.id, g, percent: 40, why: 'spoiled by the water'})))});
            }
            if (over) G.set('river', Math.min(up, 80) - (G.since('over') > 3 * 1440 ? 9 : 0));
            if (up < 60) G.set('held', 0);
            if (over && up < 55) { G.keep('went', G.day); G.set('over', 0); G.shut('woods', false); G.set('road', 0); G.everyone('up', 0); G.turned('down', `The water went down and left a line of straw along every door, and a fish in somebody’s boot.`, 'the water has gone down', {again: `The water went back where it lived, and the doors would not shut for a week.`, w: 5}); }
        }},
    snow: {suits: l => l.sky === 'cold' ? 9 : 0,
        look: G => {
            const deep = G.q('snow') - 14 * G.q('dug'), shut = G.q('snowed');
            if (!shut && deep >= 40 && G.day - (G.last('snowed') ?? -9) > 8) { G.keep('snowed', G.day); G.set('snowed', 1); G.set('dug', 0); G.shut('woods', true); G.shut('field', true); G.set('road', 1);
                G.turned('snow', `It snowed until the gate was only a line. There was no path to ${G.n.spot}, nor to ${G.n.field}, and ${G.n.trader} would not be coming.`, `there is no path to ${G.n.spot} for the snow`, {or: `People opened their doors in the morning and there was a second door outside, made of snow. ${G.cap(G.n.spot)}, ${G.n.field} and the road were all behind it, and so was ${G.n.trader}.`, again: `More snow came down on the old snow. The path to ${G.n.spot} went first, and then the one to ${G.n.field}, and nobody looked up the road for ${G.n.trader}.`, w: 8}); }
            if (shut && deep < 34) { G.set('snowed', 0); G.shut('woods', false); G.shut('field', false); G.set('road', 0); G.turned('clear', `The path to ${G.n.spot} was open again, one person wide, with the snow standing higher than a hat on both sides.`, `the path to ${G.n.spot} is open, one person wide`, {again: `You could get to ${G.n.spot} again, with your elbows in.`, stir: 0, w: 6}); G.set('dug', 0); G.set('snow', Math.min(G.q('snow'), 24)); }
        }},
    well: {suits: l => l.sky === 'dry' ? 9 : l.short === 'water' ? 7 : 0,
        look: G => {
            const n = G.q('well'), low = G.q('low');
            if (G.q('hands') >= 3 && low) { G.set('hands', 0); G.set('well', n + 34); G.set('low', 0); G.set('locked', 0); G.turned('deeper', `They got down to wet sand, and then to water. The new part of the well is so narrow that only one of them could have dug it.`, 'the well is deeper, and there is water in it', {again: `They dug again, and got water again, a good deal further down than the last time.`, w: 9}); return; }
            if (!low && n <= 34) { G.set('low', 1); G.set('hands', 0); G.turned('low', `The bucket came up half mud. From then on it was one bucket a house, at first light, in a line, and no water for work.`, 'it is one bucket a house now, and none for work', {or: `The bucket hit the bottom with a noise that people heard indoors. After that it was one bucket a house, and nothing over for work.`, again: `The bucket came up half mud a second time. People got into the line at first light without being told, and nobody let anybody in.`, w: 8}); }
            if (low === 1 && n <= 14) { G.set('low', 2); G.turned('mud', `The bucket went down, and there was a knock, and it came up dry.`, 'the well is dry', {again: `The bucket came up dry again.`, w: 7}); }
            if (low && G.kind === 'rain') { G.set('low', 0); G.set('locked', 0); G.turned('rain', `It rained. People came out in whatever they had on and set out every pot, pan and boot they owned.`, 'it rained, and every pot in the place was out in it', {again: `It rained in the night, and nobody slept, for getting up to look at the pots.`, w: 8}); }
        }},
    gale: {suits: l => l.sky === 'windy' ? 9 : l.water === 'sea' ? 5 : 0,
        look: G => {
            const blows = G.kind === 'gale';
            if (blows && !G.q('blows')) {
                const at = G.houses.filter(h => h.id !== G.last('roof')), hit = at[G.draw('roof') % at.length]; G.set('blows', 1); G.set('road', 1); G.set('roof', G.houses.indexOf(hit) + 1); G.keep('roof', hit.id);
                G.turned('gale', `The wind got up in the night. ${HEARTHS.includes(G.land.living) ? `Nobody lit ${G.n.shed}, since one spark would have gone through the whole place.` : `Nobody could stand up at ${G.n.spot}.`} It took the roof off ${G.home(hit)} and let the rain in after.`, `the wind has had the roof off ${G.home(hit)}`, {or: `It blew so hard in the night that everybody lay and listened to other people’s houses. In the morning ${G.home(hit)} had no roof, and it was raining in the kitchen.`, again: `It blew again. This time it was the roof of ${G.home(hit)}, and there were people out in the dark holding on to other roofs by the edge.`, w: 9, take: ['flour', 'grain'].map(g => ({h: hit.id, g, percent: 30, why: 'wet through the roof'}))});
            }
            if (!blows && G.q('blows')) {
                G.set('blows', 0); G.set('road', 0);
                if (G.land.water === 'sea') { G.set('wreck', 5 + G.draw('wreck') % 6); G.turned('wreck', `When the wind dropped there was somebody else’s cargo all along the shore below ${G.n.meet}.`, 'there is cargo on the shore', {or: `The wind dropped, and there were crates all down the shore below ${G.n.meet}, and no ship.`, again: `There was more on the shore below ${G.n.meet} in the morning, and some of it had somebody’s name on it.`, w: 7}); }
                else G.turned('calm', `The wind dropped so suddenly that people went on leaning.`, 'the wind has dropped', {again: `The wind stopped, and for a while everybody was still shouting.`, stir: 0, w: 3});
            }
        }},
    slope: {suits: l => l.rise === 'steep' && l.soil !== 'peat' && l.sky !== 'dry' ? 7 : 0,
        look: G => {
            if (!G.q('stones') && G.q('wet') >= 68 && G.day - (G.last('slid') ?? -9) > 8) { G.keep('slid', G.day); G.set('stones', 3); G.shut('woods', true); G.turned('slope', `Part of the slope came down across the path to ${G.n.spot}. Nobody was under it. People said that was luck, and then stopped saying it.`, `the slope is down across the path to ${G.n.spot}`, {or: `There was a long noise in the night, and in the morning the path to ${G.n.spot} went as far as a heap of stones and stopped.`, again: `More of the slope came down, in the same place, on the path to ${G.n.spot}.`, w: 9}); }
            if (!G.q('stones') && G.q('slid')) { G.shut('woods', false); G.set('slid', 0); }
            else if (G.q('stones')) G.set('slid', 1);
        }},
    boar: {suits: l => ['chestnut', 'acorn'].includes(l.staple) ? 7 : 0,
        look: G => {
            if (G.look !== 0) return; const in_ = G.q('boar');
            if (in_ && G.q('hands') >= 2) { G.set('boar', 0); G.set('hands', 0); G.keep('boar', G.day); return; }
            if (!in_ && G.day - (G.last('boar') ?? -2) > 9 && G.draw('boar') % 3 === 0) { G.set('boar', 1); G.set('hands', 0); }
            if (G.q('boar')) G.turned(in_ ? 'more' : 'boar', in_ ? `The boar came back the next night, and brought more.` : `Boar were at ${G.n.field} all night. By morning a third of what was down had gone, and the ground looked ploughed.`, `there are boar at ${G.n.field}`, {or: in_ ? undefined : `Something had turned over ${G.n.field} in the night, a third of it, from one end to the other, and had left a tooth.`, w: in_ ? 4 : 8, take: [{h: '@field.crop', g: 'grain', percent: in_ ? 15 : 33, why: 'eaten by boar'}]});
        }},
    ewes: {suits: l => l.staple === 'milk' || l.living === 'wool' ? 6 : 0,
        look: G => {
            if (['mist', 'snow', 'gale', 'rain'].includes(G.kind) && !G.q('strayed') && G.look === 2 && G.day - (G.last('strayed') ?? -3) > 9) { G.keep('strayed', G.day); G.set('strayed', 1); G.turned('strayed', `The ewes were counted in at dusk in the ${({mist: 'mist', snow: 'snow', gale: 'wind', rain: 'rain'})[G.kind]}, and there were ${G.n.lost} short.`, `${G.n.lost} of the ewes are out there somewhere`, {or: `They counted the ewes in twice at dusk, and then a child counted them, and it was still ${G.n.lost} too few.`, again: `The ewes came in ${G.n.lost} short a second time. It was thought to be the same ${G.n.lost}.`, w: 7}); }
            if (G.kind === 'heat' && G.look === 1 && G.land.staple === 'milk' && G.day - (G.last('turned') ?? -9) > 7) { G.keep('turned', G.day); G.turned('sour', `It was hot enough by noon to turn the milk in the pail, and it did, in every house that had not got it to the press.`, 'the heat has turned the milk', {again: `The milk turned again, and there was a smell in every house that nobody mentioned.`, stir: 0, w: 6, take: G.houses.map(h => ({h: h.id, g: 'grain', percent: 40, why: 'turned in the heat'}))}); }
        }},
    ferry: {suits: l => l.fares ? 7 : 0,
        look: G => {
            const stop = G.q('river') >= 62 || G.kind === 'gale' || G.kind === 'mist' || G.kind === 'snow';
            if (stop && !G.q('moored') && G.day - (G.last('moored') ?? -9) > 8) { G.keep('moored', G.day); G.set('moored', 1); const n = 2 + G.draw('strangers') % 3; G.set('strangers', n); G.turned('moored', `The ferry stayed on its rope, and ${['no', 'one', 'two', 'three', 'four'][n]} people who had meant to be somewhere else by night sat down on their bags at ${G.n.meet}.`, 'the ferry is not running, and there are strangers waiting', {or: `Nobody would take the ferry over in that. ${G.cap(['no', 'one', 'two', 'three', 'four'][n])} strangers stood at ${G.n.meet} as if it might change its mind.`, again: `The ferry was tied up again, and ${['no', 'one', 'two', 'three', 'four'][n]} more people sat on their bags at ${G.n.meet} asking when.`, w: 7}); }
            if (!stop && G.q('moored')) { G.set('moored', 0); G.set('strangers', 0); G.turned('runs', 'The ferry ran again, and the strangers were gone by breakfast.', 'the ferry is running', {again: `The ferry went over again, full, with somebody’s goat standing up in the middle.`, stir: 0, w: 4}); }
            if (G.q('river') <= 6 && !G.q('ford')) { G.set('ford', 1); G.turned('ford', 'The river was so low that people walked across beside the ferry, talking to whoever was in it.', 'people are wading over beside the ferry', {again: `The river was down to its stones again, and children were walking to the other side and back for no reason.`, w: 6}); }
            if (G.q('river') > 14) G.set('ford', 0);
        }},
    harvest: {suits: l => ['barley', 'oats'].includes(l.staple) ? 5 : 0,
        look: G => {
            const standing = G.view.amount('field.crop', 'stock:grain');
            if (G.turning && ['rain', 'gale', 'snow'].includes(G.next) && standing >= 60 && !G.q('ripe') && G.day - (G.last('ripe') ?? -9) > 5) { G.keep('ripe', G.day); G.set('ripe', 1); G.set('hands', 0); G.turned('signs', `The swallows were down among people’s ankles, and you could smell the ${G.next === 'snow' ? 'snow' : 'rain'} coming, with most of ${G.n.field} still standing.`, `it is going to come down on ${G.n.field}`, {or: `Every bone in the place that had ever been broken began to ache, with most of ${G.n.field} still standing.`, again: `The sky went the wrong colour over ${G.n.field}, and there was still a good deal of it standing.`, w: 6}); }
            else if (G.q('ripe') && ['rain', 'gale', 'snow'].includes(G.kind) && G.since('ripe') > 0) { const saved = G.q('hands') >= 3; G.set('ripe', 0); G.turned('flat', saved ? `The ${G.kind === 'snow' ? 'snow' : G.kind === 'gale' ? 'wind' : 'rain'} came in over ${G.n.field} an hour after the last of what was cut was under a roof.` : `It came down hard on ${G.n.field} and laid half of what was standing flat in the mud.`, saved ? 'what was cut was in before the weather' : `half of ${G.n.field} is flat`, {stir: 0, w: saved ? 7 : 8, take: saved ? [] : [{h: '@field.crop', g: 'grain', percent: 50, why: 'beaten flat'}]}); }
        }},
    nets: {suits: l => l.staple === 'fish' ? 6 : 0,
        look: G => {
            if (G.kind === 'gale' && !G.q('torn') && G.day - (G.last('torn') ?? -9) > 7) { G.keep('torn', G.day); G.set('torn', 2); G.turned('torn', `${G.cap(G.n.field)} came in with a hole in them you could have driven a cow through.`, `${G.n.field} are torn`, {or: `${G.cap(G.n.field)} came up with nothing in them but a hole.`, again: `${G.cap(G.n.field)} came in torn again, and further along.`, w: 7}); }
            if (['still', 'mist', 'fair'].includes(G.kind) && !G.q('shoal') && !G.q('torn') && G.look === 0 && G.day - (G.last('shoal') ?? -5) > 9 && G.draw('shoal') % 3 === 0) { G.keep('shoal', G.day); G.set('shoal', 60); G.turned('shoal', `The water off ${G.n.meet} went dark and began to jump. It was fish, from the rocks to the point, and it would not last the day.`, 'the fish are in, right up to the rocks', {again: `The fish came in again under the rocks off ${G.n.meet}, so thick that the birds were standing on them.`, w: 8}); }
            else if (G.q('shoal') && G.look === 2) G.set('shoal', 0);
        }},
    race: {suits: () => 0,
        look: G => {
            const n = G.q('wet');
            if (!G.q('slack') && (n <= 12 || G.kind === 'frost')) { G.set('slack', 1); G.turned('slack', `The millrace was down to a trickle, and the wheel stood.`, 'there is no water in the millrace', {w: 6}); }
            if (G.q('slack') && n >= 30) { G.set('slack', 0); G.turned('runs', 'The millrace filled, and the wheel took it so fast that the first sack ground itself.', 'the millrace is full again', {stir: 0, w: 5}); }
        }},
});
/** What part of a job the weather leaves: null for none of it, or a percent. `q` reads the land, `dry` says who has the loft. */
export function goingOf(land, q, job, house, own) {
    const out = job.at === 'woods', field = job.id === 'reap', maker = job.id === land.skill, tool = !!job.tool, has = r => land.rows.includes(r);
    if (has('gale') && q('blows') && (out || field || maker && HEARTHS.includes(land.living))) return 0;
    if ((q('over') || q('snowed') || q('stones')) && out) return 0;
    if (q('snowed') && field) return 0;
    if (has('loft') && q('damp') >= 3 && maker) return own.loft ? 100 : 0;
    if (has('loft') && maker && q('sun')) return 200;
    if (has('well') && q('low') && (maker && WASHES.includes(land.living) || tool && ['acorn', 'rush', 'milk'].includes(land.staple))) return own.water ? 100 : 0;
    if (job.id === 'ferry') return q('moored') || q('ford') ? 0 : 100;
    if (has('ewes') && field && q('strayed') && land.staple === 'milk') return 45;
    if (has('nets') && field && q('torn')) return 30;
    if (has('race') && tool && q('slack')) return 30;
    if (field && q('wet') > 70) return 60;
    return 100;
}
/** Two rows to a place: the one that is truest of the ground, and one of the others that could happen there. */
export const rowsFor = (land, seed = 0) => { const all = Object.entries(ROWS).map(([id, r]) => ({id, v: r.suits(land)})).filter(r => r.v > 0).sort((a, b) => b.v - a.v || (a.id < b.id ? -1 : 1)).map(r => r.id); return all.length < 3 ? all : [all[0], all[1 + (seed >>> 4) % (all.length - 1)]]; };
