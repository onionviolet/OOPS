import {orderFact,orderProgress,readOrder,startOrder,workOrder,pauseOrder,sameGradeLot} from './binding_order.js';
import {learnedBinding,repeatBinding,writeBinding} from './binding_methods.js';
import {bindingLots,benchUseWords,folds} from './hide_binding.js';
import {compareHide} from './bench_compare.js';
import {lotFacts} from './lot_material.js';
import {FOLLOW_LOCAL_PEOPLE} from './progression_gates.js';
// A4 (2026-12-13): the step is offered on this bench. The old hint sent players to Notebook → People,
// while the bottom-bar People button opens a different view.
const ENROLL_HERE=`Choose "${FOLLOW_LOCAL_PEOPLE.step}" here first. The old craftsman teaches people who work in the Village.`;
import {MENDER_ACTIONS,quoteMender,repairerLots,repairerLabel} from './material_apprentice.js';
import {queryCapabilities} from './capabilities.js';
import {applySimulationEffects} from './simulation_effects.js';
import {applyGameplayEffect} from './gameplay_transactions.js';
import {createAffixes,rerollSelectedAffix} from './gear_affixes.js';
import {domainRegistry,registerDomain} from './domain_registry.js';
import {beginNativeCraftTransaction} from './native_craft_transaction.js';
import {equipmentDurability as durability} from './absorb_e2/durability.js';
import {leatherworkView} from './absorb_p23/salvage/workbench.js';
import {observerView} from './observer_view.js';
import {toolsState, setToolsState, maxCondition, rekeyToolFacts} from './tools_domain.js';
import {quoteGearWork, validateWork, materialProperties, GEAR_WORK_LAWS, coldSoakNeed} from './gear_work.js';
import {createGearWorkshopPanel} from './gear_workshop_panel.js';
import {expandWorkspaceModule} from './workspace_layout.js';
import {HIDE_TREATMENTS, quoteHideTreatment, samePreparationQuote} from './material_treatment.js';
import {applyEnergyEffect} from './energy_resources.js';

let ports, panel;
const needOf = item => {
    const profile = item?.getWearProfile?.(), law = GEAR_WORK_LAWS[ports?.world?.()];
    return coldSoakNeed({armor: !!item?.components?.internal, metal: !!profile?.parts?.some(p => p.family === 'metal'), work: item?.gearwork,
        temperature: ports?.temperature?.(), law});
};
export function configureGearWorkshop(operations) { ports = operations; durability.setWearHazard(item => needOf(item).factor); }
const keyHasWork = key => {try {return JSON.parse(key).gearwork != null;} catch {return false;}};
const actor = () => ports.actor();
function maker(selected='player') {
    if(selected !== 'player' && selected !== 'oldCraftsman') throw Error('Choose a supported local maker.');
    const person=selected==='oldCraftsman'?ports.craftsman?.():actor();
    const unavailable=selected==='oldCraftsman'&&(!person?.is_alive||!ports.craftsmanHere?.());
    return {id: selected==='oldCraftsman'?'oldCraftsman':actor().id || actor().name || 'player', world: ports.world(), location: ports.location(),
        skill: selected==='oldCraftsman'?(person?.getTotalSkillLevel('Forging')||0):(ports.skillLevel('Forging')||0), station: ports.stationTier('forging'),
        ...(selected === 'player' && ports.root?.()?.simulation?.energies?.player?.['field.focus'] ? {focus: structuredClone(ports.root().simulation.energies.player['field.focus'])} : {}),
        durability: durability.enabled, blocked: unavailable?'The old craftsman is not available here.':!ports.writable() ? 'This game does not own the writable save.' : ports.blocked() || (!ports.idle() ? 'Finish the current activity before working on gear.' : '')};
}
export function quoteWorkshop(request) {
    const refusal=request?.maker==='oldCraftsman'?domainRegistry.command('pledges','actionReason')?.({kind:'paid-help'}):'';if(refusal)return {request:structuredClone(request),eligible:false,reason:refusal,spend:[],receive:[]};
    const quoted = quoteGearWork({request, inventory: actor().getItems(), templates: ports.templates,
        maker: maker(request?.maker), condition: request?.key ? durability.condition(request.key) : 100,
        cap: request?.key ? maxCondition(request.key) : 100, uses: request?.key ? durability.uses(request.key) : 0, clock: ports.clock()});
    if(!quoted.eligible || request?.maker!=='oldCraftsman')return quoted;
    const feeKey=JSON.stringify({id:'Charcoal'}),spend=quoted.spend.map(r=>({...r})),existing=spend.find(r=>r.key===feeKey);
    if(existing)existing.count++;else spend.push({key:feeKey,count:1});
    if((actor().getItems()[feeKey]?.count||0)<spend.find(r=>r.key===feeKey).count)return {...quoted,eligible:false,reason:'The old craftsman asks for one Charcoal as his service fee, in addition to the process inputs.'};
    return {...quoted,spend,commission:{key:feeKey,count:1},summary:'Old craftsman: '+quoted.summary+' Service fee: one Charcoal to his own stock.'};
}
// Exact plans include maker/control, stock, current condition, process clock and
// returns. A changed quote cannot be executed by replaying its stale UI token.
export function executeWorkshop(quoted) {
    const q = quoteWorkshop(quoted.request);
    if(!q.eligible) throw Error(q.reason);
    if(JSON.stringify(q) !== JSON.stringify(quoted)) throw Error('The workshop quote changed. Review the process again.');
    if(toolsState()?.job?.key === q.request.key) throw Error('Finish the current tool repair before reworking this item.');
    for(const row of q.spend) ports.assertSpend(row.key);
    const txn = beginNativeCraftTransaction({owners: ports.itemOwners(), bindings: [
        {get: () => durability.serialize(), set: value => durability.load(value)},
        {get: toolsState, set: setToolsState},
        ...(q.energy ? [{get: () => ports.root().simulation.energies, set: value => {ports.root().simulation.energies = value;}}] : []),
    ]});
    let resultKey = null;
    try {
        if(q.energy) applyEnergyEffect(ports.root(), 'player', q.energy, ports.registry.simulation);
        const input = actor().getItems()[q.request.key].item;
        if(!q.destroyed) {
            const instance = durability.prepareEquip(input, ports.itemFactory, {requireIdentity: true});
            const instanceKey = instance.getInventoryKey(), data = JSON.parse(q.receive[0].key);
            data.e2_instance = JSON.parse(instanceKey).e2_instance;
            if(q.reforge && data.components?.internal) {
                let draw=0;
                data.affixes=createAffixes({parts:{internal:ports.templates[data.components.internal],external:ports.templates[data.components.external]},rarity:ports.itemFactory(JSON.stringify(data)).getRarity(),random:()=>ports.random(`gear.reforge:${data.e2_instance}:${data.gearwork.history.length}:${draw++}`)});
            }
            if(q.reroll){let draw=0;const from=data.affixes.find(a=>a.id===q.reroll),others=new Set(data.affixes.filter(a=>a.id!==q.reroll).map(a=>a.id));data.affixes=rerollSelectedAffix({list:data.affixes,id:q.reroll,rarity:input.getRarity(),band:q.preview?.band,random:()=>ports.random(`gear.inscription:${data.e2_instance}:${data.gearwork.history.length}:${draw++}`)});
                // PS249: the row keeps the old and new mark, so a fresh one can be hammered back while it is soft.
                const to=data.affixes.find(a=>!others.has(a.id));
                data.gearwork.history[data.gearwork.history.length-1].affix={from:{...from},to:{...to}};}
            resultKey = JSON.stringify(data);
            // Decode and validate BEFORE removing any item. No lost custody if
            // an authored replacement cannot construct a real native item.
            ports.itemFactory(resultKey);
            durability.rekey(instanceKey, resultKey);
            rekeyToolFacts(q.request.key, resultKey);
            if(q.repair != null) durability.setCondition(resultKey, q.repair);
        } else {rekeyToolFacts(q.request.key, null); durability.forget(q.request.key);}
        for(const row of q.spend) actor().removeFromInventory([{item_key: row.key, item_count: row.count}]);
        for(let i = 0; i < q.receive.length; i++) {
            const row = q.receive[i], key = !q.destroyed && i === 0 ? resultKey : row.key;
            actor().addToInventory([{item_key: key, count: row.count}]);
        }
        if(q.commission)ports.craftsman().addToInventory([{item_key:q.commission.key,count:q.commission.count}]);
        if(ports.favorites?.[q.request.key]) {
            delete ports.favorites[q.request.key];
            if(resultKey) ports.favorites[resultKey] = true;
        }
        ports.persist(() => txn.markDurable());
    } catch(error) {if(txn.status === 'pending') txn.rollback(); throw error;}
    finally {ports.refresh(); panel?.render();}
    ports.logMessage(q.summary);
    return {...q, resultKey};
}
// Hide preparation shares the workshop's maker checks and native transaction.
export function quoteHide(treatmentId) {
    const m = maker();
    if(m.blocked) return {eligible: false, treatmentId, reason: m.blocked};
    if(!(m.station > 0)) return {eligible: false, treatmentId, reason: 'Prepare hides at a native work station.'};
    const counts = Object.fromEntries(Object.entries(actor().getItems()).map(([key, r]) => [key, r.count]));
    return quoteHideTreatment({treatmentId, inventory: counts, skillLevel: ports.skillLevel('Crafting') || 0, clock: ports.clock(), world: m.world});
}
export function executeHide(quoted) {
    const q = quoteHide(quoted.treatmentId);
    if(!q.eligible) throw Error(q.reason);
    if(!samePreparationQuote(quoted, q)) throw Error('The hide preparation quote changed. Review it again.');
    for(const row of q.spend) ports.assertSpend(row.key);
    ports.itemFactory(q.receive[0].key);
    const txn = beginNativeCraftTransaction({owners: ports.itemOwners(), bindings: []});
    try {
        for(const row of q.spend) actor().removeFromInventory([{item_key: row.key, item_count: row.count}]);
        for(const row of q.receive) actor().addToInventory([{item_key: row.key, count: row.count}]);
        ports.persist(() => txn.markDurable());
    } catch(error) {if(txn.status === 'pending') txn.rollback(); throw error;}
    finally {ports.refresh(); panel?.render();}
    ports.logMessage(q.summary);
    return q;
}
export function quoteRepairer(action,lotKey,toolKey){
 const m=maker(),state=ports.root?.();if(!state?.simulation?.people.player)return {eligible:false,action,reason:ENROLL_HERE};
 const capability=queryCapabilities(state,ports.registry,{actorId:'player'},{} )['frontier.fitted_repair']?.value||0;
 return quoteMender({action,lotKey,toolKey,state,inventory:Object.fromEntries(Object.entries(actor().getItems()).map(([k,r])=>[k,r.count])),world:m.world,location:m.location,craftsmanHere:ports.craftsmanHere?.(),craftsmanTaught:ports.craftsmanTaught?.(),blocked:m.blocked,materialClock:ports.clock(),capability,toolCondition:durability.condition});
}
function rememberBinding(edit) {
 const m=maker(),state=ports.root();
 if(m.blocked || m.world!=='base.frontier' || m.location!=='Village') throw Error(m.blocked||'Return to the Village bench.');
 const effect=writeBinding(state.actors.player.facts,edit);
 const plan=ports.plan(0);
 applySimulationEffects(plan,[effect],{actorId:'player',worldId:m.world,external:plan.external,gameplay:plan.gameplay,facts:{location:m.location}},ports.registry,'binding:'+plan.state.sequence);
 ports.commit(plan);
 return {summary:'Saved '+edit.name.trim()+'.'};
}
export function executeRepairer(quoted){
 const key=quoted.spend?.[0]?.key;
 const learned=quoted.repeat && learnedBinding(ports.root().actors.player.facts,quoted.repeat);
 const q=quoted.repeat ? learned && repeatBinding(learned,key,ports.favorites,quoteRepairer) : quoteRepairer(quoted.action,key,quoted.toolKey);
 if(!q) throw Error('Review the saved method again.');
 if(!q.eligible)throw Error(q.reason);if(!samePreparationQuote(quoted,q))throw Error('The repairer quote changed. Review it again.');
 for(const r of q.spend)ports.assertSpend(r.key);
 const plan=ports.plan(q.minutes);
 if(plan.state.clock-ports.root().clock!==q.minutes) throw Error('A decision interrupted the work. Review it before trying again.');
 stageRepairer(plan,q);
 ports.commit(plan);panel?.render();ports.logMessage(q.summary);return q;
}
function stageRepairer(plan,q){
 for(const r of q.spend)applyGameplayEffect(plan.gameplay,{type:'item',key:r.key,amount:r.count},'player',true);
 for(const r of q.receive){ports.itemFactory(r.key);applyGameplayEffect(plan.gameplay,{type:'item',key:r.key,amount:r.count},'player');}
 plan.acquisitions||=[];plan.unlocks||=[];
 applySimulationEffects(plan,q.effects,{actorId:'player',worldId:plan.state.actors.player.worldId,external:plan.external,gameplay:plan.gameplay,facts:{location:ports.location()}},ports.registry,`mender:${plan.state.sequence}`);
}
function publishOrder(plan,order) {
    plan.state.actors.player.facts[orderFact]=JSON.stringify(order);
    ports.commit(plan);
}
function settleOrder(order,minutes) {
    const plan=ports.plan(0);
    // Staging a finished kit replaces plan.gameplay.player.inventory, so every
    // quote, reserve check and finish reads the current staged stock.
    const facts=plan.state.actors.player.facts,inventory=()=>plan.gameplay.player.inventory;
    const m=maker();
    let remaining=minutes;
    const next=workOrder(order,minutes,{
        stock:key=>inventory()[key]||0,
        refill:key=>learnedBinding(facts,order.method)?.saved?.allowChange?sameGradeLot(key,inventory()):null,
        quote:current=>{
            const learned=learnedBinding(facts,current.method);
            if(!learned?.saved||learned.saved.name!==current.name) return {reason:'The saved method changed.'};
            const offer=repeatBinding(learned,current.key,ports.favorites,(action,lotKey)=>quoteMender({
                action,lotKey,inventory:inventory(),state:plan.state,location:m.location,world:m.world,blocked:m.blocked,
                materialClock:ports.clock()-remaining
            }));
            if(!offer?.eligible) return offer;
            try {for(const r of offer.spend) ports.assertSpend(r.key);}
            catch(e) {return {reason:e.message};}
            return offer;
        },
        finish:(offer,left)=>{
            remaining=left;
            const q=quoteMender({action:offer.action,lotKey:offer.spend[0].key,inventory:inventory(),state:plan.state,
                location:m.location,world:m.world,materialClock:ports.clock()-left});
            if(!q.eligible) throw Error(q.reason);
            stageRepairer(plan,q);
        }
    });
    publishOrder(plan,next);
    if(next.status!=='working') ports.logMessage(`${orderProgress(next)}. ${next.reason}`);
}
function enrollHere() {
    if(!ports.enrollLocal) throw Error('Open the Craftsman & workshop panel to follow local people.');
    ports.enrollLocal();panel?.render();
    return {summary:'You now follow local people and their work. Talk with the old craftsman first; then he can teach you at his bench.'};
}
function controlOrder(command,options) {
    if(!ports.writable()) throw Error('Wait for writable saving.');
    const facts=ports.root().actors.player.facts;
    const order=readOrder(facts);
    if(command==='start') {
        if(order && order.status!=='finished') throw Error('End the previous order first.');
        const {offer}=options;
        const learned=learnedBinding(facts,offer.repeat);
        const fresh=learned && repeatBinding(learned,offer.spend[0].key,ports.favorites,quoteRepairer);
        if(!fresh?.eligible || !samePreparationQuote(offer,fresh)) throw Error('Review the method and its supplies again.');
        settleOrder(startOrder(options,fresh,learned.saved.name),0);
    } else if(order && order.status!=='finished') {
        if(command==='resume') settleOrder({...order,status:'working',reason:''},0);
        else if(command==='pause') publishOrder(ports.plan(0),pauseOrder(order,'Paused by you.'));
        else if(command==='end') publishOrder(ports.plan(0),{...order,status:'finished',reason:'Order ended.'});
    }
    panel?.render();
}
function tickOrder(minutes) {
    if(!ports?.root || !(minutes>0) || !ports.root()?.actors.player.facts[orderFact] || !ports.writable()) return;
    const order=readOrder(ports.root().actors.player.facts);
    if(order?.status==='working') settleOrder(order,minutes);
}
function bindingSummary(player,bindingKey) {
    const methods=Object.keys(folds).map(id=>learnedBinding(player.facts,id)).filter(Boolean).map(learned=>({
        ...learned,repeat:repeatBinding(learned,bindingKey,ports.favorites,quoteRepairer)
    }));
    return {methods,order:readOrder(player.facts),previous:player.facts['mender.lastBinding'],
        previousKind:player.facts['mender.lastBindingKind'],trim:!!player.facts['mender.bindingTrim']};
}
// The bench's own first button opens his lesson. The panel and a pelt's page both ask here.
const followsLocals = () => !!ports?.root?.()?.simulation?.people.player;
function repairerView(inventory,selectedKey,bindingKey,leatherwork,hides) {
    const player=ports.root?.().actors.player;
    const known=player?.facts['mender.methodsKnown'], worked=player?.facts['mender.repairShift'];
    const trained=player?.sources['frontier.mender.fitted'];
    const lots=known ? repairerLots(inventory) : [];
    const selected=lots.find(lot=>lot.key===selectedKey) || (!selectedKey && lots.length===1 ? lots[0] : null);
    const repairer=[];
    const add=(id,label,key,tool)=>repairer.push({id,label,quote:quoteRepairer(id,key,tool)});
    if(!known) add('lesson',MENDER_ACTIONS.lesson);
    else if(!worked) add('shift',MENDER_ACTIONS.shift);
    if(selected) {
        for(const action of ['tool',...(!trained && worked ? ['advance'] : []),...(trained ? ['fine'] : [])]) {
            const kit=leatherwork?.kit;
            add(action+':'+selected.route,repairerLabel(action,selected.route,selected.key,kit?.quality),selected.key,
                action==='fine'&&leatherwork ? kit?.key||'' : undefined);
        }
    }
    const oilSkill=hides.find(row=>row.id==='oiled')?.quote.needsSkill;
    // Once fitting is learned, explain the skill gate at the decision to
    // buy oil. A pen visit or recipe review is never a purchase.
    const meadow=trained && oilSkill && (!lots.length || selected?.route==='smoked') && domainRegistry.project('meadow_pen','weaving');
    const practice=meadow?.available ? {...meadow,level:ports.skillLevel('Crafting')||0} : null;
    const repairerStatus=lots.length && !selected
        ? (selectedKey ? 'That lot is gone. Choose another lot to continue.' : 'Choose a lot to see what you can make and what it costs.')
        : !known ? (repairer[0].quote.reason || 'Learn hide preparation from the old craftsman.')
        : !worked ? 'Help with repairs to learn how to fit a lining.'
        : !trained ? 'Demonstrate fitting with two smoked pelts or one oiled pelt from a single lot.'+(oilSkill?' Oil needs '+oilSkill+'.':'')
        : selected?.route==='oiled' && JSON.parse(selected.key).id==='Rat pelt' ?
            (leatherwork?.kit ? 'A lining becomes Processed rat pelt. Higher grades are worth more.' : 'Choose a kit to see the lining grade.')
        : oilSkill ? 'Lining needs oiled rat pelts. '+(Object.values(inventory).some(row=>row.item?.id===HIDE_TREATMENTS.oiled.supply && row.count>0)
            ? 'Keep your lamp oil until '+oilSkill+'.' : 'Reach '+oilSkill+' before buying lamp oil.')
        : 'For a lining, open Prepare hides and dress three rat pelts with lamp oil. Smoke makes them too stiff.';
    const raw=known ? bindingLots(inventory) : [];
    const binding=known && {raw,...bindingSummary(player,bindingKey),
        choices:raw.some(r=>r.key===bindingKey) ? Object.entries(folds).filter(([method])=>method!=='strip'||lotFacts(bindingKey)?.completeness==='scraps').map(([method,cut])=>({
            id:'bind:'+method,label:cut.name,quote:quoteRepairer('bind:'+method,bindingKey)
        })) : []};
    return {binding,repairer,repairerStatus,practice,lots,selectedLot:selected?.key,needsHides:known && !trained && !lots.length,needsEnroll:!!player && !followsLocals()};
}

export function projectWorkshop({selectedLot,bindingKey,kitSelection,arrivalOnly=false,discoveryOnly=false}={}) {
    const m = maker(), discovered = m.world === 'base.frontier' && m.station > 0;
    if(discoveryOnly) return {discovered};
    const inventory = actor().getItems();
    // Village's review button uses the same methods and lesson. It never
    // needs a quote for equipping, lining or preparing every kind of hide.
    if(arrivalOnly){
        const player=ports.root?.()?.actors.player;
        if(!player?.facts['mender.methodsKnown'])
            return {discovered,repairer:[{id:'lesson',quote:quoteRepairer('lesson')}]};
        return {discovered,binding:{...bindingSummary(player,bindingKey),get raw(){return bindingLots(inventory);}}};
    }
    const leatherwork = kitSelection && leatherworkView(inventory,ports.leatherwork,durability,m,kitSelection);
    if(leatherwork?.survey && kitSelection.open && discovered && m.location==='Village'){
        const state=ports.root(), {actorId}=observerView(state);
        const surveyed=state.actors[actorId].facts.surveyed;
        const price=id=>ports.registry.actions.get(id)?.costs.find(c=>c.key==='money')?.amount;
        leatherwork.survey.crossing={surveyed,buy:price('frontier.kit'),pack:state.campaign.facts.anchor && price('frontier.pack')};
    }
    const hides = Object.entries(HIDE_TREATMENTS).map(([id, t]) => ({id, label: t.label, note: t.note, quote: quoteHide(id)}));
    return {maker: m, discovered,
        rows: Object.entries(inventory).filter(([,r]) => r.item.tags.equippable && r.item.components && !r.item.tags.structuredEquipment)
            .map(([key,r]) => ({key, name: r.item.getName(), count: r.count, quality: r.item.quality,
                components: r.item.components, condition: durability.condition(key), max: maxCondition(key), uses: durability.uses(key),
                work: r.item.gearwork || null,affixes:r.item.affixes||JSON.parse(key).affixes||[], need: needOf(r.item), properties: r.item.getWearProfile?.(), contributions: r.item.getWorkContributions?.() || []})),
        materials: Object.entries(inventory).filter(([,r]) => r.item.tags.component && materialProperties(ports.templates[r.item.id]) || ['Lamp oil','Iron ingot'].includes(r.item.id))
            .map(([key,r]) => ({key, name: r.item.getName(), count: r.count})),
        makers: [{id:'player',name:'You',skill:m.skill},...(ports.craftsmanHere?.()?[{id:'oldCraftsman',name:'Old craftsman',skill:ports.craftsman().getTotalSkillLevel('Forging')}]:[])],
        roles: Object.keys(GEAR_WORK_LAWS[m.world]?.roles || {}), focusKnown: !!m.focus,
        ...withCompare(repairerView(inventory,selectedLot,bindingKey,leatherwork,hides),bindingKey,inventory,hides),
        leatherwork,hides};
}
// OOPS-R2 prototype: the side-by-side routes for the selected hide (panel shows it behind a flag).
function withCompare(view,bindingKey,inventory,hides) {
    if(!view.binding || !bindingKey || !view.binding.choices.length) return view;
    const compare=compareHide({key:bindingKey,choices:view.binding.choices,inventory,hides,facts:ports.root?.()?.actors.player.facts||{},craftingLevel:ports.skillLevel('Crafting')||0});
    return {...view,binding:{...view.binding,compare}};
}
// PS249: the item sheet's "Reroll at the bench" opens this panel on that item with Reroll chosen.
function openReroll(key, id) { expandWorkspaceModule('gear-workshop'); panel?.focusReroll(key, id); }
/** The bench's line on a carried hide's page. Empty when there is nothing to say yet. */
function hideUse(item) {
    const player=ports?.root?.()?.actors.player;
    if(player?.worldId!=='base.frontier')return '';
    return benchUseWords(item,{taught:ports.craftsmanTaught?.()===true,following:followsLocals(),known:!!player.facts['mender.methodsKnown']});
}
function openRepairer(section) {
    if(expandWorkspaceModule('gear-workshop'))panel?.focusRepairer(section);
}
export function validateWorkshopEnvelope(envelope) {
    // Native inventories, equipment and NPC inventories all keep the same key.
    // Other domains still validate their own keys. Only inspect our marker.
    function inspect(key) {
        if(!keyHasWork(key)) return;
        const k = JSON.parse(key); validateWork(k.gearwork);
        if(!k.e2_instance || !k.components) throw Error('Worked gear needs a material assembly and stable instance.');
        for(const role of Object.values(k.gearwork.roles)) {
            const part = JSON.parse(role.key), t = ports.templates[part.id];
            if(!t?.tags.component || JSON.stringify(materialProperties(t)) !== JSON.stringify(role.properties)
                || (part.quality ?? t.quality ?? 100) / 100 !== role.grade) throw Error('Worked gear role differs from its material.');
        }
        ports.itemFactory(key);
    }
    function walk(v) {
        if(typeof v === 'string') {if(v.startsWith('{')) inspect(v); return;}
        if(!v || typeof v !== 'object') return;
        for(const [key,row] of Object.entries(v)) {if(key.startsWith('{')) inspect(key); walk(row);}
    }
    walk(envelope.inventories); walk(envelope.character); walk(envelope.npc_equipment);
}
registerDomain({id: 'gear_workshop', tick:tickOrder, initialState: () => null,
    ownsItemKey: keyHasWork, validate: (_, envelope) => validateWorkshopEnvelope(envelope),
    commands: {quote: quoteWorkshop, execute: executeWorkshop, quoteHide, executeHide, openReroll, openRepairer,hideUse,refreshStock:()=>panel?.render()}, projection: projectWorkshop,
    refresh: () => panel?.render(), panels: [() => {panel = createGearWorkshopPanel({read: projectWorkshop, quote: quoteWorkshop, execute: executeWorkshop, prepareHide: executeHide,repairer:executeRepairer,rememberBinding,controlOrder,enroll:enrollHere,
        openMeadow:domainRegistry.command('meadow_pen','visit'),inspectGarment:key=>ports.leatherwork.inspect(key),
        reclaim:offer=>ports.leatherwork.make(offer.action.recipe,offer.item.key,offer.kit.key,offer.action.terms)});}],
});
