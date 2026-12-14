import {labelControl} from './panel_sections.js';
import {orderProgress} from '../binding_order.js';

const node=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
function button(label,click) {
    const b=node('button',label);
    b.type='button';b.onclick=click;return b;
}
export function orderStatus(order,control) {
    const group=node('div');group.dataset.bindingOrder='';group.className='ui-action-row';
    const reserve=`${order.reserve} ${order.reserve===1?'hide':'hides'}`;
    const label=order.status==='finished'?`Last order · ${orderProgress(order)}`:`${orderProgress(order)} · keep ${reserve}`;
    group.append(node('p',`${label} · ${order.spent} of ${order.budget} min`));
    group.append(node('p',order.status==='working'?`Working · ${order.partial} min on the next kit.`:order.reason));
    if(order.status!=='finished') {
        const working=order.status==='working';
        group.append(button(working?'Pause':'Resume',()=>control(working?'pause':'resume')),button('End order',()=>control('end')));
    }
    return group;
}
export function orderEditor(offer,draft,control,allowChange) {
    const group=node('details');group.dataset.workshopSection='order-'+offer.repeat;
    const lots=allowChange?`Start with ${offer.material}. Other lots of the same kind and grade can follow.`:`Use only ${offer.material}.`;
    const risk=offer.untested?' A tear ends the order without using a log.':'';
    group.append(node('summary','Plan repeats'),node('p',`${lots} Each kit costs one hide and one rough wood log.${risk} Work runs while idle in the Village.`));
    for(const [key,label,min] of [['target','Kits',1],['budget','Minutes',1],['reserve','Keep hides',0]]) {
        const input=node('input');input.type='number';input.min=min;input.step=1;
        input.value=draft[key];input.dataset.bindingField=offer.repeat+'-'+key;
        input.oninput=()=>{draft[key]=input.value;};
        group.append(labelControl(input,label));
    }
    group.append(button('Start order',()=>control('start',{offer,target:Number(draft.target),budget:Number(draft.budget),reserve:draft.reserve===''?NaN:Number(draft.reserve)})));
    return group;
}
