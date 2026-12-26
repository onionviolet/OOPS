import {previewSimulationCommand} from './simulation.js';
import {rendered,shownOrDeferred} from './panel_reveal.js';
import {SW,SWK,APPRENTICE,PROVIDER} from './systems_workshop_content.js';
import {priceLabel,whyShut,readyWords,standing} from './systems_workshop_words.js';
const node=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
export function createSystemsWorkshopPanel({read,act,parent,registry}) {
 const panel=node('details');panel.id='systems_workshop_panel';panel.className='expedition_panel';
 panel.append(node('summary','Iona’s work ledger · systems and workshop'));const body=node('div'),intro=node('p'),status=node('p'),notice=node('p'),controls=node('div'),records=node('details'),recordBody=node('div');records.append(node('summary','Terms and observed workshop records'),recordBody);panel.append(body);body.append(intro,status,notice,controls,records);
 intro.textContent='Iona keeps a ledger of village work. Real work earns her points; spend them to learn a method for good or to borrow her guidance for a while. The workshop and her irrigation trials draw on what you carry, and work moves only while you play.';
 let message='',sig='';
 const run=id=>{const r=read();try{act({id,sequence:r.state.sequence});message='Progress saved.';}catch(e){message=e.message;}sig='';render();};
 const nextActions=node('section'),later=node('details'),laterBody=node('div');
 nextActions.id='systems_workshop_next';nextActions.append(node('h4','Commission and next actions'));
 later.append(node('summary','Learning, assistance, irrigation and optional actions'),laterBody);controls.append(nextActions,later);
 const primary=new Set(['enroll','cancel',...['join','refuse','accept','work','buy_log','commission_craft','claim'].map(id=>SW+'.'+id)]);
 const buttons=new Map(),quotes=new Map();const add=(id,label)=>{const b=node('button',priceLabel(label));b.type='button';b.dataset.systems=id;b.dataset.label=label;b.hidden=!primary.has(id); /* unchecked until its section opens, so it can't count as ready */b.addEventListener('click',()=>run(id));const row=node('div'),quote=node('small');row.append(b,quote);(primary.has(id)?nextActions:laterBody).append(row);buttons.set(id,b);quote.id='systems-status-'+id;quotes.set(id,quote);};
 add('enroll','Follow local people and work');
 for(const d of registry.simulation.commands.values())if(d.group===SW&&!d.id.includes('.settle_')&&!d.id.includes('.apply_model_'))add(d.id,d.label);
 add('continue','Continue sealed draw · settle once');add('apply_model','Apply tested routing · log → real fittings · 2 min');add('cancel','Cancel reserved workshop job · return inputs');
 parent.append(panel);
 function render(){
  const r=read(),{state,context}=r,f=state.actors.player.facts,s=state.simulation;
  if(panel.parentElement!==parent)parent.append(panel);
  panel.hidden=state.actors.player.worldId!=='base.frontier'||context.facts.location!=='Village'||r.inDialogue||r.inCombat;
  // Closed or unrendered, only the static summary shows: skip the quotes until it opens.
  if(panel.hidden||!shownOrDeferred(render,()=>panel.open&&rendered(panel.parentElement))){sig='';return;}
  const laterShown=later.open||shownOrDeferred(render,()=>later.open&&panel.open&&rendered(panel.parentElement));
  const data=[state.sequence,state.clock,r.enabled,r.error,context.busy,r.inDialogue,r.inCombat,laterShown];const next=JSON.stringify(data);if(next===sig)return;sig=next;
  notice.textContent=message||r.error||'';
  recordBody.replaceChildren();for(const [id,k] of Object.entries(s?.knowledge.player||{}))if(id.startsWith(SW+'.'))recordBody.append(node('p',k.value));
  const own=r.context.gameplay?.player.inventory||{},ren=state.actors[APPRENTICE]?.facts||{};
  const world={own,points:state.actors.player.resources[SW+'.points']||0,money:r.context.external?.money??0,coins:state.actors[PROVIDER]?.resources?.coins??0,
   stock:(person,key)=>s?.owners[person]?.[key]||0,assisted:!!state.actors.player.sources[SW+'.assist'],installed:!!state.actors[PROVIDER]?.facts?.[SW+'.irrigationInstalled'],taught:!!ren[SW+'.taught'],ordered:!!ren[SW+'.order']};
  status.textContent=!s?'You have not worked with Iona yet.':standing({facts:f,world,title:!!s.titles.player?.[SW+'.commissioner'],job:s.jobs.find(j=>j.actorId==='player'&&j.commandId.startsWith(SW+'.'))?.label});
  for(const [id,b] of buttons){
   if(id==='enroll'){b.hidden=!!s;b.parentElement.hidden=b.hidden;b.disabled=!r.enabled||!!context.busy;continue;}
   if(id==='cancel'){const j=s?.jobs.find(j=>j.actorId==='player'&&j.commandId.startsWith(SW+'.'));b.hidden=!j;b.parentElement.hidden=b.hidden;b.disabled=!r.enabled;continue;}
   if(!s){b.hidden=true;b.parentElement.hidden=true;continue;}
   if(!laterShown&&laterBody.contains(b))continue;
   const actual=id==='continue'?SW+'.settle_'+f[SW+'.draw']:id==='apply_model'?SW+'.apply_model_'+(f[SW+'.modelLayout']===f[SW+'.modelBest']?'recommended':'trial'):id;
   const d=registry.simulation.commands.get(actual);
   if(!d){b.hidden=true;b.parentElement.hidden=true;continue;}
   const p=previewSimulationCommand(state,registry,actual,{...context,targetId:d.targetId||null});
   b.hidden=!p.visible||!!(d.once&&state.actors.player.completed[actual])||!!(d.claim&&s.claims[d.claim])||id==='continue'&&f[SW+'.round']!=='open';
   b.disabled=!r.enabled||!p.eligible;
   // The shared reason line may stand between a button and this one, so the page keeps its own line by name, not by place.
   const words=p.eligible?readyWords({duration:p.duration,costs:d.costs,world}):whyShut(id.replace(SW+'.',''),{facts:f,world,costs:d.costs,reasons:p.reasons}),quote=quotes.get(id);
   b.title=p.eligible?'':words;
   b.parentElement.hidden=b.hidden;
   if(quote.textContent!==words)quote.textContent=words;
   if(b.priceWords!==(b.priceWords=priceLabel(b.dataset.label)))b.textContent=b.priceWords;
   // The shared helper drops its link to this line once a button works, so a working button carries the words itself.
   if(p.eligible)b.setAttribute('aria-description',words);else{b.removeAttribute('aria-description');if(!b.getAttribute('aria-describedby')?.includes(quote.id))b.setAttribute('aria-describedby',quote.id);}
  }
 }
 render();return {render};
}
