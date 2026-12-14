import {kitElement} from './kit.js';

export function createBookCraftControls(command) {
    const element=kitElement('details');
    element.dataset.bookCraft='';
    const summary=kitElement('summary');
    summary.textContent='Combine parts for glass repair';
    const form=kitElement('div');
    element.append(summary,form);
    let view,canWrite,signature,world,steps=[],keys=new Set(),saved=null,notice='';
    let aligned=false,stockTouched=false,editorOpen=false,justLearned=false;
    const school='book.hp.school.world';
    function reveal() {
        if(view?.world!==school || !element.open)return;
        requestAnimationFrame(()=>{
            if(element.open && element.isConnected)element.scrollIntoView({block:'nearest'});
        });
    }
    element.ontoggle=reveal;
    const append=(parent,tag,text)=>{
        const node=kitElement(tag,'',text);
        parent.append(node);
        return node;
    };
    const button=(parent,text,action)=>{
        const node=append(parent,'button',text);
        node.type='button';
        node.onclick=action;
        return node;
    };
    function redraw() {
        form.replaceChildren();
        if(!view)return;
        const glass=view.world===school;
        const depleted=glass && !view.stock.some(row=>row.role==='consumed');
        const sequenceName=steps=>steps.map(step=>view.operations.find(op=>op.id===step.op)?.label).join(' → ');
        summary.removeAttribute('aria-describedby');
        summary.textContent=glass?(view.saved.length?'My methods':'Try a method')+' · 1 set · 1 stamina':'Combine parts with Nora';
        let editor=form;
        let selection,parts=form;
        if(glass) {
            const last=view.trials?.at(-1);
            if(last){
                const history=append(form,'details');
                history.dataset.repairHistory='';
                const result=attempt=>attempt.made?'1 pane':'No pane';
                const outcome=last.made?(justLearned?'1 pane · Method saved':'Last try · 1 pane'):'No pane · 1 set spent';
                const latest=append(history,'summary',`${outcome} · History (${view.trials.length})`);
                latest.id='school-repair-result';
                summary.setAttribute('aria-describedby',latest.id);
                const list=append(history,'ol');
                list.reversed=true;
                for(const trial of [...view.trials].reverse()){
                    const entry=append(list,'li',sequenceName(trial.steps)+' · '+result(trial));
                    append(entry,'p',`${trial.sets} set · 1 stamina · ${trial.wand} kept`);
                }
            }
            if(!depleted)append(form,'p','You pay even if the cast fails. Success saves your steps.');
            parts=append(form,'details');
            parts.hidden=depleted;
            selection=append(parts,'summary');
            editor=append(form,'details');
            editor.open=editorOpen;
            append(editor,'summary','Experiment with a sequence');
            editor.ontoggle=()=>{if(editor.isConnected)editorOpen=editor.open;};
        }
        if(view.saved.length) {
            const methods=append(editor,'fieldset');
            append(methods,'legend','Saved methods');
            for(const method of view.saved) {
                const name=sequenceName(method.steps);
                button(methods,name,()=>{
                    saved=method;
                    steps=method.steps.map(step=>({...step,label:view.operations.find(op=>op.id===step.op)?.label}));
                    refreshDraft();
                });
            }
        }
        const stock=append(parts,'fieldset');
        const picked=()=>view.stock.filter(row=>keys.has(row.key));
        if(glass&&!stockTouched) {
            keys.clear();
            for(const role of ['consumed','catalyst']) {
                const options=view.stock.filter(row=>row.role===role);
                if(options.length===1)keys.add(options[0].key);
            }
        }
        append(stock,'legend','Carried parts');
        for(const row of view.stock) {
            const label=append(stock,'label');
            const box=append(label,'input');
            box.type='checkbox';
            box.checked=keys.has(row.key);
            const cost=glass?(row.role==='catalyst'?'keep':'spend 1 of '+row.qty):
                row.qty+' carried'+(row.role==='catalyst'?', kept':', used');
            append(label,'span',row.label+' ('+cost+')');
            box.onchange=()=>{
                stockTouched=true;
                aligned=false;
                if(box.checked)keys.add(row.key);
                else keys.delete(row.key);
                updateTry();
            };
            append(stock,'br');
        }
        const direct=[];
        let arrange,cast;
        if(glass) {
            const actions=append(form,'div');
            actions.className='activable_buttons flex_wrap';
            for(const method of view.saved) {
                const repeat=button(actions,'Repeat · '+sequenceName(method.steps),()=>attempt(method.steps,method));
                repeat.dataset.repairRepeat='';
                direct.push(repeat);
            }
            arrange=button(actions,'Lay out the shards',()=>{
                aligned=!aligned;
                updateTry();
            });
            cast=button(actions,'Cast loose',()=>{
                const operations=aligned?['align','join']:['join'];
                attempt(operations.map(op=>({op,level:1})),null);
            });
            arrange.hidden=cast.hidden=depleted;
            direct.push(cast);
            form.append(editor);
        }
        const sequence=append(editor,'ol');
        function revise(index,direction) {
            saved=null;
            const destination=index+direction;
            if(direction===0)steps.splice(index,1);
            else [steps[index],steps[destination]]=[steps[destination],steps[index]];
            refreshDraft();
            const row=sequence.children[Math.min(destination,steps.length-1)];
            if(!row)choices.querySelector('button')?.focus();
            else if(direction===0)row.focus();
            else {
                const move=row.querySelector(direction<0?'[data-up]':'[data-down]');
                (move.disabled?row:move).focus();
            }
        }
        function drawSequence() {
            sequence.replaceChildren();
            for(const [index,step] of steps.entries()) {
                const row=append(sequence,'li',step.label+' ');
                row.tabIndex=-1;
                const subject=`step ${index+1}, ${step.label}`;
                const up=button(row,'Move up',()=>revise(index,-1));
                up.dataset.up='';
                up.disabled=index===0;
                up.setAttribute('aria-label',`Move up: ${subject}`);
                const down=button(row,'Move down',()=>revise(index,1));
                down.dataset.down='';
                down.disabled=index===steps.length-1;
                down.setAttribute('aria-label',`Move down: ${subject}`);
                button(row,'Remove',()=>revise(index,0)).setAttribute('aria-label',`Remove ${subject}`);
            }
        }
        const choices=append(editor,'fieldset');
        append(choices,'legend','Add a step');
        const add=step=>{saved=null;steps.push(step);refreshDraft();};
        for(const op of view.operations) {
            const [min,max]=op.levels;
            for(let level=min;level<=max;level++)
                button(choices,min===max?op.label:`${op.label} (${level})`,()=>add({op:op.id,level,label:op.label}));
        }
        for(const part of view.parts)
            button(choices,part.label,()=>add({part:part.id,revision:part.revision,label:part.label}));
        function attempt(trialSteps,method) {
            const rows=picked();
            const working=method??{id:view.id,revision:1,world:view.world,law:view.law,
                slots:rows.map(({material,role},index)=>({id:'part-'+index,select:{material},role:role==='catalyst'?'catalyst':'base'})),
                steps:trialSteps.map(({label,...step})=>step)};
            try {
                const result=command({type:'craft-trial',working,learn:!method,
                    lots:rows.map(({key,role})=>({key,qty:1,role}))});
                aligned=false;
                justLearned=glass && result.learned;
                // The school result is read from the settled log. A timed
                // working keeps the host's progress and settlement line.
                notice='';
            } catch(error) {
                notice=error.message;
            }
            redraw();
            if(glass){summary.focus();reveal();}
        }
        const submit=button(editor,saved?'Use saved method':'Try and save if it works',()=>attempt(steps,saved));
        const blocker=append(form,'p');
        blocker.id='book-craft-reason-'+view.world;
        blocker.setAttribute('role','status');
        const updateTry=()=>{
            const rows=picked();
            const fits=rows.length===2&&new Set(rows.map(row=>row.material)).size===2;
            let reason='';
            if(!canWrite)reason='Restore saving before starting a trial.';
            else if(view.remaining!=null)reason='Finish the current trial first.';
            else if(depleted)reason='No sets left for a cast.';
            else if(glass&&!view.stock.some(row=>row.role==='catalyst'))reason='You need a wand for this cast.';
            else if(!view.eligible)reason=view.reasons?.join(' ')||'This trial is unavailable here.';
            else if(!fits)reason=view.timed?'Choose one stone cube and one ink.':'Choose one set of shards and one wand.';
            if(glass) {
                const stock=rows.find(row=>row.role==='consumed');
                const wand=rows.find(row=>row.role==='catalyst');
                selection.textContent=(stock?(stock.qty===1?'Spend last set':'Spend 1 of '+stock.qty+' sets'):'Choose shards')+
                    ' · '+(wand?wand.label+' kept':'Choose a wand');
                arrange.textContent=aligned?'Leave the shards loose':'Lay out the shards';
                arrange.setAttribute('aria-pressed',String(aligned));
                cast.textContent=aligned?'Cast aligned':'Cast loose';
                for(const control of [arrange,...direct]) {
                    control.disabled=!!reason;
                    if(reason)control.setAttribute('aria-describedby',blocker.id);
                    else control.removeAttribute('aria-describedby');
                }
            }
            const draftEmpty=!steps.length;
            if(!glass&&!reason&&draftEmpty)reason='Add a step to try with those parts.';
            blocker.textContent=reason;
            blocker.hidden=!reason;
            submit.disabled=!!reason||draftEmpty;
            if(reason)submit.setAttribute('aria-describedby',blocker.id);
            else submit.removeAttribute('aria-describedby');
        };
        function refreshDraft() {
            drawSequence();
            submit.textContent=saved?'Use saved method':'Try and save if it works';
            updateTry();
        }
        refreshDraft();
        if(view.timed)append(form,'p','Six minutes. Uses one cube, one ink and two stamina. Pay Nora three crowns for her time and two mana.');
        if(view.remaining!=null)append(form,'p',`Nora is working with you. ${view.remaining} minutes remaining.`).setAttribute('role','status');
        if(notice||view.last)append(form,'p',notice||view.last).setAttribute('role','status');
    }
    function render(next,writable) {
        if(next?.world!==world){world=next?.world;steps=[];keys=new Set();saved=null;notice='';aligned=false;stockTouched=false;editorOpen=false;}
        view=next;
        canWrite=writable;
        element.hidden=!view;
        // The sequence changes with unrelated actions. Keep the draft and focus
        // when only the host's next method ID changed.
        const token=JSON.stringify([next&&{...next,id:undefined},writable]);
        if(token===signature)return;
        signature=token;
        justLearned=false;
        redraw();
    }
    return {element,render};
}
