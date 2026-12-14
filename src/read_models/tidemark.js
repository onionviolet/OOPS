// One optional trip, with its own local tide, residents and stock. Only the
// carrier and the existing command previews decide whether anything may move.
import {TIDEMARK_IDS as ids,TIDEMARK_KEYS as keys,TIDEMARK_LOCATIONS as places,tidemarkDefinitions} from '../feature_expansion_destination.js';
import {readItemKey} from '../inventory_key.js';
import {formatDuration} from '../number_format.js';

const minutes = new Map(tidemarkDefinitions.commands.map(c=>[c.id,c.duration]));
const numberOf = (count,unit)=>count+' '+unit+(count===1?'':'s');
const logs = n=>numberOf(n,'log');
const survey = n=>numberOf(n,'survey kit');
const prefix='tidemark.';

// The kit from the Village leatherworker is not interchangeable with a survey
// kit. The borrowed survey kit is a real unit within the bag, never a bonus.
export function harborStock(inventory,loan) {
    let leather=0;
    for(const [key,n] of Object.entries(inventory)){
        if(n>0 && readItemKey(key)?.id==='Portable leatherworking kit')leather+=n;
    }
    return {logs:inventory[keys.log]||0,owned:Math.max(0,(inventory[keys.kit]||0)-(loan?1:0)),loan,leather};
}

export function harborTrip(state,context,view) {
    const {inside,stock}=view;
    const seen=state.simulation?.knowledge?.player||{};
    const known=id=>!!seen[prefix+id];
    const loan=context.facts['tidemark.loanHeld']===true;
    const hand=harborStock(context.gameplay?.player?.inventory||{},loan);
    const learned=!!state.simulation?.powers?.player?.[ids.power]?.owned;
    const location=context.facts.location;
    const job=state.simulation?.jobs?.find(j=>j.actorId==='player' && j.commandId.startsWith(prefix));
    const since=state.featureDestination?.instance.clock.elapsed||0;
    const phase=since%12;
    return {inside,terrace:inside && location===places.terrace,
        opened:!!state.featureDestination,chart:known('chart'),met:known('meeting'),
        inspected:known('floats'),learned,accepted:known('agreement'),declined:known('refusal'),
        repaired:known('repair'),paid:known('settlement'),hand,stock,
        tide:phase<9?'Low':'High',turn:formatDuration(phase<9?9-phase:12-phase),elapsed:since,
        work:job?{id:job.commandId,left:formatDuration(job.due-state.clock)}:null};
}

const moves={
    chart:['Read the chart','Free · Stay in Village'],
    open:['Open passage','1 wooden coin once · Stay here'],
    enter:['Visit Tidemark','Same life · No fare'],
    return:['Go home','Village'],
    terrace:['Terraces','Look for timber'],
    landing:['Back to landing','Passage to Village'],
    meet:['Meet the keeper','Ask about the sluice'],
    accept:['Accept work',''],
    decline:['Not now',''],
    borrow_kit:['Borrow a kit','Inspect only'],
    return_kit:['Return kit','Keep your own'],
    inspect_floats:['Inspect floats','Kit stays intact'],
    lesson:['Learn from Nessa','2 coins · Counterweights'],
    timber:['Brace with timber','2 logs · 2 stamina'],
    balance:['Calibrate floats','Spend 1 owned kit · 2 stamina'],
    buy_kit:['Buy survey kit','5 coins'],
    buy_log:['Buy a log','2 coins'],
    supply:['Give Nessa a log','Gift · No payment'],
    collect:['Collect survey kit','From Venn’s reserved stock'],
    salvage:['Take a washed-up log','1 log'],
    cancel:['Cancel work','Recover reserved costs']
};

function blocked(id,d,action) {
    if(action.eligible)return '';
    const h=d.hand;
    if(id==='return' && h.loan)return 'Loan due';
    if(id==='terrace' && d.tide==='High' && !d.repaired)return 'Flooded until low tide.';
    if(id==='inspect_floats' && !h.owned&&!h.loan)return 'Borrow a survey kit or buy one.';
    if(id==='balance'){
        if(!d.learned)return 'Learn counterweight setting from Nessa.';
        if(h.loan)return h.owned?'Return Nessa’s kit first. You’ll keep your own for the repair.':'The loan only covers inspection. Return it and use your own kit.';
        if(!h.owned)return 'Bring your own survey kit or buy one from Venn.';
    }
    if(id==='timber' && h.logs<2)return 'Find '+logs(2-h.logs)+' on the terraces or at Venn’s shop.';
    if(id==='supply'&&!h.logs)return 'Bring one log.';
    if(id==='buy_kit' && d.stock?.shopKits<=d.stock?.reservedKits)return 'No kits for sale.';
    if(id==='buy_log' && !d.stock?.shopLogs)return 'No logs for sale.';
    if(id==='salvage' && !d.stock?.salvageLogs)return 'No washed-up logs left.';
    return action.legibility?.blockers?.[0]?.text||'Check the requirements for this visit.';
}

export function harborChoices(d,actions){
    const offered=new Map(actions.map(a=>[a.id.slice(prefix.length),a]));
    const h=d.hand,rows=[];
    const add=(id,where='work',detail)=>{
        const a=offered.get(id);
        if(!a)return;
        const [label,terms]=moves[id],duration=minutes.get(a.id);
        rows.push({id,label,where,eligible:a.eligible,
            terms:[duration?formatDuration(duration):'',detail??terms].filter(Boolean).join(' · '),
            reason:blocked(id,d,a)});
    };
    const kits=h.loan&&!h.owned?'1 survey kit on loan':survey(h.owned)+(h.loan?' owned · 1 on loan':'');
    const cargo=logs(h.logs)+' · '+kits;
    const notes=[];
    let lead='',result='';
    if(!d.inside){
        if(!d.chart){
            lead='A chart at the Village points to a harbor across the water.';
            add('chart','route');
        }else{
            lead=d.opened?'The same harbor waits. Time there pauses while you’re away.':'This passage takes you and your belongings. You can come back.';
            add(d.opened?'enter':'open','route');
            if(d.learned)result='Counterweight setting needs Tidemark’s linked floats.';
            if(d.shelf==='sealed')result='The joint at Eda’s shelf is sealed.';
            else if(d.shelf==='braced')result='Your brace at Eda’s shelf leaves a dry strip.';
            else if(d.shelf&&d.learned)result+=d.inspected?' Could the same pull help at Eda’s shelf?':' Inspect the floats to see how the line works.';
            else if(d.shelf)result='Ask Eda about her drying shelf in Village.';
            else if(d.awaitingCraftsman)result=[result,'After you meet the Village craftsman, come back here for fitting work.'].filter(Boolean).join(' ');
            if(d.met)notes.push(d.paid?'Venn has paid you.':d.repaired?'Venn still owes you a kit.':d.accepted?'Nessa is waiting for the repair.':'You have met the sluice keeper.');
        }
    }else{
        lead=d.tide+' tide · Changes in '+d.turn+(d.repaired?' · Terraces stay open':'');
        if(d.work){
            result=moves[d.work.id.slice(prefix.length)][0]+' · '+d.work.left+' left';
            add('cancel','route');
        }else if(d.terrace){
            add('landing','route');
            add('salvage','work',d.stock?logs(d.stock.salvageLogs)+' left':'1 log');
            if(h.loan)result='Return Nessa’s kit at the landing before going home.';
        }else{
            if(h.loan)add('return_kit','route',h.owned?'Leaves '+survey(h.owned):'To Nessa');
            add('return','route',h.loan?'':undefined);
            add('terrace','route',d.stock?logs(d.stock.salvageLogs):undefined);
            if(!d.met)add('meet');
            else{
                if(d.repaired){
                    result=d.paid?'Sluice secured. Venn paid you one survey kit.':'Sluice secured. Venn kept a kit for you.';
                    if(!d.paid)add('collect');
                }else if(d.accepted){
                    result='Secure the sluice for one survey kit.';
                    if(d.inspected&&!d.learned)add('lesson');
                    add('timber');add('balance');
                }else{
                    result=d.declined?'Shop or leave freely. Nessa still offers one survey kit.':'Nessa offers one survey kit to keep the terraces open at high tide.';
                    add('accept','reply');
                    if(!d.declined)add('decline','reply');
                }
                if(!d.repaired && d.inspected&&!d.learned)result+=' The floats share a line.';
                if(!d.inspected){
                    if(!h.loan&&!h.owned)add('borrow_kit');
                    add('inspect_floats');
                }
                if(!d.learned&&!(d.accepted&&d.inspected&&!d.repaired))add('lesson');
                if(d.stock){
                    add('buy_kit','shop','5 coins · '+Math.max(0,d.stock.shopKits-d.stock.reservedKits)+' for sale');
                    add('buy_log','shop','2 coins · '+d.stock.shopLogs+' for sale');
                }
                add('supply','shop');
                if(!h.loan&&(h.owned||d.inspected))add('borrow_kit','shop');
            }
        }
    }
    if(d.chart){
        notes.push('You keep your body, memories, skills, coins and gear. Return borrowed goods before crossing. People and agreements stay in their own world.');
        notes.push('A fresh life in Connection pauses this one and starts a different body. This passage keeps you in the same life.');
        if(h.leather)notes.push(numberOf(h.leather,'leatherworking kit')+' for hide work. The sluice needs a survey kit.');
        if(d.inspected)notes.push('Both floats share a line. The landward weight keeps the mouth clear at high tide.');
        if(d.learned)notes.push('Nessa taught you to set these counterweights. The lesson travels with you, the floats stay here.');
    }
    return {lead,result,rows,notes,cargo:d.chart?cargo:'',shelf:!d.inside&&d.shelf};
}
