// Standard Here/Local actions presentation. No reward, clock, RNG or save owner.
export function createTrancheFourPanel({read,act}) {
 const node=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
 const panel=node('details'),summary=node('summary','Herb bed and pastimes'),body=node('div'),notice=node('p');
 panel.id='p23_tranche_four_panel';panel.className='expedition_panel';notice.setAttribute('role','status');panel.append(summary,body,notice);
 let signature='';
 // A greyed button says why right under it. A reason several share is said once, under the first.
 const why=(row,said)=>row.disabled&&row.reason&&row.reason!==said?row.reason:'';
 function render(){const host=document.getElementById('location_actions_div');if(panel.parentElement!==host)host.append(panel);
  const view=read();panel.hidden=!view.visible;const next=JSON.stringify(view);if(next===signature)return;signature=next;body.replaceChildren();if(panel.hidden)return;
  for(const text of view.lines)body.append(node('p',text));
  let said='';
  for(const row of view.actions){const button=node('button',row.label);button.type='button';button.dataset.p23Local=row.id;button.disabled=!!row.disabled;
   button.onclick=()=>{try{act(row.id,row);notice.textContent='';}catch(error){notice.textContent=error.message;}render();};body.append(button);
   const reason=why(row,said);if(reason){said=reason;const line=node('small',reason);line.id='p23_why_'+row.id;line.className='ui-disabled-reason';body.append(line);}
   if(row.disabled&&row.reason===said&&said)button.setAttribute('aria-description',said);}
 }render();return {panel,render};
}
