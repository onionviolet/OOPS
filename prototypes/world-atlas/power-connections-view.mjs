import {element as el} from '/canvas.mjs';
import {NATIVE_WORLD_ENTRIES} from '/world-entry-inventory.mjs';

const base='#library/connections';
const link=(label,href)=>{const a=el('a',label);a.href=href;return a;};
const route=(id,index)=>base+'/'+id+(index===undefined?'':'/'+index);
const kindOrder=['Confirmed inspiration','Similar mechanic','Sequel','Authorship','Atlas system','Mechanic family','World powers','Game action'];
let catalog;
function load(){
    if(!catalog)catalog=fetch('/power-connections').then(r=>{
        if(!r.ok)throw Error('The connection catalogue could not load.');
        return r.json();
    }).catch(error=>{catalog=null;throw error;});
    return catalog;
}

function playDetails(detail,edge,books){
    detail.append(el('h3','Try in OOPS'));
    if(edge.play){
        detail.append(el('strong',edge.play.life),el('p',edge.play.action),link('Open play receipt',edge.play.href));
        return;
    }
    detail.append(el('p',edge.system?edge.playStatus+' · No played action is attached to this system.':'No play receipt is attached to this connection.'));
    for(const book of books){
        if(book.world==='lotm'){
            detail.append(el('h4','Related Tingen action · implemented'),
                el('p','As a Seer, learn the acting method, return to the workroom and conduct a reading. A completed reading costs spirituality and helps settle the potion. With the advancement pack loaded, a promoted Clown can mimic a passerby for 20 minutes.'),
                link('See Klein’s separately exercised opening','#workbench/play-evidence/tingen-klein'));
        }
        const entry=NATIVE_WORLD_ENTRIES.find(item=>item.id===book.world);
        if(entry)detail.append(el('h4','Related opening · '+entry.label),el('p',entry.route),link(entry.evidenceLabel,entry.evidenceHref));
    }
}

export async function connectionsView({main}){
    const shell=el('section',null,'power-connections sheet');
    main.append(shell);
    shell.append(el('h2','Power connections'),el('p','Loading connections…'));
    let books;
    try{books=await load();}catch(error){shell.lastChild.textContent=error.message;return;}
    if(!shell.isConnected)return;
    const [, ,bookId,edgeId]=location.hash.split('/');
    const book=books.find(row=>row.id===(bookId||'lord-of-the-mysteries'));
    shell.lastChild.remove();
    const label=el('label','Book, author or source system'),choose=el('select');
    label.append(choose);
    for(const row of books){const option=el('option',row.title);option.value=row.id;choose.append(option);}
    choose.value=book?.id||'';
    choose.onchange=()=>{
        const next=books.find(row=>row.id===choose.value);
        if(!next)return;
        const query=search.value.trim().toLowerCase();
        const match=query&&!next.title.toLowerCase().includes(query)?next.connections.find(e=>e.to.toLowerCase().includes(query)):null;
        location.hash=route(next.id,match?.id);
    };
    const searchLabel=el('label','Find a title or mechanic'),search=el('input');
    search.type='search';searchLabel.append(search);
    const count=el('small',books.length+' catalogue entries');count.setAttribute('role','status');
    search.oninput=()=>{
        const query=search.value.trim().toLowerCase();
        const matches=books.filter(b=>b.title.toLowerCase().includes(query)||b.connections.some(e=>e.to.toLowerCase().includes(query)));
        choose.replaceChildren(new Option('Choose a result',''),...matches.map(b=>new Option(b.title,b.id)));
        choose.disabled=!matches.length;count.textContent=matches.length+' matching entries';
    };
    const filters=el('div',null,'connection-filters');filters.append(searchLabel,label);shell.append(filters,count);
    if(!book){shell.append(el('p','Unknown title. Choose a title above.'));return;}
    const layout=el('div',null,'connection-layout'),tree=el('section'),detail=el('aside');
    const root=el('h3',book.title);
    tree.append(root);
    for(const kind of kindOrder){
        const rows=book.connections.filter(edge=>edge.kind===kind);
        if(!rows.length)continue;
        const group=el('details'),branch=el('ul');
        const current=rows.find(edge=>edge.id===(edgeId||book.connections[0]?.id));
        group.open=Boolean(current)||kind!=='Mechanic family'||!book.connections.some(c=>c.kind!=='Mechanic family');
        group.append(el('summary',kind+' ('+rows.length+')'),branch);
        for(const edge of rows){
            const li=el('li'),a=link(edge.to,route(book.id,edge.id));li.append(a);branch.append(li);
            if(current===edge)a.setAttribute('aria-current','page');
        }
        tree.append(group);
    }
    layout.append(tree,detail);shell.append(layout);
    if(!book.connections.length){
        detail.append(el('h3','Reading record'),el('p','No sourced connection has been indexed for this title.'));
        if(book.world)detail.append(link('Browse world coverage','#library/coverage'));
        return;
    }
    const edge=edgeId===undefined?book.connections[0]:book.connections.find(e=>e.id===edgeId);
    if(!edge){detail.append(el('p','Unknown connection. Select a branch.'));return;}
    const peer=books.find(b=>b.id===edge.peer);
    detail.append(el('small',edge.kind),el('h2',edge.to),el('p',edge.detail));
    if(edge.direction)detail.append(el('p',edge.direction));
    if(edge.href)detail.append(link(edge.source,edge.href));
    if(peer){const p=el('p');p.append(link('Explore '+peer.title,route(peer.id)));detail.append(p);}
    if(edge.kind!=='Game action')playDetails(detail,edge,peer?[book,peer]:[book]);
    for(const source of edge.sources||[]){
        const record=el('details');
        record.open=edge.sources.length===1;
        record.append(el('summary',source.label),el('p',source.detail),link('Read source record',source.href));detail.append(record);
    }
    if(edge.family||edge.system){
        const matches=e=>edge.system?e.system===edge.system:e.family===edge.family;
        const peers=books.filter(b=>b!==book&&b.connections.some(matches));
        detail.append(el('h3','Similar mechanic in other works'));
        if(!peers.length)detail.append(el('p','Only this title has this connection in the catalogue.'));
        const list=el('ul');
        for(const other of peers){const li=el('li');li.append(link(other.title,route(other.id,other.connections.find(matches).id)));list.append(li);}
        detail.append(list);
    }
}
