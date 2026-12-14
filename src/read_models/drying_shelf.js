import {FEATURE_OBJECT_IDS as ids,FEATURE_OBJECT_KEYS as keys,featureObjectDefinitions} from '../feature_expansion_objects.js';
import {formatDuration} from '../number_format.js';

const prefix='feature_objects.';
const commands=new Map(featureObjectDefinitions.commands.map(c=>[c.id,c]));
const duration=id=>commands.get(prefix+id)?.duration;
const n=(count,unit)=>String(count)+' '+unit+(count===1?'':'s');
const wet=count=>n(count,'wet stave');
const join=parts=>parts.filter(Boolean).join(' · ');
const toolTypes=['sharp','fine','broad'];

// Use the traveler's own observations, not the undisclosed contents of the
// joint or Eda's inventory. Only an actual command preview can authorize work.
export function dryingShelf(state,context,objects){
    if(context.facts.location!=='Village'||state.actors.player.worldId!==ids.world||!objects.visible)return null;
    const {facts:f,completed:done}=state.actors.player;
    const bag=context.gameplay?.player?.inventory||{},count=key=>bag[keys[key]]||0;
    const {loan}=objects;
    const job=objects.work&&state.simulation.jobs.find(j=>j.id===objects.work.id);
    const work=job?{id:job.commandId.slice(prefix.length),label:objects.work.label,remaining:formatDuration(objects.work.remainingMinutes)}:null;
    const tools=[];
    for(const type of toolTypes){
        if(loan?.key===keys[type])tools.unshift(type+'_loan');
        else if(count(type))tools.push(type+'_own');
    }
    return {introduced:objects.introduced,inspected:!!f['feature_objects.jointInspected'],seen:f['feature_objects.lastSeenJoint'],
        braced:!!f['feature_objects.braced'],sealed:!!f['feature_objects.sealed'],line:!!done['feature_objects.install_line'],
        learned:!!done['tidemark.lesson'],floats:!!done['tidemark.inspect_floats'],
        logs:count('log'),wet:count('wet'),wood:count('sound'),sap:count('sap'),kits:count('kit'),matched:count('matched'),
        loan,tools,tracker:objects.earnedTracker,
        delivered:done['feature_objects.deliver_kits']||0,work};
}

// A refused exchange is visible. Neither an unseen stock count nor the
// contents of a second person's inventory belong in this view.
const noStock=a=>!a?.eligible&&a?.reasons?.some(r=>/unavailable item quantity/i.test(r));
const refusals={
    borrow:'No standard loan available.',
    buy_sound:'Eda has no sound stave for sale.',
    buy_matched:'The demonstration piece is unavailable.',
    collect_drying_sap:'Eda has no sap to hand out. Your work still counts.'
};
function unavailable(id,d,a){
    if(a.eligible)return '';
    if(id==='install_line'&&!d.floats)return 'Inspect the floats at Tidemark first.';
    if(id==='install_line'&&!d.kits)return 'Bring a survey kit of your own.';
    if(id==='install_brace'&&!d.sap)return 'No sap yet.';
    if(id.startsWith('install_')&&id!=='install_seal'&&!d.wood)return 'Needs dry wood.';
    if(id==='deliver_kits'&&a.reasons?.includes('Insufficient kitOrders.'))return 'Eda has no more orders.';
    if((id==='install_seal'||id==='borrow_fine')&&!d.sap)return 'Gather wood for a chance at sap.';
    if(id==='borrow_fine'&&noStock(a))return 'The guide is unavailable.';
    if(refusals[id]&&noStock(a))return refusals[id];
    return a.legibility?.blockers?.[0]?.text||'Check the full work list for requirements.';
}

const tasks={inspect:'Inspect joint',install_line:'Brace with survey kit',install_brace:'Brace with sap',
    dry_shade:'Dry in shade',dry_braced:'Dry on the strip',dry_shelf:'Dry on the shelf',install_seal:'Seal joint',
    observe_alignment:'Watch Eda match a stave',deliver_kits:'Deliver 2 kits to Eda'};

function inProgress(job){
    const title=tasks[job.id]||(job.id.startsWith('cut_')?'Prepare staves':job.id.startsWith('kit_')?'Make 2 survey kits':job.label);
    const reserved={
        install_line:'1 sound stave and 1 survey kit held.',
        install_brace:'1 sound stave and 1 tree sap held.',
        install_seal:'1 matched stave and 1 tree sap held.',
        deliver_kits:'2 kits set aside. Eda pays 2 coins on completion.',
        observe_alignment:'Eda is using her own stave and guide.'
    };
    const stock=job.id.startsWith('kit_')?'2 sound staves and 1 sap held.':reserved[job.id];
    return {lead:title+' · '+job.remaining+' left',stock};
}

function preparation(d,offer,add){
    const canMake=d.wood>=2&&d.sap>=1;
    if(!d.logs&&!canMake)return '';
    function use(batch,types,label,terms){
        if(!types.length)return;
        const tool=types.find(type=>offer(batch+type)?.eligible)||types[0];
        const whose=tool.endsWith('_loan')?'Loan':'Own tool';
        add(batch+tool,label,join([types.length>1&&whose,terms(tool)]));
    }
    const regular=d.tools.filter(type=>type!=='broad_own');
    if(canMake)use('kit_',regular,'Make 2 survey kits',()=>'2 sound staves · 1 sap · 2 stamina');
    if(d.logs)use('cut_',d.tools,'Prepare staves',type=>'1 log · 2 stamina → '+wet(type==='broad_own'?3:2));
    if(d.loan||regular.length||(!canMake&&d.tools.length))return '';
    if(!noStock(offer('borrow'))){
        add('borrow','Borrow tools','2-coin deposit');
        return '';
    }
    if(offer('borrow_fine')){
        add('borrow_fine','Borrow fitting guide','1 sap · 1 stamina · 2-coin deposit');
    }else if(offer('observe_alignment')?.eligible){
        add('observe_alignment',null,'Uses her stave · Offers guide loan');
        return 'No standard loan. The guide loan needs 1 sap.';
    }else{
        add('borrow','Borrow tools','2-coin deposit');
    }
    return '';
}

export function shelfChoices(d,actions){
    const offered=new Map(actions.map(a=>[a.id,a]));
    const offer=id=>offered.get(prefix+id);
    const rows=[];
    const add=(id,label,terms='',where='work')=>{
        const full=id==='meet'?'objects-begin':id==='cancel'?actions.find(a=>a.id.startsWith('cancel:'))?.id:prefix+id;
        const a=offered.get(full);
        if(!a)return;
        const minutes=where==='repair'?0:duration(id);
        rows.push({id,command:a.id,where,label:label||tasks[id],descriptionId:where==='repair'?'shelf-brace-cost':null,
            terms:join([minutes&&formatDuration(minutes),terms]),
            eligible:a.eligible,reason:unavailable(id,d,a)});
    };
    if(!d.introduced){
        add('meet','Meet Eda','Free · No commitment');
        return {rows,lead:'Eda fits the Village sluice. Ask her about the drying shelf.'};
    }
    if(d.work){
        add('cancel','Cancel work','Recover reserved inputs');
        return {rows,...inProgress(d.work)};
    }
    let lead='',detail='',stock='';
    const fitted=d.sealed||d.braced;
    if(!d.inspected){
        lead='Eda says the joint drips onto her drying shelf.';
        add('inspect',null,'1 stamina');
    }else if(!fitted){
        const saved=duration('dry_shade')-duration('dry_braced');
        lead='Save '+formatDuration(saved)+' and 1 stamina per stave. The leak stays.';
        if(d.learned&&d.floats)detail='Use Nessa’s idea. Tie the brace with a survey line.';
        const materials=[d.wood&&n(d.wood,'sound stave'),d.sap&&d.sap+' sap',d.learned&&d.kits&&n(d.kits,'survey kit')];
        stock=join(materials)||'No sound wood or sap';
        if(!d.wood)add('buy_sound','Buy sound stave','2 coins','supply');
        add('install_brace','Use 1 sap','','repair');
        if(d.learned)add('install_line','Use 1 survey kit','','repair');
    }else{
        lead=d.sealed?'Sealed. The whole shelf is dry.':d.line?'Your survey line holds the stave clear. The joint still seeps.':'The brace keeps a strip dry. The joint still seeps.';
        if(d.seen===(d.sealed?'sealed':'braced'))lead='Rechecked. '+lead;
        stock=wet(d.wet)+' · '+n(d.wood,'sound stave')+' · '+d.sap+' sap';
        if(d.kits>=2)detail=n(d.kits,'survey kit')+' in your bag.'+(offer('deliver_kits')?.eligible?' Keep them or fill Eda’s order.':'');
        else if(d.delivered&&!d.sealed&&!d.wet&&!d.wood&&!d.loan)detail='Eda received '+n(d.delivered*2,'kit')+' and paid '+n(d.delivered*2,'coin')+'.';
        else if(!d.wet)detail='Dry a stave here in '+formatDuration(duration(d.sealed?'dry_shelf':'dry_braced'))+' for 1 stamina. Shade takes '+formatDuration(duration('dry_shade'))+' and 2 stamina.';
    }
    if(d.inspected&&!d.sealed&&d.matched)add('install_seal',null,'1 matched stave · 1 sap · 1 stamina');
    if(d.loan){
        const offeredReturn=actions.find(a=>a.id.startsWith(prefix+'return_'));
        if(offeredReturn)add(offeredReturn.id.slice(prefix.length),'Return loan','Get 2 coins back','supply');
    }
    if(d.tracker?.ready)add('collect_drying_sap','Collect sap','1 tree sap from Eda','supply');
    if(d.wet){
        if(fitted)add(d.sealed?'dry_shelf':'dry_braced',null,'1 wet stave · 1 stamina');
        add('dry_shade',null,'1 wet stave · 2 stamina');
    }
    if(d.kits>=2)add('deliver_kits',null,'Earn 2 coins','supply');
    const next=preparation(d,offer,add);
    if(fitted&&!d.sealed&&!d.matched){
        if(offer('buy_matched'))add('buy_matched','Buy matched stave','4 coins · Seal also needs 1 sap');
        else if(!next&&offer('observe_alignment')?.eligible)add('observe_alignment',null,'Uses her stave · Buy the insert for 4 coins, seal with 1 sap','seal');
    }
    if(fitted&&!d.loan&&!d.tools.length&&d.wood>=2&&d.sap&&!d.delivered&&d.kits<2&&!next)
        detail='Borrow tools to make 2 survey kits from 2 sound staves and 1 sap.';
    if(fitted)add('revisit','Inspect shelf','Free');
    const earned=d.tracker?.ready?'':d.tracker?.progress===1?'Dry 1 more for sap':'Dry 2 staves for sap';
    const progress=next||join([d.logs&&n(d.logs,'log'),!fitted&&d.wet&&wet(d.wet),
        !d.logs&&!d.wet&&!d.tracker?.ready?'Bring a rough wood log':earned]);
    const terms=d.inspected&&!fitted?'Brace · 1 sound stave · '+formatDuration(duration('install_brace'))+' · 2 stamina':'';
    return {rows,lead,detail,stock,progress,terms};
}
