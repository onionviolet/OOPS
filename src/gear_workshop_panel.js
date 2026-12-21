import {orderEditor,orderStatus} from './ui/binding_order.js';
import {kitPicker,kitUseSection,treatedHistory} from './ui/kit_use.js';
import {SALVAGE} from './absorb_p23/salvage/salvage.js';
import {bindingLabels,bindingOptions,fillBindingPicker,repeatChoice,repeatReceipt,showRepeatChoice} from './ui/binding_choice.js';
import {preparationTerms} from './material_treatment.js';
import {definePanel} from './panel_kit.js';
import {GEAR_ACTIONS} from './gear_work.js';
import {panelSection,labelControl,quotedActionList} from './ui/panel_sections.js';
import {getAffix} from './gear_affixes.js';
import {renderReforgePreview,renderReforgeResult} from './ui/reforge_preview.js';
import {renderBenchNext} from './ui/bench_form.js';
import {nextRows, workspaceRoutes} from './making_next.js';
// MKC5: where a worked piece goes next. The bench keeps its own three sections (its layout waits on Weibao's bench answer).
export function lastBindingLine(previous,kind) {
    // Old entries record the outcome in prose only, including failed folds.
    const label=kind==='cut'?'Last cut':kind==='try'?'Last try':kind==='kit'?'Last kit':'Last result';
    return label+' · '+previous;
}
// Saving a fold does not teach the player how another kind of hide behaves.
export function bindingActionLabel(label,offer) {
    if(!offer.eligible)return label;
    const result=offer.untested?'untested':offer.outcome==='strip'?'one strip':
        `${offer.outcome==='partial'?'weak ':''}kit quality ${offer.quality}`;
    return `${label} · ${offer.minutes} min · ${result}`;
}
const bindingCost=offer=>offer.untested?'A tear costs the hide and time, but no log.':offer.waste;
export const gearNextRoutes = item => item ? [
    {label: 'Wear it', fact: `${item.name} returns to your carried gear; equip it in Inventory`, panel: 'belongings'},
    {label: 'Carve a rune tablet to fight with it', fact: 'a worn tablet or a charged strip adds to the fight', panel: 'rune-bench'},
    {label: 'Sell it', fact: 'a place with a trader buys carried gear', panel: 'local-actions'},
] : [];
const el = (tag, text) => {const n = document.createElement(tag); if(text != null) n.textContent = text; return n;};
const labels = {attack_points:'Attack precision',cold_tolerance:'Cold tolerance',crit_resistance:'Critical resistance',damage_taken:'Damage taken',min_damage_share:'Minimum share of a hit',stamina_efficiency:'Stamina efficiency',attack_speed:'Attack speed',attack_power:'Attack power'};
const select = label => {const n = el('select'); n.setAttribute('aria-label', label); return n;};
const choice = (value, label) => {const n = el('option', label); n.value = value; return n;};
// OOPS-R2 prototype flag: off by default, so the shipped bench is unchanged until Weibao adopts it.
const FLAG='yair.benchCompare';
export const compareOn=()=>{try{return localStorage.getItem(FLAG)==='1'||new URLSearchParams(location.search).has('bench_compare');}catch{return false;}};
function compareToggle() {
    const label=el('label'),box=el('input');box.type='checkbox';box.checked=compareOn();box.dataset.benchCompareToggle='';
    box.onchange=()=>{try{box.checked?localStorage.setItem(FLAG,'1'):localStorage.removeItem(FLAG);}catch{}box.dispatchEvent(new CustomEvent('bench-compare',{bubbles:true}));};
    label.append(box,document.createTextNode(' Compare routes (prototype)'));return label;
}
// One line per known route for this hide: route · result · loss · time, a button, and the math on demand.
// A list, not a table: the bench column is too narrow for columns.
export function compareTable(compare,{fold,batch}) {
    const wrap=el('div');wrap.dataset.benchCompare='';
    wrap.append(el('p',compare.title));
    for(const row of compare.rows) {
        const line=el('div');line.className='ui-action-row';line.dataset.compareRow=row.id;
        const text=[row.route,row.reason&&!row.act&&row.reason!==row.result?`${row.result} (${row.reason})`:row.result,row.loss,row.time].filter(Boolean).join(' · ');
        if(row.act){const go=el('button',text);go.type='button';go.dataset.quotedAction=row.id;go.onclick=()=>(row.id.startsWith('batch:')?batch:fold)(row.id);line.append(go);}
        else line.append(el('p',text));
        if(row.math){const m=el('details');m.dataset.workshopSection='math-'+row.id;m.append(el('summary','Math'),el('p',row.math));line.append(m);}
        wrap.append(line);
    }
    return wrap;
}
export function createGearWorkshopPanel({read, quote, execute, prepareHide,repairer,rememberBinding,controlOrder,enroll,openMeadow,inspectGarment,reclaim}) {
    const panel = el('section'); panel.id = 'gear_workshop'; panel.className = 'expedition_panel';
    const maker = select('Maker'), items = select('Carried gear'), action = select('Gear process'), material = select('Process material'), role = select('Material role'), slot = select('Structural component');
    const affix=select('Inscription to reroll');
    const focus = select('Process control');
    focus.append(choice('', 'Work by hand'), choice('focus', 'Use measured focus for precision'));
    const inspect = el('div'), details = el('div'), notice = el('p'), run = el('button', 'Apply quoted process'), hides = el('div'), outcome = el('div');
    let fresh = null; // PS249: the mark just struck, shown old beside new until kept or hammered back
    panel.classList.add('ui-workbench');panel.addEventListener('bench-compare',()=>{signature='';render();});
    const subject=panelSection('1 · Current item'), process=panelSection('2 · Plan the change'), review=panelSection('3 · Quoted change and cost');
    const subjectFields=el('div'),processFields=el('div');subjectFields.className=processFields.className='ui-field-grid';
    subjectFields.append(labelControl(maker,'Maker'),labelControl(items,'Carried equipment'));
    processFields.append(labelControl(action,'Process'),labelControl(material,'Material'),labelControl(role,'Material role'),labelControl(slot,'Component to replace'),labelControl(focus,'Process control'),labelControl(affix,'Inscription to reroll'));
    subject.body.append(subjectFields,inspect);process.body.append(processFields);review.body.append(details,run,outcome);
    run.type = 'button'; run.dataset.gearCommit = ''; notice.setAttribute('role', 'status');
    const intro=el('p', 'Work on carried gear. Materials, process and maker control decide the result. Unequip an item before changing it.');
    panel.append(el('h2', 'Gear workshop'), intro,
        subject.node,process.node,review.node,notice,hides);
    for(const [id, label] of Object.entries(GEAR_ACTIONS)) action.append(choice(id, label));
    const lot=select('Treated pelt lot');
    const raw=select('Raw hide for binding');
    raw.onchange=()=>{
        if(lastRepeat)lastRepeat.reviewed=true;
        signature='';render();
        // The first choice adds the offers below the old end of the panel.
        // Bring their costs into view without moving focus off the picker.
        if(raw.value)part('binding')?.scrollIntoView({block:'nearest',behavior:'instant'});
    };
    const drafts=new Map(),orderDrafts=new Map();
    const kitSelection={open:false};
    let kitError;
    function chooseKit(field,value) {
        kitSelection[field]=value;
        kitError='';
        signature='';render();
        if(field==='open'&&value)part('kit-use')?.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    function useKit(offer,operation) {
        try {
            if(operation==='inspect')kitSelection.itemKey=inspectGarment(offer.item.key);
            else {reclaim(offer);kitSelection.itemKey='';}
            kitError='';
        } catch(e) {kitError=e.message;}
        signature='';render();
        focusHeading(part('kit-use'));
        part('kit-use')?.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    let selectedLot,lastLocation,focusRepeat=true,reviewingBinding=false,hideLabels,treatedLabels,lastRepeat;
    lot.onchange=()=>{selectedLot=lot.value; signature=''; render();};
    let signature = '', q;
    const request = () => ({maker: maker.value||'player',action: action.value, key: items.value, material: material.value, role: role.value, slot: slot.value,affix:affix.value,
        ...(['quench','temper'].includes(action.value) && focus.value ? {focus: true} : {})});
    const fill = (node, rows, empty) => {const value = node.value; node.replaceChildren(choice('', empty), ...rows.map(([id,name]) => choice(id, name))); if(rows.some(([id]) => id === value)) node.value = value;};
    const part=id=>[...panel.querySelectorAll('[data-workshop-section]')].find(n=>n.dataset.workshopSection===id);
    const focusHeading=section=>{
        const heading=section?.firstElementChild;
        if(!heading)return;
        if(heading.tagName!=='SUMMARY')heading.tabIndex=-1;
        heading.focus({preventScroll:true});
    };
    // Use the same terms as the spend check. A new time for a prospective
    // output must not replace the button between pointer down and pointer up.
    const displayTerms=(key,value)=>(key==='quote'||key==='repeat')&&value&&typeof value==='object'
        ? preparationTerms(value) : value;
    function render() {
        if(!panel.isConnected) return;
        const view = read({selectedLot,bindingKey:raw.value,kitSelection}), sig = JSON.stringify([view, request()],displayTerms);
        if(sig === signature) return;
        signature = sig;
        const returned=lastLocation&&lastLocation!=='Village'&&view.maker.location==='Village'&&view.maker.world==='base.frontier';
        lastLocation=view.maker.location;
        const openGroups=new Set([...panel.querySelectorAll('details[open]')].map(n=>n.dataset.actionGroup||n.dataset.workshopSection).filter(Boolean));
        const active=panel.contains(document.activeElement)?document.activeElement:null;
        const heading=active?.matches('summary,h3')&&active.parentElement.dataset.workshopSection;
        const focused=active?.dataset.quotedAction;
        const editing=active?.dataset.bindingField;
        const cursor=editing && active.selectionStart;
        fill(maker,(view.makers||[{id:'player',name:'You',skill:view.maker.skill}]).map(m=>[m.id,`${m.name} · Forging ${m.skill}`]),'Choose maker');
        if(!maker.value)maker.value='player';
        fill(items, view.rows.map(r => [r.key, `${r.name} · ${r.quality}% quality · ${r.count} carried`]), 'Choose carried equipment');
        fill(material, view.materials.map(r => [r.key, `${r.name} ×${r.count}`]), 'Choose material when needed');
        fill(role, view.roles.map(r => [r,r]), 'Choose role');
        const item = view.rows.find(r => r.key === items.value);
        fill(slot, Object.entries(item?.components || {}), 'Choose component to replace');
        inspect.replaceChildren();
        if(item) {
            inspect.append(el('p', `Condition ${item.condition.toFixed(2)}/${item.max} · meaningful uses ${item.uses} · treatment ${item.work?.treatment.stage || 'untreated'}`));
            for(const [s,id] of Object.entries(item.components)) inspect.append(el('p', `${s}: ${id}`));
            if(item.need?.below != null) inspect.append(el('p', item.need.active ? `Cold need: air ${item.need.temperature}° chills this metal armor; hits wear it ×${item.need.factor}${item.need.insulation ? ` (lining insulates ${Math.round(item.need.insulation * 100)}%)` : ', a warm lining would insulate it'}.` : `Cold need: below ${item.need.below}° unlined metal armor wears faster; ${item.need.insulation ? 'a lining insulates it' : 'it needs a warm lining'}.`));
            if(item.properties) inspect.append(el('p', `Material hardness ${item.properties.strength.toFixed(1)} · toughness ${item.properties.toughness.toFixed(1)} · wear ×${item.properties.scale.toFixed(3)}`));
            for(const row of item.contributions) inspect.append(el('p', `${row.label}: ${labels[row.stat] || row.stat} ${row.multiplier != null ? '×' + row.multiplier : (row.flat >= 0 ? '+' : '') + row.flat}`));
            const history = item.work?.history || [];
            if(history.length) {const h = el('details'), summary = el('summary', `Work history (${history.length})`); h.append(summary); for(const r of history) h.append(el('p', `${r.action} · ${r.maker} · ${r.location} · game minute ${r.at}`)); inspect.append(h);}
        } else inspect.append(el('p',view.rows.length?'Select a carried item to inspect its condition, materials and existing work.':'No component-built gear is carried. This bench works on weapons, shields and assembled armor with replaceable parts. Simple clothing has no such parts here. Unequip suitable worn gear in Inventory first.'));
        const a = action.value;affix.hidden=a!=='reroll';fill(affix,(item?.affixes||[]).filter(a=>a.s!=='mechanism').map(a=>[a.id,`${getAffix(a.id)?.name||a.id} ${a.v}`]),'Choose rolled inscription');
        focus.hidden = !view.focusKnown || !['quench','temper'].includes(a) || maker.value !== 'player';
        if(focus.hidden) focus.value = '';
        material.hidden = !['attach','swap','repair','fieldRepair','quench','socket','reforge'].includes(a);
        role.hidden = !['attach','detach'].includes(a); slot.hidden = a !== 'swap';
        q = quote(request()); run.disabled = !q.eligible;
        run.setAttribute('aria-describedby','gear-workshop-quote');details.id='gear-workshop-quote';
        details.replaceChildren(el('p', q.eligible ? q.summary : q.reason), el('p', 'Reviewing this item changes nothing. Applying the process rechecks this exact item, material and quote.'));
        const local=panelSection('Local repairer',{description:view.practice?null:view.repairerStatus}),treatments=panelSection('Prepare hides',{description:'Choose a treatment to see its material needs and result.',disclosure:true});
        local.node.dataset.workshopSection='repairer';
        if(view.practice){
            const help=el('details');
            help.dataset.workshopSection='cloth-practice';
            const pen=el('button','Visit Meadow pen'),cloth=el('button','Review Wool cloth');
            pen.type=cloth.type='button';
            pen.onclick=openMeadow;
            cloth.dataset.knownRecipe=encodeURIComponent(JSON.stringify({category:'crafting',subcategory:'items',recipe_id:'Wool cloth'}));
            const {level,wool,prices,minutes}=view.practice;
            const costs=prices.length?' · '+prices.join(' · '):'';
            help.append(el('summary',view.repairerStatus),
                el('p','Your Tinkering is '+level+'. Reclaim a spare garment for practice, or weave cloth. Weaving costs '+wool+' Wool per try and gives XP even on a miss.'),
                el('p','One fleece takes '+minutes+' fed minutes'+costs),pen,' ',cloth);
            local.body.append(help);
        }
        treatments.node.dataset.workshopSection='hides';
        const activate=(rows,fn)=>id=>{
            // Committing renders the new pack before it returns. Keep the old
            // labels for the exact hide that has just left it.
            const before=hideLabels;
            try {
                const result=fn(rows.find(r=>r.id===id).quote);
                notice.textContent=result.summary;
                const made=result.receive?.find(row=>JSON.parse(row.key).id===SALVAGE.tool);
                if(made){kitSelection.toolKey=made.key;kitError='';}
                if(id==='repeat'||id.startsWith('bind:'))lastRepeat=repeatReceipt(result,before);
            } catch(e) {notice.textContent=e.message;}
            signature='';render();
        };
        if(view.lots?.length) {
            treatedLabels=bindingLabels(view.lots,[],treatedLabels);
            fill(lot,view.lots.map(row=>[row.key,treatedLabels.get(row.key).short]),'Choose a treated lot');
            lot.value=view.selectedLot||'';
            if(view.selectedLot) selectedLot=view.selectedLot;
            local.body.append(labelControl(lot,'Treated pelt lot'));
        } else if(view.needsHides) {
            selectedLot=undefined;
            local.body.append(el('p','Prepare hides · Smoke or oil three pelts. The lowest grade sets the batch.'));
        }
        if(view.needsEnroll && enroll) {
            const join=el('button','Follow local people and work');join.type='button';join.dataset.menderAction='enroll';
            join.addEventListener('click',()=>{try{notice.textContent=enroll().summary;}catch(e){notice.textContent=e.message;}signature='';render();});
            local.body.append(join);
        }
        const work=(view.repairer||[]).filter(row=>row.id!=='lesson'||row.quote.eligible);
        if(view.leatherwork?.tools.length&&work.some(row=>row.id.startsWith('fine:')))local.body.append(kitPicker(view.leatherwork,chooseKit,true));
        local.body.append(quotedActionList(work.map(r=>({...r,enabled:r.quote.eligible,reason:r.quote.reason,attributes:{'data-mender-action':r.id}})),{id:'gear-repairer',activate:activate(work,repairer)}));
        const treated=view.lots?.find(r=>r.key===view.selectedLot);
        if(treated)local.body.append(treatedHistory(treated));
        for(const h of view.hides || []) {const row=el('div');row.className='ui-action-row';row.append(el('p',h.note),quotedActionList([{...h,enabled:h.quote.eligible,reason:h.quote.reason,attributes:{'data-hide-treatment':h.id}}],{id:'gear-hide-'+h.id,activate:activate(view.hides,prepareHide)}));treatments.body.append(row);}
        const sections=[local.node,treatments.node];
        let lead=false;
        if(view.binding) {
            const {raw:stock,choices,previous,previousKind,trim,methods}=view.binding;
            const named=methods.some(m=>m.saved),compact=named&&focusRepeat;
            lead=compact&&reviewingBinding;
            const trial=panelSection(compact?'Bind a leatherworking kit':'Try a different binding',{disclosure:true,description:!stock.length?'Bring an untreated pelt or hide to test how it bends.':compact?'':
                compareOn()&&view.binding.compare?'Pick a route for the selected hide.':'Test a raw hide before cutting. Each kit takes one hide and one rough wood log.'});
            trial.node.dataset.workshopSection='binding';
            const picker=el('div');
            if(named) {
                // Panel-local comparison. Keep the same selector, drafts, open
                // method and quote when switching back to the full layout.
                const toggle=el('label'),box=el('input');
                toggle.className='binding-layout';
                box.type='checkbox';box.checked=focusRepeat;box.dataset.bindingField='focus-repeat';
                box.onchange=()=>{
                    focusRepeat=box.checked;reviewingBinding=true;signature='';render();
                    part('binding')?.scrollIntoView({block:'start',behavior:'instant'});
                };
                toggle.append(box,document.createTextNode(' Focus on Repeat'));
                picker.className='binding-picker';
                picker.append(toggle);
            }
            const control=(command,args)=>{
                try {controlOrder(command,args);notice.textContent='';}
                catch(e){
                    if(command==='start')return e.message;
                    notice.textContent=e.message;
                }
                signature='';render();
            };
            const order=view.binding.order;
            if(compact&&previousKind==='try'&&methods.length===1&&(!order||order.status==='finished'))
                trial.node.dataset.retryMethod='method-'+methods[0].method;
            let matches=0;
            if(compact) {
                hideLabels=bindingLabels(stock,methods,hideLabels);
                const groups=bindingOptions(stock,methods,hideLabels);
                matches=groups.match.length;
                fillBindingPicker(raw,groups);
            } else fill(raw,stock.map(r=>[r.key,r.label]),'Choose a hide');
            // A live order can refill from a different lot while the player
            // reviews a separate Repeat. Only the order knows its current key.
            const orderLot=compact&&order?.status==='working'&&hideLabels.get(order.key);
            if(order)trial.body.append(orderStatus(order,control,orderLot));
            if(lastRepeat?.previous!==previous||order&&order.status!=='finished')lastRepeat=null;
            const receipt=compact&&lastRepeat;
            const last=previous&&lastBindingLine(previous,previousKind);
            const pastKit=compact&&raw.value&&previousKind==='kit'&&(!receipt||receipt.reviewed);
            if(last&&!pastKit) trial.body.append(el('p',receipt?.line||last+(compact&&previousKind==='try'?'. No kit. No log spent.':'')));
            if(trim) trial.body.append(el('p','One reinforcing strip saved here.'));
            const caption=matches?matches+(matches===1?' lot matches':' lots match')+' the original':'Raw hide for binding';
            if(stock.length)picker.append(labelControl(raw,caption));
            if(named)trial.body.append(picker);
            else trial.body.append(...picker.children);
            for(const method of methods) {
                const {label,count,saved,repeat}=method;
                const focusedMethod=compact&&repeat;
                const section=panelSection(focusedMethod?saved.name+' · '+label:saved?.name||'Remember '+label,{disclosure:true});
                section.node.dataset.workshopSection='method-'+method.method;
                const practice=label+' · '+count+' completed · '+(count>=6?'2 min faster':(count>=3?'1 min faster · ':'')+(3-count%3)+' more to save another minute');
                const tools=focusedMethod?el('div'):section.body;
                if(!focusedMethod)section.body.append(el('p',practice));
                if(repeat) {
                    const use=el('button');
                    let startLot;
                    use.type='button';use.disabled=!repeat.eligible;use.dataset.quotedAction='repeat-'+method.method;
                    use.onclick=()=>activate([{id:'repeat',quote:repeat}],repairer)('repeat');
                    if(focusedMethod) {
                        const choice=repeatChoice(method,raw.value,hideLabels);
                        startLot=choice.lot.short;
                        const {view,detail}=showRepeatChoice(method,choice,use,practice,receipt?.detail||pastKit&&last,
                            order?.method===method.method&&orderLot);
                        tools.className='binding-tools';tools.append(detail);
                        section.body.classList.add('binding-review');
                        section.body.append(view,use,tools);
                    } else {
                        const policy=!saved.allowChange?' · exact lot only':raw.value?'':' · choose a replacement above';
                        const action=repeat.eligible?`Repeat with ${repeat.material}${repeat.substitute?' (substitute)':''}`:'Repeat method';
                        use.textContent=bindingActionLabel(action,repeat);
                        section.body.append(el('p','Original · '+method.original+policy),use);
                        const note=repeat.eligible?bindingCost(repeat):repeat.reason;
                        if(note)section.body.append(el('p',note));
                    }
                    if(repeat.eligible && (!order || order.status==='finished')) {
                        if(!orderDrafts.has(method.method)) orderDrafts.set(method.method,{target:2,budget:repeat.minutes*2,reserve:0});
                        tools.append(orderEditor(repeat,orderDrafts.get(method.method),control,saved.allowChange,startLot));
                    }
                }
                const name=el('input'),allow=el('input'),save=el('button',saved?'Update method':'Save method');
                name.dataset.bindingField='name-'+method.method;allow.dataset.bindingField='allow-'+method.method;
                name.type='text';name.maxLength=40;allow.type='checkbox';save.type='button';
                name.value=drafts.get(method.method)?.name??saved?.name??label;
                allow.checked=drafts.get(method.method)?.allowChange??saved?.allowChange??false;
                const edit=()=>({method:method.method,expectedKey:method.key,name:name.value,allowChange:allow.checked});
                const error=el('p');error.hidden=true;error.setAttribute('role','alert');
                error.id='binding-name-error-'+method.method;
                name.oninput=allow.onchange=()=>{
                    error.hidden=true;
                    name.removeAttribute('aria-invalid');
                    name.removeAttribute('aria-describedby');
                    drafts.set(method.method,edit());
                };
                const store=rememberLast=>{
                    try{notice.textContent=rememberBinding({...edit(),rememberLast}).summary;}
                    catch(e){
                        error.textContent=e.message;error.hidden=false;
                        if(!name.value.trim()) {
                            name.setAttribute('aria-invalid','true');
                            name.setAttribute('aria-describedby',error.id);
                            name.focus();
                        }
                        error.scrollIntoView({block:'nearest',behavior:'instant'});
                        return;
                    }
                    drafts.delete(method.method);
                    signature='';focusRepairer('method-'+method.method);
                };
                save.onclick=()=>store(false);
                const editor=el('details'),permission=el('label');
                editor.dataset.workshopSection='edit-'+method.method;
                permission.append(allow,document.createTextNode(' Allow a substitute I select'));
                const fields=[labelControl(name,'Method name'),permission,save,error];
                if(saved) {
                    editor.append(el('summary','Edit method'),...fields);
                    tools.append(editor);
                } else section.body.append(...fields);
                if(saved && saved.key!==method.key) {
                    const update=el('button','Use last successful lot · '+method.material);
                    update.type='button';update.onclick=()=>store(true);editor.append(update);
                }
                trial.body.append(section.node);
            }
            const compare=view.binding.compare;
            const manual=lead&&stock.length?el('details'):trial.body;
            if(manual!==trial.body) {
                manual.dataset.workshopSection='manual';
                const strip=choices.some(row=>row.id==='bind:strip'&&row.quote.eligible);
                manual.append(el('summary',strip?'Manual cuts · cut a reinforcing strip':'Manual cuts and calculations'));
                trial.body.append(manual);
            }
            if(stock.length) manual.append(compareToggle());
            if(compare && compareOn()) manual.append(compareTable(compare,{fold:id=>activate(choices,repairer)(id),
                batch:id=>{const h=(view.hides||[]).find(r=>'batch:'+r.id===id);if(h)activate(view.hides,prepareHide)(h.id);}}));
            else for(const row of choices) {
                const {quote:offer}=row;
                const group=el('div');group.className='ui-action-row';
                const b=el('button',bindingActionLabel(row.label,offer));
                b.type='button';b.disabled=!offer.eligible;b.dataset.quotedAction=row.id;
                const detail=el('p',offer.eligible?[offer.fit,bindingCost(offer)].filter(Boolean).join('. '):offer.reason);
                detail.id='binding-'+row.id.split(':')[1];b.setAttribute('aria-describedby',detail.id);
                b.onclick=()=>activate(choices,repairer)(row.id);
                group.append(b,detail);manual.append(group);
            }
            if(lead)sections.unshift(trial.node);
            else sections.push(trial.node);
        }
        // Here opens the entire workshop. Keep kit use within reach even
        // when equipment fills the screen. A direct method review still
        // puts the selected method first in reading and Tab order.
        const first=lead || (!reviewingBinding && view.leatherwork && !view.rows.length);
        part('kit-use')?.remove();
        if(first && hides.nextSibling!==intro)panel.insertBefore(hides,intro);
        if(!first && hides.nextSibling)panel.append(hides);
        if(view.leatherwork) {
            const kit=kitUseSection(view.leatherwork,kitSelection.open,chooseKit,
                operation=>useKit(view.leatherwork,operation),kitError);
            if(first)sections.splice(lead?1:0,0,kit);
            else panel.insertBefore(kit,intro);
        }
        hides.replaceChildren(...sections);
        // A clock tick can refresh the quotes. Reopen disclosures before
        // restoring focus, or the browser drops a hidden picker onto the body.
        for(const n of panel.querySelectorAll('details'))if(openGroups.has(n.dataset.actionGroup||n.dataset.workshopSection))n.open=true;
        if(heading)focusHeading(part(heading));
        if((active===raw||active===lot)&&active.isConnected)active.focus({preventScroll:true});
        if(editing) {
            const field=[...panel.querySelectorAll('[data-binding-field]')].find(n=>n.dataset.bindingField===editing);
            field?.focus({preventScroll:true});
            if(field && cursor!=null) field.setSelectionRange(cursor,cursor);
            // Start and the last live order controls disappear on commit.
            // Land on progress, one Tab before Pause, without stealing focus
            // from a player who moved on while the order was running.
            if(!field&&editing.startsWith('order-')) {
                const progress=hides.querySelector('[data-binding-order]');
                progress?.focus({preventScroll:true});
                progress?.scrollIntoView({block:'nearest',behavior:'instant'});
            }
        }
        if(focused) {
            const action=[...panel.querySelectorAll('[data-quoted-action]')].find(n=>n.dataset.quotedAction===focused);
            if(action&&!action.disabled)action.focus({preventScroll:true});
            else if(focused.startsWith('bind:')||focused.startsWith('repeat-')) {
                // A spent lot removes its action. Keep the result and next pick together.
                if(raw.isConnected)raw.focus({preventScroll:true});
                else focusHeading(part('binding'));
            }
        }
        const costRows=q.eligible?q.spend.slice(1).map(row=>({name:view.materials.find(m => m.key === row.key)?.name || JSON.parse(row.key).id,count:row.count})):[];
        if(q.eligible&&q.preview) details.append(renderReforgePreview(document,q.preview,{cost:costRows}));
        else for(const row of costRows) details.append(el('p', `Consumes ${row.name} ×${row.count}`));
        outcome.replaceChildren();
        const next=renderBenchNext(document,nextRows(gearNextRoutes(item),workspaceRoutes),'Choose a carried item to see where it can go after the work.');next.dataset.gearNext='';
        if(fresh&&view.rows.some(r=>r.key===fresh.key)){
            const back=quote({maker:maker.value||'player',action:'revert',key:fresh.key});
            outcome.append(renderReforgeResult(document,{from:fresh.from,to:fresh.to,revertReason:back.eligible?'':back.reason,revertCost:'1 Charcoal',
                onKeep:()=>{fresh=null;notice.textContent='You keep the new mark.';signature='';render();},
                onRevert:()=>{try{const r=execute(back);notice.textContent=r.summary;fresh=null;items.value=r.resultKey;}catch(e){notice.textContent=e.message;}signature='';render();}}));
        } else fresh=null;
        outcome.append(next);
        // Returning removes Go from the page. Resume a visible, still selected
        // fold on its heading, one Tab from Repeat. Never focus a spend action.
        if(returned&&openGroups.has('binding')&&raw.value&&raw.getClientRects().length&&
            (document.activeElement===document.body||document.activeElement?.dataset?.nearbyVerb==='go:Village')) {
            const open=hides.querySelectorAll('details[open][data-workshop-section^="method-"]');
            if(open.length===1)focusHeading(open[0]);
            else raw.focus({preventScroll:true});
        }
        // The result above can grow again when the committed action returns.
        if(document.activeElement===raw)raw.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    for(const input of [maker, items, action, material, role, slot, focus,affix]) input.onchange = () => {signature = ''; render();};
    run.onclick = () => {
        try {const result = execute(q); notice.textContent = result.summary;
            const last=result.resultKey&&result.reroll?JSON.parse(result.resultKey).gearwork?.history?.at(-1)?.affix:null;fresh=last?{key:result.resultKey,...last}:null;
            signature = ''; render(); if(result.resultKey) {items.value = result.resultKey; signature=''; render();}}
        catch(error) {notice.textContent = error.message; signature = ''; render();}
    };
    const atWorkshop=()=>read({discoveryOnly:true}).discovered;
    definePanel({id: 'gear-workshop', title: 'Gear workshop', role: 'actions', node: panel,
        home: document.getElementById('main_content'), defaultDock: 'center', discovered: atWorkshop,
        eligible: atWorkshop, unavailableReason: () => 'Visit a native forging station to work on gear.'});
    // PS249: the item sheet opens the bench on its item with Reroll chosen.
    const focusReroll=(key,id)=>{reviewingBinding=false;signature='';render();items.value=key;action.value='reroll';signature='';render();if(id){affix.value=id;signature='';render();}};
    // Leave the selected lot and any draft alone. Open only the disclosures
    // needed to see the result or method, with its raw-hide selector in view.
    const focusRepairer=section=>{
        reviewingBinding=section==='binding'||section?.startsWith('method-');
        signature='';render();
        const binding=part('binding');
        const target=part(section)||binding||part('repairer');
        if(!target||!panel.getClientRects().length)return;
        if(binding?.contains(target))binding.open=true;
        if(target.tagName==='DETAILS')target.open=true;
        // A failed fold can send the player back via Review result after a
        // reload. Reveal a sole saved method, without selecting any hide.
        if(target===binding&&binding.dataset.retryMethod)part(binding.dataset.retryMethod).open=true;
        focusHeading(target);
        (binding?.contains(target)?binding:target).scrollIntoView({block:'start',behavior:'instant'});
        target.firstElementChild.scrollIntoView({block:'nearest',behavior:'instant'});
    };
    render(); return {render,focusReroll,focusRepairer};
}
