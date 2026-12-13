// The board stores observations as read, separately from layout, personal annotations and trial settings.
export const storageKey = 'atlas:creator-board:1';
export const labels = {S:'Shown', T:'Reported', I:'Inferred', U:'Unsettled'};
export const examples = [
    {id:'risk', title:'Alger’s warning', key:'lotm2', prefix:'lotm2c235', hits:[
        ['lotm.ability.golden-mask-effects','Result','p57','Repeated use']]},
    {id:'refusal', title:'Audrey leaves it unworn', key:'lotm2', prefix:'lotm2c237', hits:[
        ['lotm.person.audrey-hall','Reaction','p64','test the mask'],
        ['lotm.person.audrey-hall','Note','p64','restrains curiosity']]},
    {id:'custody', title:'Payment waits', key:'lotm2', prefix:'lotm2c237', hits:[
        ['lr.lotm.main.223704','Choice','p74','hold payment']]},
    {id:'control', title:'Riddle’s account', key:'hp2', prefix:'hp2c017', hits:[
        ['hp.ability.diary-soul-feeding','Result','p36','controls']]},
    {id:'break', title:'The diary is destroyed', key:'hp2', prefix:'hp2c017', hits:[
        ['lr.hp.main.201701','Taken','p122','stab the diary'],
        ['lr.hp.main.201701','Outcome','','diary · destroyed']]},
    {id:'voice', title:'Ginny speaks', key:'hp2', prefix:'hp2c017', hits:[
        ['hp.person.ginny-weasley','Reaction','p126','confesses']]},
];

export function newBoard() {
    return {version:1, title:'My collection', focus:'refusal', step:3, scale:1, x:0, y:0,
        cards:examples.map(({id,title},i)=>({id,title,x:32+302*(i%3),y:67+230*Math.floor(i/3),rows:[],note:''})),
        links:[], trial:{early:true,available:true,observer:'Author',source:'refusal',title:'The sealed loan'}};
}

export function exampleRows(example, rows) {
    return example.hits.map(([subject,field,end,part]) => rows.find(r =>
        r.key === example.key && r.prefix === example.prefix && r.subject === subject &&
        r.field === field && r.locator.endsWith(end) && r.words.includes(part))).filter(Boolean);
}
export const identity = r => JSON.stringify([r.key,r.file,r.revision,r.line,r.index]);
export function review(row, current) {
    if (current.some(r=>identity(r)===identity(row))) return {state:'Current'};
    const candidates = current.filter(r=>r.key===row.key && r.file===row.file && r.field===row.field &&
        r.subject===row.subject && r.locator===row.locator);
    const next = candidates.find(r=>r.words===row.words && r.label===row.label);
    if (next) return {state:'File revised',next};
    if (candidates.length===1) return {state:'Possible revision',next:candidates[0]};
    return {state:candidates.length ? 'Multiple matches' : 'Source unavailable'};
}

export function connect(board,a,b) {
    if (a===b) return;
    const i=board.links.findIndex(([x,y])=>(x===a && y===b)||(y===a && x===b));
    if (i<0) board.links.push([a,b]);
    else board.links.splice(i,1);
}

// One private model. A witness must be called before the seal breaks.
// The seller's alleged effect is intentionally not a predicate in this rule.
export function loan({early,available,observer}, step=3) {
    const present = early && available;
    const atTrial = step >= 2;
    const informed = early || step >= 3;
    const witnessed = present && atTrial;
    const visible = observer !== 'Witness' || present;
    const history = [
        early ? 'Warning delivered' : 'Sealed loan offered',
        present ? 'Witness attends' : 'Seal opened alone',
        early ? (present ? 'Two accounts' : 'One account') : 'Warning arrives late',
    ];
    if (!visible) return {history:history.map(()=> 'Out of sight'),result:'No invitation received.',
        reason:'The witness has no first-hand account to give.',next:'Ask the borrower what happened.'};
    const result = !atTrial ? (early ? 'The borrower knows the risk.' : 'The borrower has the sealed object.') :
        witnessed ? 'The witness saw the seal break.' : 'The borrower opened the seal alone.';
    const next = !atTrial ? (early ? (available ? 'Invite a witness.' : 'Record the trial alone.') : 'Open the loan.') :
        witnessed ? 'Compare the two accounts.' : informed ? 'Request an examination.' : 'Record the opening.';
    const reason = !informed ? 'No warning has reached the borrower yet.' :
        !early ? 'The warning arrived after the seal broke. No one can witness that opening now.' :
        available ? 'Advance notice gives the borrower time to call someone before opening.' :
        'The warning arrived in time, but no witness was available.';
    return {history,result,reason,next};
}

// Pair references point to collected snapshots. A newer reading cannot silently
// replace either side of a comparison, even at the same chapter and paragraph.
export function keepPair(board,left,right) {
    if(left?.kind!=='layer'||right?.kind!=='layer'||identity(left)===identity(right))throw Error('Choose two different readings.');
    const cards=[left,right].map(r=>{
        const held=board.cards.find(c=>c.rows.some(x=>identity(x)===identity(r)));
        if(held)return held;
        const n=board.cards.length-6;
        const card={id:crypto.randomUUID(),title:r.name||r.field,rows:[r],note:'',x:32+n%3*302,y:528+Math.floor(n/3)*184};
        board.cards.push(card);
        return card;
    });
    const ids=cards.map(c=>c.id);
    board.pairs??=[];
    if(!board.pairs.some(pair=>ids.every(id=>pair.includes(id))))board.pairs.push(ids);
    board.focus=ids[0];board.collection=true;
    return cards;
}

// The clock is the measured day-two route, in minutes since midnight.
// This is an author projection. The worker learns nothing from Edwin's arrival alone.
export function errandMoment(run,minute,view) {
    if(minute<567)return 'Edwin is deciding whether to ask at the tent.';
    if(minute>=run.learnedAt-1440)return run.warning?'Edwin says the queue would have made him late. He went straight back to help Wendy.':
        run.arrival==='tent'?'You met Edwin at the tent. He still had deliveries to make.':'Edwin says he went straight back to help Wendy.';
    if(view==='author'&&minute>=run.arrivedAt-1440)return run.arrival==='tent'?'Edwin reaches the tent. You are away.':'Edwin reaches the bakery. You are away.';
    if(run.warning&&minute>=568)return 'You mentioned your twenty-minute wait. You have yet to hear what he did.';
    return 'You gave directions. You have yet to hear what he did.';
}

export function parseBoard(raw) {
    const b = JSON.parse(raw);
    const str = x=>typeof x==='string' && x.length<=4000;
    const pos = x=>Number.isFinite(x) && Math.abs(x)<1e6;
    const validRow = r=>r && ['key','file','revision','subject','field','words','name','pass','world','prefix','lane','locator','kind'].every(k=>str(r[k])) &&
        Object.hasOwn(labels,r.label) && Number.isInteger(r.line) && Number.isInteger(r.index);
    const ids = new Set(b?.cards?.map(c=>c.id));
    if (b?.version!==1 || !str(b.title) || ![1,2,3].includes(b.step) ||
        !Number.isFinite(b.scale) || b.scale<0.2 || b.scale>2 || !pos(b.x) || !pos(b.y) ||
        !Array.isArray(b.cards) || b.cards.length!==ids.size || !ids.has(b.focus) ||
        !b.cards.every(c=>str(c.id) && (c.life==null || (typeof c.life==='string' && /^[a-z0-9-]{1,100}$/.test(c.life))) && str(c.title) && str(c.note) && pos(c.x) && pos(c.y) && Array.isArray(c.rows) && c.rows.every(validRow)) ||
        !examples.every((e,i)=>b.cards[i]?.id===e.id) ||
        (b.collection && !b.cards.slice(6).some(c=>c.id===b.focus)) ||
        (b.errand!=null&&(!Number.isInteger(b.errand.deadline)||b.errand.deadline<600||b.errand.deadline>625||
            !['worker','author'].includes(b.errand.view)||!Number.isInteger(b.errand.minute)||b.errand.minute<566||b.errand.minute>605))||
        (b.pairs!=null && (!Array.isArray(b.pairs)||!b.pairs.every(pair=>Array.isArray(pair)&&pair.length===2&&
            pair[0]!==pair[1]&&pair.every(id=>b.cards.slice(6).some(c=>c.id===id&&c.rows.length===1&&c.rows[0].kind==='layer'))))) ||
        !Array.isArray(b.links) || !b.links.every(l=>Array.isArray(l)&&l.length===2&&l.every(id=>ids.has(id))) ||
        !ids.has(b.trial?.source) || !str(b.trial.title) || !['Author','Borrower','Witness'].includes(b.trial.observer) ||
        typeof b.trial.early!=='boolean' || typeof b.trial.available!=='boolean') throw Error('Invalid Canvas file');
    return b;
}

export function saveBoard(storage,board,expected) {
    if (storage.getItem(storageKey)!==expected) throw Error('Canvas changed in another tab. Export this copy before reloading.');
    const raw=JSON.stringify(board);
    storage.setItem(storageKey,raw);
    return raw;
}
