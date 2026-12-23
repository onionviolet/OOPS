// A book entry freezes the judged sentence, never a second copy of
// the room. Both preview and settlement bind it to today's native facts.
import {fitGrammar} from './procedural_grammar.js';
import {defineSpellGrammar,labelSpellRow} from './spell_grammar.js';
import {compareSentences,sentenceFromIntent} from './spell_effects.js';
import {HP_SPELL_ROWS,HP_SPELL_WORLD,HP_ROOT_LEXICON} from './spell_pack_hogwarts.js';
import {judgeSpell} from './spell_invention.js';
import {ids,kind,destinations,snapshot,key,changed,position,noun,disabled,attempt,setDown,endControl} from './spell_bench_rules.js';
import {HP_EXPERIMENT,benchPrices,benchSources,benchThings as targets,benchChange,weightPathOpen,
    personCharmMinutes,joinedWeights,joinedResult,joinedPractice,joinedCommand,
    castChoice,castChance,castWorked,hpExperimentExtension,hpExperimentPrevious,benchGuards} from './hp_lead_spells.js';

export async function registerSpellBench(register,lead,domains) {
    await register.bundledInstantExtension(hpExperimentExtension(lead),lead,{previousRevision:hpExperimentPrevious(lead)});
    if (!domains.list().some(d=>d.id===HP_EXPERIMENT))
        domains.registerDomain({id:HP_EXPERIMENT,commandGuards:benchGuards(lead)});
}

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
    const candidate = judgeSpell(fitted,{...parts(rows.get(source)),target:kind(target)},{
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

function valid(spell) {
    if (!spell || !Object.hasOwn(targets,spell.target) || !benchSources.some(s=>s.id===spell.source) ||
        typeof spell.name!=='string' || !benchPrices.includes(spell.cost)) return false;
    const s = spell.sentence;
    return s?.target===kind(spell.target) && s.cost==='stamina' && s.carrier==='wand' &&
        (s.verb==='move' && s.object==='position' && Object.hasOwn(destinations,s.direction) ||
         s.verb==='bind' && s.object==='motion' && s.direction===null);
}
const stepsOf = charm=>charm.steps??[charm];
const price = steps=>steps.reduce((sum,s)=>sum+s.cost,0);
const sourceOf = s=>benchSources.find(m=>m.id===s.source);
const observation = s=>s.source+'.'+s.target;
const describe = (s,lower=false)=>(lower?sourceOf(s).label.toLowerCase():sourceOf(s).label)+' '+noun(s.target);
const wording = steps=>describe(steps[0])+(steps[1]?', then '+describe(steps[1],true):'');
const fields = ([first,second])=>({source:first.source,target:first.target,second:second?.source,other:second?.target});
const matches = (entry,choice)=>same(stepsOf(entry)[0],choice) &&
    (entry.steps ? entry.steps[1].source===choice.second && entry.steps[1].target===choice.other : !choice.second);
const sameCharm = (a,b)=>matches(a,fields(stepsOf(b)));
function readable(page) {
    const isCharm = c=>c?.steps===undefined ? valid(c) : (page.schema===2 && typeof c?.name==='string' &&
        Array.isArray(c.steps) && c.steps.length===2 && c.steps.every(valid) && c.cost===price(c.steps));
    return !page || (page.schema===1 || page.schema===2 && Array.isArray(page.seen) && page.seen.every(x=>typeof x==='string')) &&
        Array.isArray(page.kept) && page.kept.every(isCharm) && [page.last,page.done].every(c=>!c || isCharm(c)) && typeof page.message==='string';
}
function choose(learned,kept,choice) {
    if (choice.index!=null) {
        const saved = Number.isInteger(choice.index) && kept[choice.index];
        if (!saved || !stepsOf(saved).every(s=>learned.includes(sourceOf(s)))) throw Error('Choose a learned charm.');
        return structuredClone(saved);
    }
    const pick = (source,target)=>{
        if (!learned.some(m=>m.id===source)) throw Error('Study that charm first.');
        if (!Object.hasOwn(targets,target)) throw Error('Choose a target at the bench.');
        const spell = devise(source,target);
        if (!spell) throw Error(empty);
        return structuredClone(spell);
    };
    const first = pick(choice.source,choice.target);
    if (!choice.second) return first;
    const steps = [first,pick(choice.second,choice.other)];
    return {steps,cost:price(steps),name:''};
}
function chances(state,steps) {
    const failure = sourceOf(steps[0]).failure(state), a = 1-failure;
    const pct = p=>Math.round(100*p)+'%';
    if (!steps[1]) return {failure,odds:'about '+pct(a)+' to '+sourceOf(steps[0]).label.toLowerCase()};
    const b = 1-sourceOf(steps[1]).failure(state);
    const odds = [[a*b,'both land'],[a*(1-b),'only the first'],[failure,'neither']]
        .filter(([p])=>Math.round(100*p)>0).map(([p,text])=>pct(p)+' '+text).join(' · ');
    return {weights:[a*b,a*(1-b),failure],odds:'about '+odds};
}

function payment(state,spell) {
    const {weights,failure} = chances(state,stepsOf(spell));
    const id = weights?joinedCommand(spell.cost):HP_EXPERIMENT+'.'+spell.source+'.'+spell.cost;
    const odds = weights?Object.fromEntries(joinedWeights.map((k,i)=>[k,weights[i]])):{[castChance]:failure};
    return {id,cost:spell.cost,facts:{[castChoice]:id,...odds}};
}

// A bounded search over actual landings. A whole-method forecast alone
// would read the closed lid twice. Neither prices nor practice are scenery.
export const optionsFor = learned=>learned.flatMap(m=>ids.map(id=>devise(m.id,id)).filter(Boolean));
export function ordinary(scene,options) {
    const results = new Set([key(scene)]), expanded = new Set();
    for (const first of options) {
        const next = attempt(scene,[first]);
        const end = key(next.scene);
        if (!next.ok || expanded.has(end)) continue;
        expanded.add(end);
        results.add(end);
        for (const second of options) {
            if (!disabled(next.scene,second)) results.add(key(attempt(next.scene,[second]).scene));
        }
    }
    return results;
}

// Reuse physical results while selecting a wish. Odds and knowledge always
// come from the current player. Retain at most one bench arrangement.
let previous;
function candidates(scene,learned) {
    const stamp = [key(scene),scene.ron.away,...learned.map(m=>m.id)].join('|');
    if (previous?.stamp===stamp) return previous.list;
    const options = optionsFor(learned), list = [];
    for (const first of options) {
        if (disabled(scene,first)) continue;
        const single = attempt(scene,[first]);
        if (!single.ok) continue;
        list.push({steps:[first],scene:single.scene});
        for (const second of options) {
            const steps = [first,second];
            const result = attempt(scene,steps);
            if (result.ok) list.push({steps,scene:result.scene});
        }
    }
    previous = {stamp,list};
    return list;
}
function wishes(id,t) {
    const labels = {hand:id==='water'?'Over the pan':kind(id)==='object'?'In my hand':kind(id)==='self'?'On my feet':'Beside me',air:targets[id].counterpan?'Box open':'In the air',
        bowl:'In the dipper',pan:'In the pan',well:'In the well',shut:'Box shut',hook:'On its hook'};
    const wants = [];
    if (labels[t.place]) wants.push(labels[t.place]);
    if (t.held) wants.push(t.place==='air'?(targets[id].counterpan?'Held open':'Held in the air'):'Held fast');
    return wants;
}
function planning(state,scene,learned,page,{wishTarget:id,wish},canTry) {
    if (!Object.hasOwn(targets,id)) return {};
    if (scene.player.held) return {unavailable:scene.player.reason};
    if (scene[id].away) return {unavailable:'Wait until Ron is here to practise with you.'};
    if (scene[id].taken) return {unavailable:'You have the brass weight.'};
    const list = candidates(scene,learned);
    const current = wishes(id,scene[id]);
    const goals = [...new Set(list.flatMap(row=>wishes(id,row.scene[id])))].filter(g=>!current.includes(g));
    if (!goals.includes(wish)) wish = goals[0];
    if (!wish) return {goals};
    const seen = new Set(page?.seen??page?.kept.map(observation));
    const ideas = [], endings = new Set();
    const rows = list.filter(r=>wishes(id,r.scene[id]).includes(wish) && r.steps.every(s=>seen.has(observation(s))));
    rows.sort((a,b)=>a.steps.length-b.steps.length || price(a.steps)-price(b.steps));
    for (const row of rows) {
        // Skip embellishments when either motion alone grants this wish.
        if (row.steps.length===2 && rows.some(r=>r.steps.length===1 && row.steps.some(s=>same(s,r.steps[0])))) continue;
        const end = key(row.scene);
        if (endings.has(end)) continue;
        endings.add(end);
        const {steps} = row;
        const index = page?.kept.findIndex(entry=>matches(entry,fields(steps)))??-1;
        const kept = page?.kept[index];
        const name = kept?.name??(steps.length===1 ? formsFor(steps[0]) : '');
        const label = [name,wording(steps)].filter(Boolean).join(' · ');
        const fact = (kept?.cost??price(steps))+' stamina · '+chances(state,steps).odds;
        ideas.push({label,fact,choice:kept?{index}:fields(steps)});
        if (ideas.length===3) break;
    }
    // Give an untried example without looking at which steps solved the wish.
    const untried = optionsFor(learned).filter(s=>!seen.has(observation(s)) && !disabled(scene,s));
    const hint = !ideas.length && (untried.find(s=>s.target===id && canTry(s))??untried.find(canTry));
    return {goals,wish,ideas,hint:!ideas.length && hint?'Still untried here · '+describe(hint):''};
}
const formsFor = s=>rows.get(s.source).forms[0];

function view(state,page,choice={},canTry=()=>true) {
    if (!readable(page)) return {error:'This page is illegible. Your other workings are safe.'};
    const learned = benchSources.filter(s=>known(state,s));
    const sources = learned.map(s=>({id:s.id,label:s.label+' · '+rows.get(s.id).forms[0]}));
    if (!sources.length) return {error:'Learn a charm before experimenting.'};
    const kept = page?.kept??[], scene = snapshot(state);
    const fallback = {source:sources[0].id,target:'board'};
    // Come back to the last charm that worked, so its name can still be written down.
    const last = page?.last && !choice.source && choice.index==null ? fields(stepsOf(page.last)) : {};
    let spell;
    try {spell = choose(learned,kept,{...fallback,...last,...choice});}
    catch {spell = choose(learned,kept,fallback);}
    const steps = stepsOf(spell), selection = fields(steps), {target} = selection;
    if (!spell.steps) {
        const other = learned.find(s=>s.id!==spell.source && !compareSentences(spell.sentence,rows.get(s.id).truth).length);
        spell.match = other ? rows.get(other.id).forms[0] : '';
    }
    const options = ids.map(id=>{
        const t = scene[id];
        const where = t.place==='under' && !t.held && weightPathOpen(state)?'in the clear':position(id,t);
        return {id,label:targets[id].label+' · '+where};
    });
    const reason = steps.length===1 ? disabled(scene,spell) : attempt(scene,steps).reason;
    const {odds} = chances(state,steps);
    const duration = steps.some(s=>kind(s.target)!=='object')?personCharmMinutes+' min':'';
    const loaded = scene.water.place==='pan';
    const endLabel = endControl(scene,target);
    const otherEnd = selection.other && selection.other!==target ? endControl(scene,selection.other) : '';
    return {sources,options,...selection,spell,reason,kept,odds,duration,endLabel,otherEnd,
        path:![target,selection.other].some(id=>id==='board'||id==='weight')?'':scene.weight.taken?'You have the brass weight.':weightPathOpen(state)?
            'The way to the weight is clear.':'The board covers the brass weight.',
        apparatus:'The pan is '+(loaded?'full':'empty')+'. The latch is '+(scene.latch.place==='air'?'up':'down')+
            '. The token is '+position('token',scene.token)+'. The water is '+position('water',scene.water)+'.',
        ...planning(state,scene,learned,page,choice,s=>canTry(payment(state,s))),
        message:page?.message,settled:!scene.player.held && !!page?.done && sameCharm(page.done,spell),
        keep:!scene.player.held && page?.last && sameCharm(page.last,spell) && !kept.some(k=>sameCharm(k,spell)) ? page.last : null};
}

function practice(state,steps) {
    const effects = [];
    for (const source of new Set(steps.map(sourceOf))) {
        if (source.power) effects.push({type:'power',powerId:source.power,operation:'refine',amount:1});
        else effects.push({type:'fact',scope:'actor',key:joinedPractice,value:(state.actors.player.facts[joinedPractice]??0)+1});
    }
    return effects;
}
function commit(state,book,request,{edit,cast,apply}) {
    const page = book.experiments ??= {schema:2,kept:[],seen:[],message:''};
    if (!readable(page)) throw Error('This page is illegible.');
    if (page.schema===1) {
        page.schema = 2;
        page.seen = [...page.kept,...(page.last?[page.last]:[])].map(observation);
    }
    const {action,target} = request;
    const before = snapshot(state);
    if (before.player.held) throw Error(before.player.reason);
    if (action==='keep-charm') {
        const name = typeof request.name==='string' && request.name.trim().replace(/\s+/g,' ');
        if (!page.last || !matches(page.last,request)) throw Error('Try that charm successfully first.');
        if (!name || name.length>48 || canon.has(name.toLowerCase()) || page.kept.some(k=>k.name.toLowerCase()===name.toLowerCase()))
            throw Error('Choose a short name the books and your other charms haven’t taken.');
        if (page.kept.some(k=>sameCharm(k,page.last))) throw Error('That charm is already in your spellbook.');
        page.kept.push({...structuredClone(page.last),name});
        page.message='You wrote down '+name+'.';
        return edit();
    }
    if (!Object.hasOwn(targets,target)) throw Error('Choose a target at the bench.');
    const changes = after=>ids.filter(id=>changed(before[id],after[id])).flatMap(id=>benchChange(state,id,after[id]));
    if (action==='end-charm') {
        const result = setDown(before,target);
        const plan = edit();
        apply(plan,changes(result.scene));
        page.message=result.message;
        return plan;
    }
    const learned = benchSources.filter(s=>known(state,s));
    const spell = choose(learned,page.kept,request);
    if (!matches(spell,request)) throw Error('Choose the charm again.');
    const steps = stepsOf(spell), preview = attempt(before,steps);
    if (preview.reason) throw Error(preview.reason);
    const {id,facts} = payment(state,spell);
    const plan = cast({id},facts);
    const paid = plan.state.actors.player.facts;
    const steady = spell.steps?paid[joinedResult]:Number(paid[castWorked]);
    const result = attempt(before,steps,steady);
    const effects = changes(result.scene);
    if (spell.steps) effects.push(...practice(state,steps.slice(0,result.reached)));
    apply(plan,effects);
    page.seen = [...new Set([...page.seen,...result.seen.map(observation)])];
    page.message = result.message;
    page.last = page.done = null;
    if (request.index!=null) page.message = 'You cast '+spell.name+'. '+page.message;
    if (before.token.place==='box' && result.scene.token.place==='hand') page.message += ' You got it out of the box.';
    if (result.ok) {
        page.done = spell;
        if (key(before)===key(result.scene)) page.message += ' Everything is back where it started.';
        else if (spell.steps && ordinary(before,optionsFor(learned)).has(key(result.scene))) {
            page.message += ' You can do the same with one charm or two cast in turn.';
        } else if (!steps.some(s=>result.scene[s.target].taken)) page.last = spell;
    }
    return plan;
}

export const spellBench = {id:HP_EXPERIMENT,view,commit};
