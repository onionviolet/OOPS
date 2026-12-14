import {labelControl} from './panel_sections.js';
import {orderProgress} from '../binding_order.js';

const node=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
function button(id,label,click) {
    const b=node('button',label);
    b.dataset.bindingField='order-'+id;
    b.type='button';b.onclick=click;return b;
}
export function orderStatus(order,control,lot) {
    const group=node('div');group.dataset.bindingOrder='';group.className='ui-action-row';
    group.tabIndex=-1;group.dataset.bindingField='order-status';
    const reserve=`${order.reserve} ${order.reserve===1?'hide':'hides'}`;
    const label=order.status==='finished'?`Last order · ${orderProgress(order)}`:`${orderProgress(order)} · keep ${reserve}`;
    group.append(node('p',`${label} · ${order.spent} of ${order.budget} min`));
    const progress=lot?.count?`Working · ${lot.short} · ${order.partial} min`:`Working · ${order.partial} min on the next kit.`;
    group.append(node('p',order.status==='working'?progress:order.reason));
    if(order.status!=='finished') {
        const working=order.status==='working';
        group.append(button('toggle',working?'Pause':'Resume',()=>control(working?'pause':'resume')),button('end','End order',()=>control('end')));
    }
    return group;
}
export function orderEditor(offer,draft,control,allowChange,material=offer.material) {
    const group=node('details');group.dataset.workshopSection='order-'+offer.repeat;
    const lots=allowChange?`Selected · ${material}. Other lots of the same kind and grade can take over when this lot reaches its reserve.`:`Use only ${material}.`;
    const risk=offer.untested?' A tear ends the order without using a log.':'';
    const cost=offer.repeat==='brace'?'one hide, one rough wood log and the saved strip':'one hide and one rough wood log';
    group.append(node('summary','Plan repeats'),node('p',`${lots} Each kit costs ${cost}.${risk} Work runs while idle in the Village.`));
    for(const [key,label,min] of [['target','Kits',1],['budget','Minutes',1],['reserve','Keep hides',0]]) {
        const input=node('input');input.type='number';input.min=min;input.step=1;
        input.value=draft[key];input.dataset.bindingField=offer.repeat+'-'+key;
        input.oninput=()=>{draft[key]=input.value;};
        group.append(labelControl(input,label));
    }
    const error=node('p');error.setAttribute('role','alert');error.hidden=true;
    group.append(button('start-'+offer.repeat,'Start order',()=>{
        const message=control('start',{offer,target:Number(draft.target),budget:Number(draft.budget),reserve:draft.reserve===''?NaN:Number(draft.reserve)});
        if(message) {
            error.textContent=message;error.hidden=false;
            error.scrollIntoView({block:'nearest',behavior:'instant'});
        }
    }),error);
    return group;
}
