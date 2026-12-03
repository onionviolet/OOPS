// Original optional canal-station case. Control is a timed mind working.
// Ownership, copied ability, testimony and the deposit each have their own reader.
import {advanceEngineWorld, applyEngineOps, createEngineWorld, restoreEngineWorld} from '../engine_world.js';
import {linkExits, worldLinks} from '../world_substrate.js';
import {WORLD_QUANTITIES} from '../world_quantities.js';
import {defineRecord, KNOWLEDGE_KINDS, KNOWLEDGE_PACK, recordsOf} from '../knowledge_record.js';
import {attemptTaking, ensurePowerTaking, negatePower, settleTakenPowers, takenUseReason} from '../power_taking.js';
import {createObligations, obligation, readObligations, writeObligation} from '../obligations_ledger.js';

const OFFICE = 'canal.office', WET = 'canal.wet_gate', LANDING = 'canal.landing', AWAY = 'canal.upstream';
const RELL = 'rell', MINA = 'mina', NERI = 'neri', ETTA = 'etta', IVO = 'ivo';
const SEAL = 'blue_ferry_seal', LANTERN = 'rell_copper_lantern', PARCEL = 'etta_medicine', CHARTER = 'dry_seal_pledge';
const LEDGER = 'canal.pledge', POWERS = 'canal.powers', CONTROL = 'mina.relay';
const HANDLE = 'canal.handwheel', DESTINATION = 'canal.destination', BREACH = 'canal.seal_crossing';
const PROMISE = 'canal.dispatch_promise', TICKET = 'stock:canal_dispatch_ticket';
const SPARK = 'canal.signal_flame', COINS = 'stock:canal_coin', BOND = 4, FORFEIT = 2, CONTROL_MINUTES = 14, COPY_MINUTES = 6;
const OWNER = 'canal_owner', HOLDER = 'canal_holder', WET_MARK = 'canal_crossed_wet', CODE = 'canal_instruction';
const PROMISED = 'canal_promised_dispatch_coin';
const castRegistry = {simulation: {powers: new Map([[SPARK, {label:'Signal flame'}]])}};
const config = {packs: ['a.mind', KNOWLEDGE_PACK], shared: {quantities: [WORLD_QUANTITIES.stock],
    properties: [{id: OWNER, type: 'label'}, {id: HOLDER, type: 'label'}, {id: WET_MARK, type: 'flag'}, {id: PROMISED, type: 'flag'}, {id: CODE, type: 'label'}]}};
const body = (id, place, extra = {}) => ({id, kind:'body', place, ...extra,
    properties: {mind_awake:true, mind_memory:[], [OWNER]:id}});
const thing = (id, place, owner, holder = owner) => ({id, kind:'thing', place, properties: {[OWNER]:owner, [HOLDER]:holder}});
const held = (e, id) => e.world.holders[id];
const property = (e, id, key) => held(e,id).properties[key];
const where = (e, id) => held(e,id).place;
const custody = (e, id) => property(e,id,HOLDER);
const present = (e, id) => where(e,id) === OFFICE;
const clock = e => e.world.clock;
const ledger = e => held(e,CHARTER).state[LEDGER];
const current = e => property(e,MINA,'mind_controller') === RELL ? MINA : RELL;
const row = (e,id) => held(e,id).state[POWERS]?.[SPARK];
const coin = (e,id) => held(e,id).quantities[COINS] ?? 0;
const known = (e,id,key) => recordsOf(e.world,id)[key];
const owed = (e,key) => readObligations(ledger(e).debts,{debtor:RELL,creditor:ETTA,kind:'coin'}).find(row=>row.id===key);
const debt = e => owed(e,BREACH);
const promise = e => owed(e,PROMISE);
const ticket = (e,id) => held(e,id).quantities[TICKET] ?? 0;
const set = (holder, property, value) => ({op:'property', holder, property, value});
const store = (holder, pack, value) => ({op:'state', holder, pack, value});
const move = (holder, to) => ({op:'move', holder, to});
const delta = (holder, amount, quantity=COINS) => ({op:'add', holder, quantity, amount});
const transferCoins = (from, to, amount) => amount ? [delta(from,-amount),delta(to,amount)] : [];
const hand = (item, holder, place) => [set(item,HOLDER,holder),move(item,place)];
const apply = (e, action, ops) => applyEngineOps(e,ops,'canal_continuity:' + action);
const say = (e, action, result, patch = {}, ops = []) =>
    apply(e, action, [...ops,store(CHARTER,LEDGER,{...ledger(e),...patch,result})]);

function record(id, holder, property, value, by, kind = 'observation', at = 0) {
    return defineRecord({id,subject:{kind:'fact',id},true:{holder,property},believed:{value},source:{kind,by,at}});
}
const learn = (to, by, place, record) =>
    ({op:'publish',kind:KNOWLEDGE_KINDS.learn,place,by,detail:{knowledge:{to,record}}});
function control(e, end = false) {
    return {op:'publish',kind:end ? 'effect.end.working' : 'effect.bind.mind',place:where(e,MINA),by:RELL,
        detail:{parts:{time:end?'instant':'timed'},application:{targets:[MINA],working:CONTROL,minutes:CONTROL_MINUTES,mind:{faculty:'control'}}}};
}

// Power Taking consumes a map of power rows. Bind that map to the actual
// body holders of this engine world and publish its changes back together.
function powerAction(e, name, perform) {
    const holders = [MINA,NERI], powers = Object.fromEntries(holders.map(id => [id,held(e,id).state[POWERS] ?? {}]));
    const draft = {clock:clock(e),simulation:{powers:structuredClone(powers)}};
    const result = perform(draft);
    const updates = holders.filter(id => JSON.stringify(draft.simulation.powers[id]) !== JSON.stringify(powers[id]))
        .map(id => store(id,POWERS,draft.simulation.powers[id]));
    return {e:updates.length ? apply(e,name,updates) : e,result};
}
function advance(e, minutes = 1) {
    return powerAction(advanceEngineWorld(e,clock(e)+minutes).engine,'copied_power_expiry',settleTakenPowers).e;
}
function create() {
    const e = createEngineWorld({...config, holders:[
        ...[OFFICE,WET,LANDING,AWAY].map(id => ({id,kind:'place'})),
        body(RELL,OFFICE,{quantities:{[COINS]:6}}), body(MINA,OFFICE,{quantities:{[TICKET]:1}}),
        body(NERI,OFFICE,{quantities:{[TICKET]:0},state:{[POWERS]:{[SPARK]:{revision:1,owned:true,mastery:1,fragments:[],executions:0}}}}),
        body(ETTA,LANDING,{quantities:{[COINS]:0}}), body(IVO,AWAY),
        thing(SEAL,OFFICE,ETTA,NERI), thing(LANTERN,OFFICE,RELL), thing(PARCEL,OFFICE,ETTA,NERI),
        {id:CHARTER,kind:'thing',place:OFFICE,properties:{[WET_MARK]:false,[CODE]:'Lower the handwheel before lifting the catch'},
            quantities:{[COINS]:0},state:{[LEDGER]:{status:'offered',deputy:NERI,beneficiary:ETTA,debts:createObligations(),
                result:'Ivo has gone upstream. Neri can witness the shift and settle Etta’s pledge under the posted delegation.'}}},
    ], links:[{id:'wet-passage',kind:'path',from:OFFICE,to:WET}]});
    return apply(e,'existing_accounts',[
        learn(RELL,RELL,OFFICE,record(DESTINATION,PARCEL,HOLDER,'Etta’s medicine belongs at the landing',RELL,'recollection')),
        learn(MINA,MINA,OFFICE,record(HANDLE,CHARTER,CODE,property(e,CHARTER,CODE),MINA,'recollection')),
    ]);
}
const option = (id,label,detail,reason) => ({id,label,detail,...(reason ? {reason} : {})});
const delivered = e => custody(e,PARCEL) === ETTA;
const active = e => current(e) === MINA;
const borrowEnd = e => row(e,MINA)?.taken?.until;
const permit = e => ledger(e).status === 'signed' && present(e,NERI) && !present(e,IVO) &&
    ledger(e).deputy === NERI && ledger(e).beneficiary === ETTA;

function actions(e) {
    const p = ledger(e), power = row(e,MINA), promised = promise(e);
    const payment = promised && !active(e) ? [option('pay_promise','Pay Etta the promised coin',
        'Pay one coin from your own purse. Mina’s spent ticket stays with the dispatch desk.',
        coin(e,RELL) < promised.amount ? 'You need one coin in your own purse.' : undefined)] : [];
    if(p.status === 'offered') return [option('sign','Sign the dry-seal pledge',
        'Keep Etta’s blue seal out of the wet gate. Put four coins in escrow. If Neri witnesses a crossing, return the exact seal and pay Etta two coins from the bond.')];
    if(p.status !== 'signed') return payment;
    if(debt(e)) return [
        ...(active(e) ? [option('return','Return control to Mina','Your body and the pledge are still at the office.')] : []),
        ...(permit(e) && known(e,NERI,BREACH) && where(e,SEAL) === OFFICE
            ? [option('settle','Have Neri settle Etta’s claim','Return the same blue seal, pay Etta two coins from escrow and take back the remaining two.')] : []),
    ];
    if(delivered(e)) return [
        ...(promised && active(e) ? [option('return','Return control to Mina','Mina takes her hands back. The promise to Etta stays with you.')] : []),
        ...payment, option('close','Close the pledge','Return Etta’s exact seal and take back all four coins.'),
    ];
    if(!active(e)) return [
        ...(!p.relayUsed && present(e,MINA) ? [option('relay','Accept Mina’s help',
            'Mina lends control of her hands for fourteen minutes. You keep your knowledge. Neither body’s belongings come with you.')] : []),
        option('close','Call off the delivery','Return the seal and recover the bond. Etta’s medicine stays at the office.'),
    ];
    return [
        ...(ticket(e,MINA) > 0 && present(e,MINA) && present(e,NERI) ? [option('use_mina_ticket','Use Mina’s dispatch ticket',
            'Mina offers her one prepaid ticket. Redeem it to send Etta’s parcel and sign your own promise of one coin toward her next dispatch.')] : []),
        ...(!p.copied ? [option('copy','Copy Neri’s signal flame','Mina can carry the copy for six minutes. Neri keeps her own flame.')] : []),
        ...(power?.owned && borrowEnd(e) > clock(e)+1 && !p.grounded ? [option('ground','Test the grounding grille','Neri holds Mina’s copy shut for two minutes. The copy’s original expiry still runs.')] : []),
        ...(p.copied ? [option('signal','Send the medicine down the dry chute by signal','Flash Mina’s copy to open the dry chute.',
            power?.owned ? takenUseReason(power,clock(e)) : 'The copied signal flame has expired.')] : []),
        ...(borrowEnd(e) ? [option('wait','Let the copied flame expire','Wait until the copy ends, while Mina’s handover remains in effect.')] : []),
        ...(!known(e,RELL,HANDLE) ? [option('ask','Ask Mina how the dry chute works','She can tell you in her own words.')] :
            [option('crank','Work the dry chute by hand','Use Mina’s sequence. In four minutes the parcel takes the dry route and the seal stays here.')]),
        ...(custody(e,SEAL) === RELL ? [option('handover','Put Etta’s seal in Mina’s hand','Move the exact seal into the hand you are controlling. The pledge still belongs to you.')] :
            [option('wet','Carry the seal through the wet gate','The direct gate gets the medicine to Etta sooner. Neri can see you break the pledge, which costs two coins.')]),
        option('return','Return control to Mina','End the handover. Your knowledge, purse and signed pledge stay with you.'),
    ];
}

function breach(e) {
    // The open passage is visible from the deputy's station on the office side.
    const open = linkExits(worldLinks(e.world),OFFICE).some(exit => exit.link === 'wet-passage' && exit.to === WET);
    if(!permit(e) || custody(e,SEAL) !== MINA || where(e,MINA) !== OFFICE || !open) return e;
    const ready = advance(e,2);
    if(!active(ready)) return ready;
    const crossed = apply(ready,'cross_wet_gate',[
        move(MINA,WET),move(SEAL,WET),set(CHARTER,WET_MARK,true),...hand(PARCEL,ETTA,LANDING),
    ]);
    const observed = record(BREACH,CHARTER,WET_MARK,true,NERI,'observation',clock(crossed));
    const witnessed = apply(crossed,'neri_witnessed',[learn(NERI,NERI,OFFICE,observed)]);
    const claim = obligation({id:BREACH,kind:'coin',debtor:RELL,creditor:ETTA,amount:FORFEIT,
        why:'Carried Etta’s exact blue seal through the wet gate',source:CHARTER,since:clock(witnessed)});
    return say(witnessed,'back_to_office',
        'You carry the seal through the wet gate in Mina’s hand. Neri sees the crossing. The medicine reaches Etta. You bring the wet seal back to the office.',
        {debts:writeObligation(ledger(witnessed).debts,claim)},[move(MINA,OFFICE),move(SEAL,OFFICE)]);
}
function close(e, breached) {
    const amount = debt(e)?.amount ?? 0;
    if(!permit(e) || coin(e,CHARTER) !== BOND || where(e,SEAL) !== OFFICE ||
        (breached && (!amount || !known(e,NERI,BREACH)))) return e;
    const debts = breached ? writeObligation(ledger(e).debts,{...debt(e),amount:0}) : ledger(e).debts;
    const next = active(e) ? apply(e,'release_control',[control(e,true)]) : e;
    return say(advance(next),'close_pledge', breached
        ? 'Neri takes the exact blue seal back for Etta. Etta receives two coins and you recover the other two. The witnessed claim is settled.'
        : delivered(e) ? 'Neri returns the blue seal to Etta. The dry delivery is recorded and you recover all four coins.'
            : 'Neri returns the blue seal to Etta and releases all four coins. The medicine remains at the office.',
    {status:'closed',paid:amount,debts},[...hand(SEAL,ETTA,LANDING),
        ...transferCoins(CHARTER,ETTA,amount),...transferCoins(CHARTER,RELL,BOND-amount)]);
}
function spendMinaTicket(e) {
    if(!active(e) || ticket(e,MINA) !== 1 || !present(e,MINA) || !present(e,NERI) || where(e,ETTA) !== LANDING) return e;
    const witnessed = record(PROMISE,CHARTER,PROMISED,true,NERI,'observation',clock(e));
    const promised = obligation({id:PROMISE,kind:'coin',debtor:RELL,creditor:ETTA,amount:1,
        why:'Rell promised one coin for Etta’s next dispatch while directing Mina’s hands',source:MINA,since:clock(e)});
    return say(e,'use_mina_ticket','With Mina’s leave, you redeem her ticket at Neri’s desk. Etta gets the parcel. You sign in your own name. Neri records your promise of one coin to Etta.',
        {debts:writeObligation(ledger(e).debts,promised)},[
            delta(MINA,-1,TICKET),delta(NERI,1,TICKET),...hand(PARCEL,ETTA,LANDING),
            set(CHARTER,PROMISED,true),learn(NERI,NERI,OFFICE,witnessed),
        ]);
}
function settlePromise(e) {
    const promised = promise(e);
    if(active(e) || !promised || !present(e,NERI) || !known(e,NERI,PROMISE) || coin(e,RELL)<promised.amount || where(e,ETTA)!==LANDING) return e;
    return say(e,'pay_promise','You pay Etta one coin from your own purse. Neri marks your promise paid. Mina’s ticket remains spent.',
        {debts:writeObligation(ledger(e).debts,{...promised,amount:0})},transferCoins(RELL,ETTA,promised.amount));
}
function act(e,id) {
    const action = actions(e).find(row => row.id === id);
    if(!action || action.reason) return e;
    if(id === 'wet') return breach(e);
    if(id === 'settle' || id === 'close') return close(e,id === 'settle');
    if(id === 'wait') return say(advance(e,borrowEnd(e)-clock(e)),id,
        'The copy expires on Mina’s hand. You still have control of her hands and keep your own memories.');
    if(id === 'signal') return advance(say(e,id,'Mina’s copied flame opens the chute. Etta receives the exact medicine parcel by the dry route.',{},
        hand(PARCEL,ETTA,LANDING)));
    const next = id === 'return' ? advance(apply(e,'release_control',[control(e,true)])) : advance(e,id === 'crank' ? 4 : 1);
    switch(id) {
    case 'use_mina_ticket': return spendMinaTicket(next);
    case 'pay_promise': return settlePromise(next);
    case 'sign': return say(next,id,'Neri holds your four coins. Etta’s seal is now in your custody. Your copper lantern stays on your belt.',
        {status:'signed'},[...transferCoins(RELL,CHARTER,BOND),...hand(SEAL,RELL,OFFICE)]);
    case 'relay': return say(next,id,'Mina gives you control of her hands. Your own body sits beside the board, still carrying the copper lantern and Etta’s seal.',
        {relayUsed:true},[control(next)]);
    case 'copy': {
        if(!present(e,MINA) || !present(e,NERI)) return e;
        const borrowed = powerAction(next,id,draft => {
            ensurePowerTaking(draft,MINA,{mode:'copy',takes:'Neri’s signal flame',needs:'Neri’s consent at the relay',perDuel:1,capacity:1,
                terms:'lease',minutes:COPY_MINUTES});
            return attemptTaking(draft,castRegistry,{takerId:MINA,targetId:NERI,sessionId:'canal-relay'});
        });
        return borrowed.result?.ok ? say(borrowed.e,id,'Mina’s hand can flash a copy for six minutes. Neri still holds the original.',{copied:true}) : e;
    }
    case 'ground': {
        const grounded = powerAction(next,id,draft => negatePower(draft,castRegistry,{byId:NERI,targetId:MINA,powerId:SPARK,minutes:2}));
        return grounded.result?.ok ? say(grounded.e,id,'The grille grounds Mina’s copy. Neri’s own flame still lights her side of the board.',{grounded:true}) : e;
    }
    case 'ask': return say(next,id,'Mina says to lower the handwheel before lifting the catch. You can now work the dry chute yourself.',
        {},[{op:'publish',kind:KNOWLEDGE_KINDS.teach,place:OFFICE,by:MINA,detail:{knowledge:{from:MINA,to:RELL,record:HANDLE,at:clock(next)}}}]);
    case 'crank':
        return active(next) ? say(next,id,'You lower the handwheel and lift the catch. Etta receives the exact medicine parcel by the dry route.',
            {},hand(PARCEL,ETTA,LANDING)) : next;
    case 'handover': return say(next,id,'You put Etta’s blue seal in Mina’s hand. Ownership and the signed pledge stay with their original parties.',
        {},hand(SEAL,MINA,OFFICE));
    case 'return': return say(next,id,'Mina has her hands back. You are beside the office board in your own body again.');
    default: return e;
    }
}

const display = {[RELL]:'Rell',[MINA]:'Mina',[NERI]:'Neri',[ETTA]:'Etta'};
function view(e) {
    const p = ledger(e), borrowed = row(e,MINA), outstanding = debt(e);
    return {facts:[
        ['Body in use',active(e) ? 'Mina’s body · Rell is directing her hands' : 'Rell’s own body'],
        ['Copper lantern','Rell owns it and still carries it at the office'],
        ['Blue ferry seal',`Etta owns it · in ${display[custody(e,SEAL)]}’s custody`],
        ['Ordinary keeper','Ivo is upstream · Neri holds the posted delegation'],
        ...(p.status !== 'offered' ? [
            ['Dry-seal pledge',p.status === 'closed' ? 'Closed' : 'Rell signed · keep Etta’s seal out of the wet gate'],
            ['Escrow',`${coin(e,CHARTER)} coins held · Rell ${coin(e,RELL)} · Etta ${coin(e,ETTA)}`],
            ['Rell remembers',known(e,RELL,HANDLE) ? 'Etta’s destination and the handwheel sequence Mina taught him' : 'Etta’s destination'],
            ['Medicine parcel',delivered(e) ? 'Delivered to Etta' : 'At the office'],
        ] : []),
        ...(p.copied ? [
            ['Mina’s signal flame',borrowed ? takenUseReason(borrowed,clock(e)) ?? `Copied for ${borrowEnd(e)-clock(e)} more min` : 'The copy expired'],
            ['Neri’s signal flame', row(e,NERI).owned ? 'Still hers' : 'Unavailable'],
        ] : []),
        ...(known(e,NERI,BREACH) ? [['Witness','Neri saw the blue seal cross the wet gate']] : []),
        ...(outstanding ? [['Claim',`Rell owes Etta ${outstanding.amount} coins and must return her seal`]] : []),
        ...(known(e,NERI,PROMISE) ? [
            ['Mina’s hands',active(e) ? 'Directed by Rell with her leave' : 'Mina has control again'],
            ['Dispatch ticket',`Mina holds ${ticket(e,MINA)} · Neri has redeemed ${ticket(e,NERI)}`],
            ['Promise',promise(e) ? 'Neri recorded Rell’s promise to pay Etta one coin' : 'Rell paid Etta one coin'],
        ] : []),
    ], result:p.result, actions:actions(e)};
}

export const canalContinuityRun = {reportResults:false,title:'Canal station · Borrowed hands',
    introduction:'An original optional life. Take a canal shift with Mina while the keeper is upstream.',
    create, restore:saved => restoreEngineWorld(saved,config),act,view};
