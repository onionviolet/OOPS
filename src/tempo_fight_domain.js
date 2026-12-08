import {createDisplayGate} from './display_gate.js';
import {registerDomain} from './domain_registry.js';
import {withDisplayFactsFrame} from './facts_frame.js';
import {check} from './basics.js';
import {commitSimulationCommand, previewSimulationCommand} from './simulation.js';
import {pursuitView} from './pursuit.js';
import {ROAD_RIVAL, RIVAL_PURSUIT} from './frontier_campaign.js';
import {readNativeFighter} from './native_battle.js';
import {typeSnapshot} from './damage_types.js';
import {partyHelperReasons, initializePartyBattle} from './party_battle.js';
import {PARTY_HELPER} from './native_battle_contracts.js';
import {rivalCombatant, rivalBrief, rivalStudyQuote, recordRivalStudy} from './rival_memory.js';
import {knownTargetFacts} from './known_target_facts.js';
import {applySimulationEffects} from './simulation_effects.js';
import {harmState, setHarmState, HARM_RUNGS, restReading} from './harm_state.js';
import {harmPart} from './harm_engine.js';
import {beginTempoFight, commitTempoMove, handOverTempoFight, policyMove, tempoView, tempoShellBreak, setTempoHoldBack, TEMPO_SCHEMA, TEMPO_FACT_HELD} from './tempo_fight.js';
import {projectTempoFight} from './fight_view.js';
import {fightPauseReasons} from './fight_pause.js';
import {fightResult} from './fight_text.js';
import {TERMS, TERMS_FACT, FOE_KINDS, foeKind, termsFor, canTakeAlive, LOSING, LOSING_FACT, losingFor, losingMove} from './fight_terms.js';
import {selected_stance} from './runtime_state.js';
import {tempoOpeners, tempoOpener} from './tempo_starters.js';
import {HANDOVER_LABEL, HANDOVER_TEXT, captureTempoFocus, restoreTempoFocus, newTempoLines} from './ui/tempo_interaction.js';
import {renderApproachStrip} from './ui/approach_strip.js';

// Road-duel tempo route: the same pursuit and encounter, driven by the tempo clock (LSD307-LSD317).
// Text-first (LSD314): one line per step, a who-acts-next strip, moves with their time cost.
let ports, panel, aim = null;
// The fight's injuries reach the L9 ladder through its one door after the commit (default parts rows; a world without its own rows keeps them for when it has).
function applyHarm(plan) {
    for(const e of plan?.harmEffects || []) {
        // The player's own world picks its harm rows (a world without its own rows falls back to the default ones).
        let save = {harm: harmState(), expansion: {actors: {player: {worldId: ports?.root?.()?.actors?.player?.worldId || 'default'}}}};
        save = harmPart(save, e).save; setHarmState(save.harm);
    }
}
// FRC52, BHR16: a tired body acts slower; the player's fighter speed takes the rest need's work multiplier (needs.js stage
// times body strength). Null outside a world that keeps a rest record, so other fights are unchanged.
export const restedSpeed = (root, speed) => { const r = restReading({expansion: root, harm: harmState()}); return r ? Math.max(1, Math.round(speed * r.effect.work)) : speed; };
const carriedParts = () => Object.fromEntries(Object.entries(harmState().parts || {}).filter(([, p]) => HARM_RUNGS.includes(p.rung)).map(([id, p]) => [id, p.rung]));
export const configureTempoFight = operations => {ports = operations;};
// An opener reads the campaign context plus the life's adopted extensions (FCD6: the Moonglow meal is offered only where the day extension
// that owns its fed note is pinned). Merged here only, so command commits and other worlds' contexts are unchanged.
const openerContext = () => ({...ports.campaignContext(), structuredNative: ports.structured?.() ?? null});
// Damage types are read once from the live actors and kept on the saved profile; a fight saved without them reads as untyped physical.
const withTypes = (profile, actor) => ({...profile, types: typeSnapshot(actor)});
const node = (tag, text = '') => {const n = document.createElement(tag); n.textContent = text; return n;};
// AR17 slot: a world panel offers [data-shared-slot="encounter"]; this panel lives there while it is connected and keeps its
// own host (the location actions list) otherwise. The id is dropped while slotted so the Adventure Notebook, which files panels by id, leaves it alone.
export const ENCOUNTER_SLOT = '[data-shared-slot="encounter"]';
export const PANEL_ID = 'tempo_fight_panel';
// On screen: the browser's own check, or (where it is missing, as in the headless runner) no hidden or display:none ancestor.
const onScreen = el => {
    if(typeof el.checkVisibility === 'function') return el.checkVisibility();
    for(let n = el; n && n.nodeType === 1; n = n.parentElement) if(n.hidden || globalThis.getComputedStyle?.(n).display === 'none') return false;
    return true;
};
export function placePanel(root, slot, fallback) {
    if(slot?.isConnected && !slot.hidden && !slot.inert) {
        if(root.parentElement === slot) return 'slot';
        root.id = ''; slot.append(root); root.open = true; return 'slot';
    }
    const wasSlotted = root.id === '';
    root.id = PANEL_ID;
    // The Notebook owns connected fallback panels after filing them by id.
    // Return from a world slot once, then leave that native placement intact.
    if(fallback?.isConnected && (wasSlotted || !root.parentElement || !root.isConnected)) fallback.append(root);
    return root.parentElement ? 'fallback' : 'none';
}
// AT22: the Adventure Notebook opens its journal tab when a fight starts waiting. Remember the tab the player was on before the commit and put it back
// once the fight is gone, without touching the notebook's own auto-open (it fires only on a new waiting response, and a fight that has ended is none).
let priorTab = null;
const journalTabs = () => [...(document.getElementById('journal_show_notebook')?.parentNode?.children || [])];
// Book views keep their own in-panel tab bar (reference_kit createTabs, aria-selected); remember that tab too.
const workroomTab = () => document.querySelector('[data-workroom-tabs] [role="tab"][aria-selected="true"]');
// In a composed workspace the notebook opens as a centre view; main_content publishes which one (R13) and #center_mode_back closes it.
const centerTask = () => document.getElementById('main_content')?.dataset.centerTask || null;
export function restoreCenterView(was, now, back) {
    if(now === 'workspace:notebook' && was !== now && back?.isConnected) {back.click(); return true;}
    return false;
}
const rememberTab = () => {priorTab = {journal: journalTabs().find(b => b.classList.contains('active_selection_button') && b.id !== 'journal_show_notebook') || null, workroom: workroomTab(), center: centerTask()};};
export function restoreWorkroomTab(was) {
    if(was?.isConnected && was.getAttribute('aria-selected') !== 'true') {was.click(); return true;}
    return false;
}
export function restoreJournalTab(was, notebook) {
    if(was?.isConnected && notebook?.classList.contains('active_selection_button')) {was.click(); return true;}
    return false;
}
function restoreTab() {const was = priorTab; priorTab = null; restoreJournalTab(was.journal, document.getElementById('journal_show_notebook')); restoreWorkroomTab(was.workroom); restoreCenterView(was.center, centerTask(), document.getElementById('center_mode_back'));}
const open = () => ports.root().simulation?.sessions.player?.nativeBattle?.schema === TEMPO_SCHEMA ? ports.root().simulation.sessions.player.nativeBattle : null;

// What each opposing fighter saw of the player (world-neutral). A knowledge entry must belong to a persistent actor, so unnamed fighters are skipped.
// Written once per fight through the knowledge effect (cause = the fight's session id, so a second apply keeps the first record). The wording is the observer's: what he believes happened.
import {SIGHT_KEY, LOOK_KEY, lookOf} from './observed_look.js';
export const FIGHT_SIGHT_KEY = SIGHT_KEY;
const SIGHT = {won: 'fought you and lost', lost: 'fought you and won', withdrawn: 'fought you, and you backed away', yielded: 'fought you, and you gave way'};
export function recordFightSight(plan, registry, before) {
    const sessionId = before?.sessionId, b = before?.battle, result = plan?.state?.actors?.player?.facts?.['tempo.lastResult'];
    if(!sessionId || !b || !SIGHT[result] || plan.state.simulation.sessions.player?.nativeBattle) return [];
    const cause = `tempo-sight:${sessionId}`, written = [];
    for(const [id, f] of Object.entries(b.fighters)) {
        if(f.side !== 'b' || !plan.state.simulation.people[id] || !plan.state.actors[id]) continue;
        if(plan.state.simulation.knowledge[id]?.[FIGHT_SIGHT_KEY]?.cause === cause) continue;
        // He also notes what you wore (the worn slots only), so a later reader can tell whether the person in front of it still looks like that one.
        applySimulationEffects(plan, [{type: 'knowledge', actor: id, key: FIGHT_SIGHT_KEY, stage: 'seen', value: SIGHT[result]},
            {type: 'knowledge', actor: id, key: LOOK_KEY, stage: 'seen', value: lookOf(plan.equipment?.player, plan.state.simulation.equipment?.player)}], {actorId: 'player'}, registry, cause);
        written.push(id);
    }
    return written;
}
const openFight = () => {const s = ports.root().simulation?.sessions.player; return s?.nativeBattle?.schema === TEMPO_SCHEMA ? {sessionId: s.id, battle: structuredClone(s.nativeBattle)} : null;};
function startQuote() {
    try {
        const state = ports.root(), context = {...ports.campaignContext(), targetId: ROAD_RIVAL};
        if(!state.simulation || state.simulation.sessions.player) return {visible: false};
        const view = previewSimulationCommand(state, ports.registry, 'rival.confront', context);
        const rival = state.simulation.people[ROAD_RIVAL];
        const hurt = context.vitals?.player?.health <= 1 || rival?.vitals.health <= 1;
        return {visible: !!view?.visible, eligible: !!view?.eligible && !hurt && ports.writable() && !context.busy,
            reason: hurt ? 'Both fighters need recovery before another contest.' : context.busy ? 'Finish your current activity first.' : (view?.reasons || []).join(' ')};
    } catch(error) {return {visible: false};}
}
// Lio can stand beside the player when the existing party terms hold (consent, kit, body, fee). Goals are defaults from who he is: a hired,
// trained porter who values staying whole, keeps faith with a friend, and wants little glory (LSD324). Bond reads the relationship axes.
function lioQuote() {
    try {
        const state = ports.root(), reasons = partyHelperReasons(state, ports.campaignContext());
        return {offered: !!state.actors?.[PARTY_HELPER]?.facts['party.willing'] && !!state.simulation?.people?.[PARTY_HELPER], reasons};
    } catch(error) {return {offered: false, reasons: []};}
}
function lioAlly(state) {
    const axes = {...state.simulation.relationships?.player?.[PARTY_HELPER]?.axes, ...state.simulation.relationships?.[PARTY_HELPER]?.player?.axes};
    const bond = Math.min(1, Math.max(0, .4 + Object.values(axes).reduce((a, v) => a + v, 0) / 10));
    return {goals: {survive: .5, protect: .55, aim: .2, pay: .4}, bond, discipline: .4, protectId: 'player', order: null};
}
function start(request = {}) {
    const state = ports.root(), context = {...ports.campaignContext(), targetId: ROAD_RIVAL}, quote = startQuote();
    if(!quote.eligible) throw Error(quote.reason || 'The contest is not available.');
    const requestId = pursuitView(state, RIVAL_PURSUIT)?.requestId;
    const withLio = !!request.withLio;
    const adopt = withLio ? initializePartyBattle(state, ports.registry, {requestId}, context) : commitSimulationCommand(state, ports.registry, {id: 'rival.confront', requestId}, context);
    const rival = adopt.state.simulation.people[ROAD_RIVAL], me = withTypes(readNativeFighter(ports.actor()), ports.actor()), v = context.vitals.player;
    // H7: her memory of past contests sets her goals and wits; her real margin applies whether or not you have appraised it.
    const mem = rivalCombatant(rival.body, adopt.state.actors.player.facts), body = mem.body;
    // Same derivation as the road duel's rival (native_battle_host): an Enemy built from the saved body and vitals.
    const foe = new ports.enemy({id: ROAD_RIVAL, name: 'Mara', description: 'A rival association scout', add_to_bestiary: false, tags: ['living', 'person'],
        stats: {...body, health: rival.vitals.max_health, max_stamina: rival.vitals.max_stamina}});
    foe.init(); Object.assign(foe.getFullStats(), rival.vitals);
    const rivalProfile = withTypes(readNativeFighter(foe), foe);
    let lio = [];
    if(withLio) {
        const person = adopt.state.simulation.people[PARTY_HELPER];
        const friend = new ports.enemy({id: PARTY_HELPER, name: 'Lio', description: 'A consenting braced porter', add_to_bestiary: false, tags: ['living', 'person'],
            stats: {...person.body, health: person.vitals.max_health, max_stamina: person.vitals.max_stamina}});
        friend.init(); Object.assign(friend.getFullStats(), person.vitals);
        lio = [{id: PARTY_HELPER, name: 'Lio', side: 'a', speed: 100, hp: person.vitals.health, maxHp: person.vitals.max_health, stamina: person.vitals.stamina, maxStamina: person.vitals.max_stamina,
            profile: withTypes(readNativeFighter(friend), friend), perception: person.body.intuition ?? 5, stealth: person.body.agility ?? 5, moves: ['guard', 'tend', 'jab', 'withdraw'], ally: lioAlly(adopt.state)}];
    }
    const plan = beginTempoFight(adopt.state, ports.registry, context, {adopt, id: 'road-rival', title: "Mara's road contest", floor: 1, fighters: [...lio,
        {id: 'player', name: 'You', side: 'a', speed: 100, parts: carriedParts(), hp: v.health, maxHp: v.max_health, stamina: v.stamina, maxStamina: v.max_stamina, profile: me, perception: me.stats.intuition ?? 5, stealth: me.stats.agility ?? 5},
        {id: ROAD_RIVAL, name: 'Mara', side: 'b', speed: Math.round(100 * (body.attack_speed ?? 1) / .8), hp: rival.vitals.health, maxHp: rival.vitals.max_health, stamina: rival.vitals.stamina, maxStamina: rival.vitals.max_stamina,
            profile: rivalProfile, perception: body.intuition + mem.perceptionBonus, stealth: body.agility, goals: mem.goals}]});
    rememberTab(); ports.commit(plan); applyHarm(plan);
}
// Openers other worlds register (tempo_starters.js): each quotes itself and supplies its fight spec; this host supplies the native actor.
function openerQuotes() {
    const state = ports.root(), context = openerContext();
    if(!state.simulation || state.simulation.sessions.player) return [];
    return tempoOpeners().flatMap(o => {
        try {const q = o.quote(state, context); return q?.visible ? [{id: o.id, label: o.label, text: o.text || '', eligible: !!q.eligible && ports.writable() && !context.busy, reason: q.reason || (context.busy ? 'Finish your current activity first.' : ''), ...(o.meets ? {meets: {...o.meets}, strip: strip(state.actors?.player?.facts || {}, o.meets, [o.meets.kind], {means: {}})} : {})}] : [];}
        catch(error) {return [];}
    });
}
function enemyProfile(body, name, id) {
    const foe = new ports.enemy({id, name, description: name, add_to_bestiary: false, tags: ['living', 'person'], stats: {...body}});
    foe.init(); return withTypes(readNativeFighter(foe), foe);
}
function begin(request = {}) {
    const opener = tempoOpener(request.openerId), quote = openerQuotes().find(q => q.id === request.openerId);
    if(!opener || !quote?.eligible) throw Error(quote?.reason || 'That fight is not available.');
    const state = ports.root(), context = openerContext();
    const me = withTypes(readNativeFighter(ports.actor()), ports.actor());
    const spec = opener.spec(state, context, {me, vitals: context.vitals.player, parts: carriedParts(), enemyProfile});
    const facts = state.actors?.player?.facts || {}, stakes = spec.stakes ? {preset: spec.stakes.preset, lethal: spec.stakes.lethal ?? null} : {};
    for(const f of spec.fighters || []) if(f.id === 'player') {
        f.speed = restedSpeed(state, f.speed);
        // How you fight (PS35): the stance the player picked; Pulled Blows holds every blow back, and its skill makes a slip rarer.
        const stance = selected_stance?.id || 'normal';
        f.stance = stance;
        if(stance === 'pulled') { f.holdBack = true; f.holdSkill = pulledSkill(); }
    }
    // Your terms for each kind of foe in this fight (PS36), from the player's setting or the world's default.
    const player = (spec.fighters || []).find(f => f.id === 'player');
    spec.terms = Object.fromEntries([...new Set((spec.fighters || []).filter(f => f.side === 'b').map(foeKind))].map(k => [k, termsFor(facts, stakes, k, {player}).terms]));
    const plan = beginTempoFight(state, ports.registry, context, spec);
    opener.promote?.(plan, ports.registry); // AT17 prototype: recurring opponents become persistent before the commit, so the sight writer finds them
    rememberTab(); ports.commit(plan); applyHarm(plan);
}
// Study her stance: watch Mara for the dial's minutes; the clock advances once and the observation lands in the player's knowledge store.
const studyQuote = () => { try { return rivalStudyQuote(ports.root(), ports.campaignContext().facts?.location); } catch(error) { return {eligible: false, reason: '', minutes: 0}; } };
function study() {
    check(ports?.writable() && ports.plan, 'The game cannot take that right now.');
    const root = ports.root(), quote = rivalStudyQuote(root, ports.campaignContext().facts?.location);
    check(quote.eligible, quote.reason);
    const plan = ports.plan(quote.minutes);
    check(plan.state.clock - root.clock === quote.minutes, 'Finish the current local decision first.');
    recordRivalStudy(plan.state); ports.commit(plan);
    return 'You have taken her measure.';
}
// What this session has seen of the open fight, for the pause rule and the result (CBD56, CBD78). Kept in memory:
// nothing is added to the save, so a fight restored after a reload is measured from when it was first seen again.
const RUN_CAP = 12, RUN_FLOOR = 0.5; // dials: turns one click may take, and the health share under which it hands back
const OUTCOME = {won: 'stood', lost: 'knocked_out', withdrawn: 'withdrew', yielded: 'yielded'};
const MEANS = {health: 'Health', stamina: 'Stamina'};
let watch = null, account = null;
const ACCOUNT_FACT = 'tempo.lastAccount';
function keptAccount(facts) {
    if(account) return account;
    try { const kept = JSON.parse(facts[ACCOUNT_FACT] || 'null'); return kept && typeof kept.head === 'string' && Array.isArray(kept.items) ? kept : null; } catch(error) { return null; }
}
const metMeans = new Map(); // fight title -> what was brought last time this session
function watching() {
    const s = ports.root().simulation?.sessions.player, b = open();
    if(!b) return null;
    if(watch?.sessionId !== s.id) {
        const me = b.fighters.player;
        watch = {sessionId: s.id, title: b.title || 'Fight', health: me.hp, stamina: me.stamina, hurt: Object.keys(me.parts || {}).length, asked: 0, moved: false, lastPick: null,
            foes: Object.values(b.fighters).filter(f => f.side === 'b' && typeof f.name === 'string').map(f => f.name)};
        account = null;
    }
    return watch;
}
// Why the fight wants the player now, from the shared view. A foe counts as known once anything has been learned of it.
function askNow() {
    const b = open(), w = watching();
    if(!b || !w) return [];
    try {
        const v = projectTempoFight(b, {stance: 'steady'});
        if(!v.yourTurn) return [];
        const met = metFoes(ports.root().actors?.player?.facts || {}); // names fought to an end before, kept with the life
        const knownFoes = Object.entries(b.fighters).filter(([, f]) => f.side === 'b' && (Object.keys(f.learned || {}).length > 0 || met.includes(f.name))).map(([id]) => id);
        return fightPauseReasons(v, {knownFoes, ...(metMeans.has(w.title) && {means: metMeans.get(w.title)}), ...(w.lastPick && {lastPick: w.lastPick})}, {first: !w.moved});
    } catch(error) { return []; }
}
// Pulled Blows' skill as a share of its cap, read through the native actor (no main.js import).
function pulledSkill() { try { const a = ports.actor(); const lv = a.getTotalSkillLevel?.('Pulled blows') || 0; return Math.min(1, lv / 30); } catch(error) { return 0; } }
// Your terms (PS36) and your losing terms (PS42): plain facts kept with the life, one per kind of foe. Set before a fight (the opener's
// strip) or during it (the card's strip); a live fight takes the change at once.
function planNow() { const ctx = ports.campaignContext(); return {state: structuredClone(ports.root()), external: structuredClone(ctx.external), gameplay: structuredClone(ctx.gameplay), vitals: structuredClone(ctx.vitals), acquisitions: [], unlocks: []}; }
function setTerms(request = {}) {
    check(ports?.writable(), 'The game cannot take that right now.');
    check(FOE_KINDS.includes(request.kind), 'Choose which kind of foe.');
    check(TERMS.includes(request.value), 'Choose Finish, Spare, Take alive or Ask me.');
    const plan = planNow(), b = plan.state.simulation?.sessions?.player?.nativeBattle;
    if(request.value === 'take_alive') check(canTakeAlive(b?.fighters?.player || {means: {}}) || !b, 'Nothing to bind them with.');
    plan.state.actors.player.facts[TERMS_FACT(request.kind)] = request.value; plan.state.sequence++;
    if(b?.schema === TEMPO_SCHEMA && b.terms) b.terms[request.kind] = request.value;
    ports.commit(plan);
    return {finish: 'A body that goes down is killed, as you mean it.', spare: 'A body that goes down is left alive.', take_alive: 'A body that goes down is bound and kept.', ask: 'The fight will stop and ask you.'}[request.value];
}
function setLosing(request = {}) {
    check(ports?.writable(), 'The game cannot take that right now.');
    check(LOSING.includes(request.value), 'Choose fight on, yield or break off.');
    const plan = planNow(); plan.state.actors.player.facts[LOSING_FACT] = request.value; plan.state.sequence++; ports.commit(plan);
    return request.value === 'fight_on' ? 'You will fight on, whatever happens.' : request.value === 'yield' ? 'At about a third of your health you will yield.' : 'At about a third of your health you will break off.';
}
// What the strip shows for a fight or an opener: your stance, your terms for each kind in it, the reason, and your losing terms.
function strip(facts, stakes, kinds, player) {
    return {stance: selected_stance ? {id: selected_stance.id, name: selected_stance.name} : {id: 'normal', name: 'Normal Stance'},
        terms: kinds.map(kind => ({kind, ...termsFor(facts, stakes, kind, {player}), takeAlive: canTakeAlive(player)})), losing: losingFor(facts)};
}
const MET_FACT = 'tempo.metFoes', MET_CAP = 200; // dial: how many names are remembered, newest kept
function metFoes(facts) { try { const list = JSON.parse(facts[MET_FACT] || '[]'); return Array.isArray(list) ? list.filter(n => typeof n === 'string') : []; } catch(error) { return []; } }
function closeAccount(plan, w) {
    const result = plan.state.actors.player.facts['tempo.lastResult'], v = plan.vitals?.player ?? ports.campaignContext().vitals?.player ?? {};
    const round = n => Math.round(n * 10) / 10;
    const them = (plan.fightEnd || []).filter(f => typeof f.name === 'string' && f.name); // the other side, by the names the fight used
    account = fightResult({place: w.title, outcomes: {player: plan.playerEnd ?? OUTCOME[result] ?? null, ...Object.fromEntries(them.map((f, i) => [`foe${i}`, f.end]))}, rows: [], asked: w.asked, turning: [],
        means: [{id: 'health', before: round(w.health), after: round(v.health ?? w.health)}, {id: 'stamina', before: round(w.stamina), after: round(v.stamina ?? w.stamina)}]},
    {seat: 'player', life: 'health', names: Object.fromEntries(them.map((f, i) => [`foe${i}`, f.name])), moves: {}, means: MEANS, parts: {}});
    // Settled by the player's terms (PS36): the result says so, "as you meant to".
    if(them.some(f => f.byTerms)) account = {...account, items: account.items.map(([k, t]) => k === 'Them' ? [k, `${t.replace(/\.$/, '')}, as you meant to.`] : [k, t])};
    // What you carry away (PS26): a world's after-hook names it in player words.
    if(plan.fightLines?.length) account = {...account, lines: plan.fightLines};
    if(plan.fightCarry?.length) account = {...account, items: [...account.items, ['Carried', plan.fightCarry.join(' ')]]};
    // What the side that downed you took (PS45, their terms).
    if(plan.fightTaken) account = {...account, items: [...account.items, ['Taken', plan.fightTaken]]};
    if (plan.fightAftermath) {
        const aftermath = plan.fightAftermath;
        const items = [...account.items];
        if (aftermath.essence) items.push(['Essence', `${aftermath.essence} parts spent.`]);
        if (aftermath.petals) items.push(['Feed', `${aftermath.petals} Moon Orchid petals spent.`]);
        if (aftermath.injured) items.push(['Next watch', 'The wound keeps you off patrol until you bind it and rest.']);
        account = {...account, items, aftermath};
    }
    metMeans.set(w.title, {health: w.health, stamina: w.stamina});
    // Kept with the life as plain text beside tempo.lastResult, so the last result is still there after a reload.
    plan.state.actors.player.facts[MET_FACT] = JSON.stringify([...new Set([...metFoes(plan.state.actors.player.facts), ...w.foes])].slice(-MET_CAP));
    plan.state.actors.player.facts[ACCOUNT_FACT] = JSON.stringify({head: account.head, items: account.items, ...(account.aftermath ? {aftermath: account.aftermath} : {})});
    watch = null;
}
function move(request) {
    const state = ports.root(), ctx = ports.campaignContext(), before = openFight(), w = watching();
    if(w && !request.auto) w.asked += 1;
    const plan = request.handOver ? handOverTempoFight(state, ports.registry, ctx) : commitTempoMove(state, ports.registry, ctx,
        {moveId: request.moveId, targetId: request.targetId, allyId: request.allyId, orderId: request.orderId, ...(request.auto && request.why ? {why: request.why} : {}), aim: request.aim !== undefined ? request.aim : ['jab', 'swing'].includes(request.moveId) ? aim : null}, state.sequence);
    recordFightSight(plan, ports.registry, before);
    // The result is written before the commit: the commit redraws the card, and the card reads it (found by play, 2026-11-14).
    if(w) {
        w.moved = true;
        if(!request.handOver && !request.auto) w.lastPick = request.moveId; // the player's own pick: a policy alternating fire and reload is not news
        if(plan.state.simulation?.sessions.player?.nativeBattle?.schema !== TEMPO_SCHEMA) closeAccount(plan, w);
    }
    ports.commit(plan); applyHarm(plan);
}
// Fight on by the steady policy, attacks included, until something needs the player (CBD38, CBD56). One click, at most RUN_CAP turns.
// It returns why it stopped. The first turn is taken without asking again, since the player has just seen the card and chosen this.
function run() {
    let turns = 0, why = '';
    for(; turns < RUN_CAP; turns++) {
        const b = open(), w = watching();
        if(!b) break;
        if(!tempoView(b).yourTurn) { why = 'It is not your turn.'; break; }
        const me = b.fighters.player;
        // A body waits on you only when your terms ask, it is a person, or the stakes shifted (the engine settles the rest as you meant to).
        const down = Object.entries(b.fate || {}).filter(([, by]) => by === 'player').map(([id]) => id);
        if(down.length) { why = b.fighters[down[0]].yielding ? `${b.fighters[down[0]].name} yields. Accept or finish?` : `${b.fighters[down[0]].name} is down. Finish or spare?`; break; }
        // Your losing terms (PS42): at about a third of your health, yield or break off instead of the next blow.
        const losing = losingMove({losing: losingFor(ports.root().actors?.player?.facts), hp: me.hp, maxHp: me.maxHp ?? w.health});
        if(losing && me.moves.includes(losing)) { move({moveId: losing, auto: true}); turns++; why = losing === 'yield' ? 'You yield, as you meant to.' : 'You break off, as you meant to.'; break; }
        if(turns > 0) {
            const reasons = askNow();
            if(reasons.length) { why = reasons[0].text; if(reasons[0].kind === 'pick gone') w.lastPick = null; break; }
            if(Object.keys(me.parts || {}).length > w.hurt) { why = 'You have taken a new injury.'; w.hurt = Object.keys(me.parts).length; break; }
            if(me.hp < (me.maxHp ?? w.health) * RUN_FLOOR) { why = 'Your health is under half.'; break; }
        }
        const pick = policyMove(b, 'player', 'steady');
        move({moveId: pick.moveId, targetId: pick.targetId, why: pick.why, auto: true});
        // The breaking turn has settled. Stop before the policy picks another player move.
        const broken = tempoShellBreak(b, open());
        if (broken) {
            turns++;
            why = `Fight on paused. ${broken.name} shed its shell. ${broken.faster ? 'Its exposed core moves faster. ' : ''}Choose your next move.`;
            break;
        }
    }
    check(turns > 0, why || 'Nothing to fight on with.');
    const turnsText = `${turns} turn${turns === 1 ? '' : 's'} taken.`;
    if(!open()) return `${turnsText} ${/as you meant to/.test(why) ? `${why} ` : ''}The fight is over.`;
    return `${turnsText} ${why || 'That is as far as one go-ahead runs.'}`;
}
// A view only quotes the committed state. Its four quotes share one context build.
function view() {
    if(!ports) return {visible: false};
    return withDisplayFactsFrame(ports.root(), readView);
}
function readView() {
    const b = open();
    if(b) { watching(); return {visible: true, fight: {...tempoView(b), aim, ask: askNow().map(r => r.text), strip: strip(ports.root().actors.player.facts, b.stakes || {}, Object.keys(b.terms || {}), b.fighters.player)}, held: b.held}; }
    const quote = startQuote(), facts = ports.root().actors.player.facts;
    const rival = {...rivalBrief(facts, knownTargetFacts(ports.root(), 'player', 'roadRival')), study: studyQuote()}, openers = openerQuotes();
    const kept = keptAccount(facts); // a last result keeps the panel findable after its opener is used up
    return {visible: !!quote.visible || rival.history.duels > 0 || openers.length > 0 || !!kept, start: quote, rival, lio: lioQuote(), openers, last: facts['tempo.lastResult'] || null, account: kept, owed: facts[TEMPO_FACT_HELD] || 0};
}
function mount() {
    const root = node('details'); root.id = 'tempo_fight_panel'; root.className = 'expedition_panel';
    const body = node('div'), notice = node('p'); notice.setAttribute('role', 'status'); notice.tabIndex = -1; const summary = node('summary', 'Road contest · tempo'); root.append(summary, notice, body);
    let signature = '', previousLog = [];
    // Off screen, the slot search and view build wait for a command, a layout change or the slow fallback (O21).
    const gate = createDisplayGate(root, {onShow: () => panel?.render()});
    const act = (fn, request) => {
        const before = view().fight?.lines || [];
        try { const feedback = fn(request); notice.textContent = typeof feedback === 'string' ? feedback : newTempoLines(before, view().fight?.lines || []).join(' '); }
        catch(error) { notice.textContent = error.message; }
        panel?.render(true);
    };
    const button = (label, id, title, disabled, handler) => {const b = node('button', label); b.type = 'button'; b.dataset.tempo = id; b.title = title || ''; b.disabled = !!disabled; b.onclick = handler; return b;};
    // Several world panels can offer a slot (Tingen, Harry's day, the Beginning panel); the one on screen wins, then any open one.
    const place = () => { const open = [...document.querySelectorAll(ENCOUNTER_SLOT)].filter(slot => !slot.hidden && !slot.inert && !slot.closest('.workspace-collapsed')); // a collapsed module's body is not on screen (village_wave2)
        // Home is where the Notebook files this panel by id; leaving a slot goes straight there, so a world panel that drops off
        // screen does not leave the fight panel under Here until the Notebook's next draw (village_wave2).
        return placePanel(root, open.find(onScreen), document.querySelector(`[data-notebook-panel="${PANEL_ID}"]`) || document.getElementById('location_actions_div')); }; // only a slot on screen; otherwise the panel goes home, where the Notebook files it
    const render = force => {
        if(!gate.due(ports?.root()?.sequence, force === true)) return;
        place();
        if(!root.isConnected) return;
        const v = view();
        if(priorTab && !v.fight) restoreTab();
        const sig = JSON.stringify(v) + !!document.getElementById('fight_situation');
        if(!force && sig === signature) { if(!v.visible && document.activeElement !== notice) root.hidden = true; return; }
        signature = sig;
        const previousFocus = captureTempoFocus(body, ['tempo']) || (document.activeElement === notice ? {} : null);
        const added = newTempoLines(previousLog, v.fight?.lines || []); previousLog = [...(v.fight?.lines || [])];
        body.replaceChildren(); root.hidden = !v.visible && !previousFocus;
        summary.textContent = v.fight ? (v.fight.title === "Mara's road contest" ? 'Road contest · tempo' : `${v.fight.title} · tempo`) : v.start?.visible || v.rival?.history.duels ? 'Road contest · tempo' : 'A fight · tempo';
        if(!v.visible) {
            if(previousFocus) { notice.textContent = v.last ? `Fight ended: ${v.last}.` : 'Fight controls are no longer available.'; notice.focus({preventScroll: true}); }
            return;
        }
        if(v.fight && document.getElementById('fight_situation')) {
            // One fight surface (COMBAT.md round 3, R3-O1): the open contest is shown and played in the Fight card, so this panel steps aside
            // while it is open (PS289 follow-up: it repeated the card's status under it, and the card is not "below" in every layout).
            root.hidden = !previousFocus;
        } else if(v.fight) {
            const f = v.fight;
            body.append(node('p', 'The fight waits for you. The world clock holds until it ends; time away is kept and applied afterwards.'));
            const log = node('ol'); log.dataset.tempoLog = ''; for(const line of f.lines) log.append(node('li', line)); body.append(log);
            const strip = node('p', 'Who acts next: ' + f.next.join(' → ')); strip.dataset.tempoNext = ''; body.append(strip);
            body.append(node('p', 'Opponents: ' + f.foes.map(x => `${x.name} (${x.hurt}${x.injuries.length ? '; ' + x.injuries.map(i => `${i.label.toLowerCase()} ${i.rung}`).join(', ') : ''})`).join(', ')));
            if(f.hurt.length) {const h = node('p', 'Your injuries: ' + f.hurt.map(x => `${x.label.toLowerCase()} ${x.rung}${x.shift.length ? ' (' + x.shift.map(m => `${m.axis} ${Math.round(m.delta * 100)}%`).join(', ') + ')' : ''}`).join(', ') + '. They change your next actions.'); h.dataset.tempoHurt = ''; body.append(h);}
            if(f.allies.length) body.append(node('p', 'Beside you: ' + f.allies.map(x => `${x.name} (${x.hurt}${x.order ? `, told: ${x.order}` : ''})`).join(', ')));
            if(f.yourTurn) {
                if(f.aims.length) {
                    const row = node('p', 'Aim: '); row.dataset.tempoAims = '';
                    for(const a of [{id: null, label: 'Anywhere', text: 'No particular mark: the blow lands where it lands.'}, ...f.aims]) {
                        const b = button(a.label, `aim:${a.id ?? 'any'}`, `${a.text}${a.id ? ' Costs a little time; a small mark is easier to avoid.' : ''}`, false, () => {aim = a.id; panel?.render(true);});
                        b.setAttribute('aria-pressed', String(aim === a.id)); row.append(b);
                    }
                    body.append(row);
                }
                for(const m of f.moves) {
                    const row = node('div'), description = [m.text, m.recovery, m.why].filter(Boolean).join(' ');
                    row.append(button(`${m.label} · ${m.cost} time${m.odds ? ' · ' + m.odds : ''}`, m.id, description, !m.usable || !ports.writable(), () => act(move, {moveId: m.id, aim: m.id === 'jab' || m.id === 'swing' ? aim : null})), node('small', ' ' + description));
                    body.append(row);
                }
                for(const o of f.orders) body.append(button(`${o.label} · ${o.cost} time · ${o.odds}`, `order:${o.orderId}:${o.allyId}`, `${o.text} Whether it is heard is not certain.`, !ports.writable(), () => act(move, {moveId: 'order', allyId: o.allyId, orderId: o.orderId})));
                const handover = node('div'); handover.append(button(HANDOVER_LABEL, 'handover', HANDOVER_TEXT, !ports.writable(), () => act(move, {handOver: true})), node('small', ' ' + HANDOVER_TEXT)); body.append(handover);
            }
        } else if(!v.start.visible && !v.rival.history.duels) {
            for(const o of v.openers) {
                const row = node('div'); row.append(button(o.label, `open:${o.id}`, o.reason || o.text, !o.eligible, () => act(begin, {openerId: o.id})), node('small', ' ' + (o.reason || o.text))); body.append(row);
                // Choose before (PS36, Weibao 2026-11-14): the approach is set on the opener, with the world's default and its reason.
                if(o.strip) renderApproachStrip(row, {strip: o.strip, stakes: o.meets, disabled: !ports.writable(), on: {terms: (kind, value) => act(setTerms, {kind, value}), losing: value => act(setLosing, {value})}});
            }
            if(v.last) body.append(node('p', `Last fight: ${v.last}.`));
            if(v.account) { const list = node('ul'); list.dataset.tempoAccount = ''; list.append(node('li', v.account.head), ...v.account.items.map(([k, t]) => node('li', `${k}: ${t}`))); body.append(list); }
        } else {
            body.append(node('p', 'Settle the road challenge move by move. Quick moves cost little time and light harm; heavy ones leave you open longer. Who notices first sets the opening.'));
            if(v.start.visible || v.rival.history.duels) {const r = node('p', `${v.rival.memory} ${v.rival.appraisal}`); r.dataset.rivalBrief = v.rival.appraised ? 'appraised' : 'unread'; body.append(r);}
            if(!v.rival.study.done && v.rival.study.minutes) body.append(button(`Study her stance · ${v.rival.study.minutes} min`, 'study', v.rival.study.eligible ? 'Watch how she moves. It takes time; nothing is rolled.' : v.rival.study.reason, !v.rival.study.eligible || !ports.writable(), () => act(study)));
            if(v.last) body.append(node('p', `Last tempo contest: ${v.last}.${v.owed ? ` ${v.owed} minutes of held time are still owed to the world.` : ''}`));
            if(v.start.visible) body.append(button('Accept the road duel as a tempo contest', 'start', v.start.reason, !v.start.eligible, () => act(start)));
            if(v.start.visible && v.lio.offered) body.append(button('Accept it with Lio beside you', 'start_lio', v.lio.reasons.join(' ') || 'Lio fights by his own goals and hears orders by chance. The fee and terms are the party contest\'s.', !v.start.eligible || v.lio.reasons.length > 0, () => act(start, {withLio: true})));
        }
        if(previousFocus) {
            if (!notice.textContent && v.fight) notice.textContent = added.join(' ') || 'The fight continues.';
            if (!notice.textContent && !v.fight) notice.textContent = v.last ? `Fight ended: ${v.last}.` : 'Fight controls are no longer available.';
            restoreTempoFocus(body, previousFocus, notice);
        }
    };
    render(true);
    // A restored fight raises no publication while it waits, so the panel re-reads on a slow beat (cheap: it redraws only when its view changes).
    setInterval(() => {if(!document.hidden) render();}, 1000);
    return {render};
}
function setAim(request = {}) {
    check(ports?.writable(), 'The game cannot take an aim right now.');
    const fight = open(), projected = fight && tempoView(fight);
    check(projected?.yourTurn, 'It is not your turn.');
    check(request.aim === null || projected.aims.some(a => a.id === request.aim), 'That aim is unavailable.');
    aim = request.aim;
    panel?.render(true);
}
// Hold back (CBC32): the player's restraint is part of the saved fight and costs no time, so it commits the open fight as it stands.
function holdBack(request = {}) {
    check(ports?.writable(), 'The game cannot take that right now.');
    const state = ports.root(), s = state.simulation?.sessions.player;
    check(s?.nativeBattle?.schema === TEMPO_SCHEMA, 'No fight is open.');
    const plan = {state: structuredClone(state), external: structuredClone(ports.campaignContext().external), gameplay: structuredClone(ports.campaignContext().gameplay), vitals: structuredClone(ports.campaignContext().vitals), acquisitions: [], unlocks: []};
    setTempoHoldBack(plan.state.simulation.sessions.player.nativeBattle, !!request.on);
    plan.state.sequence++;
    ports.commit(plan);
    return request.on ? 'You hold back: a blow that would drop them knocks them out instead.' : 'You stop holding back.';
}
// The original loop's read (PS38): your terms for a foe's kind in that world's frame, and how likely a pulled blow slips. Reads only.
function originalTerms(request = {}) {
    const facts = ports?.root?.()?.actors?.player?.facts || {}, kind = foeKind({tags: request.tags});
    const t = termsFor(facts, {frame: request.frame || 'original'}, kind);
    return {kind, terms: t.terms === 'ask' || t.terms === 'take_alive' ? 'finish' : t.terms, set: t.set, slip: .05 * (1 - .7 * pulledSkill())};
}
const commands = {stripFor: request => strip(ports.root().actors?.player?.facts || {}, {frame: request?.frame || 'original'}, (request?.kinds || []).filter(k => FOE_KINDS.includes(k)), {means: {}}),
    termsFor: originalTerms, terms: request => { const said = setTerms(request); panel?.render(true); return said; }, losing: request => { const said = setLosing(request); panel?.render(true); return said; }, hold: request => { const said = holdBack(request); panel?.render(true); return said; }, run: () => { check(ports?.writable(), 'The game cannot take a move right now.'); const said = run(); panel?.render(true); return said; }, aim: setAim, study: () => {study(); panel?.render(true);}, begin: request => {check(ports?.writable(), 'The game cannot start a fight right now.'); begin(request); panel?.render(true);}, move: request => {
    check(ports?.writable(), 'The game cannot take a move right now.');
    move(request); panel?.render(true);
}};
registerDomain({id: 'tempo_fight', initialState: () => null, projection: view, refresh: () => panel?.render(), commands, panels: [() => panel = mount()]});
