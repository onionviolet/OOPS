import {formatDuration} from './number_format.js';
// Native material variants are exact inventory keys. Selection inspects; buttons
// explicitly commit through the existing recipe/transaction owner.
import {bindSubjectGesture} from './recipe_connections.js';
import {cutHistory} from './absorb_p23/salvage/garments.js';
import {materialStamp} from './game_time.js';

function showCuts(row,cuts,need,key,choose){
    const el=tag=>row.ownerDocument.createElement(tag);
    const details=el('details'),summary=el('summary'),plan=el('p');
    details.dataset.cutLots='';
    details.append(summary,plan);
    const buttons=cuts.map(({item_key,count},i)=>{
        const button=el('button'),piece=cutHistory(item_key);
        const first=piece?.inputs.find(p=>Number.isSafeInteger(p.at));
        const when=materialStamp(first?.at??piece?.at);
        button.type='button';
        button.textContent=[(i+1)+(count>1?' ×'+count:''),when].filter(Boolean).join(' · ');
        button.setAttribute('aria-label','Start with lot '+button.textContent);
        button.addEventListener('click',event=>{
            event.stopPropagation();
            paint(item_key);
            choose(item_key);
        });
        details.append(button);
        return button;
    });
    function paint(first){
        const chosen=cuts.findIndex(c=>c.item_key===first);
        summary.textContent=cuts.length+' lots · first #'+(chosen+1);
        const order=[chosen,...cuts.map((_,i)=>i).filter(i=>i!==chosen)];
        let left=need;
        const use=[];
        for(const i of order){
            buttons[i].setAttribute('aria-pressed',String(i===chosen));
            if(left<=0)continue;
            const amount=Math.min(left,cuts[i].count);
            use.push('#'+(i+1)+(amount>1?' ×'+amount:''));
            left-=amount;
        }
        plan.textContent=(left?'Available':'Craft 1 uses')+' '+use.join(', ')+'. Choose the first by its harvest time.';
    }
    paint(key);
    details.addEventListener('toggle',()=>{
        if(!details.open&&row.isConnected)row.scrollIntoView({block:'nearest'});
    });
    row.append(details);
}

/** Said when a piece takes everything from one pile and none is big enough. `best` is the biggest pile, `perTry` the most one try at making the material gives. */
export const pileWords = ({need, name, total, piles, best, perTry = 0}) => {
    if (best >= need) return '';
    const own = perTry > 0 && perTry < need ? ` Each try at making it starts a new pile of ${perTry === 1 ? 'one' : `at most ${perTry}`}, so what you make yourself can’t fill this yet.` : '';
    if (piles < 2) return own && `This takes all ${need} ${name} from one pile.${own}`;
    return `You carry ${total} ${name} in ${piles} piles. This takes all ${need} from one pile, and your biggest has ${best}.${own}`;
};

/** Said when a piece will probably sell for less than the material in it; '' when it won't. */
export const lossWords = ({sells, inputs, count, name, money}) => sells > 0 && sells < inputs
    ? `A piece you make now would sell for about ${money(sells)}. The ${count} ${name} in it sell${count === 1 ? 's' : ''} for ${money(inputs)}.` : '';

export function mountMaterialChoice(row, {key, count, need, name, cuts, grade, held, select, commit, minutes = 0, note = '', onePile = false, allowed = true, reason = ''}) {
    const stock=cuts?'available':'carried';
    row.tabIndex=0;row.setAttribute('role','group');row.setAttribute('aria-label',`${name}: ${count} ${stock}, ${need} per attempt`);
    const label=row.firstElementChild;label.tabIndex=0;label.setAttribute('role','button');label.title='Select this exact material variant. Inspection uses nothing.';
    const choose=(selected=key)=>{
        key=selected;
        select(key);
        row.classList.add('selected_material');
        if(cuts&&!row.querySelector('details[open]'))row.scrollIntoView({block:'nearest'});
    };
    bindSubjectGesture(label,()=>key, event=>{event.stopPropagation();choose();});
    label.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();choose();}});
    const attempts=Math.floor(count/need);
    const status=row.ownerDocument.createElement('span');
    status.textContent=cuts?`${count}/${need} ${stock}${held?' · '+held+' held':''}${count<need?' · need '+(need-count)+' more':''}`:
        ` · ${count}/${need} ${onePile?'in this pile':'carried'} · ${attempts} attempt${attempts===1?'':'s'}${allowed?'':` · ${reason||'Unavailable'}`}`;
    if(cuts){
        row.dataset.cutGrade=String(grade??'');
        if(Number.isFinite(grade)){
            label.setAttribute('aria-label',name);
            status.textContent=grade+'% · '+status.textContent;
        }
    }
    row.append(status);
    if(note){const p=row.ownerDocument.createElement('small');p.className='material_loss';p.textContent=note;row.append(p);}
    const actions=row.ownerDocument.createElement('span');actions.className='material-craft-actions';
    for(const [amount,text]of [[1,'Craft 1'],[5,'5'],[10,'10'],[Infinity,'All']]){
        // Work that takes time says how long each button would take, so two buttons for the same few pieces would only repeat it.
        if((cuts||minutes)&&amount!==1&&(attempts<2||Number.isFinite(amount)&&amount>=attempts))continue;
        const b=row.ownerDocument.createElement('button'),pieces=Math.min(amount,attempts||1),time=minutes?' · '+formatDuration(minutes*pieces):'';
        b.type='button';b.textContent=((cuts||minutes)&&amount===Infinity?'All ×'+attempts:text)+time;b.dataset.materialCraft=String(amount);b.disabled=count<need||!allowed;
        if(cuts)b.setAttribute('aria-label','Craft '+pieces+time+' · '+name);
        bindSubjectGesture(b,()=>key,event=>{event.stopPropagation();choose();commit(amount);});actions.append(b);
    }
    row.append(actions);
    if(cuts?.length>1)showCuts(row,cuts,need,key,choose);
}
