import {kitControl,kitRow} from './ui/kit.js';
import {registerWorkspaceModule,expandWorkspaceModule,openWorkspaceModule} from './workspace_layout.js';

// The page leaves the document while its panel is put away, so other panels ask here.
let shown;
export const spellbookReady=()=>!!shown && !shown.hidden;
export function openSpellbook() {
    if(!spellbookReady())return false;
    const opened=expandWorkspaceModule('spellbook')||openWorkspaceModule('spellbook');
    if(opened)shown.open=true;
    return opened;
}

export function createSpellbookPanel({read,command}) {
    const panel=document.createElement('details');
    panel.id='spellbook_panel';
    const summary=document.createElement('summary');
    summary.textContent='Spellbook';
    const body=document.createElement('div'),notice=document.createElement('p');
    notice.setAttribute('role','status');
    panel.append(summary,body,notice);
    let signature,choice={},nickname;
    const openMethods=new Set();
    const evidenceLabels={observed:'Observed',inference:'Interpretation',original:'Practice rule'};
    function render(){
        const view=read(panel.open,choice);
        panel.hidden=!view;
        const next=JSON.stringify(view);
        if(next===signature)return;
        signature=next;
        const focus=document.activeElement?.dataset?.benchField;
        body.replaceChildren();
        if(!view){choice={};nickname=undefined;notice.textContent='';return;}
        if(view.error){notice.textContent=view.error;return;}
        const add=(tag,text,parent=body)=>{
            const node=document.createElement(tag);
            node.textContent=text;
            parent.append(node);
            return node;
        };
        const act=(label,action,fields,disabled=false,parent=body)=>{
            const button=add('button',label,parent);
            button.type='button';
            button.disabled=disabled||!view.canWrite;
            button.onclick=()=>{
                try{command({world:view.world,action,...fields()});notice.textContent='';}
                catch(error){notice.textContent=error.message;}
                render();
            };
            return button;
        };
        const pending=view.status==='pending';
        const bench=view.bench;
        if(bench?.error) add('p',bench.error);
        else if(bench){
            const section=add('section','');
            section.className='ui-panel-section';
            add('h3','Charm experiments',section);
            const {source,target,second,other,spell,kept}=bench;
            const selected={source,target,second,other};
            const goal={wishTarget:choice.wishTarget,wish:bench.wish};
            const choose=next=>{
                choice=next;
                nickname=undefined;
                notice.textContent='';
                signature=null;
                render();
            };
            let fields=section;
            const grid=()=>{fields=add('div','',section);fields.className='ui-field-grid';};
            const controlField=(text,tag)=>{
                const row=add('label','',fields);
                row.className='ui-control-field';
                add('span',text,row);
                return add(tag,'',row);
            };
            const pick=(label,key,items,value,onChange)=>{
                const field=controlField(label,'select');
                field.dataset.benchField=key;
                for(const item of items)add('option',item.label,field).value=item.id;
                field.value=value;
                field.onchange=()=>choose(onChange(field.value));
            };
            add('p','A small pan hangs between the well and you. A cord runs from it over a peg to the latch. Fill the pan and its weight lifts the latch.',section);
            add('p',bench.apparatus,section);
            grid();
            pick('I want','wishTarget',[{id:'',label:'Choose a thing'},...bench.options],choice.wishTarget??'',
                wishTarget=>({...choice,wishTarget,wish:undefined}));
            if(choice.wishTarget){
                if(bench.goals?.length){
                    pick('Wish','wish',bench.goals.map(id=>({id,label:id})),bench.wish,wish=>({...choice,wish}));
                    for(const [i,idea] of bench.ideas.entries()){
                        const row=kitRow({label:idea.label,fact:idea.fact,action:{run:()=>choose({...goal,...idea.choice})}});
                        row.querySelector('button').dataset.benchField='idea'+i;
                        section.append(row);
                    }
                    if(!bench.ideas.length)add('p',bench.hint||'You have no ideas for that yet.',section);
                }else if(!bench.unavailable || bench.unavailable!==bench.reason){
                    add('p',bench.unavailable||'There is nothing else you can do with that here.',section);
                }
            }
            fields=section;
            if(kept.length)pick('Recall','index',[{id:'',label:'New attempt'},
                ...kept.map((k,i)=>({id:i,label:k.name+' · '+k.cost+' stamina'}))],
                choice.index??'',value=>value===''?{...goal,...selected}:{...goal,index:Number(value)});
            grid();
            pick('Motion','source',bench.sources,source,value=>({...goal,...selected,source:value}));
            pick('Target','target',bench.options,target,value=>({...goal,...selected,target:value}));
            grid();
            pick('Then','second',[{id:'',label:'No second motion'},...bench.sources],second??'',
                value=>({...goal,source,target,second:value,other:value?other??target:undefined}));
            if(second)pick('Target','other',bench.options,other,value=>({...goal,...selected,other:value}));
            const button=(label,action,fields,disabled=false,key=action)=>{
                // Keep these picks even when the page opened on them by itself.
                const send=()=>{
                    if(choice.index==null)choice={...goal,...selected};
                    return fields();
                };
                const control=kitControl(act(label,action,send,pending||disabled,section));
                control.dataset.benchField=key;
            };
            section.append(kitRow({label:choice.index!=null?spell?.name:'This try',
                fact:spell?[spell.cost+' stamina',bench.odds,bench.duration].filter(Boolean).join(' · '):'',
                from:spell?.match?'Same effect as '+spell.match:''}));
            if(bench.path && !bench.reason?.startsWith(bench.path))add('p',bench.path,section);
            // The result below already says so when this charm has just worked.
            if(bench.reason && !bench.settled)add('p',bench.reason,section);
            button('Try charm','try-charm',()=>({...selected,index:choice.index}),!!bench.reason);
            const title=id=>bench.options.find(item=>item.id===id).label.split(' · ')[0];
            if(bench.endLabel)button(bench.endLabel+(second?' · '+title(target):''),'end-charm',()=>({target}));
            if(bench.otherEnd)button(bench.otherEnd+' · '+title(other),'end-charm',()=>({target:other}),false,'end-other');
            if(bench.message){
                const result=add('p','',section);
                result.setAttribute('role','status');
                add('strong',bench.message,result);
            }
            if(bench.keep){
                fields=section;
                const input=controlField('Name','input');
                input.maxLength=48;
                input.dataset.benchField='name';
                input.value=nickname??bench.keep.name;
                input.oninput=()=>{nickname=input.value;};
                button('Keep charm','keep-charm',()=>({...selected,name:input.value}));
            }
            if(focus){
                const prior=section.querySelector('[data-bench-field="'+focus+'"]');
                // A second Enter must not undo the cast that just succeeded.
                const next=prior && !prior.disabled ? prior : section.querySelector('[data-bench-field="target"]');
                next.focus({preventScroll:true});
            }
        }
        for(const method of view.methods){
            const card=add('details','');
            card.open=openMethods.has(method.id);
            card.ontoggle=()=>card.open?openMethods.add(method.id):openMethods.delete(method.id);
            add('summary',method.label,card);
            for(const part of method.expression.parts){
                add('p',[part.text,evidenceLabels[part.evidence.kind],part.evidence.text].join(' · '),card);
                if(part.analysis){
                    add('p',part.analysis.speech.text,card);
                    const details=add('details','',card);
                    add('summary','Possible roots and endings in '+part.text,details);
                    const segments=add('ul','',details);
                    for(const segment of part.analysis.morphology) add('li',segment.text+' · '+segment.evidence.text,segments);
                }
            }
            for(const evidence of method.evidence) add('p',evidenceLabels[evidence.kind]+' · '+evidence.text,card);
            const fields=method.roles.map(role=>{
                const label=add('label',role.name+' ',card);
                const select=add('select','',label);
                for(const target of role.targets) add('option',target.label,select).value=target.id;
                return [role.name,select];
            });
            act('Add '+method.label,'append',()=>({step:{method:method.id,revision:method.revision,
                bindings:Object.fromEntries(fields.map(([name,select])=>[name,select.value]))}}),pending,card);
        }
        const steps=add('ol','');
        view.draft.forEach((step,index)=>{
            const method=view.methods.find(row=>row.id===step.method&&row.revision===step.revision);
            const targets=method?.roles.map(role=>role.targets.find(target=>target.id===step.bindings[role.name])?.label).filter(Boolean);
            const item=add('li',[method?.label??step.method,...(targets??[])].join(' · ')+' ',steps);
            act('Remove step '+(index+1),'remove',()=>({index}),pending,item);
            if(index>0)act('Move step '+(index+1)+' earlier','move-earlier',()=>({index}),pending,item);
        });
        const messages={pending:'The current spell is still in progress.',ready:'This step worked. Continue when ready.',
            worked:'The working succeeded.',failed:'This step failed. Revise the draft or try again.',
            interrupted:'The spell stopped before its result could be recorded.'};
        if(view.status)add('p',messages[view.status]);
        if(view.quote){
            const {costs,duration,reasons}=view.quote;
            add('p',[...(costs.length?costs:['No payment']),duration?duration+' played min':'Immediate'].join(' · '));
            if(reasons.length)add('p',reasons.join(' '));
        }
        const noFields=()=>({});
        act('Test working','test',noFields,pending||!view.draft.length||view.status==='ready'||view.quote?.eligible===false);
        act('Cast next step','continue',noFields,view.status!=='ready'||view.quote?.eligible===false);
        act('Record working','record',noFields,view.status!=='worked');
        const written=add('ol','');
        view.records.forEach(({steps},index)=>{
            const item=add('li',steps.map(step=>view.methods.find(method=>method.id===step.method)?.label??step.method).join(' → ')+' ',written);
            act('Recall working '+(index+1),'recall',()=>({index}),pending,item);
        });
    }
    render();
    shown=panel;
    registerWorkspaceModule({id:'spellbook',title:'Spellbook',node:panel,home:'right',eligible:()=>!panel.hidden});
    panel.ontoggle=render;
    const timer=setInterval(render,250);
    return {panel,stop:()=>clearInterval(timer)};
}
