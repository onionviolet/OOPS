import {definePanel} from './panel_kit.js';
import {observerView} from './observer_view.js';
import {addSavedPurse} from './money.js';
import {travelerSourceHint} from './traveler_source_hint.js';
import {storyRecap} from './lore_history_view.js';
import {boardFor} from './quest_generator.js';
import {wantNeeds} from './quest_needs.js';
import {planStoryRequest,publishStoryRequest,salientRequestPerson,validateStoryRequests} from './story_requests.js';
import {createGeneratedPeople,advanceGeneratedPeople,validateGeneratedPeople,generatedPeopleView,interactGeneratedPerson,travelerTalk} from './generated_people.js';
import {ensureWorldHistory,villageHistoryContext,originLine,historyBrief} from './world_history_consumers.js';
import {villageAuthoredNames} from './name_grammar.js';
import {nextDeparture,patchRequest} from './traveler_supplies.js';
import {menderStock,peltHandover,showToolRoll} from './ui/traveler_supplies.js';
import {stamp} from './ui/binding_choice.js';
let current=null;
export function restoreGeneratedPeople(save) {if(save.generated_people?.storyRequests&&!save.expansion)throw Error('Remembered requests require their history owner.');validateStoryRequests(save.generated_people,save.expansion);current=save.generated_people==null?null:structuredClone(validateGeneratedPeople(save.generated_people));}
/** Met travelers who asked for a pelt: whether they are here still waiting, and when they next leave. */
export function menders(at) {
    if(!current)return [];
    return generatedPeopleSnapshot(at).people.filter(p=>p.met&&!p.resident&&patchRequest(p.goal))
        .map(p=>({id:p.id,name:p.name,open:p.status!=='on_road'&&!p.goal.fulfilled,leaves:nextDeparture(p,at)}));
}
export function generatedPeopleSnapshot(at) {return advanceGeneratedPeople(current,at);}
const node=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
// Registration lives here, independent of simulation_content and authored households.
export function registerGeneratedPeople({read,save,persist,authoredNames=[],itemKey,canSupply,supplyStock,publishSupply,publishReward,publishMint,publishCost,holdOffer=()=>''}) {
    const panel=node('details');panel.id='generated_people_panel';panel.append(node('summary','Village travelers'));
    const status=node('p'),body=node('div');panel.append(status,body);let signature;const expanded=new Set();
    status.setAttribute?.('role','status');
    const choices=new Map(),collapsed=new Set();
    let roster;
    function review(id){
        const row=body.querySelector?.('[data-generated-person="'+id+'"]');
        if(!row)return;
        expanded.add(id);collapsed.delete(id);row.open=true;
        const field=row.querySelector('[data-pelt-handover] select:not(:disabled)')||row.querySelector('summary');
        row.scrollIntoView?.({block:'nearest'});field?.focus();
    }
    function act(id,action,chosen) {
        if(action==='review'){review(id);return;}
        try {
            const context=read();if(!context.canWrite||!context.inVillage||context.busy)throw Error('Meet travelers in Village when you are free to talk and save.');
            const envelope=JSON.parse(save());let next,reward=0,key=null,quantity=1;
            if(action==='enroll') {if(current)throw Error('Travelers already enrolled.');ensureWorldHistory(envelope.expansion);next=createGeneratedPeople(context.seed,context.at,[...villageAuthoredNames,...authoredNames],envelope.expansion?.streams?envelope.expansion:null,{revision:2,index:context.supplyIndex,context:{money:envelope.character.money,season:context.season,weather:context.weather,history:villageHistoryContext(envelope.expansion)}});}
            else {
                const base=generatedPeopleSnapshot(context.at),p=base.people.find(p=>p.id===id);
                if(action==='help') {
                    quantity=p.goal.quantity??1;
                    key=patchRequest(p.goal)&&supplyStock?chosen:itemKey(p.goal.item);
                    if(patchRequest(p.goal)&&(!key||envelope.favourite_items?.[key]))throw Error('Choose an available pelt for this mender.');
                    if(!canSupply(key,quantity))throw Error(`Bring ${quantity===1?'one':quantity} ${p.goal.item} from your own inventory.`);
                    const inventory=envelope.inventories.person.main_character;
                    if(!(inventory[key]?.count>=quantity))throw Error('That supply is no longer available.');
                    inventory[key].count-=quantity;if(!inventory[key].count)delete inventory[key];
                }
                ({state:next,reward}=interactGeneratedPerson(base,id,action,{inVillage:context.inVillage,suppliedItem:key?p.goal.item:null,suppliedQuantity:quantity,supplyKey:key}));
            }
            envelope.generated_people=next;addSavedPurse(envelope,reward,`generated people: ${action}`);
            persist(JSON.stringify(envelope)); // No native reward or cost before durable publication.
            if(key)publishSupply(key,quantity);if(reward)publishReward(reward,`generated people: ${action}`);
            status.textContent=action==='help'?`Supply delivered. Earned ${reward} wood coins.`:action==='enroll'?'Two travelers have arrived. Another will follow tomorrow.':action==='settle'?'They choose to settle in Village.':action==='talk'?travelerTalk(current.people.find(p=>p.id===id)):'Meeting remembered.';
            if(key)choices.delete(id);
        } catch(e){status.textContent=e.message;}
        render();if(id)review(id);
    }
    function requestAct(action,id=null,cause=null,issuer=null,chosen=null) {
        try {const c=read();if(!c.canWrite||!c.inVillage||c.busy)throw Error('Finish your current activity in the writable Village tab.');
            const envelope=JSON.parse(save()),r=current?.storyRequests?.requests.find(r=>r.id===id);
            const key=action==='deliver'?(r.kind==='unique'?r.unique.key:chosen??itemKey(r.item)):null;if(key&&!canSupply(key,r.quantity))throw Error('Bring the requested available supply.');
            const plan=planStoryRequest(envelope,{action,id,itemKey:key,cause,issuer,canSupply});publishStoryRequest(plan,{persist,publishSupply,publishReward,publishMint,publishCost});
            if(r)choices.delete(r.issuer);
            status.textContent=action==='lose'&&cause!=='destroyed'?`Noted as ${cause}. The reserved fee stays safe; you may reclaim it.`:action==='lose'||action==='abandon'?'The request failed. The reserved fee went back to the traveler.':action==='reclaim'?`Reclaimed for ${plan.cost} wood coins.`:action==='raise_unique'?'A traveler asks for a named keepsake.':action==='deliver'?`Supply delivered; ${plan.reward} wood coins released from the reserved fee.`:action==='decline'?'Request declined. Reserved coins returned; ordinary play continues.':'Request remembered.';
        }catch(e){status.textContent=e.message;}signature=null;render();if(issuer)review(issuer);
    }
    function requestButton(text,action,id,disabled,cause=null,issuer=null){const b=node('button',text);b.type='button';b.dataset.storyRequest=action;if(id)b.dataset.requestId=id;if(cause)b.dataset.cause=cause;b.disabled=disabled;b.addEventListener('click',()=>requestAct(action,id,cause,issuer));return b;}
    function button(text,id,action,disabled=false){const b=node('button',text);b.type='button';b.dataset.generatedAction=action;b.dataset.personId=id||'';b.disabled=disabled;b.addEventListener('click',()=>act(id,action));return b;}
    function handover(person,stock,disabled,request){
        const choice=choices.get(person.id);
        let selected=choice?.request===request?.id?choice?.key||'':'';
        if(!stock.some(r=>r.key===selected&&r.available)){selected='';choices.delete(person.id);}
        const commit=node('button',request?'Deliver Rat pelt':'Give Rat pelt');
        commit.type='button';
        if(request){commit.dataset.storyRequest='deliver';commit.dataset.requestId=request.id;}
        else{commit.dataset.generatedAction='help';commit.dataset.personId=person.id;}
        commit.addEventListener('click',()=>{
            if(!selected||commit.isConnected===false)return;
            if(request)requestAct('deliver',request.id,null,person.id,selected);else act(person.id,'help',selected);
        });
        return peltHandover({person,stock,helper:holdOffer(person.id),reserved:!!request,disabled,commit,selected,choose:key=>{selected=key;choices.set(person.id,{key,request:request?.id});}});
    }
    function render() {
        const c=read(),people=generatedPeopleSnapshot(c.at),view=generatedPeopleView(people);
        const identity=people&&[people.seed,people.enrolledAt,people.rng].join('/');
        if(roster!==identity){
            if(roster!=null)status.textContent='';
            choices.clear();expanded.clear();collapsed.clear();roster=identity;signature=null;
        }
        const mender=supplyStock&&view.find(p=>patchRequest(p.goal)&&!p.goal.fulfilled);
        const stock=mender?menderStock(mender.goal,supplyStock(),canSupply):[];
        const encounters=observerView(c.expansion).facts()['storylets.enabled']===true;
        const next=JSON.stringify([view,current?.storyRequests,c.expansion?.loreHistory,c.supplyIndex,c.money,c.canWrite,c.inVillage,c.busy,stock,encounters,mender&&holdOffer(mender.id)]);
        panel.hidden=!c.inVillage&&!current;
        if(signature!==next){signature=next;body.replaceChildren();const disabled=!c.canWrite||!c.inVillage||c.busy;
            const brief=historyBrief(c.expansion);if(brief){const b=node('p',brief);b.dataset.historyBrief='1';body.append(b);}
            if(!current){body.append(node('p','Listen for travelers on the Village road. This starts new visits from now; your existing neighbors keep their lives.'),button('Welcome road travelers',null,'enroll',disabled));}
            if(current){const raw=people.people,needs=wantNeeds(raw,{world:'village',pending:(current.storyRequests?.requests||[]).filter(r=>['offered','accepted'].includes(r.status)).map(r=>r.issuer)});
                const board=boardFor({worldSeed:c.seed,world:'village',day:Math.floor(c.at/1440),needs});
                if(board.length){body.append(node('h4','Leads from what Village needs'));for(const q of board){const card=node('section');card.dataset.questCard=q.id;card.append(node('strong',q.title));
                    const key=q.route.personId,patch=!!supplyStock&&patchRequest(view.find(p=>p.id===key)?.goal);
                    if(patch)card.dataset.patchLead=key;
                    else card.append(node('p',`${q.lead}: ${q.cause.why}`));
                    card.append(current.storyRequests?requestButton('Ask about the need','raise',null,disabled,null,key):
                        button(patch?'Review pelts':`Give ${q.route.item}`,key,patch?'review':'help',disabled||raw.find(p=>p.id===key)?.status==='on_road'));body.append(card);}}}
            const activeRequests=[];
            for(const p of view){
                const patch=!!supplyStock&&patchRequest(p.goal);
                const request=patch&&current?.storyRequests?.requests.find(r=>r.kind!=='unique'&&r.issuer===p.id&&['offered','accepted'].includes(r.status));
                const row=node('details');row.dataset.generatedPerson=p.id;
                row.open=expanded.has(p.id)||!!request&&!collapsed.has(p.id);
                const activity=p.status==='on_road'?'Away on the road':request?'Rat pelt · '+request.status:c.inVillage&&p.toolRoll?
                    (p.toolRoll.patchedAt!=null?'Tool roll patched':'Pelt set aside'):p.status+' · '+p.action;
                row.append(node('summary',p.name+', '+p.role+' · '+activity));
                row.addEventListener('toggle',()=>{
                    if(!row.isConnected)return;
                    if(row.open){expanded.add(p.id);collapsed.delete(p.id);}
                    else{expanded.delete(p.id);collapsed.add(p.id);}
                });
                const away=disabled||p.status==='on_road';
                if(!p.met)row.append(button('Meet traveler',p.id,'meet',away));
                else {
                    if(p.returnAt)row.append(node('p','Expected back '+stamp(p.returnAt)+'.'+(request?' The fee stays reserved.':'')));
                    if(patch&&!p.goal.fulfilled){
                        if(!current?.storyRequests)row.append(handover(p,stock,away));
                        else if(request){
                            const offer=node('section');offer.dataset.storyRequestRow=request.id;
                            if(request.status==='accepted')offer.append(handover(p,stock,away,request));
                            else offer.append(node('p',p.goal.fiction),node('p',`One rat pelt · ${request.held} wood coins reserved · No deadline`),
                                requestButton('Take request','take',request.id,away,null,p.id));
                            offer.append(requestButton('Decline request','decline',request.id,away,null,p.id));
                            row.append(offer);
                        }else row.append(requestButton('Ask about the patch','raise',null,away,null,p.id));
                    }
                    if(p.toolRoll&&c.inVillage)row.append(showToolRoll(p));
                    if(p.origin)row.append(node('p',originLine(p.origin)));
                    row.append(node('p',`Known traits: ${p.traits.join(', ')||'none yet'}. ${p.undiscovered} undiscovered. Need: ${p.need}.`));
                    if(p.goal.quantity&&!p.goal.fulfilled&&(!patch||!stock.length)){const hint=travelerSourceHint(p.goal,c.supplyIndex,{money:c.money});const line=node('p',`Supply reach: ${hint.band}. ${hint.line}`);line.dataset.travelerSource=p.id;row.append(line);}
                    if(p.undiscovered)row.append(button('Talk for a while',p.id,'talk',away));
                    if(!p.goal.fulfilled&&!current?.storyRequests&&!patch){row.append(node('p',`Request: bring ${p.goal.quantity??'one'} ${p.goal.item}. ${p.goal.fiction??''} Reward: ${p.goal.reward} wood coins from their purse.`),button(`Give ${p.goal.item}`,p.id,'help',away));}
                    else if(p.goal.fulfilled) {row.append(node('p','Remembers: you helped with supplies.'));if(p.status!=='resident')row.append(button('Offer a place in Village',p.id,'settle',away));}
                }
                const recap=storyRecap(c.expansion||{},p.id);
                if(p.met&&recap){
                    const line=node('p',recap.line);line.dataset.storyRecap=p.id;
                    const history=patch?node('details'):row;
                    if(patch){history.append(node('summary','Request history'));row.append(history);}
                    history.append(line,node('small',`Basis: ${recap.basis.join(', ')}. ${recap.coverage}`));
                }
                if(request)activeRequests.push(row);
                else body.append(row);
            }
            // Keep an accepted handover and both choices above the public
            // history even when Here opens the row from a narrow column.
            if(activeRequests.length)body.prepend(...activeRequests);
            if(current){const requests=current.storyRequests;
                if(!requests){
                    body.append(requestButton('Begin remembered requests','enable',null,disabled));
                    if(!encounters)body.append(node('small','For a reserved fee, speak to the elder and start Village encounters in Notebook › People.'));
                }
                else {body.append(node('h4','Remembered supply requests'));
                    const candidate=salientRequestPerson(generatedPeopleSnapshot(c.at),c.expansion);if(candidate)body.append(requestButton('Ask about a supply need','raise',null,disabled));body.append(requestButton('Ask about a named keepsake','raise_unique',null,disabled));
                    for(const r of requests.requests){const p=view.find(p=>p.id===r.issuer);if(!p?.met)continue;const row=node('section');row.dataset.storyRequestRow=r.id;
                        if(supplyStock&&patchRequest(p.goal)&&r.kind!=='unique'){
                            if(!['offered','accepted'].includes(r.status)){
                                row.append(node('p',p.name+' · Rat pelt · '+(r.status==='delivered'?'Paid ':'Declined · Returned ')+r.reward+' wood coins'));
                                body.append(row);
                            }
                            continue;
                        }
                        if(r.kind==='unique')row.append(node('p',`${p.name}: wants ${r.item} back${r.unique.credit==='early'?' (you already had it when you took the request)':''}. ${r.status}${r.unique.state==='lost'?`, ${r.unique.cause}`:''}. ${r.held} wood coins reserved; reward ${r.reward}. No deadline or absence cost.`));else row.append(node('p',`${p.name}: requested ${r.revision===1?'one':r.quantity} ${r.item} for journey supplies. ${p.goal.fiction??''} ${r.status}. ${r.held} wood coins reserved; reward ${r.reward}. No deadline or absence cost.`));
                        if(r.revision===2&&r.kind!=='unique'){const hint=travelerSourceHint(p.goal,c.supplyIndex,{money:c.money});const line=node('p',`Supply reach: ${hint.band}. ${hint.line} Fee agreed at ${p.goal.band} reach; it stays ${r.reward} coins.`);line.dataset.requestSource=r.id;row.append(line);}
                        const away=disabled||p.status==='on_road';
                        if(r.status==='offered')row.append(requestButton('Take request','take',r.id,away));
                        if(r.status==='accepted')row.append(requestButton(`Deliver ${r.item}`,'deliver',r.id,away||r.kind==='unique'&&!canSupply(r.unique.key,1)));
                        if(r.kind==='unique'&&r.status==='accepted'){const held=canSupply(r.unique.key,1);if(!held&&r.unique.state==='extant')for(const c of ['lost','stolen','destroyed'])row.append(requestButton(`Report ${c}`,'lose',r.id,away,c));if(r.unique.state==='lost'){row.append(requestButton(`Reclaim (${Math.max(1,Math.ceil(r.reward/4))} coins)`,'reclaim',r.id,away||c.money<Math.max(1,Math.ceil(r.reward/4))),requestButton('Give up','abandon',r.id,away));}}
                        if(['offered','accepted'].includes(r.status))row.append(requestButton('Decline request','decline',r.id,away));
                        const recap=storyRecap(c.expansion,p.id);if(recap){const line=node('p',recap.line);line.dataset.storyRecap=p.id;row.append(line,node('small',`Basis: ${recap.basis.join(', ')}`));}body.append(row);
                    }
                }
            }
        }
    }
    definePanel({id:'village-travelers',title:'Village travelers',role:'records',node:panel,home:document.getElementById('main_content'),defaultDock:'center',after:'records',discovered:()=>!panel.hidden,eligible:()=>!panel.hidden});
    render();const timer=setInterval(render,1000);return {render,destroy:()=>{clearInterval(timer);panel.remove();}};
}
