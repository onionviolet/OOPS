// Corrie, who carries supplies through the Village. Everything she says about the road is a trouble the
// neighbors module has open, or the tracks it later has her warn Harl about (neighbors_content.js, runner.fed).
export const RUNNER = Object.freeze({id:'visitor_corrie',name:'Corrie',role:'supply runner'});
export const RUNNER_ANSWERS = Object.freeze(['fed','sent','short']);
const TOLD_KEPT = 8;

// First match wins. The key is the open trouble that makes the line true.
export const ROAD_NEWS = Object.freeze({
    'harl.prowler':'There are tracks round the back of the mill, low and heavy with long claws. Something’s after the grain.',
    'dunstan.cart':'Dunstan’s cart is down on the Town road with a cracked axle. Half his stock is in a ditch.',
    'pennicks.race':'The millrace is filling up with silt. The wheel stalled while I stood there.',
    'hesk.well':'Your elder’s right about this well, you know. The water tastes wrong.',
    'hesk.ledge':'A drowned rat, in this well. I’ll be filling my bottle somewhere else.',
    'hesk.letter':'The road to Town is washed out. I had to come the long way round.',
    'pennicks.sacks':'The Pennicks have a full load of grain sitting outside, and I don’t like that sky.',
    'pennicks.wheel':'One of the paddles on the mill wheel has split. You can hear it thump from the road.',
    'hesk.roadpost':'The waypost is down again. I ended up in Hesk’s garden.',
    'harl.fence':'There’s a stretch of the north fence down. Harl’s standing in the gap herself.',
    'harl.stray':'There’s a dog hanging about the gate. Half wild, I’d say, and half hoping.',
    'dunstan.stock':'Dunstan’s next cart is running late. I’d buy what you need now.'
});

// How she opens, by your last answer. Two of each, so the same answer twice running gets different words.
const OPENING = Object.freeze({
    fed:['You stood me a meal last time, so I came to you first. Could you stand me another?','That meal last time got me the whole way. I don’t suppose there’s another going?'],
    sent:['You said no last time. I thought I’d ask again, if you can spare a meal.','It was a no last time. Is it still a no?'],
    short:['You’d nothing to spare last time. Is it any better today?','Has your luck turned? You’d nothing to spare last time.'],
    unsure:['It’s Corrie again. Could you stand me a meal before I head back out?','Corrie, back again. Is there a meal going?']
});

/** Your last answer. Saves from before she kept it can only tell when every answer was the same. */
export function runnerMemory(s) {
    if(s.runner)return s.runner.last;
    if(!s.helped&&!s.declined)return null;
    return !s.declined?'fed':!s.helped?'sent':'unsure';
}

export function normalizeRunner(raw) {
    if(!raw||typeof raw!=='object'||!RUNNER_ANSWERS.includes(raw.last)||!Array.isArray(raw.told))return undefined;
    return {last:raw.last,told:raw.told.filter(t=>typeof t==='string').slice(-TOLD_KEPT)};
}

export function runnerOpening(s,world) {
    const last=runnerMemory(s),visits=s.helped+s.declined;
    if(!last)return '“I’m Corrie. I run supplies through here. Could you stand me a meal before I head back out?”';
    const back=visits===1&&world?.news.find(n=>n.who==='runner');
    if(back&&last==='fed'&&/tracks/.test(back.text)&&s.runner?.told.some(t=>t.startsWith('harl.prowler@')))
        return '“I told Harl about those tracks. Could you stand me another meal?”';
    if(back&&last==='sent')return '“I went to sleep hungry in the Pennicks’ loft after you said no. Any chance of a meal today?”';
    if(back&&last==='short')return '“You’d nothing to spare last time, and the Pennicks fed me. Is it any better today?”';
    return `“${OPENING[last][visits%2]}”`;
}

const newsKey = (id,world) => `${id}@${world.open[id.split('.')[0]]?.id===id?world.open[id.split('.')[0]].opened:0}`;
/** What she has seen on the road: the first thing that is true today and that she has not told you yet. */
export function roadNews(s,world,firstMeal) {
    if(!world)return {key:null,text:'“Thank you. I’ll be glad of that.”'};
    const told=s.runner?.told||[],open=new Set(Object.values(world.open).map(o=>o.id));
    // The badger leaves tracks before Harl hears about the grain, and none once it is dealt with.
    if(!world.news.some(n=>n.chapter==='harl.prowler'))open.add('harl.prowler');
    for(const [id,line] of Object.entries(ROAD_NEWS)) {
        if(!open.has(id)||told.some(t=>id==='harl.prowler'?t.startsWith('harl.prowler@'):t===newsKey(id,world)))continue;
        const more=id!=='harl.prowler'?'':firstMeal?' I’ll tell Harl when I’m back through.':' Somebody ought to tell Harl.';
        return {key:newsKey(id,world),text:`“${line}${more}”`};
    }
    return {key:null,text:(s.helped+s.declined)%2?'“Nothing new on the road since I last saw you.”':'“I’ve nothing to tell you today. I like those days.”'};
}

export const rememberRunner = (s,last,key) => ({last,told:[...(s.runner?.told||[]),...(key?[key]:[])].slice(-TOLD_KEPT)});
