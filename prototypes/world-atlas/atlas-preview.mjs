// Opt-in visual study. Keep the normal router, searches and scene records.
import {readerDigest} from './things-views.mjs';
import {sceneChoices, deskOptions} from './scene-choices.mjs';
import {worldTitle} from './world-titles.mjs';
import {collectionRoute, generationOf, pinId, pinScene, readCollection, saveVariant, housingSource, studySource, sceneReference, writePin} from './scene-collection.mjs';
import {element as el} from './canvas.mjs';

function link(text, hash, cls) {
    const a = el('a', text, cls);
    a.href = '#' + hash;
    return a;
}

// Low-resolution city at dusk. Fixed seed keeps the silhouette stable on return.
function skyline() {
    const canvas = el('canvas');
    canvas.width = 480;
    canvas.height = 144;
    canvas.setAttribute('aria-hidden', 'true');
    const c = canvas.getContext('2d');
    let seed = 94;
    const random = n => Math.floor(((seed = seed * 16807 % 2147483647) / 2147483647) * n);
    function box(x,y,w,h,color) {
        c.fillStyle = color;
        c.fillRect(Math.floor(x),Math.floor(y),w,h);
    }
    const sky = c.createLinearGradient(0,0,0,125);
    ['#101c34','#263d59','#64819a','#dc9880','#f5c08b'].forEach((v,i)=>sky.addColorStop(i/4,v));
    box(0,0,480,144,sky);
    for(let i=0;i<165;i++) box(random(480),random(66),1,1,'#fce4ba99');
    for(let y=-17;y<=17;y++) {
        const r=Math.round(Math.sqrt(290-y*y));
        box(352-r,37+y,r*2,1,'#ffe3a3');
    }
    for(let i=0;i<39;i++) {
        const x=random(480),y=23+random(61);
        for(let j=0;j<9;j++) box(x+random(32),y+random(5),random(37),1+random(2),'#ffbc8b22');
    }
    function spire(x,foot,w,h,color) {
        for(let i=0;i<h;i++){
            const r=Math.floor(w*i/h);
            box(x-r,foot-h+i,r*2+1,1,color);
        }
    }
    function roofline(y,color,light,scale) {
        for(let x=0;x<480;){
            const w=(5+random(9))*scale,top=y-random(12*scale);
            box(x,top,w,145-top,color);
            spire(x+Math.floor(w/2),top+1,Math.ceil(w/2)+1,2+random(6*scale),color);
            if(random(3))box(x+2,top-random(11*scale),scale+1,12*scale,color);
            for(let j=x+2;j<x+w-1;j+=4)
                for(let k=top+2;k<138;k+=6)if(random(5)===1)box(j,k,1,scale,light);
            x+=w;
        }
    }
    roofline(98,'#646079','#f6b781',1);
    for(const x of [235,278,299,380,389,454]){
        const y=64+random(25);
        box(x-4,y,9,40,'#414861');
        spire(x,y,5,13+random(21),'#414861');
    }
    roofline(112,'#343e55','#da9364',2);
    const ink='#151f32', rim='#785769';
    function tower(x,y,w) {
        box(x-w,y,2*w+1,135-y,ink);
        box(x-w,y,2,109-y,rim);
        spire(x,y,w+3,w*3,ink);
        box(x,y-3*w-5,1,8,ink);
        for(const k of [0,3,2*w+5])box(x-w-2,y+k,w*2+5,2,ink);
        for(let j=-w+3;j<w;j+=4)box(x+j,y+2*w+10,1,6,'#efb476');
    }
    tower(402,42,10);
    tower(384,76,6);
    tower(425,68,7);
    for(let i=-6;i<=6;i++){
        const r=Math.round(Math.sqrt(37-i*i));
        box(402-r,54+i,2*r+1,1,'#ffcc81');
    }
    box(402,50,1,5,ink);box(402,54,4,1,ink);
    for(let i=0;i<5;i++){
        const x=318+random(22),y=54+random(11);
        box(x,y,2,1,ink);box(x+2,y+1,1,1,ink);box(x+3,y,2,1,ink);
    }
    roofline(139,ink,'#ffc887',2);
    roofline(155,'#0c1523','#e69961',2);
    return canvas;
}

export async function mountPreview(nav) {
    const css = el('link');
    css.rel='stylesheet'; css.href='/atlas-preview.css';
    await new Promise((resolve, reject) => {
        css.onload = resolve;
        css.onerror = reject;
        document.head.append(css);
    });
    document.body.classList.add('studio');
    const header = nav.parentElement;
    const title = header.querySelector('h1');
    title.replaceChildren(link(title.textContent,'start'));
    const tools = el('button','All tools  ☰','studio-menu');

    nav.addEventListener('click',e=>{if(e.target.closest('button[data-section]'))panel.hidePopover();});
    const snapshot = document.getElementById('atlas-snapshot');
    const info = el('div',null,'studio-info');
    info.append(snapshot);
    const classic = el('a','Worlds in classic view');
    classic.href='/';
    info.append(classic);
    nav.after(info);
    const panel = el('div',null,'studio-panel');
    nav.before(panel);
    panel.append(nav,info);
    panel.id='studio-tools';
    panel.setAttribute('popover','auto');
    tools.popoverTargetElement=panel;
    const menu = el('div',null,'studio-links');
    menu.append(link('Desk','start'),link('Canvas','canvas'),link('Worlds','worlds'),link('Library','library'),link('Workbench',collectionRoute.slice(1)),tools);
    header.append(menu);
    header.querySelector('input').placeholder='Search the Atlas';
    const isCollection = () => /^#workbench\/drafts\/variants(?:\/[a-f0-9-]{36})?$/.test(location.hash);
    const isCanvas = () => location.hash.split('?')[0] === '#canvas';
    const isDesk = () => !location.hash || location.hash === '#start';
    return {
        isCollection,
        active(main) {
            return !!main.querySelector('.atlas-desk,.scene-variants,.creator-canvas');
        },
        async index() {
            if(!isCanvas() && !isDesk() && !isCollection() && !location.hash.startsWith('#workbench/play-evidence')) return null;
            try {
                const response=await fetch('/studio-index',{cache:'no-store'});
                if(response.ok)return await response.json();
            } catch { /* The full Atlas remains available. */ }
            return null;
        },
        navigate(r) {
            panel.hidePopover();
            document.body.classList.toggle('studio-canvas', isCanvas());
            document.body.classList.toggle('studio-start',isDesk());
            document.body.classList.toggle('studio-bench', location.hash.startsWith(collectionRoute));
            document.body.classList.toggle('studio-choices',r.view==='reader-scenes' && ['choices','volume1-choices'].includes(r.focus));
            for (const a of menu.querySelectorAll('a')) {
                const current = isCanvas() ? a.hash === '#canvas' : a.hash === '#start' ? isDesk() : a.hash === collectionRoute
                    ? r.section === 'workbench' : a.hash === '#' + r.section && !isDesk();
                if (current) a.setAttribute('aria-current','page');
                else a.removeAttribute('aria-current');
            }
            classic.href='/' + location.hash;
        },
        loading(main,status) {
            if (isDesk()) status.textContent = 'Opening the scene index…';
        },
        home(main, data) {
            if (isCanvas()) {
                const host = el('section', 'Opening Canvas…', 'creator-canvas');
                main.append(host);
                import('./creator-canvas.mjs').then(m => {
                    if (host.isConnected) m.openCanvas(host);
                }).catch(error => { console.error(error); host.textContent = 'Could not open Canvas. Reload to try again.'; });
                return true;
            }
            if (!isDesk() || !data) return false;
            const ids = data.findings?.worlds?.filter(w=>w.read && w.sceneIndex).map(w=>w.world) || data.worlds || [];
            const sources = ids.map(id=>({id,label:worldTitle(id)}));
            if (!sources.length) {
                document.body.classList.remove('studio-start');
                return false;
            }
            desk(main, sources, data);
            return true;
        }
    };
}

const examples = [
    ['lotm','lr.lotm.main.1106'], ['coi','lr.coi.main.63306'],
    ['lotm','lr.lotm.main.701'], ['lotm','lr.lotm.main.704']
];
const basis = {S:'Shown',T:'Stated',I:'Inferred',U:'Unresolved'};
const action = entry => entry.options.find(o=>o.taken)?.text || entry.options[0]?.text || entry.title;
function control(label, fn) {
    const b = el('button',label);
    b.type='button';
    b.onclick=fn;
    return b;
}

function desk(main,sources,data) {
    const desk = el('div',null,'atlas-desk'), index=el('section'), page=el('article'), shelf=el('section');
    const generation=generationOf(data);
    const scope=el('select'), search=el('input'), list=el('div',null,'desk-list');
    const status=el('output');
    status.setAttribute('role','status');
    let revision=0, selected, entries=[], offset=0;
    const pageSize=8;
    scope.setAttribute('aria-label','Scene index scope');
    scope.append(new Option('LOTM + Circle of Inevitability',''));
    for(const w of sources) scope.append(new Option(w.label,w.id));
    search.type='search';
    search.placeholder='Find a scene or action';
    search.setAttribute('aria-label',search.placeholder);
    index.append(el('h2','Scene index'),scope,search,list);
    desk.append(index,page,shelf);
    main.append(desk);
    const updateShelf=()=>{
        shelf.replaceChildren();
        let collection;
        try {collection=readCollection(localStorage,data);}
        catch {shelf.append(el('p','Browser storage unavailable.'));return null;}
        const {pins,variants}=collection;
        shelf.append(el('h2','Workbench'),link('Where readings are used →','canvas?uses=1'),link('From readings to OOPS →','canvas?play=1'),link('Canvas · My collection','canvas?collection=1'),el('h3','Collected scenes · '+pins.length));
        if (!pins.length) shelf.append(el('p','Collect two scenes to compare their choices and costs.'));
        for (const entry of pins) {
            const a=link(entry.place || action(entry),sceneReference(entry.world,entry.generation,entry.id).slice(1));
            a.append(el('small',entry.title+' · '+(entry.locator || 'Locator missing')+(entry.generation===generationOf(data)?'':' · Earlier snapshot')));
            shelf.append(a);
        }
        shelf.append(link(pins.length>=2?'Compare scenes →':'Open collection →',collectionRoute.slice(1),pins.length>=2?'desk-open':''));
        shelf.append(el('h3','Private variants · '+variants.length));
        if (!variants.length) shelf.append(el('p','Saved variants appear here on this browser.'));
        for (const variant of variants) {
            const a=link(variant.title,collectionRoute.slice(1)+'/'+variant.id);
            a.append(el('small',variant.proposed));
            shelf.append(a);
        }
        shelf.append(el('h3','Played lives across the Atlas'),
            link('Klein · From duty to home','workbench/play-evidence/klein-home'),
            link('A local · Work at the circus','workbench/play-evidence/tingen-local'),
            link('Harry · The Astronomy tower','workbench/play-evidence/harry-tower'));
        shelf.append(el('h3','Private replays across the Atlas'));
        for (const [world,title,match] of [['lotm','Narcissus Street · Buy outright',housingSource],
            ['hp','Harry · Homework before practice',studySource]]) {
            if (!sources.some(w=>w.id===world)) continue;
            const jump=control(title,async()=>{
                scope.value=world;
                await load();
                if(scope.value!==world)return;
                const target=entries.find(match);
                if(target) {
                    offset=Math.floor(entries.indexOf(target)/pageSize)*pageSize;
                    render();
                    open(target);
                    page.querySelector('.desk-option button')?.focus();
                }
                else status.textContent='This reading does not include the matched choice and costs.';
            });
            shelf.append(jump);
        }
        return pins;
    };
    function open(entry) {
        selected=entry;
        const pins=updateShelf();
        status.textContent='';
        const saved=()=>pins?.some(p=>pinId(p)===pinId(entry));
        const pin=control(saved()?'Remove from collection':'Collect',()=>{
            try {writePin(localStorage,entry,!saved());}
            catch {status.textContent='Could not update this browser’s collection.';return;}
            open(entry);
            page.querySelector('button').focus();
        });
        pin.disabled=!pins;
        page.replaceChildren();
        const line=el('div',null,'desk-title');
        line.append(el('h2',entry.place || action(entry)),pin);
        if(entry.world==='lotm')page.append(skyline());
        page.append(el('small',entry.title+'   /   '+entry.locator),line,status);
        const exact=link('Full scene and sources ↗',sceneReference(entry.world,entry.generation,entry.id).slice(1));
        page.append(exact,el('h3','Recorded choices'));
        for(const {row,mentions} of deskOptions(entry.options)){
            const item=el('div',null,'desk-option');
            const choice=el('span',row.text);
            choice.append(el('small',[basis[row.label],row.locator].filter(Boolean).join(' · ')));
            item.append(el('b',row.taken===true?'Taken':row.taken===false?'Untaken':'Unknown'),choice);
            for(const mention of mentions) choice.append(el('small','Mentioned again · '+mention.locator+' · No separate outcome recorded.'));
            if(row.taken) item.classList.add('chosen');
            const housing=housingSource(entry), source=housing || studySource(entry);
            if (source && row===source.option) {
                const replay=control(housing?'Try buying for £850':'Try homework before practice',()=>{
                    try {
                        writePin(localStorage,entry,true);
                        const saved=readCollection(localStorage,data).variants.find(v=>(housing?v.housing:v.study) &&
                            v.entries.length===1 && pinId(v.entries[0])===pinId(entry));
                        const id=saved?.id || crypto.randomUUID();
                        const setup=housing ? {title:'Buy outright on Narcissus Street',
                            proposed:'Try buying instead of signing the rental agreement.',
                            reason:'The starting purse and first payment date are private assumptions.', housing:{pounds:849}} :
                            {title:'Homework before practice', proposed:'Try the assignment before practice.',
                            reason:'The specific Astronomy assignment and lunch deadline are invented for this replay.',study:{notes:true}};
                        if(!saved && !saveVariant(localStorage,id,{entries:[entry],basis:source.basis,
                            relation:'Different contexts',...setup},null)) throw Error();
                        location.hash=collectionRoute+'/'+id;
                    } catch {status.textContent='Could not open the replay. Check storage and reopen the collection.';}
                });
                choice.append(replay,el('small',housing?
                    'Collects this scene and opens a private cash comparison in this browser.':
                    'Collects this scene and opens a private schedule in this browser.'));
            }
            page.append(item);
        }
        if(entry.amounts.length) {
            page.append(el('h3','Recorded amounts'));
            for(const a of entry.amounts) {
                const line=el('div',null,'desk-amount');
                line.append(el('span',a.fact),el('strong',a.text),el('small',a.locator || 'Unlocated'));
                page.append(line);
            }
        }
        for(const b of list.querySelectorAll('[data-entry]'))b.setAttribute('aria-pressed',String(b.dataset.entry===pinId(entry)));
    }
    function render(){
        const q=search.value.trim().toLowerCase();
        const rows=q ? entries.filter(e=>[e.title,e.place,e.locator,...e.options.map(o=>o.text),...e.amounts.map(a=>a.fact)]
            .some(v=>v?.toLowerCase().includes(q))):entries;
        list.replaceChildren();
        if(!rows.length){list.append(el('p','No matching scenes.'));return;}
        const pager=el('div',null,'desk-pager');
        const prev=control('‹',()=>{offset-=pageSize;render();});
        const next=control('›',()=>{offset+=pageSize;render();});
        prev.setAttribute('aria-label','Previous scenes');next.setAttribute('aria-label','Next scenes');
        prev.disabled=!offset;next.disabled=offset+pageSize>=rows.length;
        pager.append(el('small', (offset+1)+'–'+Math.min(offset+pageSize,rows.length)+' of '+rows.length),prev,next);
        list.append(pager);
        for(const entry of rows.slice(offset,offset+pageSize)){
            const b=control('',()=>open(entry));
            b.dataset.entry=pinId(entry);
            b.title=(entry.place || entry.title)+' · '+action(entry);
            b.setAttribute('aria-pressed',String(entry===selected));
            b.append(el('strong',entry.place || entry.title),el('span',action(entry)));
            list.append(b);
        }
    }
    async function load(){
        const rev=++revision;
        const keys=scope.value?[scope.value]:[...new Set(examples.map(([w])=>w))].filter(k=>sources.some(w=>w.id===k));
        if(!keys.length)keys.push(sources[0].id);
        scope.options[0].textContent=[...new Set(examples.map(([w])=>w))].every(k=>sources.some(w=>w.id===k))
            ?'LOTM + Circle of Inevitability':'Selected books';
        search.disabled=true;
        page.replaceChildren(el('p','Loading source records…'));
        list.replaceChildren(el('p','Loading scenes…'));
        const digests=await Promise.all(keys.map(k=>readerDigest(k,generation)));
        if(!desk.isConnected || revision!==rev)return;
        entries=digests.flatMap((d,i)=>{
            if(!d?.scenes)return [];
            const world=keys[i],places=new Map(d.entities.map(e=>[e.id,e.label]));
            return sceneChoices(d.scenes).map(scene=>pinScene({world,generation,scene,title:worldTitle(world),
                place:places.get(scene.place)||scene.place}));
        });
        if(!scope.value){
            const priority=entry=>{
                const i=examples.findIndex(([w,id])=>entry.world===w&&entry.id===id);
                return i<0?examples.length:i;
            };
            entries.sort((a,b)=>priority(a)-priority(b));
        }
        offset=0;search.disabled=false;search.value='';
        render();
        if(entries.length)open(entries[0]);
        else page.replaceChildren(el('p','No scene choices available for this selection.'));
        status.textContent=digests.some(d=>!d)?'Some reader records are unavailable.':'';
    }
    search.oninput=()=>{offset=0;render();};
    scope.onchange=load;
    updateShelf();
    load();
}
