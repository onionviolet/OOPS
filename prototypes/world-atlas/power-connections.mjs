import {readFile} from 'node:fs/promises';
import {registeredBooks} from './library-reading.mjs';
import {NATIVE_EVIDENCE_CARDS} from './atlas-native-evidence.mjs';
import {worldTitle} from './world-titles.mjs';

export const surveyLanes = ['web-fiction','anime-manga','western','novel-crawl','broad-scout'];
const lotm = 'Lord of the Mysteries';
const criticism = 'https://www.chinawriter.com.cn/n1/2024/1205/c404027-40375996.html';
const relations = [
    [lotm,'Life Instance Game','Similar mechanic','Named sequences, potion formulas and access to the next dose appear in both books. In chapter 343 He Ao already has recipes, while the camp still controls who receives its medicine.','Life Instance Game, chapter 343','https://m.03dm.com/xs/68853/35156183.html'],
    [lotm,'Foxtail’s Pen','Confirmed inspiration','Li Wei reports that the author discussed LOTM’s influence on his writing. The attribution is to the author’s work generally.','Li Wei, China Writers Network, section II',criticism],
    ...['Shrouded Seascape','Dao of the Bizarre Immortal'].map(title=>['Foxtail’s Pen',title,'Authorship','Foxtail’s Pen wrote this novel. Li Wei also discusses its resemblance to LOTM. The specific mechanic borrowed is unconfirmed.','Li Wei, China Writers Network, section II',criticism]),
    [lotm,'Circle of Inevitability','Sequel','The sequel shares the pathway setting and adds boons.','Circle of Inevitability reading record', '#world/coi/reading'],
    ['Mother of Learning','The Perfect Run','Similar mechanic','Both stories let the protagonist act on knowledge retained across resets. Their magic, reset conditions and protagonists differ.','OOPS progression by world','/power-world-comparison'],
];
const slug = text => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const aliases = {'Lord of Mysteries':lotm,'Randidly Ghosthound':'The Legend of Randidly Ghosthound'};
const field = value => typeof value==='string'?value:value?.text||value?.value||'';

export async function powerConnections(articles, readings=[]){
    const nodes=new Map();
    function node(title){
        title=aliases[title]||title;
        const id=slug(title);
        if(!nodes.has(id))nodes.set(id,{id,title,connections:[]});
        return nodes.get(id);
    }
    function connect(from,to,kind,detail,source,href,extra={}){
        from.connections.push({to,kind,detail,source,href,...extra});
    }
    for(const book of registeredBooks()){
        const item=node(worldTitle(book.world));
        item.world=book.world;
    }
    for(const [from,to,kind,detail,source,href] of relations){
        const a=node(from),b=node(to);
        const extra={direction:from+' → '+to};
        connect(a,b.title,kind,detail,source,href,{...extra,peer:b.id});
        connect(b,a.title,kind,detail,source,href,{...extra,peer:a.id});
    }
    const surveys=await Promise.all(surveyLanes.map(lane=>readFile(new URL('../../docs/research/power-systems/'+lane+'/SERIES.json',import.meta.url),'utf8').then(JSON.parse)));
    for(const [i,survey] of surveys.entries()){
        const lane=surveyLanes[i];
        for(const row of survey.series){
            const item=node(row.title);
            const names=Array.isArray(row.families)?row.families:row.families?.values||[];
            for(const name of names){
                const family=name.trim().toLowerCase();
                const evidence={label:lane+' · '+row.id,href:'/power-survey/'+lane,
                    detail:[field(row.path?.steps),field(row.path?.currency),field(row.axes?.mechanism)].filter(Boolean).join(' ')};
                let edge=item.connections.find(edge=>edge.family===family);
                if(!edge){
                    edge={to:name,kind:'Mechanic family',family,detail:'The power-system survey groups this work under '+name+'.',sources:[]};
                    item.connections.push(edge);
                }
                edge.sources.push(evidence);
            }
        }
    }
    for(const article of articles){
        for(const record of article.cases){
            const item=node(record.book);
            let edge=item.connections.find(c=>c.system===article.id);
            if(!edge){
                edge={to:article.label,system:article.id,kind:'Atlas system',detail:article.definition,
                    sources:[],play:article.playReceipt,playStatus:article.playStatus};
                item.connections.push(edge);
            }
            edge.sources.push({label:record.id+' · '+record.confidence,detail:record.statement,href:'#systems/'+article.id+'?cell='+encodeURIComponent(record.id)});
        }
    }
    for(const record of readings){
        const count=record.counts?.abilities?.distinct;
        if(!count)continue;
        const item=node(worldTitle(record.world));
        connect(item,'Abilities in '+item.title,'World powers',count+' distinct abilities are indexed in this world’s reading records. Open the power shelf for names and locators.','Browse abilities','#world/'+record.world+'/powers');
    }
    for(const card of NATIVE_EVIDENCE_CARDS){
        const world=card.relatedHref.match(/^#world\/([^/]+)\//)?.[1];
        if(!world)continue;
        const title=({paradise:'Reincarnation Paradise',village:'OOPS Village'})[world]||worldTitle(world);
        const item=node(title);
        connect(item,card.title,'Game action',card.where,'Inspect setup, build and evidence','#workbench/play-evidence/'+card.id);
    }
    for(const item of nodes.values()){
        for(const edge of item.connections)edge.id=edge.system||slug(edge.kind+' '+(edge.peer||edge.to));
        if(new Set(item.connections.map(e=>e.id)).size!==item.connections.length)throw Error('Duplicate power connection for '+item.title);
    }
    return [...nodes.values()].sort((a,b)=>a.title.localeCompare(b.title));
}
