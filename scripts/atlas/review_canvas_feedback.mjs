// Read a local exported question with its current supporting observations.
// Usage: node scripts/atlas/review_canvas_feedback.mjs reader-feedback.json
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {canvasReadings} from '../../prototypes/world-atlas/canvas-readings.mjs';
import {registeredBooks} from '../../prototypes/world-atlas/library-reading.mjs';
import {loadNativePlayEvidence} from '../../prototypes/world-atlas/atlas-native-evidence.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));

export async function reviewQuestion(packet,registry,play=()=>loadNativePlayEvidence(root)) {
    if(packet?.schema!=='atlas-canvas-question/1' || !packet.context ||
        typeof packet.body!=='string' || !registry.some(b=>b.key===packet.key)) {
        throw Error('Expected a Canvas question for a registered book.');
    }
    const {key,pass,prefix,body,kind,context:{life,search,evidence}}=packet;
    const result={key,pass,prefix,kind,body,status:'search',comparison:null,observation:null,related:[]};
    if(life) {
        const route=(await play()).entries.find(e=>e.id===life);
        result.comparison=route?{id:route.id,title:route.title,playStatus:route.playStatus,
            outcome:route.outcome,playGap:route.playGap,href:'#workbench/play-evidence/'+route.id}
            :{id:life,playStatus:'unavailable'};
    }
    // The packet selects a registry key and a shard. It never supplies a path to open.
    const read=params=>canvasReadings(registry,new URLSearchParams({book:key,refresh:1,...params}));
    if(!evidence) {
        const {subject,locator}=packet.context.filter||{};
        const data=await read({q:search||'',pass:pass||'',subject:subject||'',locator:locator||''});
        return {...result,total:data.total,related:data.rows};
    }
    if(!prefix || typeof prefix!=='string')throw Error('Missing reading prefix.');
    const {rows}=await read({shard:prefix});
    const fromFile=rows.filter(r=>r.file===evidence.file && r.pass===pass);
    const exact=fromFile.find(r=>r.revision===evidence.revision && r.line===evidence.line &&
        r.index===evidence.index && r.field===evidence.field && r.subject===evidence.subject &&
        (!packet.locator || r.locator===packet.locator));
    result.status=exact?'matched':fromFile.length?'review revision':'unavailable';
    result.observation=exact||null;
    const locator=exact?.locator||packet.locator;
    // Co-located evidence can refer to another event. Leave interpretation to the reviewer.
    if(locator) result.related=rows.filter(r=>r!==exact && r.locator===locator);
    return result;
}

if(import.meta.main) {
    const raw=await readFile(process.argv[2],'utf8');
    console.log(JSON.stringify(await reviewQuestion(JSON.parse(raw),registeredBooks()),null,2));
}
