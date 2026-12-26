// First-hour guidance (proposal, docs/representations/FIRST_HOUR.md). One derived line saying what
// to do next and where to click. It reads quest progress and never stores anything, so saves,
// saved layouts and the opening quest are untouched. Rows are data: a later opening adds rows.
// `state.tasks` is the opening quest's per-task finished flags; the rest are plain facts read from the
// elder's own conversation lines, so the line never asks for a report the elder cannot take.
import {sayReason} from './locked_control.js';
import {openingStep} from './opening_steps.js';
import {WORK_PAUSES} from './neighbors_content.js';
import {FARM_ORDER} from './quest_delivery.js';
import {moneyText} from './reveal_chain.js';
import {groupsWord} from './fight_forecast.js';
import {firstMake, FIRST_LOGS} from './first_make.js';
import {CRAFT_TIME} from './craft_time.js';
import {formatDuration} from './number_format.js';
export const FIRST_HOUR_QUEST = 'Lost memory';

// The Village board has Talk on the row. Other layouts use the inspection
// card, as does a player who already opened that card themselves.
const elder = {
    where: 'focus', place: 'Around you', person: 'villageElder',
    open: '[data-inspect-nearby="villageElder"]', focus: '[data-focus-action="talk:villageElder"]'
};

// First row whose `when` is true wins. `where` names a workspace module for the Show me button and
// `place` its player name. `open` is a free inspection Show me performs (the elder's card) and `focus`
// the control it lands on, so the guide points at the shortest visible route (PX28, UR140).
// The inventory may be on a tab that hides the item the step names.
const ALL_ITEMS = '.inventory-tabs [data-category="all"]';
// Below a quarter the fight screen starts saying so too; at 0 you hit half as hard.
const TIRED = 0.25;
const withdraw = s => `Withdraw at half health${s.maxStamina > 0 ? `, or when stamina falls to ${Math.ceil(s.maxStamina * TIRED)}` : ''}, and rest.`;
const KEPT = 'What you cleared stays cleared.';
// The counts are averages, and a bad streak ends a visit in half as many.
const leave = warning => `${/ about /.test(warning.line) ? 'Luck can make it sooner, so withdraw' : 'Withdraw'} at half health`;
const each = w => `${w.name} ${groupsWord(w.groups)}${w.health > 0 ? ` and ${groupsWord(w.health)}` : ''}`;
// Hesk calls the hammer slow and the numbers put it first. Both are true: every swing costs the same stamina, so the
// weapon that lasts longest is the one that needs the fewest swings. Said only where the weapons bear it out.
function weaponWords(weapons) {
    const [best, ...rest] = [...weapons].sort((a, b) => b.groups - a.groups), n = groupsWord(best.groups);
    const slow = rest.length && best.speed > 0 && rest.every(w => best.groups > w.groups && best.speed <= w.speed);
    const lasts = `about ${n} rat${n === 1 ? '' : 's'} before you're out of stamina${best.health > 0 ? `, and about ${groupsWord(best.health)} before half your health may go` : ''}`;
    return `The ${best.name} ${slow ? 'is slow to swing but kills in the fewest swings' : 'lasts longest'}: ${lasts}.${rest.length ? ` The others: ${rest.map(each).join(', ')}.` : ''}`;
}
const SAW = formatDuration(CRAFT_TIME.prepare), SHAPE = formatDuration(CRAFT_TIME.shape);
const making = s => s.fieldCleared && !s.fieldReported || s.cave && s.cave.name === s.location ? '' : firstMake(s.first);
const logCount = s => `${s.first?.logs ?? 0} of ${FIRST_LOGS} logs`;
const woodWords = s => s.wood ? `A try takes about ${s.wood.minutes} min, and about ${s.wood.chance}% of them give a log. ` : '';
export const FIRST_HOUR_STEPS = [
    {id: 'ask-elder', when: s => !s.tasks[0], ...elder,
        line: 'Talk to Old Hesk, the village elder.',
        how: 'Under People, choose Talk beside Old Hesk.'},
    {id: 'ask-to-leave', when: s => !s.tasks[1], ...elder,
        line: 'Talk to Old Hesk again.',
        how: 'Under People, choose Talk beside Old Hesk, then say you want to leave.'},
    // In the field already: say how far along it is and that leaving loses nothing.
    {id: 'in-field', when: s => !s.tasks[2] && !s.fieldCleared && s.location === 'Infested field' && !!s.field, here: true,
        line: s => `Infested field: ${s.field.cleared} of ${s.field.total} cleared.`,
        how: KEPT, more: withdraw},
    // Wend's lesson opens every craft and costs nothing but a talk, so it comes before the next trip out.
    {id: 'learn-to-craft', when: s => !!s.wendWaits && !s.fieldCleared, where: 'focus', place: 'Around you', person: 'oldCraftsman',
        open: '[data-inspect-nearby="oldCraftsman"]', focus: '[data-focus-action="talk:oldCraftsman"]',
        line: s => `Talk to Wend. He wants to teach you to ${s.crafts ? 'gather' : 'craft and gather'}.`,
        how: 'In the Village, choose Talk beside Wend under People, then say you’re in no hurry.'},
    // What the lesson is for: one thing made, from wood that nothing guards (first_make.js). It lets go once that is done.
    {id: 'first-hold', when: s => making(s) === 'hold', where: 'belongings', place: 'Inventory', open: ALL_ITEMS, pick: '.character_item_control[data-item_slot="axe"]', focus: '.character_item_control[data-item_slot="axe"]', then: '[data-shell-item-action="equip"]',
        line: 'Take up Wend’s axe. There’s wood to cut on the outskirts of the Village.',
        how: 'In Inventory, choose Old axe and press Equip. It goes beside your weapon.'},
    {id: 'first-back', when: s => !!making(s) && s.location !== 'Village', where: 'local-actions', destination: 'Village',
        line: s => making(s) === 'cut' ? 'Go back to the Village to cut wood for a short handle.' : 'Go back to the Village and make a short handle.',
        how: 'Under Ways out, choose Go beside Village.'},
    {id: 'first-cutting', when: s => making(s) === 'cut' && !!s.cutting, where: 'local-actions', place: 'Actions', focus: '#action_end_div',
        line: s => `Cutting wood on the outskirts: ${logCount(s)}.`,
        how: s => `${woodWords(s)}Next you saw them into boards.`},
    {id: 'first-cut', when: s => making(s) === 'cut', where: 'local-actions', place: 'Actions', open: '.choice_gather:not(.location_choice_dropdown_expanded)', focus: '.choice_gather [data-activity="woodcutting"]',
        line: s => `Cut wood on the outskirts of the Village: ${logCount(s)}.`,
        how: s => `Under Actions, open Gather resources and choose Gather wood on the outskirts. ${woodWords(s)}Nothing attacks you there.`},
    // Crafting refuses while the hands are full, so the stop is its own step.
    {id: 'first-stop', when: s => ['saw', 'shape'].includes(making(s)) && !!s.cutting, where: 'local-actions', place: 'Actions', focus: '#action_end_div',
        line: s => making(s) === 'saw' ? `You have ${s.first.logs} logs, enough to start. Stop woodcutting.` : 'Stop woodcutting, then make a short handle.',
        how: 'Press Stop woodcutting. You keep the logs, and you can craft once your hands are free.'},
    {id: 'first-saw', when: s => making(s) === 'saw', where: 'local-actions', press: 'craft', place: 'Crafting',
        line: 'Saw your logs into boards.',
        // All would take the logs a cottage owner needs for the side room too.
        how: s => s.first?.keep ? `In Crafting, choose Processed rough wood under Woodworking. Each try uses one log. Your cottage’s side room needs ${s.first.keep} too, so press Craft 1 if you’re saving some, not All.`
            : `In Crafting, choose Processed rough wood under Woodworking and press All. Two logs nearly always give a board, and each takes ${SAW} to saw.`},
    {id: 'first-shape', when: s => making(s) === 'shape', where: 'local-actions', press: 'craft', place: 'Crafting',
        line: 'Shape a board into a short handle.',
        how: 'In Crafting, choose Short handle under Woodworking, Components. It takes ' + SHAPE + ' and can’t fail. Dunstan buys handles.'},
    {id: 'get-weapon', when: s => !s.tasks[2] && !s.armed && !s.weaponChosen && !s.fieldCleared, ...elder,
        line: 'Ask the elder about the spare weapon and pick one, or go without.',
        how: 'Talk with Old Hesk, then choose "About the spare weapon...". Your choice goes in your inventory.',
        // What each choice is worth out there, from the same estimate the way out uses.
        more: s => s.weapons?.length ? `${weaponWords(s.weapons)} Luck can make it sooner, so leave at half health.${s.meal ? ` ${s.meal} makes your stamina last longer.` : ''}` : ''},
    // A4 (2026-12-13): a fresh life left the elder's weapon in the pack and fought the field unarmed.
    {id: 'equip-weapon', when: s => !s.tasks[2] && !s.fieldCleared && s.armed && s.wielding === false, where: 'belongings', place: 'Inventory', open: ALL_ITEMS,
        // Naming both at once: a player who left after the weapon went out without the armor.
        line: s => s.unworn ? `Hold the weapon the elder gave you and put on your ${s.unworn} before the field.` : 'Hold the weapon the elder gave you before the field.',
        how: s => `In Inventory, open ${s.unworn ? 'each one' : 'the weapon'} and press Equip. Unarmed, the wolf rats win most fights.`},
    {id: 'wear-armor', when: s => !s.tasks[2] && !s.fieldCleared && !!s.unworn, where: 'belongings', place: 'Inventory', open: ALL_ITEMS,
        line: s => `Put on your ${s.unworn} before the field.`,
        how: 'In Inventory, open it and press Equip.'},
    {id: 'fight-rats', when: s => !s.tasks[2] && !s.fieldCleared, where: 'local-actions', destination: 'Infested field',
        line: s => s.field ? `Clear the wolf rats in the Infested field. ${s.field.cleared}/${s.field.total} cleared.` : 'Clear the wolf rats in the Infested field.',
        how: 'Under Ways out, press the Enter button beside Infested field.',
        // One visit is not enough for a new life, so the plan is to leave in time and come back.
        // A meal wears off in an hour, so it comes back before every trip. It is part of the hint and the count stays the line.
        more: s => { const told = s.field?.warning || s.field?.may; return [told && `${told.line} ${leave(told)} and rest here. What you cleared stays cleared.`,
            s.meal && `Eat ${s.meal} from your Inventory first: for an hour you get stamina back while you fight.`].filter(Boolean).join(' '); }},
    {id: 'report-field', when: s => !s.tasks[2] && !s.fieldReported, ...elder,
        line: 'The field is clear. Tell the elder.',
        how: 'In the Village, find Old Hesk under People and choose Talk.'},
    {id: 'clear-cave', when: s => !s.tasks[2] && !s.caveCleared, where: 'local-actions', destination: 'Nearby cave',
        line: 'Clear the Nearby cave, then tell the elder.',
        how: 'Under Ways out, press Go beside Nearby cave. Rest first if your health is low.'},
    {id: 'report-cave', when: s => !s.tasks[2], ...elder,
        line: 'The cave is clear. Tell the elder.',
        how: 'In the Village, find Old Hesk under People and choose Talk.'},
    {id: 'journal', when: s => !s.tasks[3], where: 'records',
        line: 'Your next lead is in the Journal.',
        how: 'Open Journal at the top, then read the quest "Lost memory".'},
];

// Rest is only worth naming when a good part is missing. 40 of 45 is ready to go.
const REST_BELOW = 0.75;
function restStep({location, hp, maxHp, stamina, maxStamina, bed, safe}) {
    const hurt = maxHp > 0 && hp < maxHp * REST_BELOW, tired = maxStamina > 0 && stamina < maxStamina * REST_BELOW;
    if (!hurt && !tired) return null;
    const low = [hurt && `health ${Math.ceil(hp)}/${Math.round(maxHp)}`, tired && `stamina ${Math.floor(stamina)}/${Math.round(maxStamina)}`].filter(Boolean).join(', ');
    const step = {id: 'rest-first', line: `Rest before the next fight. ${low[0].toUpperCase()}${low.slice(1)}.`};
    // A bed is only named once the player has one; health and stamina also return on their own in safety.
    if (bed && location !== 'Shack') return {...step, where: 'local-actions', destination: 'Shack', how: 'Sleep in the Shack, or wait in the Village while you recover.'};
    if (location === 'Shack') return {...step, how: 'Sleep here until you have recovered.'};
    return {...step, how: location === 'Village' || safe ? 'Wait here until you have recovered. It returns on its own.' : 'Go back to the Village and wait there while you recover.'};
}

// The field is not the only way on. Once a player has lent a neighbour a hand, Wend's work and his lesson are offered beside it.
const FIELD_STEPS = ['get-weapon', 'equip-weapon', 'wear-armor', 'fight-rats', 'rest-first'];
const passTime = s => `Until then, train${s.tradeOpen === false ? '' : ' or trade'} under Actions, or let the time pass.`;
// A life that has worked for its neighbours and never fought is a life of its own, so the Village's next job is its next step.
// The field stays one sentence away. What to put on first comes up when the day is free: a newcomer who went unarmed lost.
function villageDay(lead, step, state) {
    const {location} = state;
    const ready = ['get-weapon', 'equip-weapon', 'wear-armor'].includes(step.id) && step.line.replace(/ before the field\.$/, '.');
    const field = 'The field can wait as long as you like.', gear = ready ? ` Before you go there, ${ready[0].toLowerCase()}${ready.slice(1)}` : '';
    const {working, job, later} = lead, lesson = lead.lesson ? ` ${lead.lesson}` : '', on = working || job, id = working ? 'lend-hand' : 'village-day', line = lead.words;
    if (on && location !== 'Village') return {id, where: 'local-actions', destination: 'Village', line, how: `Under Ways out, choose Go beside Village. ${field}`};
    if (working) return {id, where: 'local-actions', press: on.who, place: 'Village folk', line, how: `Stay in the Village while the work gets done. ${WORK_PAUSES} ${field}`};
    if (job) return {id, where: 'local-actions', press: on.who, place: 'Village folk', line, how: `Under Actions, open Village folk and choose ${on.name}.${job.left <= 1 ? ' Today is the last day.' : ''}${lesson} ${field}`};
    return {id, line, how: `${later ? 'It starts at 18:00.' : 'There’s nothing else you can start today.'}${lesson} ${passTime(state)} ${field}${gear}`};
}
// What the first handles were made for. Only a life that has never fought is told: a fighter's own route comes first.
function sellStep(state) {
    const {location} = state;
    // Dunstan's stall opens on the elder's word. A life that never asked about gear has not had it yet.
    if (state.tradeOpen === false && location === 'Village') return {...elder, id: 'first-sell', line: 'Ask Old Hesk to let you trade. Then sell a handle to Dunstan, the village trader.',
        how: `Talk with Old Hesk, then choose ${state.weaponChosen ? '' : '“About the spare weapon...”, pick one or none, and choose '}“Is there any way I could get a better weapon and proper clothes?”`};
    const line = 'Sell a handle to Dunstan, the village trader.';
    if (location !== 'Village') return {id: 'first-sell', where: 'local-actions', destination: 'Village', line, how: 'Under Ways out, choose Go beside Village.'};
    return {id: 'first-sell', where: 'local-actions', place: 'Actions', open: '.choice_trade:not(.location_choice_dropdown_expanded)', focus: '.choice_trade .start_trade', line,
        how: 'Under Actions, open Visit a merchant and choose Trade on the village market. Pick the handle, then Accept.'};
}
export function nextStep(state) {
    const step = fieldStep(state), other = state?.neighbour;
    // Nothing else can start while a piece is being made, so the piece is the step.
    if (step && state.making) return {id: 'making', where: 'local-actions', place: 'Actions', focus: '#making_in_actions button', line: `${state.making}.`,
        how: 'It goes on while you stay here. Stop making, under Actions, frees your hands and uses up no material.'};
    if (state?.first?.unsold && !state.fought && FIELD_STEPS.includes(step?.id) && !state.tasks[2] && !state.village?.working && !(state.village?.job?.left <= 1)) return sellStep(state);
    if (state?.village && !state.fought && FIELD_STEPS.includes(step?.id) && !state.tasks[2]) return villageDay(state.village, step, state);
    if (!other || !FIELD_STEPS.includes(step?.id) || state.tasks[2]) return step;
    if (other.working) return {id: 'lend-hand', where: 'local-actions', press: other.who, place: 'Village folk', line: `${other.working}: ${other.left}.`, how: `Stay in the Village while the work gets done. ${WORK_PAUSES} The field can wait.`};
    if (other.tomorrow) return {...step, how: `Wend will have more for you tomorrow, if you would rather wait. ${step.how}`};
    if (!other.teaches) return step;
    return {...step, id: 'help-wend', where: 'local-actions', press: 'wend', place: 'Village folk',
        line: `Help Wend, and he’ll teach you to ${state.crafts ? 'gather' : 'craft and gather'}. Or ${step.line[0].toLowerCase()}${step.line.slice(1)}`,
        how: `Under Actions in the Village, open Village folk and choose Wend. For the field: ${step.how[0].toLowerCase()}${step.how.slice(1)}`};
}
function fieldStep(state) {
    if (!state || !Array.isArray(state.tasks)) return null;
    const row = FIRST_HOUR_STEPS.find(row => row.when(state)) || null;
    // A row may word its line from what the state holds; readers of a step always get plain text.
    const step = row && {...row, line: typeof row.line === 'function' ? row.line(state) : row.line, how: [row.more?.(state), typeof row.how === 'function' ? row.how(state) : row.how].filter(Boolean).join(' ')};
    if (['fight-rats', 'clear-cave'].includes(step?.id) && !(step.id === 'clear-cave' && state.cave?.name === state.location)) {
        const rest = restStep(state);
        if (rest) return rest;
    }
    if (step?.id === 'journal') return deliveryStep(state) || step;
    if (step?.id !== 'clear-cave' || !state.cave) return step;
    const {name, cleared, total} = state.cave;
    const progress = name+' · '+cleared+'/'+total+(total-cleared===1 ? ' groups. One left.' : ' groups cleared.');
    if (state.location === name) {
        const {where, destination, ...inside} = step;
        return {...inside, here: true, line: `${name}: ${cleared} of ${total} cleared.`,
            how: `${withdraw(state)} ${KEPT}`};
    }
    if (state.location === step.destination) {
        return {...step, destination:name, line:progress,
            how:'Recover here if needed. Press Enter under Ways out.'};
    }
    const told = state.cave.warning ? {...step, how: `${state.cave.warning.line} ${leave(state.cave.warning)}: what you cleared stays cleared. ${step.how}`} : step;
    // Only name a room outside the cave once the player has made progress there.
    return cleared ? {...told, line:'Clear the Nearby cave. '+progress} : told;
}

// Hesper gave this order in person. Point back along the known road only
// while the player actually carries enough to hand over the whole order.
const farmRoad = new Map([['Village','Forest road'],['Forest road','Town outskirts'],['Town outskirts','Town farms']]);
function deliveryStep({location,order}) {
    if(!order || order.have < order.need)return null;
    const line='Deliver '+order.need+' '+FARM_ORDER.item+' for '+moneyText(order.pay)+'.';
    const step={id:'farm-order',where:'focus',line};
    if(location==='Town farms')return {...step,person:FARM_ORDER.giver,how:'Talk to Hesper Ayles, the farm supervisor.'};
    const destination=farmRoad.get(location);
    if(!destination)return null;
    return {...step,destination,how:destination==='Town farms'?'Find Hesper at Town farms.':'Take '+destination+' toward Town farms.'};
}

function nearbyButton(doc,{person,destination}) {
    const verb=person?'talk:'+person:'go:'+destination;
    return doc.querySelector(`[data-nearby-verb="${verb}"]`);
}

// A side trip can leave the current goal one walk away. Use only routes
// already offered here, and keep the original goal in the hint.
function stepHere(doc,state) {
    let step=nextStep(state);
    if(step?.id==='farm-order'){
        const reply='#talk_view_host [data-farm-delivery="'+FARM_ORDER.first+'"]:enabled';
        if(step.person && doc.querySelector(reply)?.getClientRects().length){
            const left=state.order.have-state.order.need;
            const how=left?'You’ll keep '+left+' '+(left===1?'pack.':'packs.'):'This uses all '+state.order.need+' packs.';
            return {...step,reply,speaker:'Hesper',how};
        }
        const target=nearbyButton(doc,step);
        if(target && !target.disabled)return step;
        // A closed road or another conversation can remove the local control.
        step=nextStep({...state,order:null});
    }
    if(step?.id==='ask-elder'){
        const prefix='#talk_view_host [data-talk-person="villageElder"] button[data-topic-state="new"]';
        for(const id of ['hello','what happened','where am i','dont remember']){
            const reply=prefix+'[data-topic-id="'+id+'"]:enabled';
            if(!doc.querySelector(reply)?.getClientRects().length)continue;
            return {...step,reply,speaker:'Old Hesk',
                line:id==='hello'?'Greet Old Hesk.':'Ask Old Hesk how you got here.',
                how:id==='hello'?'Choose “Hello?” to start.':'Pick a question under Lost memory.'};
        }
    }
    if(step?.id==='ask-to-leave' && doc.querySelector('#talk_view_host [data-talk-person="villageElder"]')?.getClientRects().length){
        for(const id of ['need to','ask to leave 1']){
            const reply='#talk_view_host [data-talk-person="villageElder"] button[data-topic-id="'+id+'"]';
            const option=doc.querySelector(reply+':enabled');
            if(option?.getClientRects().length)
                return {...step,reply,speaker:'Old Hesk',line:'Tell Old Hesk you want to leave.',how:'Choose “'+option.textContent.trim().replace(/\.$/,'')+'”.'};
        }
        return {...step,line:'Keep talking to Old Hesk.',how:'Ask your questions, then say you want to leave.'};
    }
    if(step?.id==='report-cave'){
        const reply='#talk_view_host [data-talk-person="villageElder"] button[data-topic-id="cleared cave"]';
        const option=doc.querySelector(reply+':enabled');
        if(option?.getClientRects().length)
            return {...step,reply,speaker:'Old Hesk',how:'Choose “'+option.textContent.trim().replace(/\.$/,'')+'”.'};
    }
    // The elder offers a way onward and optional advice. Only point to a
    // public exit on this board. Away from the Village keep the journal lead.
    if(step?.id==='journal' && state.location==='Village'){
        const road=nearbyButton(doc,{destination:'Forest road'});
        if(road && !road.disabled){
            const guard=nearbyButton(doc,{person:'villageGuard'});
            return {...step,where:'focus',destination:'Forest road',line:'Forest road is open.',
                how:'Under Ways out, press Go to explore.'+(guard&&!guard.disabled?' You can ask the village guard for advice first.':'')};
        }
    }
    if(!step?.person&&!step?.destination)return step;
    const home=nearbyButton(doc,{destination:'Village'});
    if(!home||home.disabled||nearbyButton(doc,step))return step;
    const place=home.closest('.nearby-context-view')?.dataset.place;
    if(!place||place===step.destination)return step;
    return {id:step.id,where:'focus',destination:'Village',line:'Return to the Village.',
        how:'Under Ways out, choose Go beside Village. '+step.line};
}

// Reveal the native button without opening a conversation or starting a trip.
// Opening an inspector just for guidance would hide the other groups when the
// player returns to a task that is still using the center.
function pointToNearby(doc,step) {
    const {person,destination,focus}=step;
    if(!person&&!destination)return false;
    const target=nearbyButton(doc,step);
    if(!target||target.disabled)return false;
    const here=target.closest('.nearby-context-view');
    if(step.open&&here?.dataset.villageBoard!=='true')return false;
    const inspected=focus&&here?.querySelector(focus);
    if(inspected?.getClientRects().length) {
        inspected.focus();
        return doc.activeElement===inspected;
    }
    if(here?.dataset.selected==='true'&&(person||!target.getClientRects().length))here.querySelector('[data-nearby-back]')?.click();
    if(!target.getClientRects().length) {
        const group=person?'people':'exits';
        const tab=here?.querySelector(`[data-board-group="${group}"]`);
        if(tab?.getClientRects().length)tab.click();
    }
    if(!target.getClientRects().length)return false;
    target.focus();
    return doc.activeElement===target;
}

// Renders into the node it is given (MDL13), and rewrites the DOM only when the step changes.
export function createNextStepCard({host, read, show, press = () => {}, enabled = () => true, elsewhere = openingStep}) {
    const card = host.ownerDocument.createElement('section');
    card.id = 'next_step'; card.setAttribute('aria-label', 'Next step');
    const label = host.ownerDocument.createElement('strong');
    const line = host.ownerDocument.createElement('span');
    const how = host.ownerDocument.createElement('small');
    const button = host.ownerDocument.createElement('button');
    label.textContent = 'Next step'; button.type = 'button'; button.textContent = 'Show me';
    card.append(label, line, how, button);
    let shown = null; card.hidden = true;
    button.onclick = () => {
        render();
        if (shown?.go) { shown.go(); sayReason(button, `Opened ${shown.place}. ${shown.line}`); return; }
        if (shown?.press) { press(shown.press); sayReason(button, `Opened ${shown.place}. ${shown.line}`); return; }
        if (!shown?.where) return;
        const doc = host.ownerDocument;
        if(shown.reply){
            const reply=doc.querySelector(shown.reply);
            reply?.focus();
            if(doc.activeElement===reply){
                sayReason(button,shown.speaker+' · '+reply.textContent.trim());
                return;
            }
        }
        if(pointToNearby(doc,shown)){
            const label=doc.activeElement.getAttribute('aria-label')||shown.destination;
            sayReason(button,shown.person?`People · ${shown.line}`:`Ways out · ${label}`);
            return;
        }
        show(shown.where);
        if (shown.open) doc.querySelector(shown.open)?.click();
        if (shown.pick) doc.querySelector(shown.pick)?.click(); // choosing the row opens its panel, so the next press is the act itself
        const land = () => { const at = shown?.focus && doc.querySelector(shown.focus); at?.focus(); return !at || doc.activeElement === at; };
        if (!land()) setTimeout(land, 0); // a menu opened by this press shows its rows a moment later, and a hidden row can't take focus
        if (shown.then) doc.querySelector(shown.then)?.focus();
        // FBK3: the opened view is a panel the trace may not see, so the press says where it went.
        sayReason(button, `Opened ${shown.place || shown.where.replace(/-/g, ' ')}. ${shown.line}`);
    };
    function render() {
        // Sit directly under the top strip; the workspace may mount its strip after this card.
        const bar = host.querySelector(':scope > .workspace-context-bar');
        if (bar && card.previousElementSibling !== bar) bar.after(card);
        const step = enabled() ? stepHere(host.ownerDocument,read()) || elsewhere() : null;
        // The dock and the day strip show the card only in the world it was read in.
        card.dataset.readIn = host.ownerDocument.documentElement?.dataset?.world || 'native';
        // CG7: styles hide the optional world door until the elder is met; the attribute is the whole contract.
        if (step?.id === 'ask-elder') host.dataset.firstHourStep = step.id; else delete host.dataset.firstHourStep;
        if (step?.id === shown?.id && step?.destination === shown?.destination &&
            step?.line === shown?.line && step?.how === shown?.how) return;
        shown = step; card.hidden = !step;
        card.dataset.here = String(!!step?.here);
        button.hidden = !step?.where && !step?.go && !step?.press; // waiting has nothing to press
        line.textContent = step ? step.line : ''; how.textContent = step ? step.how : '';
    }
    host.prepend(card); render();
    return {card, render};
}

// The one wiring call main.js makes. `facts()` returns {armed, fieldCleared, fieldReported, caveCleared};
// `here()` says whether the opening's elder is in reach (the home Village world).
export function mountFirstHour({host, quests, active, facts, here, show, press, setting, subscribe}) {
    const read = () => {
        const quest = quests[FIRST_HOUR_QUEST];
        if (!quest || !(FIRST_HOUR_QUEST in active) || quest.isFinished() || !here()) return null;
        return {tasks: quest.quest_tasks.map(task => task.isFinished()), ...facts()};
    };
    const view = createNextStepCard({host, read, show, press, enabled: () => setting() !== 'off'});
    subscribe(view.render);
    const timer = setInterval(view.render, 1000), doc = host.ownerDocument;
    // A press may finish the step, so read again once it has been handled.
    const pressed = () => setTimeout(view.render, 0);
    doc.addEventListener('click', pressed);
    return {...view, stop: () => { clearInterval(timer); doc.removeEventListener('click', pressed); }};
}
