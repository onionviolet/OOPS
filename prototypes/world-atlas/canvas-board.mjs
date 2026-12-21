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
    const exact=current.find(r=>identity(r)===identity(row));
    if(exact)return {state:exact.checkChapter?'Check chapter':'Current'};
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

// URLs carry the two card IDs in display order. A missing card cannot be
// replaced by a later comparison or by a different revision of the book.
export function pairFromLink(board,ids) {
    if(ids.length!==2||ids[0]===ids[1]||!board.pairs?.some(p=>ids.every(id=>p.includes(id))))return [];
    return ids.map(id=>board.cards.find(c=>c.id===id).rows[0]);
}
const pairKey=rows=>JSON.stringify(rows.map(identity));
// An experiment belongs to the two collected revisions, in either display
// order. It never becomes a source row, play receipt or feedback text.
const draftKey=rows=>JSON.stringify(rows.map(identity).sort());
// Saved boards can outlive the local route catalogue. Unknown routes remain
// readable as private history. New entries must come from the current list.
const draftLives=['tingen-local','ri-gu-keeper-launch','harry-library'];
const lifeId=id=>typeof id==='string'&&/^[a-z0-9-]{1,100}$/.test(id);
export function boardUses(board){
    const cards=board.cards.slice(6).flatMap(c=>c.rows).filter(r=>r.kind==='layer');
    const readings=new Map(cards.map(r=>[identity(r),r]));
    const pairs=(board.pairs||[]).map(ids=>{
        const rows=pairFromLink(board,ids),key=draftKey(rows);
        return {ids,rows,drafts:(board.experiments||[]).filter(d=>d.pair===key)};
    });
    const drafts=pairs.flatMap(p=>p.drafts);
    return {readings:[...readings.values()],pairs,experiments:drafts.length,
        observations:drafts.filter(d=>d.outcome.trim()).length,
        predictions:drafts.filter(d=>d.prediction.trim()&&!d.outcome.trim()).length};
}
export function pairDraft(board,rows,life){
    const key=draftKey(rows);
    return board.experiments?.find(d=>d.pair===key&&d.life===life);
}
export function editDraft(board,rows,life,field,value,registered=draftLives){
    const pair=draftKey(rows);
    if(!lifeId(life)||!registered.includes(life)||!['change','prediction','outcome'].includes(field)||typeof value!=='string'||
        value.length>1000||!board.pairs?.some(ids=>draftKey(pairFromLink(board,ids))===pair))throw Error('Invalid private experiment');
    const draft={pair,life,change:'',prediction:'',outcome:'',...pairDraft(board,rows,life),[field]:value};
    board.experiments=(board.experiments||[]).filter(d=>d.pair!==pair||d.life!==life);
    if(draft.change||draft.prediction||draft.outcome)board.experiments.push(draft);
}
export function pruneDrafts(board){
    if(board.experiments)board.experiments=board.experiments.filter(d=>
        board.pairs?.some(ids=>draftKey(pairFromLink(board,ids))===d.pair));
}
function validDrafts(b){
    if(b.experiments==null)return true;
    if(!Array.isArray(b.experiments))return false;
    const keys=new Set((b.pairs||[]).map(ids=>draftKey(pairFromLink(b,ids))));
    return b.experiments.every(d=>d&&keys.has(d.pair)&&lifeId(d.life)&&
        [d.change,d.prediction,d.outcome].every(v=>typeof v==='string'&&v.length<=1000))&&
        new Set(b.experiments.map(d=>d.pair+d.life)).size===b.experiments.length;
}
export function savedPosition(board,rows){
    const key=pairKey(rows);
    const current=board.witness?.pair===key||board.witness?.pair===rows.map(r=>r.subject).join('/')?
        board.witness:board.positions?.find(p=>p.pair===key);
    return current?{...current,pair:key}:null;
}
export function rememberPosition(board,rows,state) {
    const pair=pairKey(rows);
    board.witness={...state,pair};
    board.positions=[...(board.positions||[]).filter(p=>p.pair!==pair),board.witness];
}

// Inspect only the player's own actions and field note. No save, untrusted text,
// other actor's memory or world state enters the board or a feedback packet.
function readExport(encoded) {
    const prefix='YAIR-UTF8-1:';
    if(!encoded.startsWith(prefix))throw Error('Choose an exported game file.');
    const bytes=Uint8Array.from(atob(encoded.slice(prefix.length)),c=>c.charCodeAt(0));
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}

// Only recognize statements from the worker's journal. Neither the NPC's route
// nor a guess from the choice of advice can substitute for hearing back.
const replies=new Map([
    ['Edwin heard your advice but thought he could spare five minutes. He stopped at the tent.', 'Edwin stopped at the tent. He thought he had five minutes.'],
    ['Edwin says he stopped at the circus tent before returning to help Wendy.', 'Edwin says he stopped at the tent.'],
    ['Edwin Cole sets down the bread. “I took your word for it. The queue would have made me late, so I came straight back to help Wendy.”', 'Edwin says your warning about the queue sent him straight back to Wendy.'],
    ['Edwin says he went back to help Wendy with deliveries.', 'Edwin says he went back to help Wendy.']
]);
// A count of attempts cannot establish which attempt worked. The two
// lifetime totals stay distinct even when a player switches methods.
export function libraryVisit(encoded){
    const save=readExport(encoded),actor=save?.expansion?.actors?.player;
    const base='book.hp.lead.library_work.',done=actor?.completed;
    if(!done||!save.content_packs?.structured?.extensions?.some(x=>x.id===base.slice(0,-1)))
        throw Error('Missing library work');
    const count=id=>{
        const n=done[base+id]??0;
        if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid library count');
        return n;
    };
    const casts=count('levitate_book'),ladders=count('move_ladder'),copies=count('copy_chart');
    if(!(casts||ladders)||copies>casts+ladders)throw Error('Missing library actions');
    return {casts,ladders,copies};
}
export function squareVisit(encoded){
    const exp=readExport(encoded)?.expansion,base='book.lotm.bakery_customer.';
    const start=exp?.lotm?.initializedAt,clock=exp?.clock,player=exp?.simulation?.knowledge?.player;
    if(exp?.lotm?.entryProfile!=='lotm.early_tingen.canon_beside@1'||!Number.isSafeInteger(start)||start<0||
        !Number.isSafeInteger(clock)||clock<start+1440)throw Error('Missing Tingen visit');
    const events=[];
    for(const [id,what] of [
        ['notice.witness','You saw Edwin notice the circus poster.'],
        ['answer_square.seen','You gave directions.'],
        ['full_answer.seen','You gave directions and told Edwin how long you waited in one conversation.'],
        ['caution.seen','You urged Edwin home. He asked about the wait.'],
        ['warn.seen','You told Edwin how long you waited.'],
        ['observed',null]
    ]){
        const note=player?.[base+id];
        if(!note)continue;
        if(note.stage!=='seen'||!Number.isSafeInteger(note.at)||note.at<start||note.at>clock)throw Error('Invalid journal entry');
        const at=note.at-start-1440;
        if(at<0||at>=1440)continue;
        events.push({at,words:what??replies.get(note.value)??'You heard back. Check the wording in your journal.',reply:!what});
    }
    if(!events.length)throw Error('Missing square journal');
    return {minute:clock-start-1440,events:events.sort((a,b)=>a.at-b.at)};
}

export function squareAt(visit,minute){
    const at=Math.min(minute,visit.minute);
    const events=visit.events.filter(e=>e.at<=at);
    return {at,events,heard:events.some(e=>e.reply)};
}

export function keeperVisit(encoded) {
    const s=readExport(encoded),base='book.ri.keeper.',moth=base+'insight_moth.';
    const pack=s.content_packs?.structured,exp=s.expansion,done=exp?.actors?.player?.completed;
    const count=id=>{
        const n=done?.[id]??0;
        if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid count');
        return n;
    };
    const minute=exp?.clock,start=pack?.initializedAt;
    if(pack?.startId!==base+'start'||count(moth+'meet')!==1||
        !Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(minute)||minute<start)throw Error('Missing visit');
    const clue=exp.simulation?.knowledge?.player?.[moth+'grove_clue'];
    const studied=count(moth+'study'),gathered=count(moth+'gather');
    if(studied>1||gathered>studied||!!clue!==!!studied||
        (clue&&(clue.stage!=='understood'||!Number.isSafeInteger(clue.at)||clue.at<start||clue.at>minute)))throw Error('Mismatched field note');
    return {minute:minute-start,readAt:clue?clue.at-start:null,gathered:!!gathered,
        steward:count(moth+'steward_asks'),keeper:count(moth+'ask'),
        taught:count(base+'future_moth.teach'),cancelled:count(base+'future_moth.cancel')};
}

// The clock is the measured day-two route, in minutes since midnight.
// This is an author projection. The worker learns nothing from Edwin's arrival alone.
export function errandMoment(run,minute,view) {
    if(minute<567)return 'Edwin is deciding whether to ask at the tent.';
    if(minute>=run.learnedAt-1440&&run.mode==='brief')return 'You met Edwin at the tent. He heard your warning but thought he had five minutes to spare.';
    if(minute>=run.learnedAt-1440)return run.warning?'Edwin says the queue would have made him late. He went straight back to help Wendy.':
        run.arrival==='tent'?'You met Edwin at the tent. He still had deliveries to make.':'Edwin says he went straight back to help Wendy.';
    if(view==='author'&&minute>=run.arrivedAt-1440)return run.arrival==='tent'?'Edwin reaches the tent. You are away.':'Edwin reaches the bakery. You are away.';
    if(run.brief&&minute>=568&&(!run.warning||minute===568))return 'You urged Edwin to go home. He asked how long you waited. You have yet to hear what he did.';
    if(run.warning&&minute>=568)return 'You mentioned your twenty-minute wait. You have yet to hear what he did.';
    return 'You gave directions. You have yet to hear what he did.';
}

export function parseBoard(raw) {
    const b = JSON.parse(raw);
    const str = x=>typeof x==='string' && x.length<=4000;
    const position=p=>p&&str(p.pair)&&typeof p.active==='boolean'&&
        (p.right==null||[1,2,3,4].includes(p.right))&&['observer','reader'].includes(p.view)&&[1,2,3,4].includes(p.step);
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
        (b.witness!=null&&!position(b.witness))||
        (b.positions!=null&&(!Array.isArray(b.positions)||!b.positions.every(position)))||
        (b.errand!=null&&((b.errand.brief!=null&&typeof b.errand.brief!=='boolean')||!Number.isInteger(b.errand.deadline)||b.errand.deadline<600||b.errand.deadline>625||
            !['worker','author'].includes(b.errand.view)||!Number.isInteger(b.errand.minute)||b.errand.minute<566||b.errand.minute>605))||
        (b.moth!=null&&(!['remembered','interrupted'].includes(b.moth.branch)||![0,1,2,3,4].includes(b.moth.step)))||
        (b.pairs!=null && (!Array.isArray(b.pairs)||!b.pairs.every(pair=>Array.isArray(pair)&&pair.length===2&&
            pair[0]!==pair[1]&&pair.every(id=>b.cards.slice(6).some(c=>c.id===id&&c.rows.length===1&&c.rows[0].kind==='layer'))))) ||
        !validDrafts(b)||!Array.isArray(b.links) || !b.links.every(l=>Array.isArray(l)&&l.length===2&&l.every(id=>ids.has(id))) ||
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

// Source checks for specific retained readings. Each row pairs what the text shows
// with what it establishes for one observer. Paragraph order is disclosure order.
const witnesses={
    ri11:['Fang Yuan',
        ['Ch. 1083 ¶38–39','The food is ready, but another person’s will remains in the Gu.','He thinks a broken agreement may now let him refine it.'],
        ['Ch. 1083 ¶48–50','The narration recalls a method that worked before. It required light from a second Gu.','He knows how he refined other Gu in the past.'],
        ['Ch. 1083 ¶51–52','The second Gu does not recognize him. The account ties recognition to his original body.','He cannot count on getting the light in his current body.'],
        ['Ch. 1083 ¶53–54','The plan is deferred. No attempt has failed on the page.','He sets this method aside. Whether a different method would work remains open.']],
    wus5:['Jessie',
        ['Ch. 2 ¶26','Jessie describes changes to her stats and guesses at their causes.','She knows her gains. She sounds less certain of how she earned them.'],
        ['Ch. 2 ¶27–28','Her profile gives her rank and describes how she directs other living things.','The profile follows her speech. How much of it she reads aloud is unclear.'],
        ['Ch. 2 ¶28','The warning concerns prolonged control of nonsapient creatures. It gives no cutoff.','Nothing here shows Jessie observing a lasting change.'],
        ['Ch. 2 ¶38','The narrator considers her rapid growth. We still have no test of how long control can last safely.','Jessie’s gains tell us little about what she has learned of lingering effects.']],
    ttks5:['Cheng Ye',
        ['Ch. 69 ¶81–83','Qin Feng cuts a long warning down to four characters asking someone to go home early.','Nothing here shows the message reaching Cheng Ye.'],
        ['Ch. 69 ¶84–85','Lü Jian looks over and sees the short message.','Someone else has seen the words. Cheng Ye’s receipt is still open.'],
        ['Ch. 71 ¶37–39','Cheng Ye looks at his device. The sender and the four characters match.','Cheng Ye reads the short request. What else he knows of the danger is open.'],
        ['Ch. 71 ¶40–42','Cheng Ye smiles and continues through the checkpoints.','He takes pleasure in being remembered. How much danger he infers from the message remains open.']],
    hp2:['Ron',
        ['Ch. 17 ¶125–126','Ginny tells Harry what she remembers. He shows her the damaged diary.','How much Ron knows of this exchange is open.'],
        ['Ch. 17 ¶130–131','Harry calls out that Ginny is safe. A cheer comes from beyond the rocks.','Ron hears that Ginny is safe.'],
        ['Ch. 17 ¶132–134','Ron helps Ginny through the gap. He asks about the bird and the sword.','Ron sees Ginny alive. He asks what happened.'],
        ['Ch. 17 ¶135–137','Harry delays discussing Ginny’s role because she is there.','Ron hears a promise to explain later. Other ways he might know remain open.']],
    lotm2:['Audrey',
        ['Ch. 236 ¶55–57','Alger describes a cost that builds with repeated use.','This offer alone does not show when Audrey learned of the risk.'],
        ['Ch. 237 ¶61–62','Audrey takes out the box and reveals the mask.','Audrey has the mask and can show it. Possession alone tells us little about use.'],
        ['Ch. 237 ¶63','Audrey repeats the effects and drawbacks.','By now Audrey can describe the reported risk.'],
        ['Ch. 237 ¶64','The narration looks back to when she received the mask. It gives us her decision privately.','Audrey wanted to try it and held back for fear of growing cold. The cumulative effect remains untested here.']],
    yutra:['Yutra',
        ['Ch. 2772 ¶70–74','A memory shows a man recognizing Cassie.','The man asks whether he has recognized her correctly.'],
        ['Ch. 2772 ¶82–88','Yutra introduces himself. The memory cuts off as Cassie begins another thought.','The scene stops before we learn what else Yutra heard.'],
        ['Ch. 2831 ¶79–94','The same introduction appears with Yutra’s private reactions. The matching exchange suggests one meeting.','Yutra recognizes Cassie and tells her about seeing a film with his wife.'],
        ['Ch. 2831 ¶96–105','This telling continues past the earlier cutoff. Cassie poses a question.','Yutra hears the question and asks if it is a puzzle. Hearing it gives him no clear answer.']],
    twi9:['Numbtongue',
        ['Ch. 9 ¶530–534','Erin calls for Numbtongue. He leaves his guitar and tastes the soup.','Numbtongue has heard the call and sampled the food.'],
        ['Ch. 9 ¶536–538','A pot arrives. Erin gives instructions and loads up Numbtongue.','He hears who can teach the recipe and what to share.'],
        ['Ch. 10 ¶191–199','We see a conversation and a trip to the kitchen before a familiar call. The guitar appears again.','Numbtongue hears Erin and leaves his guitar. He has just been talking with Pawn.'],
        ['Ch. 10 ¶205–212','Erin mentions an earlier delay and a fight. The repeated instructions alone cannot establish a second delivery.','Numbtongue hears why she wants to hurry. He carries the supplies through the door.']],
    ss11:['Sunny',
        ['Ch. 2761 ¶38','Asterion describes two trials.','Sunny hears an account of the risk.'],
        ['Ch. 2762 ¶11','The narration gives Sunny’s assessment of the warning.','Sunny suspects exaggeration but thinks the core may be true.'],
        ['Ch. 2762 ¶12–13','Sunny smiles. The account and its conclusion come apart.','Sunny questions the conclusion even if the account holds.'],
        ['Ch. 2762 ¶14','Sunny voices stronger resolve after the warning.','Sunny says he wants to proceed even more. Entry and success are separate questions.']],
};
const reviewed={
    'aw5-ri11-window-184-decisions-5':'cdb75c84a6e4188a424f77ddd87bcc29ce1e017e0086b70eb45874182c5e6625',
    'checked-aw5-wus5-window-10-decisions-5':'98b7c5fef10eb0684e37f062bce5857186cebf20738c38b10de87e79c0afa8ae',
    'echo-ttks5-relationships-0':'bc1f27e1753e095c4765be9752e018fc281435c5cc948c40a7893bb0d2983a9e',
    'echo-ttks5-craft-0':'eb1ba04f9aa59a51d372246cf2d766f644cc9a23f5025d1470b0db003e3a1ef6',
    'echo-ss11-relationships-0':'cce25ea16fe2100f7a2d71e3662afb79b809578fe1c81ee49d6e4faeafe1e448',
    'echo-twi9-craft-0':'ad7ecaee361adc05d3b2bb875ff0b40cbae9ec59c8c00d047f36fbe9817692c8',
    'aw5-lotm2-review-0-decisions-5':'96bbce3c86bec277e314f5f4b901fd7516f4b84f2e3e4a2a0e6d1fb9c96f6dc4',
    'aw5-lotm2-review-0-craft-3':'40d92816382e7133f51a1e1fb7ecb8bcc5eb0887cfbfe50c58c187f7fdfbaf23',
    'aw5-hp2-review-0-continuity-5':'0466d514eb5b0307a246fdee90c647808cdc7c66f274d55102c02dcd09566fbe',
    'aw5-ttks5-window-107-decisions-3':'fa795cf19d93b58f99da3ad1e9a086e43d4f818344d925323a95ade543953df9',
    'aw5-ss11-window-125-decisions-1':'f32ba11a33fb5327c4fbd15d8aaecb7ca6abbc05702b3220e7d8b6214fc7f199',
};
export function witnessMoment(row,step,view){
    if(row.kind!=='layer'||!Object.hasOwn(reviewed,row.subject)||row.revision!==reviewed[row.subject]||
        row.subject.replace(/^checked-/,'').split('-')[1]!==row.key||!Object.hasOwn(witnesses,row.key)||
        !Number.isInteger(step)||step<1||step>4||!['observer','reader'].includes(view))return null;
    const [name,...moments]=witnesses[row.subject==='echo-ss11-relationships-0'?'yutra':row.key], [where,reader,observer]=moments[step-1];
    return {where,name,words:view==='reader'?reader:observer};
}
