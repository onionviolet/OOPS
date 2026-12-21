import {element as el} from '/canvas.mjs';
import {paidInnEvidenceView} from '/paid-inn-evidence-view.mjs';
import {breakfastEvidenceView} from '/breakfast-evidence-view.mjs';
const buildLabel={exact:'Exact checkout build',different:'Tested on another build',unavailable:'Checkout comparison unavailable'};
function browserHistory(href,kind){
 const details=el('details',null,'atlas-browser-history'),body=el('div');
 details.append(el('summary',kind==='pair'?'Compare historical browser captures':'Open historical browser capture'),body);
 details.ontoggle=async()=>{
  if(!details.open||body.childNodes.length)return;
  body.textContent='Reading historical browser evidence…';
  try{
   const response=await fetch(href,{cache:'no-store'});
   if(!response.ok)throw Error();
   const {scope,frames}=await response.json();
   const pair=el('div',null,'atlas-browser-frames');
   pair.dataset.kind=kind;
   for(const frame of frames){
    const figure=el('figure'),link=el('a'),image=el('img');
    const caption=el('figcaption',frame.label),date=el('time',frame.date);
    date.dateTime=frame.date;
    caption.append(date);
    link.href=frame.href;
    image.src=frame.href;
    image.alt=frame.description;
    image.width=frame.width;
    image.height=frame.height;
    link.append(image);
    figure.append(caption,link,el('p',frame.description),el('small','Tested native bundle SHA-256 · '+frame.build),
     el('small','Receipt · '+frame.receiptId+' · '+frame.scope));
    if(frame.stylesheet)figure.append(el('small','Stylesheet SHA-256 · '+frame.stylesheet));
    pair.append(figure);
   }
   body.replaceChildren(el('p',scope),pair);
  }catch{body.textContent='A browser capture or its matched receipt is unavailable.';}
 };
 return details;
}
export async function nativePlayEvidenceView({main}){
 if(location.hash==='#workbench/play-evidence/fang-first-night/breakfast')return breakfastEvidenceView({main,element:el});
 if(location.hash==='#workbench/play-evidence/fang-first-night/paid-inn')return paidInnEvidenceView({main,element:el});
 const sheet=el('article',null,'sheet findings-sheet');sheet.style.overflowWrap='anywhere';
 sheet.append(el('h2','Native play evidence'),el('p','Playable marks an exercised action on the named build. Partial records explain which part of the evidence is missing.'));
 const focus=location.hash.split('/')[2]||null;
 const refresh=el('button','Compare checkout build'),body=el('div');sheet.append(refresh,body);main.replaceChildren(sheet);
 async function show(){refresh.disabled=true;body.textContent='Reading public playtest receipts…';
  try{
   const response=await fetch('/native-play-evidence',{cache:'no-store'});if(!response.ok)throw Error();const report=await response.json();if(!sheet.isConnected)return;
   body.replaceChildren(el('p',report.currentBundleSha256?'Checkout web bundle: '+report.currentBundleSha256:'Checkout web bundle is unavailable.'));
   // A direct link is a reading destination. Keep the requested result
   // first even if focus or scrolling is interrupted by browser restoration.
   const ordered = [...report.entries].sort((a,b)=>Number(b.id===focus)-Number(a.id===focus));
   for(const entry of ordered){
    const card=el('section');card.id='native-evidence-'+entry.id;card.dataset.nativeEvidence=entry.id;card.style.marginBlock='1.5rem';card.style.overflowWrap='anywhere';
    card.append(el('h3',entry.title),el('p',entry.playStatus,'atlas-find-status-note'));
    if(entry.playGap)card.append(el('p',entry.playGap));
    for(const proof of entry.receipts.filter(row=>row.label)){
     const block=el('p');
     if(proof.href){const a=el('a',proof.label);a.href=proof.href;block.append(a);}
     else block.textContent=proof.label+' · replay unavailable';
     card.append(block);
    }
    const setup=el('details');
    setup.append(el('summary','Setup and scope'),el('p',entry.setup));
    card.append(el('p',entry.pov),el('h4','Where to play'),el('p',entry.where),setup);
    if(entry.playReceipt){const {life,action,build}=entry.playReceipt;card.append(el('p',life+' · '+action+' · Build '+build));}
    if(entry.evidenceKind==='authored-record')card.append(el('p',entry.receipts.length?'Documented checkpoint record with a separate replay below.':'Documented checkpoint record. No machine-readable native playtest receipt is registered for this card.'));
    if(entry.outcome)card.append(el('h4','Played result'),el('p',entry.outcome));else card.append(el('p','A registered receipt changed or is unavailable. Its played-result claim is withheld; this does not mean the feature is absent.'));
    if(entry.browserHistory)card.append(browserHistory(entry.browserHistory,entry.visualEvidence));
    else if(entry.visualEvidence==='unmapped')card.append(el('p','No screenshot is linked to this card’s receipts.'));
    else card.append(el('p','Historical browser evidence is unavailable.'));
    const compare=el('a','Compare with readings in Canvas');compare.href='/studio#canvas?life='+encodeURIComponent(entry.id);const line=el('p');line.append(compare);card.append(line);
    const link=el('a','Open related Atlas record');link.href=entry.relatedHref;card.append(link);
    for(const reference of entry.references||[]){const block=el('p');if(reference.status==='verified'){const a=el('a',reference.label);a.href=reference.href;block.append(a);}else block.textContent=reference.label+' · record changed or unavailable';block.append(el('span',' · '+reference.scope));card.append(block);}
    const receiptStrip=el('ol',null,'atlas-receipt-strip');
    for(const proof of [...entry.receipts].sort((a,b)=>a.evidenceDate.localeCompare(b.evidenceDate))){
     const details=el('details'),label=proof.status==='changed'?'Changed receipt':proof.status==='unavailable'?'Receipt unavailable':buildLabel[proof.buildComparison];
     const row=el('li'),summary=el('summary'),date=el('time',proof.evidenceDate);
     date.dateTime=proof.evidenceDate;
     summary.append(date,document.createTextNode(' · '+proof.id+' · '+label));
     details.append(summary,el('p',proof.scope));
     details.append(el('p','Registered receipt SHA-256: '+proof.expectedSha256));
     if(proof.actualSha256)details.append(el('p','Observed receipt SHA-256: '+proof.actualSha256));
     if(proof.testedBundleSha256)details.append(el('p','Tested native bundle SHA-256: '+proof.testedBundleSha256));
     if(proof.buildComparison==='different')details.append(el('p','This receipt was tested on another build. A different hash does not establish that the feature is absent.'));
     row.append(details);receiptStrip.append(row);
    }
    if(receiptStrip.childElementCount)card.append(el('h4','Receipt history'),receiptStrip);
    body.append(card);
    if(entry.id===focus){const heading=card.querySelector('h3');heading.tabIndex=-1;requestAnimationFrame(()=>{if(card.isConnected){heading.focus({preventScroll:true});card.scrollIntoView({block:'start'});}});}
   }
  }catch{body.textContent='Native play evidence is unavailable. No gameplay result is inferred.';}finally{refresh.disabled=false;}
 }
 refresh.onclick=show;await show();
}
