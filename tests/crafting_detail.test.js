import test from 'node:test';
import assert from 'node:assert/strict';
import {craftBatchProposal,craftReceiptText, keepWords, nextTry} from '../src/crafting_detail.js';
import {renderCraftingDetail} from '../src/crafting_detail.js';
import {createDom} from '../scripts/headless/dom.mjs';

test('known effect projection is visible before commitment; refresh retains reference and scroll without crafting',()=>{
    const previous=globalThis.document,dom=createDom();dom.loadHTML('<html><body><div id="detail"></div></body></html>');globalThis.document=dom.document;
    try {
        const root=document.getElementById('detail');let commits=0;
        const model={title:'Balm',description:'Apply to a wound.',requirements:[],effects:[{name:'Healing',duration:'90m',details_html:'<p>Healing · 90m · Hp regen +12.03</p>'}],output:{name:'Balm',count:1},available:true,attempts:1,xp:'1',result_details:'<p>Full result</p>'};
        const handlers={onCommit:()=>commits++};renderCraftingDetail(root,model,handlers);
        assert.match(root.querySelector('[data-craft-effects]').textContent,/\+12.03/);assert.match(root.textContent,/Apply to a wound/);
        root.querySelector('.craft_detail_stock').open=true;root.querySelector('.craft_detail_body').scrollTop=40;
        renderCraftingDetail(root,model,handlers);assert.equal(root.querySelector('.craft_detail_stock').open,true);assert.equal(root.querySelector('.craft_detail_body').scrollTop,40);assert.equal(commits,0);
        renderCraftingDetail(root,{...model,title:'Unknown trial',effects:[],singleAttempt:true,commitLabel:'Try one batch',description:'Effects unobserved'},handlers);
        assert.equal(root.querySelector('[data-craft-amount]'),null);assert.equal(root.querySelector('[data-craft-commit]').textContent,'Try one batch');assert.doesNotMatch(root.textContent,/12.03/);assert.equal(root.querySelector('.craft_detail_body').scrollTop,0);
    } finally {globalThis.document=previous;}
});

test('batch preview quotes maximum native input use without reserving it or promising outputs',()=>{
    const proposal=craftBatchProposal({requirements:[{label:'ore',need:2},{label:'wood',need:1}],available:3,requested:5});
    assert.match(proposal,/up to 3 attempts/);assert.match(proposal,/6 ore, 3 wood/);assert.match(proposal,/Goal 5/);
    assert.equal(craftBatchProposal({requirements:[],available:0,requested:Infinity}),'No attempts are available. This preview reserves nothing.');
});

test('receipt reports measured attempt and success totals for immediate batches',()=>{
    const text=craftReceiptText({made:2,result_name:'ingots',used:[{name:'ore',count:3}],xp:0,skill_id:'Forging',skill_level:1,attempted:5,successful:2});
    assert.match(text,/2\/5 succeeded/);
    assert.match(text,/Spent 3 ore/);
    assert.equal(craftReceiptText({made:0,result_name:'ingots',used:[{name:'ore',count:1}],xp:0,attempted:1,successful:0}),'Failed. Spent 1 ore.');
    assert.match(craftReceiptText({made:4,result_name:'boards',used:[{name:'log',count:5}],xp:27.5,new_level:1,attempted:5,successful:2}),/\+27\.5 XP, now level 1\./);
});

import {craftGlance, chanceWord, glanceText, needChips} from '../src/ui/craft_glance.js';

const base = {title: 'Charm', requirements: [{label: 'Rat tail', need: 2, have: 3}, {label: 'Rat tail', need: 1, have: 3}], output: {name: 'Charm', count: 1},
    chance: 65, station: 'Bench, tier 1', available: true, attempts: 1};

test('glance states time, cost, result, quality and chance in words, with no invented numbers', () => {
    const g = craftGlance({...base, time: 'Instant', spendsOnFailure: true});
    const row = key => g.rows.find(r => r.key === key).value;
    assert.equal(g.status.state, 'ok');
    assert.match(g.status.text, /1 attempt possible now/);
    assert.equal(row('time'), 'Instant');
    assert.match(row('cost'), /spent even on failure/);
    assert.equal(g.rows.some(r => r.key === 'quality'), false, 'inapplicable quality is not a fabricated grade');
    assert.equal(row('chance'), '65% · likely');
    const bare = craftGlance({...base, chance: null});
    assert.equal(bare.rows.find(r => r.key === 'time').value, 'Not stated');
    assert.equal(bare.rows.find(r => r.key === 'chance').value, 'Unassessed');
    // PS144: the result row says how many you already hold, and says nothing when the count is not known.
    assert.match(craftGlance({...base, output: {...base.output, owned: 4}}).rows.find(r => r.key === 'result').value, / · you have 4$/);
    assert.doesNotMatch(bare.rows.find(r => r.key === 'result').value, /you have/);
});

test('blocked glance carries the one reason and marks each short input', () => {
    const model = {...base, available: false, blocked_reason: "Can't craft yet: missing 2 Rat tail.", attempts: 0, requirements: [{label: 'Rat tail', need: 2, have: 0}]};
    const g = craftGlance(model);
    assert.equal(g.status.state, 'blocked');
    assert.equal(g.status.text, model.blocked_reason);
    assert.deepEqual(needChips(model.requirements), [{state: 'blocked', text: 'Rat tail 0/2', note: 'short 2'}]);
    assert.match(glanceText(g), /^✕ Can't craft yet/);
});

test('a real quality range is shown as given and chance words follow the default bands', () => {
    const g = craftGlance({...base, quality: {range: [80, 110], note: 'cap 200'}});
    assert.equal(g.rows.find(r => r.key === 'quality').value, 'Quality 80–110 · cap 200');
    assert.deepEqual([95, 60, 59, 10, 9, null].map(chanceWord), ['reliable', 'likely', 'uncertain', 'unlikely', 'very unlikely', 'unassessed']);
});

test('known stock counts the unblocked amount and held-back groups read as reserved', () => {
    const [chip] = needChips([{label: 'Ore', need: 2, have: 5, stockKnown: true, usable: 2, held_back: true}]);
    assert.deepEqual(chip, {state: 'blocked', text: 'Ore 2/2', note: 'reserved'});
});

import {figureText} from '../src/ui/figure.js';
import {CRAFTING_FIXTURES} from '../src/ui/preview/fixtures/crafting.js';

test('crafting flow fixtures validate and keep every fact in the text form', () => {
    for (const spec of CRAFTING_FIXTURES) {
        const text = figureText(spec);
        assert.match(text, /Blade to|Workbench to Blade/);
        assert.match(text, /missing 1 Binding strip/);
    }
});

test('an input blocked only by heat reads blocked, not enough', () => {
    const [chip] = needChips([{label: 'Ore', need: 1, have: 3, heat_reason: 'needs a hotter fire'}]);
    assert.deepEqual(chip, {state: 'blocked', text: 'Ore 3/1', note: 'wrong heat'});
});

test('unchanged empty detail keeps its node, while selecting and clearing a recipe refreshes it',()=>{
    const previous=globalThis.document,dom=createDom();dom.loadHTML('<html><body><div id="detail"></div></body></html>');globalThis.document=dom.document;
    try {
        const root=document.getElementById('detail');
        renderCraftingDetail(root,null,{});const empty=root.firstElementChild;
        renderCraftingDetail(root,null,{});assert.equal(root.firstElementChild,empty);
        renderCraftingDetail(root,{title:'Balm',requirements:[],effects:[],output:{name:'Balm',count:1},available:true,attempts:1},{});
        assert.notEqual(root.firstElementChild,empty);assert.equal(root.dataset.state,'ready');
        renderCraftingDetail(root,null,{});assert.equal(root.dataset.state,'empty');
        assert.match(root.textContent,/Select a recipe/);assert.doesNotMatch(root.textContent,/Balm/);
    } finally {globalThis.document=previous;}
});

test('a blocked commit names its time and says why beside the buttons (UR102, UIC111)',()=>{
    const previous=globalThis.document,dom=createDom();dom.loadHTML('<html><body><div id="detail"></div></body></html>');globalThis.document=dom.document;
    try {
        const root=document.getElementById('detail');let blocked=0;
        renderCraftingDetail(root,{title:'Steep',requirements:[],effects:[],output:{name:'Preparation',count:1},singleAttempt:true,commitLabel:'Try one batch',when:'instant',available:false,attempts:0,blocked_reason:'Select at least one carried material for an experiment.'},{onBlocked:()=>blocked++});
        const commit=root.querySelector('[data-craft-commit]'),why=root.querySelector('[data-craft-commit-reason]');
        assert.equal(commit.textContent,'Try one batch · instant');
        assert.equal(why.textContent,'Select at least one carried material for an experiment.');
        assert.equal(commit.getAttribute('aria-describedby'),why.id);
        assert.equal(why.parentElement,commit.closest('.craft_detail_actions'));
        commit.click();assert.equal(blocked,1);
    } finally {globalThis.document=previous;}
});

test('a short input links to the known recipe that makes it, through the same follow that gives Back (PS144)',()=>{
    const previous=globalThis.document,dom=createDom();dom.loadHTML('<html><body><div id="detail"></div></body></html>');globalThis.document=dom.document;
    try {
        const root=document.getElementById('detail');const followed=[];
        const req={label:'Sinew',need:2,have:0,missing:true,inspect:{id:'Sinew',name:'Sinew'}};
        const model={title:'Bow',description:'',requirements:[req],effects:[],output:{name:'Bow',count:1},available:false,attempts:0,
            related:[{title:'Cure sinew',recipe_id:'cure',via:'Produces an input',outputId:'Sinew',available:true,target:{recipe_id:'cure'}},{title:'Other',recipe_id:'o',via:'Uses this output',outputId:'Bow',available:true}]};
        renderCraftingDetail(root,model,{onRelated:t=>followed.push(t)});
        const make=root.querySelector('.craft_source_make');
        assert.equal(make.textContent,'Make it: Cure sinew');make.click();assert.deepEqual(followed,[{recipe_id:'cure'}]);
        renderCraftingDetail(root,{...model,related:[]},{});assert.equal(root.querySelector('.craft_source_make'),null,'no maker known, no link');
    } finally {globalThis.document=previous;}
});

test('an "Any <type>" input links to the known recipe whose output has that type, and an unknown one never does (PS167)',()=>{
    const previous=globalThis.document,dom=createDom();dom.loadHTML('<html><body><div id="detail"></div></body></html>');globalThis.document=dom.document;
    try {
        const root=document.getElementById('detail');const followed=[];
        const req={label:'Any coal',need:1,have:0,missing:true,inspect:null,makesType:'coal'};
        const model={title:'Iron ingot',description:'',requirements:[req],effects:[],output:{name:'Iron ingot',count:1},available:false,attempts:0,
            related:[{title:'Charcoal',recipe_id:'charcoal',via:'Produces an input',outputId:'Charcoal',outputMaterialType:'coal',available:true,target:{category:'smelting',recipe_id:'charcoal'}}]};
        renderCraftingDetail(root,model,{onRelated:t=>followed.push(t)});
        const make=root.querySelector('.craft_source_make');
        assert.equal(make.textContent,'Make it: Charcoal');make.click();assert.deepEqual(followed,[{category:'smelting',recipe_id:'charcoal'}]);
        renderCraftingDetail(root,{...model,requirements:[{...req,unknown:true}]},{});assert.equal(root.querySelector('.craft_source_make'),null,'an unknown input names no maker');
    } finally {globalThis.document=previous;}
});

test('a known and reachable gathering place offers a return, never a purchase or an unknown source',()=>{
    const previous=globalThis.document,dom=createDom();dom.loadHTML('<html><body><div id="detail"></div></body></html>');globalThis.document=dom.document;
    try {
        const root=document.getElementById('detail'),visits=[];
        const source={name:'Meadow pen',location:'Village',available:true};
        const wool={label:'Wool',have:0,need:5,missing:true,inspect:{id:'Wool',name:'Wool'},source};
        const draw=req=>renderCraftingDetail(root,{title:'Wool cloth',requirements:[req],output:{name:'Wool cloth',count:1},available:false},
            {onSource:r=>visits.push(r)});
        draw(wool);
        const link=root.querySelector('[data-craft-source]');
        assert.equal(link.textContent,'Return to Meadow pen');
        assert.doesNotMatch(root.textContent,/No source met/);
        assert.deepEqual(visits,[]);link.click();assert.deepEqual(visits,[wool]);
        draw({...wool,source:{...source,available:false}});
        assert.equal(root.querySelector('[data-craft-source]'),null);
        assert.match(root.textContent,/Meadow pen · Village/);
        draw({...wool,unknown:true,label:'Unfamiliar material',inspect:null});
        assert.doesNotMatch(root.textContent,/Meadow pen|Village/);
        assert.equal(root.querySelector('[data-craft-source]'),null);
        assert.deepEqual(visits,[wool]);
    } finally {globalThis.document=previous;}
});

test('a batch names the limiting material and keeps partial stock visible (PS145)',async()=>{
    const {batchBoundary}=await import('../src/crafting_detail.js');
    const reqs=[{label:'Sinew',need:2,have:7},{label:'Sinew',need:1,have:7},{label:'Wood',need:1,have:9}];
    assert.equal(batchBoundary(reqs,2),'All ×2 · 1 Sinew left');
    assert.match(craftBatchProposal({requirements:reqs,available:2,requested:10}),/^Goal 10 · up to 2 attempts.*1 Sinew left/);
    assert.match(craftBatchProposal({requirements:reqs,available:2,requested:1}),/^Next .*All ×2/);
    assert.equal(batchBoundary(reqs,1),'','a limit set by something else (skill, station) does not blame a material');
    assert.equal(batchBoundary([{label:'Ore',need:1,stockKnown:true,usable:3,have:8,stock:8}],3),'All ×3 · 5 Ore left','reserved stock stays in the bag');
});

test('the success chance opens into its parts: recipe range, your level and station, then charms and ledger (DU1)',async()=>{
    const {craftChanceParts}=await import('../src/ui/craft_glance.js');
    const parts=craftChanceParts({floor:.1,ceiling:.9,range:[1,10],level:3,tier:2,skill:'Tinkering',total:30});
    assert.equal(parts[0],'This recipe: 10% at Tinkering 1, rising to 90% by Tinkering 10.');
    assert.equal(parts[1],'Your Tinkering 3, plus 1 for the tier 2 station: 24%.');
    assert.equal(parts[2],'Worn charms and the work ledger: +6%.');
    assert.equal(parts.at(-1),'Now: 30%.');
    assert.equal(craftChanceParts({floor:.1,ceiling:.9,range:[1,10],level:3,tier:2,skill:'T',total:24}).length,3,'no charm line when nothing adds');
    assert.equal(craftChanceParts({floor:.2,ceiling:1,range:[5,15],level:0,skill:'',total:11})[1],'Your level 0: 11%.','an undiscovered skill stays unnamed');
    const previous=globalThis.document,dom=createDom();dom.loadHTML('<html><body><div id="detail"></div></body></html>');globalThis.document=dom.document;
    try {
        const root=document.getElementById('detail');
        renderCraftingDetail(root,{title:'X',description:'',requirements:[],effects:[],output:{name:'X',count:1},available:true,attempts:1,chance:30,chance_parts:parts},{});
        const why=root.querySelector('[data-craft-chance-why]');
        assert.match(why.textContent,/^Why 30%\?/);assert.match(why.textContent,/plus 1 for the tier 2 station/);
    } finally {globalThis.document=previous;}
});

test('an "Any coal" row names its stand-ins on the row, in the order they are used (PS165)',()=>{
    const previous=globalThis.document,dom=createDom();dom.loadHTML('<html><body><div id="detail"></div></body></html>');globalThis.document=dom.document;
    try {
        const root=document.getElementById('detail');
        const req={label:'Any coal',need:1,have:15,variants:[{name:'Coal',count:12},{name:'Charcoal',count:3}]};
        renderCraftingDetail(root,{title:'X',description:'',requirements:[req],effects:[],output:{name:'X',count:1},available:true,attempts:1},{});
        assert.equal(root.querySelector('.craft_req_variants').textContent,'Coal 12 · Charcoal 3');
        renderCraftingDetail(root,{title:'X',description:'',requirements:[{...req,variants:[{name:'Coal',count:12}]}],effects:[],output:{name:'X',count:1},available:true,attempts:1},{});
        assert.equal(root.querySelector('.craft_req_variants'),null,'one kind needs no list');
    } finally {globalThis.document=previous;}
});

test('the first attempt and All use only their share of the selected grades',()=>{
    const wool={label:'Wool',need:5,have:22,stock:153,
        variants:[{name:'Wool (120% quality)',quality:120,count:22}]};
    const quote=(req,requested)=>craftBatchProposal({requirements:[req],available:Math.floor(req.have/5),requested});
    assert.equal(quote(wool,1),'Next · 5 Wool (120%). All ×4 · 133 Wool left');
    assert.equal(quote(wool,Infinity),'All · up to 4 · 20 Wool (120%). 133 Wool left');
    const joined={...wool,have:40,stock:133,variants:[{name:'Wool',quality:120,count:2},{name:'Wool',quality:125,count:38}]};
    assert.match(quote(joined,1),/2 Wool 120% \+ 3 Wool 125%/);
    assert.match(quote(joined,5),/2 Wool 120% \+ 23 Wool 125%/);
    assert.match(quote(joined,Infinity),/2 Wool 120% \+ 38 Wool 125%.*93 Wool left/);
    assert.equal(joined.variants[1].count,38);
    const unknown={...joined,unknown:true,label:'Unfamiliar material'};
    assert.doesNotMatch(quote(unknown,1),/Wool|120%|125%|93 |133 /);
});

test('a type with one known material quotes only the lots reached, even on a partial last pair',()=>{
    const variants=[1,2,2,2,2,2].map((count,batch)=>({name:'Rat fang',quality:85,batch,count}));
    const slot={label:'Any animal tooth',common:'Rat fang',need:6,have:11,stock:44,variants};
    const show=(req,requested,available=1,continuing=false)=>craftBatchProposal({requirements:[req],available,requested,continuing});
    assert.equal(show(slot,5),'Goal 5 · 1 now · Rat fang ×6 from 4 lots · 44 → 38');
    assert.equal(show(slot,4,1,true),'1 try · Rat fang ×6 from 4 lots · 44 → 38');
    assert.equal(show(slot,Infinity),'All ×1 · Rat fang ×6 from 4 lots · 44 → 38');
    assert.equal(variants[3].count,2,'preview leaves the pair whole');
    const joined={...slot,stock:11,need:4,variants};
    assert.match(show(joined,2,2),/Rat fang ×8 from 5 lots · 11 → 3/);
    assert.match(show(joined,1,2),/1 Rat fang 85% \+ 2 Rat fang 85% \+ 1 Rat fang 85%/);
    assert.match(show({...slot,common:null},1),/6 Any animal tooth from 4 lots/);
    const secret={...slot,label:'Unfamiliar material',unknown:true};
    assert.doesNotMatch(show(secret,5),/Rat fang|85%|44|38|lots/);
    assert.deepEqual(needChips([slot]),[{state:'ok',text:'Any animal tooth ×6',note:'44 in pack'}]);
    assert.equal(needChips([{...slot,held_back:true}])[0].note,'reserved');
    assert.doesNotMatch(needChips([secret])[0].note,/44/);
});

test('miss, continuation and finish keep stock distinct from spent lots and never repeat on inspection',()=>{
    const previous=globalThis.document,dom=createDom();
    dom.loadHTML('<html><body><div id="detail"></div></body></html>');globalThis.document=dom.document;
    try{
        const root=document.getElementById('detail'),q=s=>root.querySelector(s);
        const variants=Array.from({length:10},(_,i)=>({name:'Rat fang',quality:85,batch:500+i,count:2}));
        const stock={label:'Any animal tooth',common:'Rat fang',need:20,have:20,stock:508,owned:508,usable:20,
            blocked:0,stockKnown:true,variants};
        const used=variants.map(row=>({...row,id:'Rat fang',batch:row.batch-10}));
        const model={title:'Bonemeal',requirements:[stock],output:{name:'Bonemeal',count:1},available:true,
            attempts:1,goal:{target:5,attempted:1,successful:0,made:0},made:0,receipt:'Failed.',
            spentLots:{used,xp:7.895,attempted:1,successful:0}};
        let charges=0;
        const draw=m=>renderCraftingDetail(root,m,{onCommit:()=>charges++,onContinue:()=>charges++});
        draw(model);
        assert.match(q('.craft_req_count').textContent,/508 carried · 20 per attempt · 20 usable in this group/);
        assert.match(q('.craft_req_variants').textContent,/01\/01 08:20.*01\/01 08:29/);
        assert.equal(q('[data-craft-continue]').textContent,'Continue ×1');
        assert.match(q('[data-craft-continue]').getAttribute('aria-label'),/4 remaining/);
        assert.equal(q('[data-craft-spent-summary]').textContent,'Failed · 20 spent · +7.9 XP');
        assert.equal(root.querySelectorAll('.craft_spent_lots li').length,10);
        assert.match(q('.craft_spent_lots').textContent,/01\/01 08:10 ×2.*01\/01 08:19 ×2/);
        q('[data-craft-receipt]').open=true;
        q('[data-craft-spent-summary]').focus();
        draw(model);
        assert.ok(q('[data-craft-receipt]').open);
        assert.ok(q('[data-craft-spent-summary]')===document.activeElement);
        q('[data-craft-continue]').focus();
        draw({...model,goal:{...model.goal,attempted:5,successful:1,made:1},made:1,receipt:'Made 1.',
            spentLots:{used:variants,xp:31.59,attempted:1,successful:1}});
        assert.ok(!q('[data-craft-receipt]').open);
        assert.ok(q('[data-craft-goal-summary]')===document.activeElement);
        assert.match(q('[data-craft-goal-summary]').getAttribute('aria-label'),/5 of 5 attempts · 1 made/);
        assert.equal(q('[data-craft-spent-summary]').textContent,'Made 1 · 20 spent · +31.59 XP');
        assert.equal(q('[data-craft-continue]'),null);
        assert.equal(charges,0);
    }finally{globalThis.document=previous;}
});

test('a ready recipe quotes the first choice without a hover and names detailed stock once',()=>{
    const previous=globalThis.document,dom=createDom();dom.loadHTML('<html><body><div id="detail"></div></body></html>');globalThis.document=dom.document;
    try {
        const root=document.getElementById('detail');
        const wool={label:'Wool',need:5,have:15,stock:25,variants:[{name:'Wool (115% quality)',quality:115,count:15}]};
        const model={title:'Wool cloth',requirements:[wool],output:{name:'Wool cloth',count:1},available:true,
            attempts:3,practice:'+10 if made · +2.5 on miss',goal:{target:5,attempted:2,successful:0,made:0}};
        let commits=0;
        renderCraftingDetail(root,model,{onCommit:()=>commits++});
        const preview=root.querySelector('.craft_batch_proposal');
        assert.match(preview.textContent,/Next · 5 Wool \(115%\)/);
        assert.equal(root.querySelector('.craft_req_variants').textContent,'Wool (115%) 15');
        assert.match(root.querySelector('.craft_glance').textContent,/XP.*\+10 if made · \+2.5 on miss/);
        assert.equal(root.querySelector('[data-craft-commit]').getAttribute('aria-describedby'),preview.id);
        assert.equal(root.querySelector('[data-craft-continue]').getAttribute('aria-describedby'),preview.id);
        assert.match(root.querySelector('.craft_detail_about').textContent,/Skill limits.*reserves nothing/);
        assert.equal(commits,0);
    } finally {globalThis.document=previous;}
});

test('a miss that takes the last of it says where more comes from and what raises the odds',()=>{
    const odds=['This recipe: 40% at Butchering 1, rising to 100% by Butchering 5.','Now: 48%.'];
    const short={label:'Rat pelt',need:6,have:0,missing:6,harvests:[{name:'Rat pelt',species:['Starving wolf rat','Wolf rat'],count:1}]};
    const lost={receipt:'Failed · +2.37 XP. Spent 6 Rat pelt.',made:0,available:false,chance_parts:odds,requirements:[short]};
    assert.equal(nextTry(lost),'To try again, get 6 more Rat pelt from Starving wolf rat or Wolf rat. The odds go from 40% at Butchering 1 to 100% by Butchering 5, and a miss still teaches you some.');
    assert.equal(nextTry({...lost,requirements:[{...short,harvests:[],from:['Crab']}]}).startsWith('To try again, get 6 more Rat pelt from Crab.'),true);
    assert.equal(nextTry({...lost,requirements:[{...short,harvests:[]}]}).startsWith('To try again, get 6 more Rat pelt.'),true,'no source is guessed');
    assert.equal(nextTry({...lost,available:true}),'','another attempt is ready');
    assert.equal(nextTry({...lost,made:1}),'','it worked');
    assert.equal(nextTry({...lost,receipt:''}),'','nothing was tried');
    assert.equal(nextTry({...lost,requirements:[{...short,unknown:true}]}),'','an input you have not met stays unnamed');
});

test('All warns when it would saw the logs a cottage still needs', () => {
    const keep = {item: 'Rough wood log', count: 5, home: 'Hearthside cottage'}, logs = n => [{inspect: {id: 'Rough wood log'}, need: 1, have: n, stock: n}];
    assert.equal(keepWords(logs(10), 10, keep), 'Hearthside cottage needs 5 of these to repair its side room. All would leave none.');
    assert.equal(keepWords(logs(15), 10, keep), ''); assert.match(keepWords(logs(12), 10, keep), /would leave 2\./);
    assert.equal(keepWords([{inspect: {id: 'Iron ore'}, need: 1, have: 3}], 3, keep), ''); assert.equal(keepWords(logs(10), 10, null), '');
});
