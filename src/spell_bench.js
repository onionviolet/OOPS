// Proposal. A book entry freezes the judged sentence, never a second copy of
// the room. Both preview and settlement bind it to today's native facts.
import {fitGrammar} from './procedural_grammar.js';
import {defineSpellGrammar,labelSpellRow} from './spell_grammar.js';
import {compareSentences,sentenceFromIntent,sharedEffect} from './spell_effects.js';
import {HP_SPELL_ROWS,HP_SPELL_WORLD,HP_ROOT_LEXICON} from './spell_pack_hogwarts.js';
import {judgeSpell} from './spell_invention.js';
import {quoteSpells,spellEffectMethod} from './spell_law.js';
import {beginWorking,settleWorking} from './kernel_working.js';
import {createEngineWorld} from './engine_world.js';
import {landEffect} from './effect_host.js';
import {EFFECT_SHARED,HP_KEYS} from './world_effect_packs.js';
import {HP_EXPERIMENT,benchPrices,benchSources,benchThing,benchChange,heldReason,weightPathOpen,
    casterHoldReason,personCharmMinutes,
    castChoice,castChance,castWorked,hpExperimentExtension,benchGuards} from './hp_lead_spells.js';

export async function registerSpellBench(register,lead,domains) {
    await register.bundledInstantExtension(hpExperimentExtension(lead),lead);
    if (!domains.list().some(d=>d.id===HP_EXPERIMENT))
        domains.registerDomain({id:HP_EXPERIMENT,commandGuards:benchGuards(lead)});
}

const targets = {
    board:{label:'Practice board',kind:'object'}, weight:{label:'Brass weight',kind:'object'},
    ron:{label:'Ron',kind:'body'}, player:{label:'Yourself',kind:'self'},
};
const destinations = {up:'air',toward_caster:'hand'};
const forms = HP_SPELL_ROWS.flatMap(row=>row.forms);
const canon = new Set(forms.map(name=>name.toLowerCase()));
const rows = new Map(HP_SPELL_ROWS.map(row=>[row.id,row]));
const parts = row => labelSpellRow(row,HP_SPELL_WORLD).parts;
const known = (state,source) => source.power ? state.simulation.powers.player?.[source.power]?.owned :
    state.simulation.knowledge.player?.[source.knowledge]?.stage==='understood';
const empty = 'Nothing changed. Try a different motion or choose another target.';
const same = (a,b) => a.source===b.source && a.target===b.target;
let fitted;
const judged = new Map();

function devise(source,target) {
    const id = source+'.'+target;
    if (judged.has(id)) return judged.get(id);
    fitted ??= fitGrammar(defineSpellGrammar({dials:HP_SPELL_WORLD.dials}),
        HP_SPELL_ROWS.map(row=>({id:row.id,parts:parts(row)})));
    const candidate = judgeSpell(fitted,{...parts(rows.get(source)),target:targets[target].kind},{
        world:'hogwarts',anchor:{sentence:sentenceFromIntent(parts(rows.get('levitation'))),amount:1},
        lexicon:HP_ROOT_LEXICON,canonForms:forms,root:HP_EXPERIMENT,at:id,cause:{kind:'inventor',id},
    });
    if (!candidate.ok) return null;
    const {sentence,cost,name} = candidate;
    const spell = {source,target,sentence,cost,name:name.collides?'':name.name??''};
    if (!valid(spell)) return null;
    judged.set(id,spell);
    return spell;
}

function aim(state,spell) {
    const {target:id,sentence} = spell;
    const thing = benchThing(state,id), to = destinations[sentence.direction];
    const ron = state.simulation.people['book.hp.lead.ron'];
    const blocked = thing.held ? heldReason : thing.place==='under' && !weightPathOpen(state)
        ? 'The board covers the brass weight. Move the board first.' : '';
    const ports = {read:ref=>ref.id===id && ref.kind===targets[id].kind ? {...ref,blocks:blocked?['move']:[]} : null};
    const details = {target:{shape:'holder',id},place:thing.place,mark:sentence.object,...(to?{to}:{})};
    const spells = [{sentence,target:{id},details}];
    let reason = casterHoldReason(state);
    if (reason) return {reason};
    if (thing.taken) reason='You already took the brass weight.';
    else if (id==='ron' && (ron?.life!=='alive'||ron.location!==state.simulation.people.player.location))
        reason='Wait until Ron is here to practise with you.';
    else if (!quoteSpells(spells,{ports,at:state.clock}).ok) reason=blocked||empty;
    else if (to===thing.place) reason=thing.place===thing.home ? 'Already there. Choose another target.' :
        'Already there. Choose Set down or another target.';
    else if (!to && thing.held) reason='Already held. Choose End hold first.';
    return {reason,ports,spells,thing};
}

function position(id,{place,held,taken}) {
    const where = {air:'in the air',hand:targets[id].kind==='object'?'in your hand':'beside you',
        desk:id==='ron'?'by the desk':'on the desk',under:'beneath the board'};
    return [taken?'collected':id==='player' && place==='hand'?'on your feet':where[place],held?'held fast':''].filter(Boolean).join(', ');
}

function land(state,spell) {
    const {ports,spells,thing,reason} = aim(state,spell);
    if (reason) return null;
    const {law,method,bindings} = spellEffectMethod(spells);
    const record = beginWorking(law,method,{bindings,id:HP_EXPERIMENT,at:state.clock,ports});
    const effect = settleWorking(law,record,{now:state.clock,ports}).effects[0]?.effect;
    if (!effect) return null;
    const id = effect.details.target.id;
    const holders = ['desk','under','air','hand'].map(id=>({id,kind:'place'}));
    holders.push({id,kind:targets[id].kind==='object'?'thing':'body',place:thing.place,
        properties:{marks:thing.held?['motion']:[]}});
    const engine = createEngineWorld({packs:['l.living_body','a.mind'],shared:EFFECT_SHARED,holders});
    const result = landEffect(engine.rules,engine.world,effect,{cause:HP_EXPERIMENT,by:'player',
        keys:HP_KEYS,read:sharedEffect,entry:HP_EXPERIMENT,law:law.ref});
    if (result.status!=='landed') return null;
    const after = result.world.holders[id];
    const change = {place:after.place,held:after.properties.marks.includes('motion')};
    if (change.place===thing.place && change.held===thing.held) return null;
    return {effects:benchChange(state,id,change),text:targets[id].label+' · '+position(id,change)+'.'};
}

function valid(spell) {
    if (!spell || !Object.hasOwn(targets,spell.target) || !benchSources.some(s=>s.id===spell.source) ||
        typeof spell.name!=='string' || !benchPrices.includes(spell.cost)) return false;
    const s = spell.sentence;
    return s?.target===targets[spell.target].kind && s.cost==='stamina' && s.carrier==='wand' &&
        (s.verb==='move' && s.object==='position' && Object.hasOwn(destinations,s.direction) ||
         s.verb==='bind' && s.object==='motion' && s.direction===null);
}
function readable(page) {
    return !page || page.schema===1 && Array.isArray(page.kept) && page.kept.every(valid) &&
        (!page.last || valid(page.last)) && typeof page.message==='string';
}

function view(state,page,choice={}) {
    if (!readable(page)) return {error:'This page is illegible. Your other workings are safe.'};
    const learned = benchSources.filter(s=>known(state,s));
    const sources = learned.map(s=>({id:s.id,label:s.label+' · '+rows.get(s.id).forms[0]}));
    if (!sources.length) return {error:'Learn a charm before experimenting.'};
    const kept = page?.kept??[];
    const recalled = Number.isInteger(choice.index) && kept[choice.index];
    const source = recalled?.source ?? (sources.some(s=>s.id===choice.source)?choice.source:sources[0].id);
    const target = recalled?.target ?? (Object.hasOwn(targets,choice.target)?choice.target:'board');
    const spell = structuredClone(recalled || devise(source,target));
    const motion = learned.find(s=>s.id===source);
    // Earlier pages cached a match against the entire corpus. Only compare
    // against other learned forms now, including when reading those pages.
    if (spell) {
        const other = learned.find(s=>s.id!==source && !compareSentences(spell.sentence,rows.get(s.id).truth).length);
        spell.match = other ? rows.get(other.id).forms[0] : '';
    }
    const thing = benchThing(state,target);
    const options = Object.entries(targets).map(([id,t])=>{
        const item = benchThing(state,id);
        const where = item.place==='under' && !item.held && weightPathOpen(state) ? 'in the clear' : position(id,item);
        return {id,label:t.label+' · '+where};
    });
    const reason = !spell ? empty : !motion ? 'Learn this charm first.' : aim(state,spell).reason;
    const chance = motion && Math.round(100*(1-motion.failure(state)));
    const odds = motion && `about ${chance}% to ${motion.label.toLowerCase()}`;
    const duration = targets[target].kind==='object' ? '' : personCharmMinutes+' min';
    const endLabel = thing.held ? 'End hold' : !thing.taken && thing.place!==thing.home ? 'Set down' : '';
    return {sources,options,source,target,spell,reason,kept,odds,duration,endLabel:casterHoldReason(state)?'':endLabel,
        path:benchThing(state,'weight').taken?'You have the brass weight.':weightPathOpen(state)?
            'The way to the weight is clear.':'The board covers the brass weight.',
        message:page?.message,keep:page?.last && same(page.last,{source,target}) && !kept.some(k=>same(k,page.last)) ? page.last : null};
}

function commit(state,book,request,{edit,cast,apply}) {
    const page = book.experiments ??= {schema:1,kept:[],message:''};
    if (!readable(page)) throw Error('This page is illegible.');
    const {action,target,index} = request;
    if (action==='keep-charm') {
        const name = typeof request.name==='string' && request.name.trim().replace(/\s+/g,' ');
        if (!page.last || !same(page.last,request)) throw Error('Try that charm successfully first.');
        if (!name || name.length>48 || canon.has(name.toLowerCase()) || page.kept.some(k=>k.name.toLowerCase()===name.toLowerCase()))
            throw Error('Choose a short name the books and your other charms haven’t taken.');
        if (page.kept.some(k=>same(k,page.last))) throw Error('That charm is already in your spellbook.');
        page.kept.push({...structuredClone(page.last),name});
        page.message='You wrote down '+name+'.';
        return edit();
    }
    if (!Object.hasOwn(targets,target)) throw Error('Choose a target at the bench.');
    if (action==='end-charm') {
        const reason = casterHoldReason(state);
        if (reason) throw Error(reason);
        const thing = benchThing(state,target);
        if (thing.taken || (!thing.held && thing.place===thing.home)) throw Error('There is no charm to end.');
        const plan = edit();
        const change = {place:thing.held?thing.place:thing.home,held:false};
        apply(plan,benchChange(state,target,change));
        page.message=targets[target].label+' · '+position(target,change)+'.';
        return plan;
    }
    const source = benchSources.find(s=>s.id===request.source && known(state,s));
    if (!source) throw Error('Study that charm first.');
    const spell = index==null ? devise(source.id,target) : Number.isInteger(index) && page.kept[index];
    if (!valid(spell) || !same(spell,request)) throw Error('Choose the charm again.');
    const {reason} = aim(state,spell);
    if (reason) throw Error(reason);
    const id = HP_EXPERIMENT+'.'+source.id+'.'+spell.cost;
    const plan = cast({id},{[castChoice]:id,[castChance]:source.failure(state)});
    page.message='Your wand slipped. Practise the same motion and try again.';
    if (plan.state.actors.player.facts[castWorked]) {
        const result = land(plan.state,spell);
        page.message=result?.text??empty;
        if (result) {
            apply(plan,result.effects);
            page.last=structuredClone(spell);
        }
    }
    return plan;
}

export const spellBench = {id:HP_EXPERIMENT,view,commit};
