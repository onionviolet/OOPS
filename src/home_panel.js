import {fieldRecord} from './ui/field_record.js';
import {semanticInk} from './ui/semantic_ink.js';
import {moneyText} from './reveal_chain.js';
import {renderWarehouse} from './home_warehouse.js';
import {renderVillageContacts} from './home_contacts.js';
import {renderWashhouse} from './home_washhouse.js';
import {renderHomeWork} from './home_building_panel.js';
import {HOME_WORKERS} from './home_workers.js';
import {centerModes} from './center_modes.js';
import {definePanel} from './panel_kit.js';
import {expandWorkspaceModule} from './workspace_layout.js';
import {registerOwnedWorkPanel} from './adventure_notebook.js';
import {rendered,shownOrDeferred} from './panel_reveal.js';
import {DOMICILE_FURNITURE as F,HOME_PLACES as P,nativeHomeEntries,nativeRoomEntries,HOME_STARTS as S,HOME_IMPROVEMENTS as I,HOME_SUPPLIES,HOME_SITE,HOME_MATERIALS as M,HOME_BUILDINGS as B,HOME_WORLD} from './home_content.js';
import {homeUsable,homeCapacity,homeComfort,homeDescription,householdHomeContext} from './home_model.js';
import {householdPresentation} from './absorb_p23/household/host.js';
import {createHouseholdScene} from './household_scene.js';
import {createMeterBar} from './meter_bar.js';
// Building stays on the page it is ordered from.
registerOwnedWorkPanel((_work,definition)=>definition?.group==='home_work'?'home_panel':null);
const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
const select=label=>{const n=el('select');n.setAttribute('aria-label',label);return n;};
const option=(value,label)=>{const n=el('option',label);n.value=value;return n;};
export function createHomePanel({read,quote,execute}) {
    const panel=el('section');panel.id='home_panel';panel.className='expedition_panel ui-workbench';
    const title=el('h2','Homes and belongings'),notice=el('p');notice.setAttribute('role','status');
    const intro=el('p','Your rights, furnishings and goods stay with each home.');
    const summary=el('p'),homes=select('Inspect residence'),detail=el('div'),start=el('details'),startBody=el('div'),market=el('details'),marketBody=el('div'),history=el('details'),historyBody=el('div'),building=el('details'),buildingBody=el('div');
    start.dataset.homeBeginnings='';start.append(el('summary','Choose a home beginning'),el('p','Optional fresh beginnings. Read the body, home rights and starting goods before choosing. The ordinary Village beginning remains available.'),startBody);
    market.append(el('summary','Village home supplier and lodging'),marketBody);history.append(el('summary','Home history'),historyBody);
    const shortcuts=el('nav');shortcuts.className='ui-panel-shortcuts';shortcuts.setAttribute('aria-label','Residence sections');
    building.append(el('summary','Build a home from the land'),buildingBody);panel.append(title,intro,summary,homes,detail,building,start,market,history,notice);
    let signature='',selected='',view,shopSelection='',shopNode=null,nameDrafts=new Map(),depositSelections=new Map();
    const buttons=new Map();
    function action(parent,id,label,request) {
        let row=buttons.get(id);if(!row){const button=el('button',label),reason=el('small'),wrap=el('div');button.type='button';button.dataset.homeAction=id;wrap.className='ui-action-row';reason.className='ui-action-reason';reason.id='home-action-reason-'+buttons.size;button.setAttribute('aria-describedby',reason.id);wrap.append(button,reason);row={button,reason,wrap,request:null,token:null};buttons.set(id,row);
            button.onpointerdown=()=>{row.token=quote(row.request);};
            button.onclick=()=>{try{const q=row.token||quote(row.request);row.token=null;const result=execute(q);if(result.location&&centerModes().mode==='workspace:homes'){centerModes().back();expandWorkspaceModule('homes');}notice.textContent=q.result.message;signature='';render();}catch(e){notice.textContent=e.message;row.token=null;signature='';render();}};
        }
        row.request=request;row.button.textContent=label;const q=quote(request);row.button.disabled=!q.eligible;row.reason.textContent=q.eligible?'':q.reason;row.reason.hidden=q.eligible;if(row.wrap.parentElement!==parent)parent.append(row.wrap);
    }
    const section=(parent,label)=>{const d=el('details');d.className='ui-panel-section';d.append(el('summary',label));parent.append(d);return d;};
    function render() {
        if(!panel.isConnected||!shownOrDeferred(render,()=>rendered(panel)))return;view=read();const sig=JSON.stringify([view,selected,moneyText(view.context.money)]);if(sig===signature)return;signature=sig;
        summary.textContent=view.visible?`${view.homes.length} home${view.homes.length===1?'':'s'} · ${view.context.body.form} body · ${moneyText(view.context.money)}`:'Your known homes are elsewhere.';
        if(!view.homes.some(h=>h.id===selected))selected=view.here?.id||view.state.primary||view.homes[0]?.id||'';
        const values=view.homes.map(h=>[h.id,`${h.name} · ${h.tenure}${view.here?.id===h.id?' · here':''}`]);
        if(JSON.stringify(values)!==homes.dataset.rows){homes.replaceChildren(...values.map(([id,label])=>option(id,label)));homes.dataset.rows=JSON.stringify(values);}homes.value=selected;homes.hidden=!values.length;
        const active=document.activeElement,focusLabel=panel.contains(active)?active.getAttribute('aria-label'):null,selection=active?.tagName==='INPUT'?[active.selectionStart,active.selectionEnd]:null;
        const oldOpen=[...detail.querySelectorAll('details[open]')].map(n=>n.firstChild.textContent),focused=document.activeElement?.dataset.homeAction;
        detail.replaceChildren();startBody.replaceChildren();historyBody.replaceChildren();
        const c=view.context,h=view.homes.find(h=>h.id===selected);
        if(h) {
            const p=P[h.id],local=view.here?.id===h.id,usable=homeUsable(h,c);
            const comfort=homeComfort(h);
            const furnishings=Object.values(h.fixtures).map(row=>F[JSON.parse(row.key).id]);
            const featured=furnishings.reduce((best, item)=>!best||item.price>best.price?item:best,null);
            const dwelling=fieldRecord(panel.ownerDocument,{kind:'Dwelling Details',name:h.name,nameRole:'place',
                location:{name:p.location,here:local},state:comfort.label,description:homeDescription(h),facts:[
                ['Highest-priced furnishing',featured?.name||'None installed','item'],
                ['Held as',h.tenure],['Owner',h.owner==='player'?'You':h.tenure==='rented'?'Your host':'The household','person'],
                ['Comfort',comfort.score],['Stored goods',Object.values(h.stock).reduce((a,b)=>a+b,0)+' / '+homeCapacity(h),'item'],
                ['Right now',usable?'Ready to use':'Can’t be used: the lodging ran out, or your body can’t use it','state']
            ]});
            detail.append(dwelling);
            if(h.id==='manor'&&local&&usable&&c.body.form==='human')renderWashhouse({host:section(detail,'Shared washhouse'),home:h,c,el,action});
            if(p.period) {const meter=createMeterBar();meter.update({id:'home-rent',kind:'pool',label:'Prepaid lodging',value:Math.max(0,h.paidUntil-c.clock),max:Math.max(p.period,h.paidUntil-c.clock),note:'Time left on your lodging. Renew it yourself; running out adds no debt and keeps your goods.'});detail.append(meter.node);action(detail,'renew:'+h.id,`Renew lodging · ${moneyText(p.price,p.world||HOME_WORLD)} a day`,{type:'renew',home:h.id});}
            if(view.state.primary===h.id)detail.append(el('p','This is your main home.'));else action(detail,'primary:'+h.id,'Make this your main home',{type:'primary',home:h.id});
            if(h.id==='shack'&&h.tenure==='shared')action(detail,'deed:shack',`Buy the Shack deed · ${moneyText(60)}`,{type:'deed',home:'shack'});
            if(h.owner==='player'&&h.tenure==='owned') {const label=el('label','Home name '),input=el('input');input.value=nameDrafts.get(h.id)??h.name;input.oninput=()=>nameDrafts.set(h.id,input.value);input.maxLength=60;input.setAttribute('aria-label','Home name');label.append(input);const rename=el('button','Name your home');rename.type='button';rename.dataset.homeRename='';rename.disabled=!local||!usable||!view.ready;rename.onclick=()=>{try{execute(quote({type:'rename',home:h.id,name:input.value}));nameDrafts.delete(h.id);notice.textContent='Home name saved.';render();}catch(e){notice.textContent=e.message;}};detail.append(label,rename);}
            if(local&&usable&&h.fixtures.hearth&&h.fixtures.tableware)detail.append(el('p',c.craftingKnown?'Home kitchen ready: use Cooking for tier-one meals here.':'Kitchen fitted. Learn the ordinary crafting basics to use its recipes.'));
            if(local&&usable&&h.fixtures.incense)detail.append(el('p',c.meditationKnown?'Quiet practice ready: use the meditation activity here.':'Quiet practice space fitted. Learn Meditation to use it here.'));
            const furniture=section(detail,'Furnishings');
            if(!Object.keys(h.fixtures).length)furniture.append(el('p','No furnishings yet. The home supplier in the Village sells them. Carry one here and you can install it.'));
            for(const [slot,row]of Object.entries(h.fixtures)){const f=F[JSON.parse(row.key).id];const entry=el('p',`${slot}: `);entry.append(semanticInk(el('span',f.name),'item'),document.createTextNode(` · ${row.owner==='player'?'yours':'provided by owner'}. ${f.description}`));furniture.append(entry);action(furniture,`remove:${h.id}:${slot}`,'Pack '+f.name,{type:'remove',home:h.id,slot});}
            for(const [key,n]of Object.entries(c.inventory))if(F[JSON.parse(key).id])action(furniture,`install:${h.id}:${key}`,`Install ${F[JSON.parse(key).id].name} · ${n} carried`,{type:'install',home:h.id,key});
            renderWarehouse({host:detail,view,home:h,el,action});
            const stock=section(detail,`Residence storage · ${h.name} · ${Object.values(h.stock).reduce((a,b)=>a+b,0)}/${homeCapacity(h)}`);
            stock.append(el('p',"Your private goods at this residence, separate from the personal chest in Here → Options. Retrieve them here with Take after returning to this home. Each stored unit uses one capacity unit. Communal furnishings are not yours to sell. Expired lodging permits retrieval."));
            const deposit=select('Carried item to store');for(const [key,n]of Object.entries(c.inventory))deposit.append(option(key,`${c.itemNames?.[key]||JSON.parse(key).id||'Assembled gear'} ×${n}`));
            if(deposit.options.length){if([...deposit.options].some(o=>o.value===depositSelections.get(h.id)))deposit.value=depositSelections.get(h.id);stock.append(deposit);const update=()=>{depositSelections.set(h.id,deposit.value);action(stock,`deposit:${h.id}`,'Store one selected item',{type:'deposit',home:h.id,key:deposit.value});};deposit.onchange=update;update();}
            for(const [key,n]of Object.entries(h.stock))action(stock,`withdraw:${h.id}:${key}`,`Take ${c.itemNames?.[key]||JSON.parse(key).id||'Assembled gear'} · ${n} stored`,{type:'withdraw',home:h.id,key});
            if(B[h.id]&&h.construction){const work=section(detail,'Shelter work and moving');work.append(el('p','Your gathered materials made this shelter. Pack your fixtures and collect goods before dismantling; half the frame and thatch can be reused. Return to the willow stand to gather new lining.'));action(work,'dismantle:'+h.id,'Dismantle and recover reusable material · 10 min',{type:'dismantle',home:h.id});}
            if(h.id==='cottage') {const improvements=section(detail,'Homeowner repairs and rooms');for(const [id,i]of nativeRoomEntries()){if(h.improvements.includes(id))improvements.append(el('p',`${i.name} · complete`));else action(improvements,`improve:${id}`,`${i.name} · ${moneyText(i.coins)} + ${i.wood} Rough wood logs · ${i.minutes} min`,{type:'improve',home:h.id,improvement:id});}}
            if(P[h.id].legacy)detail.append(el('p','The existing hearth and companion controls remain in Here → Options at this home.'));
            if(h.improvements.includes('guestroom')){const room=section(detail,'Worker room and rota');const assigned=Object.entries(view.state.workers||{}).find(([,a])=>a.home===h.id);
                room.append(el('p',assigned?`${HOME_WORKERS[assigned[0]]} occupies this guest room on the ${assigned[1].shift} rota. The same room cannot also lodge Reed.`:'An owned guest room can house one hired human worker. Day rota: 06:00–18:00; night rota: 18:00–06:00. Accepted batches finish before rest; loss of room rights stops unsupported work.'));
                if(assigned)action(room,'worker_release:'+assigned[0],'Release the worker room',{type:'worker_release',home:h.id,worker:assigned[0]});
                for(const [id,label] of Object.entries(HOME_WORKERS))if(c.workers?.[id]?.life==='alive')for(const shift of ['day','night'])action(room,'worker_assign:'+id+':'+shift,`Offer ${label} this room · ${shift} rota`,{type:'worker_assign',home:h.id,worker:id,shift});
            }
            if(h.improvements.includes('guestroom')){const guests=section(detail,'Guest room and lodging');const g=view.state.lodger;guests.append(el('p',g?.home===h.id?`Reed occupies the guest room; ${Math.max(0,g.paidUntil-c.clock)} prepaid minutes, ${g.coins} travel coins left. Your private storage is separate.`:'The guest room is free. A willing traveler can pay from a finite travel purse.'));if(g?.home===h.id){action(guests,'guest_renew','Offer another prepaid day · receive 6 coins',{type:'guest_renew',home:h.id});action(guests,'guest_leave','End the lodging arrangement',{type:'guest_leave',home:h.id});}else action(guests,'invite','Offer Reed the guest room · receive 6 coins',{type:'invite',home:h.id});}
            if(!P[h.id].legacy&&local&&usable&&c.body.form==='human') {
                const household=section(detail,'Hearth and companion'),ctx=householdHomeContext(h,{...c,animalElsewhere:c.legacyAnimal||view.homes.some(other=>other.id!==h.id&&other.household?.animal)});
                const scene=createHouseholdScene(),hv=householdPresentation({household:h.household,context:ctx,furnitureInput:{state:{},residences:view.state,residenceContext:c}});
                scene.update(hv.scene);household.append(scene.node);
                for(const s of hv.sections)for(const a of s.actions)action(household,`household:${h.id}:${a.command.id}`,a.label,{type:'household',home:h.id,action:a.command.id});
                if(!h.household?.animal&&!c.legacyAnimal&&!view.homes.some(other=>other.household?.animal))action(household,'meet:'+h.id,'Meet Moss at this home',{type:'household',home:h.id,action:'meet'});
                if(!h.household?.animal&&c.legacyAnimal)action(household,'move_native_cat:'+h.id,'Bring Moss from your previous local home',{type:'move_native_cat',home:h.id});
                for(const other of view.homes)if(other.id!==h.id&&other.household?.animal)action(household,'move_cat:'+h.id,'Bring Moss from '+other.name,{type:'move_cat',home:h.id,from:other.id});
            }
        } else detail.append(el('p',view.fresh&&c.world==='base.frontier'?'Choose a home beginning below, or see the home supplier in the Village.':nativeHomeEntries().some(([id,p])=>p.legacy&&c.nativeRights?.[id]&&!view.state.properties[id]&&(p.world||'base.frontier')===c.world)?'You already have the use of a home that is not listed here yet. You can list it from this page while you are there.':c.world==='base.frontier'?'See the home supplier in the Village. You can also earn the use of the Shack as you play.':'No home of yours is listed here.'));
        for(const [id,p]of nativeHomeEntries())if(p.legacy&&c.nativeRights?.[id]&&!view.state.properties[id]&&c.location===p.location)action(detail,'register:'+id,'Register this existing home in Homes',{type:'register',home:id});
        buildingBody.replaceChildren();building.hidden=c.world!=='base.frontier';
        buildingBody.append(el('p',`Travel to ${HOME_SITE}. Nobody has claimed it, and it offers forked branches for a nest, dry diggable roots for a burrow and a clearing for a lean-to. Materials are gathered in small carried bundles; building takes materials and time, but no coins.`));
        if(c.location===HOME_SITE){
            for(const [id,m]of Object.entries(M))if(m.forms.includes(c.body.form))action(buildingBody,'gather:'+id,`Gather ${m.name.toLowerCase()} · ${m.minutes} min`,{type:'gather',item:id});
            for(const [id,b]of Object.entries(B))if(b.form===c.body.form){buildingBody.append(el('p',b.reason));action(buildingBody,'build:'+id,`${b.name} · ${Object.entries(b.costs).map(([id,n])=>`${n} ${M[id].name}`).join(' + ')||'your paws'} · ${b.minutes} min`,{type:'build',home:id});}
        }
        if(c.location===HOME_SITE||view.here)action(buildingBody,'weave_lining','Weave dry lining · 3 dry grass bundles · 8 min',{type:'weave_lining'});
        renderHomeWork({view,body:buildingBody,detail,h,el,section,action});
        shortcuts.replaceChildren();
        for(const [label,match]of [['Washhouse','Shared washhouse'],['Hearth','Hearth and companion'],['Household','Family, staff'],['Storage','Residence storage'],['Furnishings','Furnishings'],['Rooms','Homeowner repairs'],['Guest room','Guest room and lodging'],['Worker room','Worker room and rota'],['Shelter','Shelter work and moving']]){
            const target=[...detail.querySelectorAll('details')].find(n=>n.firstElementChild?.textContent.startsWith(match));
            if(target){const b=el('button',label);b.type='button';b.dataset.homeSection=label;b.onclick=()=>{target.open=true;target.firstElementChild.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:'instant'});};shortcuts.append(b);}
        }
        if(h)detail.querySelector('.field-record').append(shortcuts);
        start.hidden=!view.fresh;
        if(view.fresh)action(startBody,'ordinary','Keep your ordinary beginning',{type:'ordinary'});
        if(view.fresh)for(const [id,p]of Object.entries(S)){startBody.append(el('p',p.text));action(startBody,'start:'+id,'Begin as '+p.label,{type:'start',profile:id});}
        market.hidden=c.world!=='base.frontier'||c.location!=='Village';
        if(!market.hidden&&view.homes.some(h=>h.id==='manor'))renderVillageContacts({host:marketBody,view,action});
        if(!view.state.properties.manor)action(marketBody,'institution_join','Join the household as a provision worker and student',{type:'institution_join'});
        for(const [id,p]of nativeHomeEntries())if(!['family','manor'].includes(id)&&!p.legacy&&!B[id])action(marketBody,'acquire:'+id,`${p.tenure==='rented'?'Rent':p.price?'Buy':'Settle'} ${p.name} · ${moneyText(p.price)}${p.period?' a day':''}`,{type:'acquire',home:id});
        const shop=shopNode||(shopNode=select('Furnishing to buy'));if(!shop.options.length)for(const [id,f]of Object.entries({...Object.fromEntries(Object.entries(F).filter(([,f])=>!f.registered)),...HOME_SUPPLIES}))shop.append(option(id,`${f.name} · ${moneyText(f.price)}`));if(shopSelection)shop.value=shopSelection;if(shop.parentElement!==marketBody)marketBody.append(shop);const updateShop=()=>{shopSelection=shop.value;action(marketBody,'buy','Buy selected furnishing',{type:'buy',item:shop.value});};shop.onchange=updateShop;updateShop();
        for(const row of view.state.ledger.slice().reverse())historyBody.append(el('p',`Minute ${row.at}: ${row.text}`));
        for(const d of detail.querySelectorAll('details'))if(oldOpen.includes(d.firstChild.textContent))d.open=true;
        if(focused)buttons.get(focused)?.button.focus({preventScroll:true});
        if(focusLabel){const input=[...panel.querySelectorAll('input,select')].find(n=>n.getAttribute('aria-label')===focusLabel);if(input){input.focus({preventScroll:true});if(selection&&input.tagName==='INPUT')input.setSelectionRange(...selection);}}
    }
    homes.onchange=()=>{selected=homes.value;signature='';render();};
    definePanel({id:'homes',title:'Homes',role:'actions',node:panel,home:document.getElementById('main_content'),defaultDock:'center',discovered:()=>read().visible,eligible:()=>read().visible});
    render();return {render,open:()=>expandWorkspaceModule('homes')};
}
