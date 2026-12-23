// One working per attempt. Only the final differences go back to native facts.
import {sharedEffect} from './spell_effects.js';
import {quoteSpells,spellEffectMethod} from './spell_law.js';
import {beginWorking,settleWorking} from './kernel_working.js';
import {createEngineWorld} from './engine_world.js';
import {landEffect} from './effect_host.js';
import {EFFECT_SHARED,HP_KEYS} from './world_effect_packs.js';
import {HP_EXPERIMENT,benchThings as things,benchThing,casterHoldReason} from './hp_lead_spells.js';

export const ids = Object.keys(things);
export const kind = id=>things[id].kind??'object';
export const destinations = {up:'air',toward_caster:'hand'};
const places = [...new Set([...Object.values(destinations),...Object.values(things).flatMap(t=>
    [t.home,t.bowl,...Object.values(t.falls??{})].filter(Boolean))])].map(id=>({id,kind:'place'}));
export const key = scene=>ids.map(id=>scene[id].place+(scene[id].held?'!':'')).join('/');
export const changed = (a,b)=>a.place!==b.place || a.held!==b.held;
export function snapshot(state) {
    const scene = Object.fromEntries(ids.map(id=>[id,benchThing(state,id)]));
    const ron = state.simulation.people['book.hp.lead.ron'];
    scene.ron.away = ron?.life!=='alive'||ron.location!==state.simulation.people.player.location;
    scene.player.reason = casterHoldReason(state);
    return scene;
}
export const noun = id=>kind(id)==='object'?'the '+things[id].label.toLowerCase():things[id].label;
const subject = id=>kind(id)==='self'?'You':kind(id)==='body'?things[id].label:'The '+things[id].label.toLowerCase();
export function position(id,{place,held,taken,away}) {
    if (away) return 'away';
    if (taken) return 'collected';
    const where = {air:things[id].counterpan?'up':'in the air',
        hand:things[id].falls?.hand==='pan'?'over the pan':kind(id)==='object'?'in your hand':'beside you',
        desk:kind(id)==='body'?'by the desk':'on the desk',under:'beneath the board',
        shut:'down',box:'in the box',well:'in the well',hook:'on its hook',pan:'in the pan',bowl:'in the dipper'};
    return [kind(id)==='self' && place==='hand'?'on your feet':where[place],held?'held fast':''].filter(Boolean).join(', ');
}

// A caller owns the shallow copy. Replace each changed entry, never the input's holders.
export function release(scene,items=things) {
    const entries = Object.entries(items), messages = [];
    for (const [id,item] of entries) {
        const {place,held} = scene[id], landing = item.falls?.[place];
        if (!landing || held) continue;
        const receiver = entries.find(([r,t])=>t.catches===place && scene[r].place===place);
        scene[id] = {...scene[id],place:receiver ? receiver[1].bowl : landing};
        messages.push(receiver ? 'The '+receiver[1].label.toLowerCase()+' caught the '+item.label.toLowerCase()+'.' :
            item.landing[landing]);
    }
    for (const [id,item] of entries) {
        if (!item.returns || scene[id].held) continue;
        const loaded = item.counterpan && Object.values(scene).some(t=>t.place===item.counterpan);
        const place = loaded?'air':item.home;
        if (place===scene[id].place) continue;
        scene[id] = {...scene[id],place};
        messages.push(loaded?item.raised:item.rebound);
    }
    return messages;
}
export function endControl(scene,id) {
    const t = scene[id], pan = things[id].counterpan;
    if (scene.player.held || t.away || t.taken) return '';
    if (t.held) return 'End hold';
    if (pan && Object.values(scene).some(item=>item.place===pan)) return '';
    return t.place===t.home?'':'Set down';
}
export function setDown(before,id) {
    const t = before[id];
    if (before.player.held) throw Error(before.player.reason);
    if (!endControl(before,id)) throw Error('There is no charm to end.');
    const scene = {...before,[id]:{...t,held:false,place:t.held?t.place:t.home}};
    const first = t.held?'You ended the hold on '+noun(id)+'.':
        subject(id)+(kind(id)==='self'?' are ':' is ')+position(id,scene[id])+'.';
    return {scene,message:[first,...release(scene)].join(' ')};
}


const absent = t=>t.taken?'You have the brass weight.':t.away?'Wait until Ron is here to practise with you.':'';
export function disabled(scene,spell) {
    const t = scene[spell.target], item = things[spell.target], to = destinations[spell.sentence.direction];
    if (scene.player.held) return scene.player.reason??'You are held fast.';
    if (absent(t)) return absent(t);
    if (!to && t.held) return 'Already held. Choose End hold first.';
    if (to===t.place || (to==='hand' && item.falls?.[to]===t.place))
        return subject(spell.target)+(kind(spell.target)==='self'?' are already ':' is already ')+position(spell.target,t)+'.';
}
function resistance(scene,{target:id},to) {
    if (!to) return;
    const t = scene[id], item = things[id];
    if (t.held) return subject(id)+' stayed held fast. Choose End hold first.';
    const cover = ids.find(r=>things[r].covers===t.place && scene[r].place===things[r].home);
    if (cover) return things[cover].obstacle;
    if (item.rim?.[t.place]===to) return subject(id)+' splashed against the rim.';
    if (item.vertical && to==='hand') return subject(id)+' tugged against its fastening.';
}
function binding({sentence,target:id}) {
    const to = destinations[sentence.direction];
    return {sentence,target:{id},details:{target:{shape:'holder',id},mark:sentence.object,...(to?{to}:{})}};
}
// A search tries the same motion on the same thing many times. What the wand
// does there depends only on the motion, where the thing is, whether it is
// held and whether something blocks it, so work each case out once.
const cases = new WeakMap();
function once(step,name,make) {
    let known = cases.get(step);
    if (!known) cases.set(step,known = new Map());
    if (!known.has(name)) known.set(name,make());
    return known.get(name);
}
function landing(effect,law,id,t) {
    const holders = [...places,{id,kind:kind(id)==='object'?'thing':'body',place:t.place,
        properties:{marks:t.held?['motion']:[]}}];
    const engine = createEngineWorld({packs:['l.living_body','a.mind'],shared:EFFECT_SHARED,holders});
    const result = landEffect(engine.rules,engine.world,effect,{cause:HP_EXPERIMENT,by:'player',
        keys:HP_KEYS,read:sharedEffect,entry:HP_EXPERIMENT,law:law.ref});
    if (result.status!=='landed') throw Error('The charm did not take.');
    const after = result.world.holders[id];
    return {place:after.place,held:after.properties.marks.includes('motion'),taken:things[id].collect===after.place};
}
function land(step,effect,law,scene) {
    const {target:id} = step, t = scene[id];
    const next = scene[id] = {...t,...once(step,'land '+t.place+' '+t.held,()=>landing(effect,law,id,t))};
    if (next.held) return subject(id)+' froze in place.';
    if (next.place==='air') return subject(id)+' rose.';
    if (kind(id)==='self') return 'You landed on your feet.';
    if (next.taken) return subject(id)+' flew to your hand and you pocketed it.';
    if (things[id].falls?.hand) return subject(id)+' flew toward you.';
    return subject(id)+(kind(id)==='body'?' came to your side.':' flew to your hand.');
}

// Settle one step at a time so the same working sees the previous landing.
// A physical refusal is an observation. A slip precedes contact.
export function attempt(before,steps,steady=steps.length) {
    const scene = {...before}, messages = [], seen = [];
    const spells = steps.map(binding);
    const {law,method,bindings} = spellEffectMethod(spells);
    let record = beginWorking(law,method,{bindings,id:HP_EXPERIMENT,at:0});
    // No first motion brings back what is not in the room, so say so before
    // anyone pays, even when that motion would meet resistance.
    let reason = steps.map(step=>absent(scene[step.target])).find(Boolean), reached = 0;
    if (reason) return {scene,reason,reached,seen,ok:false,message:''};
    for (const [index,step] of steps.entries()) {
        reason = disabled(scene,step);
        if (reason && !index && steps[1] && !scene.player.held && !absent(scene[step.target]) && !scene[step.target].held)
            reason += ' Choose the second motion on its own.';
        if (reason) break;
        reached++;
        if (index>=steady) {
            messages.push('Your wand slipped on the '+(index?'second':'first')+' motion. Practise it and try again.');
            break;
        }
        const block = resistance(scene,step,spells[index].details.to);
        const ports = {read:ref=>({...ref,blocks:block?['move']:[]})};
        const {ok} = once(step,block?'blocked':'clear',()=>quoteSpells([spells[index]],{ports}));
        const result = settleWorking(law,record,{ports,now:0,maxSteps:1});
        record = result.record;
        seen.push(step);
        if (!ok || !result.effects.length) {
            messages.push(block??'The charm met resistance.');
            break;
        }
        messages.push(land(step,result.effects[0].effect,law,scene));
    }
    messages.push(...release(scene));
    return {scene,reason,reached,seen,ok:record.status==='complete',message:messages.join(' ')};
}
