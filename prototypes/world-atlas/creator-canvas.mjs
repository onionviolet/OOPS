import {readingQuery} from './reading-order.mjs';
import {worldTitle} from './world-titles.mjs';
import {handoffForm} from './reading-handoffs-view.mjs';
import {sourcesMatch,playState,matchRecord,outputPath,ideasFor} from './canvas-play.mjs';
import {element as el} from './canvas.mjs';
import {boardUses,libraryVisit,witnessMoment,errandMoment,keepPair,pairFromLink,pairDraft,editDraft,pruneDrafts,savedPosition,rememberPosition,keeperVisit,squareVisit,squareAt,newBoard,examples,exampleRows,labels,identity,review,connect,loan,storageKey,parseBoard,saveBoard} from './canvas-board.mjs';

function button(title, action, cls='') {
    const b=el('button',title,cls);
    b.type='button';
    b.onclick=action;
    return b;
}
function field(tag,label,value,change) {
    const input=el(tag);
    input.setAttribute('aria-label',label);
    input.value=value;
    input.oninput=()=>change(input.value);
    return input;
}
function select(label,items,value,change) {
    const s=el('select');
    s.setAttribute('aria-label',label);
    for(const [id,name] of items) s.append(new Option(name,id));
    s.value=value;
    s.onchange=()=>change(s.value);
    return s;
}
async function read(params) {
    const r=await fetch('/canvas-readings?'+new URLSearchParams(params),{cache:'no-store'});
    if(!r.ok) throw Error('Reading unavailable');
    return r.json();
}
function svg(tag,attrs) {
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
    return node;
}

const steps=['Warning','Decision','Aftermath'];
// These references select local readings. Missing or ambiguous copies are never substituted.
const studies={
    practice:{name:'Practice or success?',question:'After a missed charm, what improved and what still needs doing?',rows:[
        ['hp1','continuity','c10p64 → c10p116','window'],['mol','continuity','c2p187 → c2p192','window']]},
    timing:{name:'What fits in one conversation?',question:'When does knowing the rule change a later choice?',rows:[
        ['ri8','relationships','c747p81 → c760p30','arc'],['hp1','craft','c3p25 → c3p75','window']]},
    warnings:{name:'The mask and the diary',question:'Who gets to know, and when?',rows:[
        ['lotm2','craft','c236p52 → c237p64','review'],['hp2','continuity','c17p126 → c17p137','review']]},
    hearing:{name:'What did they actually hear?',question:'What does the reader know that a listener might miss?',rows:[
        ['lotm2','relationships','c237p63 → c237p64','channel'],['hp2','relationships','c17p135 → c17p137','channel']]},
    replies:{name:'Who answered?',question:'Which words belong to which person?',rows:[
        ['thr1','relationships','c63p61 → c63p62','channel'],['twi','relationships','c156p121 → c156p124','channel']]},
    resolve:{name:'Restraint and resolve',question:'Can a warning make a risk more tempting?',rows:[
        ['lotm2','decisions','c237p61 → c237p64','review'],['ss11','decisions','c2762p11 → c2762p14','window']]},
    exposure:{name:'The cost of trying once',question:'What would one uneventful use tell you?',rows:[
        ['lotm2','decisions','c237p61 → c237p64','review'],['wus5','decisions','c2p26 → c2p28','checked']]},
    recognition:{name:'An ability out of reach',question:'What stops someone using a power they have?',rows:[
        ['ri11','decisions','c1083p38 → c1083p51','window'],['lotm2','decisions','c237p61 → c237p64','review']]},
    echo:{name:'The other end of a message',question:'What actually reaches the listener?',rows:[
        ['ttks5','relationships','c69p83 → c71p39','echo'],['ss11','relationships','c2772p82 → c2831p91','echo']]},
    handoff:{name:'One event, two tellings',question:'What does the second telling add?',rows:[
        ['twi9','craft','c9p537 → c10p205','echo'],['ttks5','craft','c69p83 → c71p39','echo']]},
    limits:{name:'Who can make an exception?',question:'Who decides when a limit applies?',rows:[
        ['dc3','relationships','c1p44 → c1p53','checked'],['eld1','structure','c1p73 → c6p117','checked']]},
    disclosure:{name:'What goes unsaid',question:'How much should you tell someone?',rows:[
        ['ttks5','decisions','c69p76 → c69p83','window'],['hp2','continuity','c17p126 → c17p137','review']]},
};
const layerNames={decisions:'Choices & costs',relationships:'People & beliefs',structure:'Setups & payoffs',craft:'Writing style',continuity:'Continuity'};
function addReadingNotes(block,r,open=false) {
    if(r.kind!=='layer'||!r.analysis)return;
    if(r.checkChapter)block.append(el('p','Check chapter · Another passage with this paragraph number may fit the evidence.','cb-error'));
    const details=el('details');
    details.open=open;
    const phase=r.lane==='trial'?'Focused follow-up':r.lane==='forecast'?'Early passage only':r.lane==='channel'?r.channel:r.lane==='checked'?'Source correction by '+r.reviewer:r.lane==='echo'?'Repeated line':['review','arc'].includes(r.lane)?'Looking back':'First reading';
    details.append(el('summary',phase+' · '+layerNames[r.pass]));
    if(r.lane==='forecast')details.append(el('small','This reader saw one early excerpt. Its prediction is an interpretation.'));
    if(r.lane==='arc')details.append(el('small','Possible connection across chapters. Check both passages before treating it as a payoff.'));
    if(r.lane==='channel')details.append(el('small','Two independent readings · Source check by '+r.reviewer));
    if(r.lane==='checked')details.append(el('small','Rechecked against the text · Original note held'),el('code',r.original));
    for(const [key,title] of [['reading','Interpretation'],['knower','Who knows'],['rival','Another explanation'],['trial','Private playtest idea']]){
        const value=r.analysis[key];
        if(typeof value==='string'&&value.trim())details.append(el('strong',title),el('p',value));
    }
    if(r.subject==='aw5-lotm2-review-0-decisions-5'&&witnessMoment(r,4,'reader')){
        details.append(el('strong','Trial review'),el('p','One uneventful use leaves a cumulative risk open. The narration gives Audrey’s private reason for holding back. What she told the buyer is a separate question.'));
    }
    if(r.subject==='aw5-ri11-window-184-decisions-5'&&witnessMoment(r,4,'reader')){
        details.append(el('strong','Source check · Ch. 1083 ¶51–54'),el('p','Paragraph 51 identifies the missing light. Paragraph 52 explains the body requirement. The plan is deferred in paragraph 54. The text leaves other methods open.'));
    }
    block.append(details);
}
const describe = r=>[r.field,labels[r.label],r.locator || r.prefix].join(' · ');
const itemName = r=>r.name || r.field;
function download(name,body) {
    const a=el('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(body,null,2)],{type:'application/json'}));
    a.download=name;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1500);
}

export function openCanvas(host) {
    if (!document.querySelector('link[href="/creator-canvas.css"]')) {
        const style=el('link');
        style.rel='stylesheet';
        style.href='/creator-canvas.css';
        document.head.append(style);
    }
    let board=newBoard(),expected=null,mode='inspect',linkStart=null,refreshId=0;
    const params=new URLSearchParams(location.hash.split('?')[1]);
    let pair=[],sample=false;
    // Author-only and local. Without the private mapping there are no marks.
    const scope=readingQuery();
    const ideaMarks=fetch('/idea-marks'+(scope?'?'+scope:''),{cache:'no-store'}).then(r=>r.json()).then(d=>d.marks||[]).catch(()=>[]);
    let marks=[];
    const became=(node,row)=>{
        for(const id of new Set(ideasFor(row,marks))){
            const a=el('a','Became a choice in the game ↗','cb-idea');
            a.href='#idea/'+id;a.style.color='inherit';
            node.append(a);
        }
    };
    let acrossWorld=params.get('world')||'',acrossStart=Math.max(0,parseInt(params.get('start'),10)||0);
    let routeId=params.has('uses')?'uses':params.get('life'),related=null,fromLife=null,played=null;
    const pathEntry=params.has('proof') || params.has('play') || !!routeId;
    let proofId=params.get('proof'),showAll=pathEntry,traceSeq=0;
    let book=params.get('book')||'lotm2',query=params.get('q')||params.get('prefix')||'',pass='',books=[],reviews=new Map(),searchId=0;
    if(Object.hasOwn(layerNames,params.get('lens')))pass=params.get('lens');
    if(params.has('book')&&['forecast','arc','trial'].includes(params.get('lane')))related={lane:params.get('lane')};
    if(params.has('book')&&/^c\d+p\d+$/.test(params.get('anchor')))related={anchor:params.get('anchor')};
    const bar=el('div',null,'cb-bar'), scene=el('div',null,'cb-scene'), plane=el('div',null,'cb-plane');
    const aside=el('aside'), status=el('span',null,'cb-status'), tools=el('div',null,'cb-tools');
    const stepsBar=el('div',null,'cb-steps'), zoomText=el('output'), panel=el('div',null,'cb-panel');
    const trace=el('div',null,'cb-trace');
    const viewport=el('div',null,'cb-viewport'), modes=el('div',null,'cb-modes');
    const focus=()=>board.cards.find(c=>c.id===board.focus);
    status.setAttribute('role','status');
    function message(t,bad=false) {
        status.textContent=t;
        status.classList.toggle('cb-error',bad);
    }
    try {
        expected=localStorage.getItem(storageKey);
        if(expected) board=parseBoard(expected);
    } catch {
        if(expected) {
            host.replaceChildren(el('p','This board could not be read. Your stored copy is intact.'),
                button('Export stored copy',()=>download('canvas-recovery.json',expected)),
                button('Start fresh',()=>{if(confirm('Replace this unreadable board?')){localStorage.removeItem(storageKey);location.reload();}}));
            return;
        }
        message('Storage unavailable. Export to keep changes.',true);
    }
    function save() {
        if(!host.isConnected) return;
        try {
            expected=saveBoard(localStorage,board,expected);
            message('Saved locally');
        } catch(e) { message(e.message.startsWith('Canvas changed') ? e.message : 'Could not save. Export a copy.',true); }
    }
    function redraw() {
        draw(); inspect(); save();
    }
    function changeMode(next) {
        if(location.hash.includes('?')) history.replaceState(null,'','#canvas');
        mode=next;
        showAll=false;proofId=null;routeId=null;
        linkStart=null;
        redraw();
        if(next!=='play' && !board.collection && !board.cards[0].rows.length && !(next==='readings' && fromLife)) refresh();
    }
    function showStudy() {
        board.collection=false;
        fromLife=null;related=null;
        board.focus='refusal';board.step=3;
        changeMode('inspect');fit();refresh();
    }
    const title=field('input','Board name',board.title,v=>{board.title=v;save();});
    title.maxLength=70;
    const upload=el('input');
    upload.type='file';upload.accept='.json';upload.hidden=true;
    upload.onchange=async()=>{
        const file=upload.files[0];
        upload.value='';
        if(!file) return;
        try {
            const replacement=parseBoard(await file.text());
            if(!confirm('Replace the current board with “'+replacement.title+'”? Export first to keep both.')) return;
            board=replacement;title.value=board.title;pair=[];sample=false;
            changeMode('inspect');refresh();
        } catch {message('Invalid Canvas file. Current board kept.',true);}
    };
    const subject=el('strong',null,'cb-subject');
    const examplesButton=button('Mask & diary',showStudy);
    const collectionButton=button('My cards',()=>{
        if(board.cards.length===6) {changeMode('readings');return;}
        board.collection=true;
        board.focus=board.cards.at(-1).id;
        changeMode('inspect');fit();
    });
    bar.append(subject,title,examplesButton,collectionButton,status,button('Refresh readings',()=>{
        if(mode==='play'||mode==='compare'||mode==='across') inspect();
        else if(mode==='readings') panel.querySelector('form.cb-search')?.requestSubmit();
        refresh(true);
    }),button('Export',()=>download('atlas-canvas.json',board)),button('Import',()=>upload.click()),upload);
    if(pathEntry || (!params.size && (!expected || board.mode==='play'))) {mode='play';showAll=true;}
    else if(board.mode==='trial') mode='trial';
    if(params.has('collection')||params.has('book')) mode='readings';
    if(params.has('collection') && board.cards.length>6) {
        board.collection=true;board.focus=board.cards.at(-1).id;mode='inspect';
    }
    if(params.has('across'))mode='across';
    else if(params.has('compare')) {mode='compare';sample=Object.hasOwn(studies,params.get('compare'))?params.get('compare'):'warnings';}
    else if(params.has('card')){
        pair=pairFromLink(board,params.getAll('card'));
        if(!routeId&&pair.length)mode='compare';
        if(!pair.length)message('Saved pair unavailable on this board. Import its board or choose the readings again.',true);
    }
    else if(routeId && Object.hasOwn(studies,params.get('study')))sample=params.get('study');
    else if(!params.size&&board.mode==='compare'&&board.pairs?.length) {
        const selected=board.pairs.at(-1);
        pair=selected.map(id=>board.cards.find(c=>c.id===id).rows[0]);
        if(!routeId)mode='compare';
    }
    for(const [id,label] of [['play','In OOPS'],['inspect','Inspect'],['readings','Readings'],['compare','Compare'],['trial','Private trial']]) {
        const b=button(label,()=>{if(id==='compare'&&!pair.length)sample='warnings';changeMode(id);});b.dataset.mode=id;modes.append(b);
    }
    aside.append(modes,panel);
    viewport.tabIndex=0;viewport.setAttribute('aria-label','Canvas. Arrow keys pan, plus and minus zoom, Home fits.');
    viewport.append(plane);
    tools.append(button('−',()=>zoom(.8)),zoomText,button('+',()=>zoom(1.25)),button('Fit',fit),
        button('Add reading',()=>changeMode('readings'),'cb-accent'));
    steps.forEach((s,i)=>stepsBar.append(button(s,()=>{board.step=i+1;redraw();})));
    scene.append(viewport,tools,stepsBar,trace);
    host.replaceChildren(bar,scene,aside);

    function bounds() {
        const cards=board.collection ? board.cards.slice(6) : board.cards.slice(0,6);
        if(board.collection && cards.length) {
            const minX=Math.min(...cards.map(c=>c.x-22)),minY=Math.min(...cards.map(c=>c.y-22));
            return {minX,minY,w:Math.max(...cards.map(c=>c.x+294))-minX,h:Math.max(...cards.map(c=>c.y+175))-minY};
        }
        const minX=Math.min(0,...cards.map(c=>c.x-18)), minY=Math.min(0,...cards.map(c=>c.y-12));
        return {minX,minY,w:Math.max(930,...cards.map(c=>c.x+296))-minX,h:Math.max(466,...cards.map(c=>c.y+174))-minY};
    }
    function fit() {
        const {minX,minY,w,h}=bounds();
        board.scale=Math.max(.2,Math.min(1.38,(viewport.clientWidth-14)/w,(viewport.clientHeight-12)/h));
        board.x=-minX*board.scale+(viewport.clientWidth-w*board.scale)/2;
        board.y=-minY*board.scale+(viewport.clientHeight-h*board.scale)/2;
        transform();save();
    }
    function transform() {
        const {x,y,scale}=board;
        plane.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
        viewport.style.backgroundPosition=x+'px '+y+'px';
        plane.dataset.zoom=scale<.72?'overview':scale>1.32?'detail':'normal';
        zoomText.textContent=Math.round(scale*100)+'%';
    }
    function zoom(by,x=viewport.clientWidth/2,y=viewport.clientHeight/2) {
        const old=board.scale;
        board.scale=Math.max(.2,Math.min(2,old*by));
        board.x=x+(board.x-x)*board.scale/old;board.y=y+(board.y-y)*board.scale/old;
        transform();save();
    }
    function center(c) {
        board.scale=Math.max(.86,board.scale);
        board.x=viewport.clientWidth/2-(c.x+136)*board.scale;
        board.y=viewport.clientHeight/2-(c.y+76)*board.scale;
        transform();
    }
    viewport.onwheel=e=>{
        e.preventDefault();
        const r=viewport.getBoundingClientRect();
        zoom(e.deltaY<0?1.1:1/1.1,e.clientX-r.left,e.clientY-r.top);
    };
    viewport.onkeydown=e=>{
        const move={ArrowLeft:[36,0],ArrowRight:[-36,0],ArrowUp:[0,36],ArrowDown:[0,-36]}[e.key];
        if(move) {
            const c=board.cards.find(c=>c.id===e.target.dataset.id);
            if(c && e.shiftKey) {c.x-=move[0];c.y-=move[1];position(e.target,c);edges();}
            else {board.x+=move[0];board.y+=move[1];transform();}
            save();
        } else if(e.key==='Home') fit();
        else if(['+','=','-'].includes(e.key)) zoom(e.key==='-'?.8:1.25);
        else if(e.key==='Escape') {linkStart=null;inspect();}
        else return;
        e.preventDefault();
    };
    let drag=null;
    viewport.onpointerdown=e=>{
        if(e.button!==0) return;
        const target=e.target.closest('button[data-id]');
        const obj=target ? board.cards.find(c=>c.id===target.dataset.id) : board;
        drag={obj,target,x:obj.x,y:obj.y,sx:e.clientX,sy:e.clientY};
        (target||viewport).setPointerCapture(e.pointerId);
    };
    viewport.onpointermove=e=>{
        if(!drag) return;
        const {obj,x,y,sx,sy,target}=drag;
        if(!drag.moved && Math.hypot(e.clientX-sx,e.clientY-sy)<4) return;
        drag.moved=true;
        obj.x=x+(e.clientX-sx)/(target?board.scale:1);
        obj.y=y+(e.clientY-sy)/(target?board.scale:1);
        if(target) {position(target,obj);edges();} else transform();
    };
    viewport.onlostpointercapture=()=>{
        if(drag?.moved) save();
        drag=null;
    };

    function position(node,c) {node.style.left=c.x+'px';node.style.top=c.y+'px';}
    const lines=svg('svg',{class:'cb-lines',width:1,height:1,'aria-hidden':true});
    function edges() {
        lines.replaceChildren();
        const line=(a,b,style)=>{
            const dx=b.x-a.x;
            const x=a.x+(dx<0?0:272),y=a.y+75,u=b.x+(dx<0?272:0),v=b.y+75;
            const curve='M'+x+' '+y+' C'+(x+(u-x)/2)+' '+y+' '+(u-(u-x)/2)+' '+v+' '+u+' '+v;
            lines.append(svg('path',{d:curve,class:style,fill:'none'}));
        };
        if(!board.collection) for(const i of [0,1,3,4]) line(board.cards[i],board.cards[i+1],board.step<=i%3+1?'future':i<3?'gold':'jade');
        for(const [a,b] of board.links) if(!board.collection || !examples.some(e=>e.id===a||e.id===b)) line(board.cards.find(c=>c.id===a),board.cards.find(c=>c.id===b),'annotation');
    }
    function choose(c) {
        if(linkStart) {connect(board,linkStart,c.id);linkStart=null;}
        board.focus=c.id;
        const i=board.cards.indexOf(c);
        if(i<6) board.collection=false;
        if(i<6) board.step=Math.max(board.step,i%3+1);
        changeMode('inspect');
        [...plane.querySelectorAll('button')].find(n=>n.dataset.id===c.id).focus({preventScroll:true});
    }
    function draw() {
        plane.replaceChildren(lines);
        edges();
        if(!board.collection) for(const [i,t] of ['The golden mask','The diary'].entries()) {
            const heading=el('div',null,'cb-track '+(i?'jade':'gold'));
            heading.style.top=(i*230)+'px';
            heading.append(el('strong',t),el('span',i?'Harry Potter  /  Book 2':'Lord of the Mysteries  /  Volume 2'));
            plane.append(heading);
        }
        for(const [i,c] of board.cards.entries()) {
            if(i<6 && board.collection) continue;
            const b=button('',()=>choose(c),'cb-card '+(i<3?'gold':i<6?'jade':'own'));
            b.dataset.id=c.id;
            const r=c.rows[0], future=i<6 && i%3>=board.step;
            b.classList.toggle('cb-future',future);
            b.setAttribute('aria-pressed',String(c.id===board.focus));
            b.append(el('small',future?'Later in this account':r ? (r.locator || r.prefix)+'   ·   '+labels[r.label]:'Reading unavailable'),
                el('strong',future?'Advance to '+steps[i%3]:c.title),
                el('span',future?'':r?.words || 'Check your local readings.'),
                el('small',future?'':r ? r.pass+'   /   '+r.field+(c.rows.length>1?'   +'+(c.rows.length-1):''):'','cb-detail'));
            if(c.note) b.append(el('i','✎'));
            position(b,c);plane.append(b);
        }
        for(const [i,b] of [...stepsBar.children].entries()) b.setAttribute('aria-pressed',String(i+1===board.step));
        transform();
    }
    function inspect() {
        const compare=mode==='readings' && fromLife && played;
        subject.textContent=mode==='across'?'Across books':mode==='compare'?'Compare readings':mode==='play'?'Readings in OOPS':compare?'Compare a life':mode==='readings'?'Book readings':'The mask & the diary';
        subject.hidden=!!board.collection && mode!=='play';
        title.hidden=!subject.hidden;
        stepsBar.style.visibility=board.collection && mode!=='trial'?'hidden':'';
        board.mode=mode;
        for(const b of modes.children) b.setAttribute('aria-pressed',String(b.dataset.mode===(mode==='across'?'readings':mode)));
        panel.replaceChildren();panel.scrollTop=0;
        scene.classList.toggle('cb-show-trace',mode==='play' || mode==='compare' || mode==='across' || mode==='readings');
        if(compare) trace.replaceChildren(el('small','Personal comparison · '+played.playStatus),
            el('h2',played.title),el('p',played.outcome||played.playGap||played.setup),
            el('p','Collect a reading to keep this comparison on your board.'),
            button('Reopen gameplay evidence',()=>openLife(played.id)));
        traceSeq++;
        if(mode==='across')return across();
        if(mode==='compare')return compareReadings(traceSeq);
        if(mode==='play') return play();
        if(mode==='readings') return library();
        if(mode==='trial') return trial();
        const c=focus();
        if(!board.collection && board.cards.indexOf(c)<6 && board.cards.indexOf(c)%3>=board.step) {
            panel.append(el('p','This event comes later.'),button('Show this event',()=>choose(c)));
            return;
        }
        if(!c.rows.length && !reviews.size && refreshId) {
            panel.append(button('Load sample readings',showStudy));return;
        }
        const cardTitle=field('input','Card title',c.title,v=>{c.title=v;draw();save();});
        cardTitle.maxLength=80;
        panel.append(el('small',c.rows[0]?.key || 'Source'),cardTitle);
        if(c.life) panel.append(button('My comparison · '+c.life,()=>openLife(c.life)));
        if(c.rows[0]?.kind==='layer') {
            panel.append(button('Compare with another reading',()=>startPair(c.rows[0])));
            for(const ids of board.pairs||[])if(ids.includes(c.id)) {
                const other=board.cards.find(card=>card.id===ids.find(id=>id!==c.id));
                panel.append(button('Compare with '+other.title,()=>startPair(c.rows[0],other.rows[0])));
            }
        }
        for(const r of c.rows) showSource(r);
        if(!c.rows.length) panel.append(el('p','No retained evidence found. Refresh readings or look up another record.'));
        const note=field('textarea','Private note',c.note,v=>{c.note=v;save();draw();});
        note.placeholder='Add a private note…';note.maxLength=2000;
        const actions=el('div',null,'cb-actions');
        actions.append(button(linkStart?'Cancel link':'Link cards',()=>{linkStart=linkStart?null:c.id;inspect();}),
            button('Try a loan',()=>{board.trial.source=c.id;changeMode('trial');},'cb-accent'));
        panel.append(note,actions,button('Check in OOPS →',()=>changeMode('play')));
        if(linkStart) panel.append(el('p','Select another card to add or remove a personal link. Dashed lines are your annotations.'));
        for(const pair of board.links.filter(p=>p.includes(c.id))) {
            const other=board.cards.find(item=>item.id===pair.find(id=>id!==c.id));
            panel.append(button('↗ '+other.title,()=>{center(other);choose(other);}));
        }
        if(!examples.some(e=>e.id===c.id)) panel.append(button('Remove card',()=>{
            if(!confirm('Remove this card and its personal links?')) return;
            board.cards=board.cards.filter(t=>t!==c);
            if(board.pairs)board.pairs=board.pairs.filter(ids=>!ids.includes(c.id));
            pruneDrafts(board);
            pair=[];sample=false;
            board.links=board.links.filter(p=>!p.includes(c.id));
            if(board.trial.source===c.id) board.trial.source='refusal';
            if(board.cards.length===6) board.collection=false;
            board.focus=board.collection ? board.cards.at(-1).id : 'refusal';fit();redraw();
        }));
        panel.append(el('p','Drag to arrange · Scroll to zoom · Shift + arrows move a focused card.','cb-help'));
    }
    function showSource(r) {
        const block=el('div',null,'cb-source');
        block.append(el('small',describe(r)),el('p',r.words));
        addReadingNotes(block,r,true);
        if(r.kind==='layer')for(const anchor of r.locator.split(' → ')) {
            block.append(button('Compare at '+anchor,()=>{
                book=r.key;pass='';query='';related={anchor};fromLife=null;changeMode('readings');
            }));
        }
        const details=el('details');
        details.append(el('summary','Source · '+r.pass+' / '+r.lane),el('code',r.file+' · line '+r.line),
            el('code',r.subject),el('code','SHA-256 '+r.revision));
        if(r.subject && (r.pass==='scenes'||r.pass==='people')) {
            const a=el('a',r.pass==='scenes'?'Open full scene ↗':'Open person ↗');
            a.href='#world/'+encodeURIComponent(r.world)+'/'+(r.pass==='scenes'?'reader-scenes':'things')+'/'+encodeURIComponent(r.subject);
            details.append(a);
        }
        for(const [key,label] of [['locator','Same passage'],['subject','Same subject']]) {
            if(!r[key]) continue;
            details.append(button(label,()=>{
                book=r.key;pass='';query='';related={[key]:r[key]};fromLife=null;changeMode('readings');
            }));
        }
        details.append(button('Flag for reader',()=>feedback({...r,life:focus().life},details)));
        block.append(details);
        const check=reviews.get(identity(r));
        if(check && check.state!=='Current') {
            block.append(el('small',check.state+' · Saved evidence kept','cb-error'));
            if(check.next) block.append(el('p',check.next.words),button('Add revision alongside',()=>collect(check.next)));
        }
        panel.append(block);
    }
    function feedback(r,container,draft='') {
        if(container.querySelector('form')) return;
        const form=el('form'),who=field('input','Reviewer','',()=>{}),text=field('textarea','Reader feedback',draft,()=>{});
        who.placeholder='Your name';who.required=true;who.maxLength=60;
        text.placeholder='What needs checking here?';text.required=true;text.maxLength=1600;
        const kind=select('Feedback kind',[['question','Question'],['correction','Correction'],['missing','Missing observation'],['reread','Propose a reread']],'question',()=>{});
        const submit=el('button','Save to local inbox'),reply=el('p');
        reply.setAttribute('role','status');
        const anchor=r.file?r.file+' #'+r.line+' ['+r.revision+'] ':'Search '+JSON.stringify([r.query,...Object.values(r.filter||{})].join(' ').slice(0,120))+' · ';
        const packet=()=>({schema:'atlas-canvas-question/1',
            context:{life:r.life||null,search:r.query||null,filter:r.filter||null,evidence:r.file?{
                subject:r.subject,
                file:r.file,revision:r.revision,line:r.line,index:r.index,field:r.field}:null},
            key:r.key,pass:Object.hasOwn(layerNames,r.pass)?'dossier':r.pass||null,prefix:r.prefix||null,item:(r.subject || r.field).slice(0,200),
            locator:r.locator?.length<=80?r.locator:null,body:(r.life?'Play comparison '+r.life+' · ':'')+anchor+text.value.trim(),kind:kind.value,author:{type:'human',name:who.value.trim()}});
        form.append(el('small',[r.life,r.key,r.prefix,r.pass||'All passes','No API call'].filter(Boolean).join(' · ')),kind,who,text,submit,
            button('Export question',()=>{
                if(form.reportValidity() && who.value.trim() && text.value.trim()) download('reader-feedback.json',packet());
            }),reply);
        form.onsubmit=async e=>{
            e.preventDefault();
            if(!text.value.trim()||!who.value.trim()) return;
            submit.disabled=true;
            const {context,schema,...item}=packet();
            try {
                const resp=await fetch('/reader-feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(item)});
                if(!resp.ok) throw Error();
                const {id}=await resp.json();
                reply.textContent='Saved · '+id;
            } catch {
                reply.textContent='Inbox unavailable. Use Export question to keep a local copy.';
            } finally {submit.disabled=false;}
        };
        container.append(form);
    }
    function collect(r,life) {
        const found=board.cards.find(c=>c.rows.some(x=>identity(x)===identity(r)));
        if(found) {
            if(life && found.life!==life && (!found.life || confirm('Replace your existing play comparison?')))found.life=life;
            center(found);choose(found);return;
        }
        const n=board.cards.length-6;
        const c={id:crypto.randomUUID(),life,title:itemName(r),rows:[r],note:'',x:32+(n%3)*302,y:528+Math.floor(n/3)*184};
        board.cards.push(c);
        board.collection=true;
        choose(c);fit();
    }
    async function refresh(force=false) {
        const seq=++refreshId;
        const requested=new Map();
        const checked=board.collection || (mode==='play' && showAll) ? board.cards.slice(6) : board.cards;
        for(const {key,prefix} of [...(checked===board.cards ? examples : []),...checked.flatMap(c=>c.rows)]) {
            if(!requested.has(key)) requested.set(key,new Set());
            requested.get(key).add(prefix);
        }
        if(!requested.size){if(!status.classList.contains('cb-error'))message('Local workspace');return;}
        const records=[];
        let failed=false;
        message('Checking readings…');
        await Promise.all([...requested].map(async ([key,prefixes])=>{
            const params=new URLSearchParams({book:key});
            for(const p of prefixes) params.append('shard',p);
            if(force) params.append('refresh','1');
            try {const data=await read(params);records.push(...data.rows);}
            catch {failed=true;}
        }));
        if(seq!==refreshId||!host.isConnected)return;
        let changed=false;
        for(const [i,e] of examples.entries()) {
            const c=board.cards[i];
            if(!checked.includes(c)) continue;
            if(!c.rows.length) {
                c.rows=exampleRows(e,records);
                if(c.rows.length) changed=true;
            }
        }
        reviews=new Map(checked.flatMap(c=>c.rows).map(r=>[identity(r),review(r,records)]));
        draw();
        if(mode==='inspect' && !panel.contains(document.activeElement)) inspect();
        if(changed) save();
        const n=[...reviews.values()].filter(r=>r.state!=='Current').length;
        const missing=checked.filter(c=>!c.rows.length).length;
        if(status.classList.contains('cb-error'))return;
        if(failed || missing || n) message(failed?'Offline · saved cards kept':n+' to review · '+missing+' unavailable',true);
        else message(reviews.size+' sources checked');
    }
    function coverage(data,key,filter,term) {
        const details=el('details'),counts=el('p','Checking local records…'),wave=el('div');
        details.append(el('summary','What has been read?'),wave,
            el('p',data.observations+' searchable observations across supported passes for '+key+'. This view skips partial files. Search covers selected fields and includes trial readings.'));
        const layers=Object.entries(layerNames).filter(([id])=>data.layers?.[id]);
        if(layers.length){
            details.append(el('small','Browse this edition · clears the current search'));
            for(const [id,name] of layers)details.append(button(name+' · '+data.layers[id].toLocaleString(),()=>{
                query='';pass=id;related=null;
                history.replaceState(null,'','#canvas?'+new URLSearchParams({book:key,lens:id}));
                inspect();
            },'cb-entry'));
            details.append(el('p','These are reader interpretations. Counts do not measure how much of the book is covered.'));
        }
        details.append(counts);
        const output=el('a','Inspect indexed batch outputs ↗');
        output.href='#library/outputs/'+encodeURIComponent(key);
        details.append(output,button('Ask about missing evidence',()=>{
            feedback({key,pass:filter,query:term,filter:related,field:'Canvas search',life:fromLife},details);
        }));
        details.ontoggle=async()=>{
            if(!details.open)return;
            try {
                const {planned,receipt,summary,wave:status}=await read({book:key,batch:1});
                wave.replaceChildren();
                if(status){
                    const {at,planned:total,sent,returned,held,empty}=status;
                    wave.append(el('strong','Five layers · '+returned+' of '+total+' requests returned'));
                    const gaps=[[total-sent,'unsent'],[sent-returned,'awaiting collection'],[empty,'without retained notes'],[held,'notes held for review']];
                    if(gaps.some(([n])=>n))wave.append(el('p',gaps.filter(([n])=>n).map(([n,s])=>n+' '+s).join(' · ')));
                    wave.append(el('small','Local review · '+new Date(at).toLocaleString()));
                }
                counts.textContent='Standard plans for '+key+' (separate from author notes) · '+planned+' without receipt or summary · '+
                    receipt+' receipt only · '+summary+' with summary. Provider status unknown.';
            } catch {counts.textContent='Could not check local batch plans.';}
        };
        if(!data.total) details.open=true;
        return details;
    }
    function savedPair(rows){
        return board.pairs?.find(ids=>rows.length===2&&rows.every(r=>
            ids.some(id=>identity(board.cards.find(c=>c.id===id).rows[0])===identity(r))));
    }
    function startPair(...rows) {
        if(rows.length===2&&identity(rows[0])===identity(rows[1]))return message('Choose a different observation.',true);
        pair=rows;sample=false;fromLife=null;
        const saved=savedPair(rows);
        if(saved){
            board.pairs=board.pairs.filter(ids=>ids!==saved);
            board.pairs.push(saved);
            board.collection=true;board.focus=saved[0];
        }
        changeMode('compare');
    }
    function experiment(life,playing=false,entry=null) {
        const rows=pair.slice(),draft=pairDraft(board,rows,life);
        const details=el('details',null,'cb-experiment');
        const keeper=life==='ri-gu-keeper-launch',tingen=life==='tingen-local',library=life==='harry-library';
        details.open=playing&&(!!draft||!keeper&&!tingen);
        details.append(el('summary','Private experiment · '+(keeper?'Gu house':tingen?'Tingen':entry.title)),
            el('small',rows.map(r=>r.name).join(' / ')),
            el('p','Saved on this board and in its export. Your writing stays out of the game and reader inbox.'));
        for(const [key,title,hint] of [
            ['change','What will I change?',library?'Switch to the ladder after the first miss.':!keeper&&!tingen?'Try one different action from the same start.':keeper?'Read before cancelling the lesson.':'Give Edwin the wait time as well as the warning.'],
            ['prediction','What difference do I expect?',library?'Can practice increase before I have any notes?':!keeper&&!tingen?'Which cost or option will change?':keeper?'Will I still know the way afterward?':'Will he skip the tent? When could I find out?'],
            ['outcome','What did I observe?','Record the moment you could tell or what is still unknown.']
        ]){
            const label=el('label',title);
            const area=field('textarea',title,draft?.[key]||'',value=>{editDraft(board,rows,life,key,value,entry?[entry.id]:undefined);save();});
            area.maxLength=1000;area.rows=2;area.placeholder=hint;
            if(key==='outcome'&&playing)area.dataset.observedLife=life;
            label.append(area);details.append(label);
        }
        if(!playing)details.append(button(keeper?'Test at the Gu house':'Test in Tingen',()=>openLife(life),'cb-accent'));
        return details;
    }
    async function compareReadings(seq) {
        trace.scrollTop=0;
        trace.replaceChildren(el('p','Finding both passages…'));
        const actions=el('div',null,'cb-pair-actions');
        panel.append(actions,usageButton(),el('h2','Reading pairs'));
        const openSample=id=>{
            pair=[];sample=id;
            history.replaceState(null,'','#canvas?compare='+id);
            inspect();
        };
        for(const [id,study] of Object.entries(studies)){
            const entry=button(study.name,()=>openSample(id),'cb-entry');
            entry.setAttribute('aria-pressed',String(sample===id));
            panel.append(entry);
        }
        for(const ids of board.pairs||[]) {
            const cards=ids.map(id=>board.cards.find(c=>c.id===id));
            panel.append(button(cards.map(c=>c.title).join('  /  '),()=>startPair(...cards.map(c=>c.rows[0])),'cb-entry'));
        }
        if(sample&&!pair.length) {
            const find=async ([book,pass,locator,lane])=>{
                const matches=(await read({book,pass,locator})).rows.filter(r=>r.kind==='layer'&&r.lane===lane);
                return matches.length===1?matches[0]:null;
            };
            const rows=await Promise.all(studies[sample].rows.map(find)).catch(()=>[]);
            if(seq!==traceSeq||!panel.isConnected)return;
            if(rows.length!==2||rows.some(r=>!r)){
                trace.replaceChildren(el('p','The two readings could not be identified in this edition. Choose them from Readings.'),button('Retry',()=>openSample(sample)));
                return;
            }
            pair=rows;
        }
        const findNext=()=>{related=null;fromLife=null;query='';pass='';changeMode('readings');};
        trace.replaceChildren(el('small',sample?studies[sample].name:'Private comparison'),
            el('h2',sample?studies[sample].question:'Side by side'));
        if(pair.some(r=>r.lane==='forecast')) {
            const early=pair.find(r=>r.lane==='forecast'),later=pair.find(r=>r.lane==='arc');
            if(later)trace.append(el('p',early.locator.split(' → ').includes(later.locator.split(' → ')[0])?
                'The readings share an early paragraph. Which prediction, if either, did the later event support?':
                'These readings start from different paragraphs. The original prediction may still be open.','cb-help'));
        }
        if(sample==='timing')trace.append(el('p','In Tingen, try giving just the directions at 09:48. On a second visit include the wait in the same conversation. When can you tell which route Edwin took?'));
        const columns=el('div',null,'cb-pair');
        const stepsAvailable=pair.length===2&&pair.every(r=>witnessMoment(r,1,'observer'));
        const state=savedPosition(board,pair)??{step:1,view:'observer',active:['exposure','recognition'].includes(sample)||pair.every(r=>r.lane==='echo')};
        if(stepsAvailable){
            const controls=el('div',null,'cb-actions cb-witness');
            const toggle=button(state.active?'Full reader notes':'Who knows by now?',()=>{
                state.active=!state.active;rememberPosition(board,pair,state);save();inspect();
            },'cb-accent');
            controls.append(toggle);
            trace.append(controls);
            if(state.active){
                const step=el('strong'),prev=button('Earlier',()=>advance(-1)),next=button('Later',()=>advance(1));
                const picker=select('Story perspective',[['observer','What they know'],['reader','What the text shows']],state.view,v=>{
                    state.view=v;rememberPosition(board,pair,state);project();save();
                });
                function advance(n){
                    const move=value=>Math.max(1,Math.min(4,value+n));
                    state.right=move(state.right??state.step);state.step=move(state.step);
                    rememberPosition(board,pair,state);project();save();
                }
                function project(){
                    const right=state.right??state.step;
                    step.textContent=right===state.step?state.step+' / 4':'Both books';
                    prev.disabled=state.step===1&&right===1;next.disabled=state.step===4&&right===4;
                    columns.replaceChildren();
                    for(const [index,r] of pair.entries()){
                        const at=index?right:state.step;
                        const m=witnessMoment(r,at,state.view),col=el('section');
                        col.append(el('small',worldTitle(r.world)+' · '+m.where),el('h3',state.view==='reader'?'On the page':m.name),el('p',m.words));
                        const trail=el('div',null,'cb-history');
                        for(let i=1;i<=4;i++){
                            const point=button(String(i),()=>{
                                state.right=right;state[index?'right':'step']=i;
                                rememberPosition(board,pair,state);project();save();
                                columns.children[index].querySelector('[aria-current]').focus({preventScroll:true});
                            });
                            point.setAttribute('aria-label',m.name+' · Step '+i);
                            if(i===at)point.setAttribute('aria-current','step');
                            if(i<at)point.classList.add('cb-past');
                            trail.append(point);
                        }
                        col.append(trail);
                        columns.append(col);
                    }
                }
                controls.append(picker,prev,step,next);
                columns.setAttribute('aria-live','polite');
                trace.append(el('small','Source check · Move both books with Earlier and Later, or pick a numbered passage in either book.'));
                project();
            }
        }
        trace.append(columns);
        for(const r of stepsAvailable&&state.active?[]:pair){
            const col=el('section');
            const card=board.cards.find(c=>c.rows.some(x=>identity(x)===identity(r)));
            col.append(el('small',worldTitle(r.world)+' · '+r.key),el('small',r.locator.replace(/c(\d+)p(\d+)/g,'Ch. $1 ¶$2')),el('h3',r.name),el('small',labels[r.label]+' · '+layerNames[r.pass]),el('p',r.words));
            if(r.lane==='trial')col.append(el('small','Follow-up · Private game experiment'),el('p',r.analysis.trial));
            if(r.lane==='forecast')col.append(el('small','Prediction from the early excerpt only'));
            if(r.lane==='arc')col.append(el('small','Later comparison · The connection is an interpretation'));
            if(r.lane==='channel'){
                col.append(el('small',r.channel),el('p',r.analysis?.knower));
                const more=el('details');
                more.append(el('summary','What remains open?'),el('p',r.analysis?.rival),el('small','Interpretation'),
                    el('p',r.analysis?.reading),el('small','Two independent readings · Source check by '+r.reviewer));
                col.append(more);
            }
            if(r.checkChapter)col.append(el('p','Check chapter before relying on this reading.','cb-error'));
            if(r.lane==='checked')col.append(el('small','Source correction by '+r.reviewer+' · Original note held'));
            if(stepsAvailable){
                const m=witnessMoment(r,4,'observer');
                col.append(el('small','Source check · '+m.where),el('p',m.words));
            }
            for(const [key,heading] of [['knower','Who knows'],['reading','Interpretation'],['rival','Another explanation']]){
                if(r.lane!=='channel'&&r.analysis?.[key])col.append(el('small',heading),el('p',r.analysis[key]));
            }
            if(card) {
                const check=reviews.get(identity(r));
                if(check&&check.state!=='Current')col.append(el('p',check.state+' · Saved version','cb-error'));
                col.append(button('Open card',()=>{board.collection=true;choose(card);fit();}));
            }
            col.append(button('Flag for reader',()=>feedback(r,col)));
            columns.append(col);
        }
        if(pair.length===2){
            const saved=savedPair(pair);
            if(!saved)actions.append(button('Collect both and keep pair',()=>{keepPair(board,...pair);returnLink();redraw();fit();},'cb-accent'));
            else {
                actions.append(el('small','Saved with both source versions'));
                const lives=el('div');
                actions.append(lives);
                fetch('/native-play-evidence',{cache:'no-store'}).then(r=>r.json()).then(({entries})=>{
                    if(seq!==traceSeq||!lives.isConnected)return;
                    const saved=entries.filter(e=>pairDraft(board,pair,e.id));
                    const priority=e=>saved.includes(e)?2:pair.some(r=>e.relatedHref?.startsWith('#world/'+r.world+'/'))?1:0;
                    entries.sort((a,b)=>priority(b)-priority(a));
                    const choose=select('Test these readings in OOPS',[['','Choose a life…'],...entries.map(e=>[e.id,(saved.includes(e)?'✎ ':'')+e.title])],'',openLife);
                    lives.style.minWidth='0';lives.style.width='100%';choose.style.maxWidth='100%';
                    lives.append(el('small','Test in OOPS · '+entries.length+' routes'),choose);
                    for(const e of saved.filter(e=>!['tingen-local','ri-gu-keeper-launch'].includes(e.id)))
                        lives.append(button('Resume · '+e.title,()=>openLife(e.id)));
                }).catch(()=>{lives.textContent='Route list unavailable. Refresh to retry.';});
                for(const id of ['tingen-local','ri-gu-keeper-launch']){
                    if(pairDraft(board,pair,id)||pair.some(r=>r.world===(id==='tingen-local'?'lotm':'ri')))
                        actions.append(experiment(id));
                }
            }
            actions.append(button('Replace second reading',()=>{pair=pair.slice(0,1);sample=false;findNext();}));
        }else{
            actions.append(el('p','Open another book or passage, then choose Compare with first.'),button('Find another reading',findNext,'cb-accent'));
            for(const c of board.cards.slice(6))if(c.rows[0]?.kind==='layer'&&identity(c.rows[0])!==identity(pair[0]))
                actions.append(button(c.title,()=>startPair(pair[0],c.rows[0]),'cb-entry'));
        }
        if(pair.some(r=>r.subject==='aw5-hp1-window-100009-continuity-4'))
            actions.prepend(button('Try the library ladder or charm',()=>openLife('harry-library'),'cb-accent'));
        const keeper=button('Visit the Gu keeper',()=>openLife('ri-gu-keeper-launch'));
        const edwin=button('Follow Edwin in Tingen',()=>openLife('tingen-local'));
        const recognition=pair.some(r=>r.key==='ri11');
        if(sample!=='practice'&&(sample||recognition||pair.some(r=>r.world==='lotm'||r.world==='ri')))
            actions.append(el('small',recognition?'Does the moth recognize its new keeper?':'Which warning changes Edwin’s route?'),
            ...(recognition?[keeper,edwin]:[edwin,keeper]));
    }
    function across() {
        const box=field('input','Search evidence across books',query,v=>{query=v;});
        box.placeholder='A word or phrase…';
        const lens=select('Reading layer',[['','All five layers'],...Object.entries(layerNames)],pass,v=>{pass=v;});
        const form=el('form');
        form.append(box,lens,el('button','Search books'));
        panel.append(el('h2','Across books'),form,el('p','Every word must appear in the evidence summary. Private trials and interpretations are excluded.','cb-help'));
        const picks=[['Warnings','warning','decisions'],['Promises','promise','structure'],['A change of voice','voice','craft']];
        for(const [label,q,l] of picks)panel.append(button(label,()=>{box.value=query=q;lens.value=pass=l;search();},'cb-entry'));
        const pending=el('div');
        panel.append(pending,button('Back to one book',()=>changeMode('readings')));
        let first=pair.length===1?pair[0]:null;
        function showFirst(){
            pending.replaceChildren();
            if(first)pending.append(el('small','Compare with · '+worldTitle(first.world)),el('strong',first.name),
                button('Clear selection',()=>{first=null;pair=[];showFirst();}));
        }
        showFirst();
        async function search(world='',start=0){
            const seq=++searchId;
            acrossWorld=world;acrossStart=start;
            const scope=world?{world,start}:{};
            trace.scrollTop=0;trace.replaceChildren(el('p','Checking the local five-layer readings…'));
            const q=query.trim(),filter=pass;
            history.replaceState(null,'','#canvas?'+new URLSearchParams({across:1,q,lens:filter,...scope}));
            try{
                const data=await read({across:1,q,pass:filter,...scope});
                if(seq!==searchId||mode!=='across'||!form.isConnected)return;
                const context=world?worldTitle(world):data.worlds.length+' worlds';
                trace.replaceChildren(el('small',data.total.toLocaleString()+' matches · '+context+' · '+data.books+' editions searched'+
                    (data.skipped?' · '+data.skipped+' skipped':'')),el('h2',q?'“'+q+'”':world?'All observations':'One observation from each world'));
                if(world){
                    const nav=el('div',null,'cb-actions');
                    nav.append(button('All worlds',()=>search()));
                    if(start)nav.append(button('Previous',()=>search(world,Math.max(0,start-30))));
                    if(start+30<data.total)nav.append(button('Next 30',()=>search(world,start+30)));
                    trace.append(nav);
                }
                if(!data.total)trace.append(el('p','No matching reading yet. Try a single word or all five layers.'));
                for(const {count,row:r} of data.worlds){
                    const article=el('section',null,'cb-source');
                    article.append(el('small',worldTitle(r.world)+' · '+r.key+' · '+r.locator.replace(/c(\d+)p(\d+)/g,'Ch. $1 ¶$2')+' · '+labels[r.label]+' · '+layerNames[r.pass]),
                        el('strong',r.name),el('p',r.words));
                    const actions=el('div',null,'cb-actions');
                    actions.append(button('Compare',()=>{
                        if(!first){first=r;pair=[r];sample=false;showFirst();message('Choose a second observation.');}
                        else startPair(first,r);
                    }),button('Collect',()=>collect(r)),button('Open '+r.key,()=>{
                        book=r.key;query=q;pass=filter;related=null;fromLife=null;changeMode('readings');
                    }));
                    article.append(actions);
                    addReadingNotes(article,r);
                    if(count>1)article.append(button('See all '+count.toLocaleString()+' in '+worldTitle(r.world),()=>search(r.world)));
                    trace.append(article);
                }
            }catch{
                if(seq===searchId&&mode==='across')trace.replaceChildren(el('p','Search unavailable. Choose Search books to retry.'));
            }
        }
        form.onsubmit=e=>{e.preventDefault();search();};
        search(acrossWorld,acrossStart);
    }
    function library() {
        const box=field('input','Search batch readings',query,v=>{query=v;});
        box.placeholder='Name, outcome, chapter…';
        const kind=select('Pass',[['','All passes'],...Object.entries(layerNames),...['people','scenes','rules','story','texture'].map(t=>[t,t])],pass,v=>{pass=v;search();});
        const key=select('Book',[[book,book]],book,v=>{book=v;related=null;inspect();});
        const form=el('form',null,'cb-search'),results=el('div');
        form.append(key,kind,box,el('button','Find'));
        form.onsubmit=e=>{e.preventDefault();search(0,true);};
        panel.append(el('h2','Batch readings'),usageButton(),button('Search across books',()=>{
            if(!Object.hasOwn(layerNames,pass))pass='';
            fromLife=null;related=null;acrossWorld='';acrossStart=0;changeMode('across');
        }));
        if(fromLife) panel.append(button('Comparing · '+fromLife,()=>openLife(fromLife)),
            button('End play comparison',()=>{fromLife=null;inspect();}));
        if(related) panel.append(button('Clear filter · '+Object.values(related)[0],()=>{
            related=null;
            if(!fromLife)history.replaceState(null,'','#canvas?'+new URLSearchParams({book,lens:pass,q:query}));
            inspect();
        }));
        const chapterModes=el('div',null,'cb-actions');
        for(const [lane,title] of [['forecast','Predict from an early passage'],['arc','Across chapters'],['trial','Playtest ideas']]){
            const pick=button(title,()=>{
                pass='';query='';related={lane};
                if(!fromLife)history.replaceState(null,'','#canvas?'+new URLSearchParams({book,lane}));
                inspect();
            });
            pick.setAttribute('aria-pressed',String(related?.lane===lane));chapterModes.append(pick);
        }
        panel.append(chapterModes,form,results);
        const readingDesk=!(fromLife&&played);
        function openReading(data,row){
            trace.scrollTop=0;
            const edition=books.find(b=>b.key===book);
            const tabs=el('div',null,'cb-actions cb-lenses');
            trace.replaceChildren(el('small',(edition?worldTitle(edition.world)+' · ':'')+book),tabs);
            for(const [id,name] of Object.entries(layerNames)){
                if(!data.layers[id])continue;
                const tab=button(name,()=>{
                    pass=id;query='';
                    const anchor=row&&related?.anchor;
                    related=anchor?{anchor}:related?.lane&&!(related.lane==='forecast'&&id!=='structure')?{lane:related.lane}:null;
                    history.replaceState(null,'','#canvas?'+new URLSearchParams({book,lens:id,...related}));inspect();
                });
                tab.setAttribute('aria-pressed',String(id===row?.pass));
                tabs.append(tab);
            }
            if(!row){
                trace.append(el('h2','No matching passage'),el('p','Choose a layer to clear the search, or try a different term.'));
                return;
            }
            const article=el('article',null,'cb-page');
            const caption=describe(row).replace(/c(\d+)p(\d+)/g,'Ch. $1 ¶$2')
                .replace(/zh 第(\d+)章 p(\d+)/g,'Ch. $1 ¶$2').replace(/en b\d+ c(\d+) p(\d+)/g,'Ch. $1 ¶$2');
            const title=itemName(row);
            article.append(el('small',caption),el('h2',/^[a-z0-9_-]+\.[a-z0-9_.-]+$/i.test(title)?title.split('.').at(-1).replaceAll('-',' '):title),el('p',row.words,'cb-prose'));
            became(article,row);
            const actions=el('div',null,'cb-actions');
            actions.append(button('Keep this reading',()=>collect(row,fromLife),'cb-accent'));
            if(row.kind==='layer'){
                actions.append(button(pair.length===1?'Pair with first reading':'Start comparison',()=>startPair(...(pair.length===1?[pair[0],row]:[row]))));
                const compareSources=(title,ids)=>{
                    const go=button(title,async()=>{
                        const seq=searchId;go.disabled=true;
                        try{
                            const found=await Promise.all(ids.map(subject=>read({book:row.key,subject})));
                            if(seq!==searchId||!go.isConnected)return;
                            if(found.some((d,i)=>d.total!==1||d.rows[0]?.subject!==ids[i]||d.rows[0].checkChapter)){
                                go.textContent='No matching pair retained · Retry';return;
                            }
                            const rows=found.map(d=>d.rows[0]);
                            if(ids.includes(row.subject)&&!rows.some(x=>identity(x)===identity(row))){
                                go.textContent='Reading changed · Refresh first';return;
                            }
                            if(row.lane==='trial'&&rows[0].revision!==row.priorSha){
                                go.textContent='Original reading changed · Check source';return;
                            }
                            startPair(...rows);
                        }catch{go.textContent='Check the local readings · Retry';}
                        finally{go.disabled=false;}
                    });
                    actions.append(go);
                };
                if(row.lane==='trial')compareSources('Compare with the original note',[row.prior,row.subject]);
                if(row.lane==='forecast')compareSources('Reveal the later reading',[row.subject,row.subject.replace('-forecast-','-arc-')]);
                if(row.lane==='arc'&&row.pass==='structure'&&row.origins)compareSources('See the early prediction',[row.subject.replace('-arc-','-forecast-'),row.subject]);
                if(row.lane==='arc'&&row.origins)compareSources('Compare the original readings',row.origins);
                for(const anchor of row.locator.split(' → ')){
                    actions.append(button('More at '+anchor.replace(/c(\d+)p(\d+)/,'Ch. $1 ¶$2'),()=>{
                        related={anchor};pass='';query='';
                        history.replaceState(null,'','#canvas?'+new URLSearchParams({book,anchor}));inspect();
                    }));
                }
            }
            article.append(actions);addReadingNotes(article,row,true);
            article.append(button('Question this reading',()=>feedback(row,article)));
            trace.append(article);
        }
        async function search(start=0,refresh=false) {
            const seq=++searchId;
            if(readingDesk)trace.replaceChildren(el('p','Finding passages…'));
            results.replaceChildren(el('p','Checking local readings…'));
            try {
                if(!books.length) books=(await read({})).books;
                if(seq!==searchId || !results.isConnected) return;
                key.replaceChildren(...books.map(b=>new Option(b.key+' · '+b.world,b.key)));
                key.value=book;
                const data=await read({book,pass,q:query,start,...related,...(refresh?{refresh:1}:{})});
                marks=await ideaMarks;
                if(seq!==searchId||!results.isConnected)return;
                results.replaceChildren(el('p',data.total+(data.total===1?' match · ':' matches · ')+data.files+' files'+(data.skipped?' · '+data.skipped+' skipped':''),'cb-help'));
                results.append(coverage(data,book,pass,query));
                if(readingDesk)openReading(data,data.rows.find(r=>r.kind==='layer'&&!r.checkChapter)||data.rows[0]);
                const nav=el('div',null,'cb-actions');
                if(start) nav.append(button('Previous',()=>search(start-30)));
                if(start+30<data.total) nav.append(button('Next 30',()=>search(start+30)));
                results.append(nav);
                for(const r of data.rows) {
                    const item=el('div',null,'cb-source');
                    const found=board.cards.some(c=>c.rows.some(x=>identity(x)===identity(r)));
                    item.append(el('small',describe(r)),el('strong',itemName(r)),el('p',r.words),el('code',r.file+' #'+r.line),
                        button(found?'Locate on Canvas':'Collect',()=>collect(r,fromLife)));
                    became(item,r);
                    if(readingDesk)item.append(button('Read in full',()=>openReading(data,r)));
                    if(r.kind==='layer')item.append(button(pair.length===1?'Compare with first':'Compare',()=>startPair(...(pair.length===1?[pair[0],r]:[r]))));
                    addReadingNotes(item,r);
                    results.append(item);
                }
                if(!data.total) results.append(el('p','Try another term or pass. A missing result does not establish what the book says.'));
                panel.scrollTop=0;
            } catch {
                if(seq!==searchId||!results.isConnected)return;
                results.textContent='Could not load readings. Select Find to retry.';
                if(readingDesk)trace.replaceChildren(el('p',results.textContent));
            }
        }
        search();
    }
    async function loadSource(source,dest) {
        const box=el('section','Checking the saved reading…','cb-source');
        dest.prepend(box);
        try {
            const {rows}=await read({book:source.book,shard:source.prefix,refresh:1});
            if(!box.isConnected) return;
            const matches=rows.filter(r=>sourcesMatch(r,source));
            box.replaceChildren(el('small',source.book+' · '+source.prefix+' / '+source.pass));
            if(!matches.length) box.append(el('p','No matching observations for this file version. Check the original output before using a newer reading.'));
            for(const row of matches.sort((a,b)=>Number(b.field==='Result')-Number(a.field==='Result'))) {
                box.append(el('small',describe(row)),el('p',row.words),
                    button('Collect '+row.field.toLowerCase(),()=>collect(row)));
                const flag=el('details');
                flag.append(el('summary','Review with reader'));
                flag.ontoggle=()=>{if(flag.open)feedback(row,flag);};
                box.append(flag);
            }
        } catch {box.textContent='Source unavailable. Saved proposals and receipts are unchanged.';}
    }
    function returnLink(id){
        const q=new URLSearchParams();
        if(id)q.set('life',id);
        const ids=savedPair(pair);
        if(ids)for(const r of pair)q.append('card',ids.find(k=>identity(board.cards.find(c=>c.id===k).rows[0])===identity(r)));
        else if(sample)q.set(id?'study':'compare',sample);
        history.replaceState(null,'','#canvas'+(q.size?'?'+q:''));
    }
    function openLife(id) {
        routeId=id;
        mode='play';
        returnLink(id);
        inspect();
    }
    function readingReturn(fallback,label){
        return button(pair.length===2||sample?'Return to the two readings':label,()=>{
            if(pair.length!==2){pair=[];sample=sample||fallback;}
            changeMode('compare');
            returnLink();
        });
    }
    // The visit stays in memory. Offer only the already visible, player-facing
    // summary, and append it to a private draft on explicit request.
    function keepObservation(container,life,words) {
        if(!savedPair(pair))return;
        const target=trace.querySelector('[data-observed-life="'+life+'"]');
        if(!target)return;
        const keep=button('Add observation to private experiment',()=>{
            const next=[target.value.trimEnd(),words].filter(Boolean).join('\n');
            if(target.value.includes(words)){keep.textContent='Already in your experiment';return;}
            if(next.length>target.maxLength){keep.textContent='Shorten your outcome first, then retry';return;}
            target.value=next;target.dispatchEvent(new Event('input'));
            target.closest('details').open=true;
            keep.textContent='Added to this draft';
        });
        container.append(keep);
    }
    function showErrand(record) {
        const rows=record.timing;
        const settings=board.errand??={minute:592,view:'worker',deadline:610};
        const time=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
        const block=el('section',null,'cb-errand');
        const chooser=select('Whose view?',[['worker','What I know'],['author','Author view']],settings.view,v=>{
            settings.view=v;project();save();
        });
        const clock=field('input','Time in the square',settings.minute,v=>{settings.minute=Number(v);project();save();});
        clock.type='range';clock.min='566';clock.max='605';clock.value=settings.minute;
        const label=el('strong'),body=el('div',null,'cb-pair');
        const trial=el('details'),out=el('p');
        const deadline=field('input','Private delivery deadline',settings.deadline,v=>{settings.deadline=Number(v);project();save();});
        deadline.type='range';deadline.min='600';deadline.max='625';deadline.value=settings.deadline;
        trial.append(el('summary','Private trial · Move the delivery deadline'),el('p','Edwin can leave at 09:50. Allow two minutes each way and the twenty minutes you spent asking for work.'),deadline,out);
        function project(){
            const {minute,deadline:due,view}=settings;
            label.textContent=time(minute)+' · Day two';
            clock.setAttribute('aria-valuetext',time(minute));deadline.setAttribute('aria-valuetext',time(due));
            body.replaceChildren();
            const showBrief=settings.brief&&rows.length===4;
            for(const run of rows.slice(showBrief?2:0,showBrief?4:2)){
                const col=el('section');
                const title=showBrief?(run.warning?'Then explain the wait':'Just urge him home'):(run.warning?'Directions and a warning':'Directions alone');
                col.append(el('small',title),el('p',errandMoment(run,minute,view)));
                body.append(col);
            }
            updateVisit();
            out.textContent='Due at '+time(due)+'. A return at 10:14 '+(due<614?'would be '+(614-due)+' min late.':'fits. He could still decline.')+' This estimate stays on your board.';
        }
        const controls=el('div',null,'cb-actions');
        if(rows.length===4)controls.append(select('Advice to Edwin',[
            ['directions','After directions'],['brief','After a short warning']
        ],settings.brief?'brief':'directions',v=>{settings.brief=v==='brief';project();save();}));
        controls.append(chooser,label);
        const journal=el('div',null,'cb-journal');
        block.append(el('small','Two recorded runs · Municipal Square'),controls,clock,body,journal,trial);
        const updateVisit=visitPicker(block,{
            label:'Tingen game export',parse:squareVisit,guide:'Choose an OOPS export after seeing Edwin at the bakery.',
            scope:'your day two journal about Edwin',destination:journal,
            render(summary,visit){
                const {at,events,heard}=squareAt(visit,settings.minute);
                summary.replaceChildren(el('strong','Your journal · '+time(at)+(at<settings.minute?' · End of export':'')));
                for(const event of events)summary.append(el('p',time(event.at)+' · '+event.words));
                if(!heard)summary.append(el('p','No word yet on where Edwin went.'));
                if(events.length)keepObservation(summary,'tingen-local',
                    ['Day two · '+time(at),...events.map(e=>time(e.at)+' '+e.words),...(!heard?['No word yet on where Edwin went.']:[])].join(' '));
            }
        });
        block.append(readingReturn('warnings','Compare the mask and diary'));
        if(pair.length===2){
            const ask=el('details');
            ask.append(el('summary','Question a reading from this moment'));
            for(const r of pair){
                const box=el('div');
                box.append(button(r.key+' · '+r.name,()=>{
                    const {minute,view,brief}=settings;
                    const span=brief&&rows.length===4?'short advice with and without the wait':'directions with and without the wait';
                    const context='Tingen, day two at '+time(minute)+' ('+view+' view, '+span+'). '+record.id+'. ';
                    feedback({...r,life:'tingen-local'},box,context+
                        'Which passage shows what the listener actually received? Separate what they heard, what they understood and what they did. What remains open?');
                }));
                ask.append(box);
            }
            block.append(ask);
        }
        trace.append(block);project();
    }
    function compareExport(block,state,record){
        return visitPicker(block,{
            label:'Keeper game export',parse:keeperVisit,guide:'Choose an OOPS export after meeting the Insight Moth.',
            scope:'your actions and field note',
            render(summary,own){
                const recorded=record.visits.find(r=>r.branch===state.branch).points[state.step];
                const observation=own.readAt===null?'No route learned yet.':'You learned the route at minute '+own.readAt+'.';
                const when=recorded.readAt===null?'the route is still unknown.':'the route was learned at minute '+recorded.readAt+'.';
                summary.replaceChildren(el('strong','Your file · minute '+own.minute),el('p',observation+(own.gathered?' You gathered the petals.':'')),
                    el('small','Requests by you and the steward · '+own.keeper+' and '+own.steward+' · Lessons given · '+own.taught+' · Cancelled · '+own.cancelled),
                    el('p','In the right-hand play at minute '+recorded.minute+', '+when));
                keepObservation(summary,'ri-gu-keeper-launch','Minute '+own.minute+' · '+observation+' Lessons given · '+own.taught+' · Cancelled · '+own.cancelled);
            }
        });
    }
    function visitPicker(block,{label,parse,guide,scope,render,destination}){
        let own=null,version=0;
        const file=el('input'),status=el('p'),summary=el('div',null,'cb-personal-visit');
        file.type='file';file.accept='.txt';file.hidden=true;
        file.setAttribute('aria-label',label);
        status.setAttribute('role','status');
        const update=()=>{if(own)render(summary,own)};
        const clear=button('Clear visit',()=>{version++;own=null;summary.textContent='';status.textContent='';clear.hidden=true;});
        clear.hidden=true;
        file.onchange=async()=>{
            const picked=file.files[0];file.value='';
            if(!picked)return;
            const seq=++version;
            try{
                if(picked.size>32*1024*1024)throw Error('size');
                const visit=parse((await picked.text()).trim());
                if(seq!==version)return;
                own=visit;clear.hidden=false;status.textContent='';update();
            }catch(e){
                if(seq===version)status.textContent=(e.message==='size'?'Choose a file under 32 MB.':guide)+(own?' Previous visit kept.':'');
            }
        };
        const details=el('details');
        const actions=el('div',null,'cb-visit-tools');
        actions.append(button('Choose game export',()=>file.click()),file,clear);
        details.append(el('summary','Compare my game export'),el('p','Use Export in the game and choose the saved file here. This view shows only '+scope+'. The file stays here until you clear the visit or leave. If you add a summary to a private experiment, that text goes into the board and its export.'),actions,status);
        (destination||details).append(summary);
        block.append(details);
        return update;
    }
    function showMoth(record){
        const state=board.moth??={step:2,branch:'interrupted'};
        const block=el('section',null,'cb-errand'),body=el('div',null,'cb-pair');
        const names=['At the new desk','Borrow the glow','Ask the steward','Read the route','Return to the grove'];
        const choice=select('If I cancel the lesson',[
            ['interrupted','Cancel before reading'],['remembered','Read first, then cancel']
        ],state.branch,v=>{state.branch=v;project();save();});
        const label=el('strong'),track=el('div',null,'cb-history');
        body.setAttribute('aria-live','polite');
        const move=i=>{state.step=i;project();save();};
        const prev=button('Earlier',()=>move(state.step-1)),next=button('Later',()=>move(state.step+1));
        for(const [i,name] of names.entries()){
            const b=button(String(i+1),()=>move(i));
            b.setAttribute('aria-label',name);track.append(b);
        }
        function project(){
            const i=state.step;
            updateVisit();
            prev.disabled=i===0;next.disabled=i===4;
            for(const [at,b] of [...track.children].entries()){
                if(at===i)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
                b.classList.toggle('cb-past',at<i);
            }
            body.replaceChildren();
            for(const id of ['taught',state.branch]){
                const p=record.visits.find(r=>r.branch===id).points[i];
                label.textContent=names[i]+' · '+p.minute+' min';
                const col=el('section');
                const title=id==='taught'?'Give the lesson':id==='remembered'?'Read first, then cancel':'Cancel before reading';
                const response=p.gathered?'You follow the route from memory and bring back four petals.':
                    p.borrowed?'The future moth offers light for '+p.borrowed+' minutes. The present moth has yet to learn the steward’s notes.':
                    p.response==='lit'?'The moth glows for '+(p.visitor==='keeper'?'you':'the steward')+'. The meal is spent.':
                    'The moth stays dark for the steward. The meal is still there.';
                col.append(el('small',title),el('h3',p.petals+' petals'),el('p',response),
                    el('strong',p.readAt===null?'Route unknown':'Route learned at minute '+p.readAt));
                if(i===2&&p.readAt===null)col.append(el('p',p.glow?'Read the faded notes now.':'You can still show the moth your own notes.'));
                if(i===2&&p.readAt!==null)col.append(el('p','The lesson was cancelled. You can still follow the path you read by borrowed light.'));
                body.append(col);
            }
        }
        const controls=el('div',null,'cb-actions');
        controls.append(choice,prev,label,next);
        block.append(el('small','One fed moth at the steward’s desk · Recorded local play'),controls,track,body);
        const updateVisit=compareExport(block,state,record);
        block.append(readingReturn('recognition','Compare two uses of power'));
        if(pair.length===2){
            const ask=el('details');
            ask.append(el('summary','Question a reading from this moment'));
            for(const r of pair){
                const box=el('div');
                box.append(button(r.key+' · '+r.name,()=>{
                    const p=record.visits.find(v=>v.branch===state.branch).points[state.step];
                    const prompt='Gu house, minute '+p.minute+', '+names[state.step]+', '+choice.selectedOptions[0].text+'. '+record.id+'. '+
                        'Which passage separates having the means from getting cooperation? Check who could act, who declined and what they learned before losing access. Leave untested outcomes open.';
                    feedback({...r,life:'ri-gu-keeper-launch'},box,prompt);
                }));
                ask.append(box);
            }
            block.append(ask);
        }
        trace.append(block);project();
    }
    function usageButton(){
        return button('Where readings are used',()=>openLife('uses'),'cb-accent');
    }
    function openUse(study){
        pair=[];sample=study;changeMode('compare');returnLink();
    }
    async function usage(seq){
        const mine=boardUses(board);
        trace.replaceChildren(el('p','Checking book versions and game evidence…'));
        panel.append(button('Browse all game routes',()=>openLife('all')),button('Find a reading',()=>changeMode('readings')));
        const [links,wave,native]=await Promise.all([read({uses:1}).catch(()=>null),read({usage:1}).catch(()=>null),
            fetch('/native-play-evidence',{cache:'no-store'}).then(r=>r.json()).catch(()=>null)]);
        if(seq!==traceSeq||!host.isConnected)return;
        const routes=new Map((native?.entries||[]).map(e=>[e.id,e.title]));
        trace.scrollTop=0;
        trace.replaceChildren(el('small','From the books into OOPS'),el('h2','Where readings are used'));
        if(!links?.entries)trace.append(el('p','Play comparisons unavailable. Refresh to retry.'));
        else {
            const mapped=links.entries.filter(u=>u.matched);
            const editions=new Set(mapped.flatMap(u=>u.sources.map(s=>s.book)));
            trace.append(el('p',mapped.length+' matched game comparisons from '+editions.size+' editions. Each checks two readings, the named game files and a dated playtest. Other uses may be undocumented.'));
            for(const u of links.entries){
                const section=el('section',null,'cb-source'),actions=el('div',null,'cb-actions');
                section.append(el('small',u.sources.map(s=>s.book+' · '+layerNames[s.pass]).join('  /  ')),el('h3',routes.get(u.life)||u.life),
                    el('p',u.change),el('small',u.status+' · build '+u.build.slice(0,12)));
                if(u.matched)actions.append(button('Compare readings',()=>openUse(u.study)));
                actions.append(button('Inspect route',()=>{pair=[];sample=false;openLife(u.life);}));
                section.append(actions);trace.append(section);
            }
        }
        panel.append(el('h3','On this board'),el('p',mine.readings.length+' saved readings · '+mine.pairs.length+' pairs · '+mine.experiments+' private experiments'),
            el('small',mine.observations+' with observations · '+mine.predictions+' predictions awaiting an outcome. Private entries do not count as game changes.'));
        for(const p of mine.pairs){
            panel.append(button(p.rows.map(r=>r.name).join(' / '),()=>startPair(...p.rows),'cb-entry'));
            for(const d of p.drafts){
                const title=(d.outcome.trim()?'Observed':d.prediction.trim()?'Prediction':'Draft')+' · '+(routes.get(d.life)||d.life);
                if(routes.has(d.life))panel.append(button(title,()=>{pair=p.rows;sample=false;openLife(d.life);}));
                else panel.append(el('small',title+' · Route unavailable'));
            }
        }
        if(!wave?.at){panel.append(el('p','Edition counts unavailable.'));return;}
        const books=wave.books,saved=new Set(mine.readings.map(r=>r.key));
        const used=new Set((links?.entries||[]).filter(u=>u.matched).flatMap(u=>u.sources.map(s=>s.book)));
        const unused=books.filter(b=>b.returned>b.empty&&!saved.has(b.key)&&!used.has(b.key));
        const options=unused.length?unused:books;
        panel.append(el('h3','Explore another book'),el('small',books.length+' editions · '+unused.length+' with nonempty returns and no saved card or matched comparison here.'));
        const pick=select('Edition to explore',options.map(b=>[b.key,b.key+' · '+worldTitle(b.world)]),options[0]?.key,()=>{});
        pick.style.maxWidth='100%';
        panel.append(pick,button('Review readings',()=>{
            book=pick.value;related=null;query=pass='';fromLife=null;pair=[];sample=false;changeMode('readings');
        }));
    }
    async function lives(seq) {
        trace.replaceChildren(el('p','Reading gameplay evidence…'));
        panel.append(button('All reading handoffs',()=>{
            showAll=true;proofId=null;routeId=null;
            history.replaceState(null,'','#canvas?play=1');inspect();
        }));
        try {
            const res=await fetch('/native-play-evidence',{cache:'no-store'});
            if(!res.ok) throw Error();
            const {entries}=await res.json();
            if(!books.length) books=(await read({})).books;
            if(seq!==traceSeq || !host.isConnected)return;
            const world=e=>/^#world\/([^/]+)\//.exec(e.relatedHref)?.[1];
            const preferred=focus().rows[0]?.world;
            entries.sort((a,b)=>Number(world(b)===preferred)-Number(world(a)===preferred));
            const current=routeId==='all'?entries[0]:entries.find(e=>e.id===routeId);
            for(const e of entries) {
                const item=button(e.title,()=>openLife(e.id),'cb-entry');
                item.append(el('small',e.playStatus));
                item.setAttribute('aria-pressed',String(e===current));
                panel.append(item);
            }
            if(!current) {trace.textContent='No matching life. Select another route.';return;}
            const e=current;
            const evidence=el('a','Inspect playtest receipts ↗');
            evidence.href='#workbench/play-evidence/'+e.id;
            trace.replaceChildren(...(e.pov===e.title?[]:[el('small',e.pov)]),el('h2',e.title),el('strong',e.playStatus),evidence);
            if(e.playGap)trace.append(el('p',e.playGap));
            const record=e.receipts?.find(r=>r.id==='keeper-moth'&&r.status==='verified')||
                e.receipts?.find(r=>r.id==='tingen-edwin-brief'&&r.status==='verified')||
                e.receipts?.find(r=>r.id==='tingen-edwin-warning'&&r.status==='verified');
            if(record?.preview){
                const launch=el('a',record.visits?'Play this visit ↗':'Play the square ↗');
                launch.href=record.preview;launch.target='_blank';launch.rel='noopener noreferrer';
                const links=el('div',null,'cb-actions');
                links.append(launch,el('small','Local game · opens a separate tab'));
                trace.append(links);
            }
            const linked=await read({uses:1}).catch(()=>null);
            if(seq!==traceSeq||!host.isConnected)return;
            const use=linked?.entries?.find(u=>u.life===e.id);
            if(use){
                const aligned=pair.length===2&&use.sources.every(s=>pair.some(r=>s.subject===r.subject&&s.revision===r.revision));
                trace.append(el('small',(aligned?'This reading pair':'Separate comparison')+' · '+use.status),
                    el('p',use.change));
                if(!aligned&&use.matched)trace.append(button('See the readings for this test',()=>openUse(use.study)));
                if(use.preview){
                    const launch=el('a','Play the library ↗');
                    launch.href=use.preview;launch.target='_blank';launch.rel='noopener noreferrer';
                    trace.append(launch,el('small','Local preview · prepared school day'));
                }
            }
            if(savedPair(pair)){
                trace.append(experiment(e.id,true,e));
                if(!record?.timing&&!record?.visits)trace.append(readingReturn());
            }
            if(e.id==='harry-library'){
                visitPicker(trace,{label:'School library game export',parse:libraryVisit,
                    scope:'your lifetime chart-book action counts',guide:'Choose an OOPS export after trying the library ladder or charm.',
                    render:(summary,own)=>{
                        const words='Charm attempts '+own.casts+' · Ladder trips '+own.ladders+' · Charts copied '+own.copies;
                        summary.replaceChildren(el('strong',words),el('p','Totals cannot tell you which try succeeded. Compare an earlier export to isolate a change.'));
                        keepObservation(summary,e.id,words);
                    }});
            }
            if(record?.timing)showErrand(record);
            if(record?.visits)showMoth(record);
            if(e.id==='ri-gu-keeper-launch'&&!record&&!savedPair(pair))trace.append(el('p','The three moth visits could not be verified. The readings are still available.'),readingReturn('recognition','Compare two uses of power'));
            const card=focus(),note=card.rows.find(r=>r.kind==='layer'&&
                (!record||!pair.length||pair.some(p=>identity(p)===identity(r))));
            if(note) {
                const comparison=el('section',null,'cb-source');
                comparison.append(el('small','Author comparison · '+note.key+' · '+note.locator),
                    el('strong',card.title),el('p',note.words));
                addReadingNotes(comparison,note);
                if(card.life===e.id)comparison.append(button('Return to saved comparison',()=>changeMode('inspect')));
                else comparison.append(button('Save comparison to this card',()=>{
                    if(card.life&&!confirm('Replace your existing play comparison?'))return;
                    card.life=e.id;
                    changeMode('inspect');
                }));
                trace.append(comparison);
            }
            if(e.outcome && note) {
                const receipt=el('details');
                receipt.append(el('summary','Recorded gameplay outcome'),el('p',e.outcome));
                trace.append(receipt);
            } else if(e.outcome)trace.append(el('p',e.outcome));
            const where=el('details');
            where.append(el('summary','Where to play'),el('p',e.where),el('p',e.setup));
            const own=books.filter(b=>b.world===world(e));
            const options=[...own,...books.filter(b=>b.world!==world(e))];
            const edition=select('Compare with book',options.map(b=>[b.key,b.key+' · '+b.world]),options[0]?.key,()=>{});
            const term=field('input','What should the reading explain?','',()=>{});
            term.placeholder='Decision, person or effect…';
            const form=el('form',null,'cb-search');
            form.append(edition,term,el('button','Compare with readings'));
            form.onsubmit=ev=>{
                ev.preventDefault();book=edition.value;query=term.value;pass='';related=null;fromLife=e.id;played=e;
                changeMode('readings');
            };
            trace.append(where,el('h3','Compare with a book'),
                el('p',(own.length?'Same-world books appear first. ':'Choose a book for comparison. ')+
                    'A comparison is your own annotation. It does not establish a source for the game.'),form);
        } catch {
            if(seq===traceSeq)trace.replaceChildren(el('p','Gameplay evidence unavailable.'),button('Retry',inspect));
        }
    }
    async function play() {
        const seq=traceSeq;
        const card=focus();
        trace.replaceChildren(el('p','Checking local handoffs and playtests…'));
        panel.append(el('h2','In OOPS'));
        if(routeId==='uses')return usage(seq);
        panel.append(usageButton());
        if(routeId)return lives(seq);
        panel.append(button('Start from a life in OOPS',()=>openLife('all')));
        const switcher=button(showAll?'Check selected card':'All reading handoffs',()=>{
            showAll=!showAll;proofId=null;inspect();
        });
        panel.append(switcher);
        let entries,checks;
        try {
            const get=async path=>{
                const res=await fetch('/reading-handoffs'+path,{cache:'no-store'});
                if(!res.ok) throw Error();
                return res.json();
            };
            const [queue,build]=await Promise.all([get(''),get('/build-check').catch(()=>({entries:[]}))]);
            if(seq!==traceSeq || !host.isConnected) return;
            entries=queue.entries.filter(e=>e.schema==='atlas-reading-handoff/1');
            checks=build.entries;
            if(queue.unreadable) panel.append(el('p',queue.unreadable+' unreadable handoffs.'));
        } catch {
            trace.replaceChildren(el('p','Handoff index unavailable. No conclusion about playability.'),button('Retry',inspect));return;
        }
        const matches=entries.filter(e=>card.rows.some(r=>sourcesMatch(r,e.source)));
        const shown=(showAll ? entries : matches).sort((a,b)=>(b.implementationReports?.length||0)-(a.implementationReports?.length||0));
        const queueLink=el('a','Workbench · reports and playtests ↗');
        queueLink.href='#workbench/handoffs';
        panel.append(queueLink);
        const total=shown.length, implemented=shown.filter(e=>e.implementationReports?.length).length;
        const tested=shown.filter(e=>e.implementationReports?.some(r=>r.playtests?.length)).length;
        panel.append(el('p',total+' proposals · '+implemented+' with reports · '+tested+' with playtests','cb-help'));
        for(const e of shown) {
            const b=button(e.record.label,()=>{proofId=e.id;inspect();},'cb-entry');
            b.append(el('small',playState(e,checks.find(c=>c.id===e.id))));
            b.setAttribute('aria-pressed',String(e.id===(proofId||shown[0].id)));
            panel.append(b);
        }
        trace.replaceChildren();
        const selected=proofId ? shown.find(e=>e.id===proofId) : shown[0];
        if(selected) {
            const {record,source,proposal,implementationReports=[]}=selected;
            const status=playState(selected,checks.find(c=>c.id===selected.id));
            trace.append(el('small','Reading → adaptation → play'),el('h2',record.label),el('strong',status));
            const grid=el('div',null,'cb-proof-grid');
            const left=el('section'),right=el('section');
            grid.append(left,right);
            trace.append(grid);
            const output=el('a','Open batch output ↗');
            output.href='#library/outputs/'+[source.book,source.prefix,source.pass,source.kind].map(encodeURIComponent).join('/')+'?offset='+source.offset;
            left.append(output);
            const proposalDetails=el('details');
            proposalDetails.open=!implementationReports.length;
            proposalDetails.append(el('summary','Original proposal & playable check'),el('p',proposal.change),el('p',proposal.check));
            right.append(proposalDetails);
            for(const report of implementationReports) {
                right.append(el('h3',report.consumer.name),el('p',report.playerRoute),el('code',report.consumer.path));
                for(const proof of report.playtests||[]) {
                    right.append(el('small','Tested build · '+proof.testedBundleSha256.slice(0,12)),el('p',proof.entry.route));
                }
            }
            const work=el('a','Check files and playtest in Workbench ↗');
            work.href='#workbench/handoffs/'+selected.id;
            right.append(work);
            loadSource(source,left);
        } else {
            trace.append(el('h2',showAll?'Reading handoffs':card.title),
                el('p',proofId?'That handoff is unavailable.':showAll?'No reading handoffs saved here.':
                'No handoff for this exact source line and revision. The mechanic may exist elsewhere in OOPS.'));
            const evidence=el('a','Browse native play evidence ↗');
            evidence.href='#workbench/play-evidence';
            trace.append(evidence,button('Browse batch readings',()=>changeMode('readings')));
        }
        if(!showAll) for (const r of card.rows) {
            const box=el('section',null,'cb-source');
            box.append(el('small',describe(r)),el('p',r.words));
            if(r.kind==='layer'){
                addReadingNotes(box,r,true);
                box.append(el('p','Author notes only. Choose a life to compare the idea with recorded play.'),
                    button('Compare with a life',()=>openLife('all')),
                    button('Flag for reader',()=>feedback({...r,life:card.life},box)));
                trace.append(box);
                continue;
            }
            const propose=button('Propose gameplay',async()=>{
                propose.disabled=true;
                try {
                    const page=await matchRecord(r,async(path,offset)=>{
                        const res=await fetch('/reading-output-records/'+path+'?offset='+offset);
                        if(!res.ok) throw Error();
                        return res.json();
                    });
                    if(!page) {
                        box.append(el('p','No matching public record in this Atlas edition. Flag the evidence for review, or inspect the batch output.'));
                        feedback(r,box);
                    } else {
                        const form=handoffForm(page);
                        form.open=true;
                        box.append(form);
                    }
                    propose.remove();
                } catch {propose.disabled=false;message('Record check failed. Try again.',true);}
            });
            const output=el('a','Inspect indexed output ↗');
            output.href='#library/outputs/'+outputPath(r);
            box.append(propose,output);
            trace.append(box);
        }
    }
    function trial() {
        const t=board.trial;
        const source=board.cards.find(c=>c.id===t.source);
        const title=field('input','Trial name',t.title,v=>{t.title=v;save();});
        title.maxLength=80;
        panel.append(el('small','Invented · private experiment'),title,button('From   '+source.title,()=>{center(source);choose(source);},'cb-basis'));
        const observer=select('Observer',['Author','Borrower','Witness'].map(x=>[x,x]),t.observer,v=>{t.observer=v;redraw();});
        const present=el('input');present.type='checkbox';present.checked=t.available;
        present.onchange=()=>{t.available=present.checked;redraw();};
        const label=el('label');label.append(present,' Witness available');
        const timing=el('input');timing.type='range';timing.min=0;timing.max=1;timing.value=t.early?0:1;
        timing.setAttribute('aria-label','Warning timing');
        const controls=el('div',null,'cb-timing');
        controls.append(button('Before',()=>{t.early=true;redraw();}),timing,button('After',()=>{t.early=false;redraw();}));
        const result=el('div',null,'cb-result');result.setAttribute('aria-live','polite');
        function project() {
            const state=loan(t,board.step);
            const other=loan({...t,early:!t.early},board.step);
            result.replaceChildren();
            for(const [i,v] of state.history.entries()) {
                const row=el('div',null,'cb-beat');
                if(i<board.step) row.classList.add('reached');
                row.append(el('small','0'+(i+1)),el('strong',i<board.step?v:'Pending'));
                result.append(row);
            }
            result.append(el('h3',state.result),el('p',state.reason),el('strong',state.next));
            if(t.observer==='Author') result.append(el('p',(t.early?'After':'Before')+' instead · '+other.next,'cb-help'));
            timing.setAttribute('aria-valuetext',t.early?'Before opening':'After opening');
        }
        timing.oninput=()=>{t.early=timing.value==='0';project();save();};
        panel.append(observer,label,el('small','When does the warning arrive?'),controls,result);
        project();
    }
    draw();inspect();
    if(['book','prefix','hash','pass','kind','line'].every(k=>params.has(k))) {
        const source={book:params.get('book'),prefix:params.get('prefix'),pass:params.get('pass'),kind:params.get('kind'),
            contentHash:params.get('hash'),fileLines:[[Number(params.get('line')),Number(params.get('line'))]]};
        loadSource(source,panel);
    }
    if(!expected || params.has('collection')) {
        const resize=new ResizeObserver(()=>{
            if(viewport.clientHeight<160)return;
            resize.disconnect();fit();
        });
        resize.observe(viewport);
    }
    refresh();
}
