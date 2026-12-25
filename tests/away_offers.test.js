import test from 'node:test';
import assert from 'node:assert/strict';
import {domainRegistry} from '../src/domain_registry.js';
import {awayBankDomain, configureAwayBank, spendAwayBank} from '../src/away_bank_domain.js';
import {encodeSaveFile, importSaveFile} from '../src/save_files.js';
import {Game_Time} from '../src/game_time.js';
import {createStreams} from '../src/seeded_streams.js';
import {neighborWorld, startNeighbors} from '../src/neighbors.js';
import {gradedKey} from '../src/harvest.js';
import {supplyMatches} from '../src/traveler_supplies.js';
import {createReturnDigestRow} from '../src/return_digest_ui.js';
import {configureAwayOffers, awayOffersDomain as offers} from '../src/away_offers_domain.js';

const DAY = 1440, version = 'v0.5.5.30';
const pelt = gradedKey('Rat pelt', 60, 'whole'), balm = JSON.stringify({id:'Healing balm'});
const card = () => domainRegistry.project('awayOffers')[0];
const button = id => card()?.actions.find(a => a.id === id || (id === 'trade' && a.id.startsWith('trade:')));
const act = id => domainRegistry.command('awayOffers', 'act')(card().key, id);

// The host publishes only after the staged save succeeded, just like persistExpansionPlan.
function life(money = 0, rows) {
    const hero = {is_alive:true, money, getItems:() => Object.fromEntries(Object.entries(game.player.inventory).map(([key,count])=>[key,{count}]))};
    let root = {clock:8000, actors:{player:{worldId:'base.frontier', facts:{}}}, streams:createStreams(19)};
    let calendar = new Game_Time({year:999, month:4, day:1, hour:8, minute:0, day_count:1});
    let game = {player:{inventory:{}, skills:{Butchering:{enabled:false,xp:0}}, reputation:{Village:0}}};
    let local = {neighbors:startNeighbors(1)};
    const flags = {place:'Village'};
    function plan(minutes = 0) {
        const time = new Game_Time(calendar);
        time.goUp(minutes);
        return {state:{...structuredClone(root),clock:root.clock+minutes},calendar:time,
            external:{money:hero.money},gameplay:structuredClone(game),
            localLifeResult:{state:structuredClone(local),messages:[],native:{}}};
    }
    function commit(p) {
        p = {...p}; p.rewardMessages?.forEach((text, i, all) => {all[i] = text.replace('Butchering XP', 'Butchering XP (now level 1)');}); // The game works on a copy too.
        offers.stage(p);
        if(flags.fail) throw Error('Saving failed.');
        root=p.state; calendar=p.calendar; game=p.gameplay; hero.money=p.external.money;
        local=p.localLifeResult.state;
        p.absorbPublish?.();
    }
    const play = (n, extra) => commit({...plan(n),...extra});
    const ports = {root:()=>root, actor:()=>hero, calendar:()=>calendar, localLife:()=>local, location:()=>flags.place,
        idle:()=>!flags.fighting&&!flags.sleeping&&!flags.job, worldWorkBlocked:()=>flags.busy,
        writable:()=>true, plan, commit, assertSpend:key=>assert.ok(game.player.inventory[key]),
        templates:{'Healing balm':{getInventoryKey:()=>balm}}};
    configureAwayOffers(ports,rows);
    configureAwayBank({...ports, persist:fn=>fn(), fastForward:async(n,o)=>{
        for(let i=0;i<n&&o.continueWhile();i++) {play(1); o.onProgress();}
    }});
    awayBankDomain.load({schema:1,bankedMinutes:600,remainderMs:0});
    offers.load(undefined);
    function save() {
        return {'game version':version,'current time':calendar,'current location':'Village',
            character:{name:'Hero',money:hero.money,xp:{total_xp:0},inventory:{},equipment:{}},
            skills:{Literacy:{total_xp:0}},locations:{},activities:{},dialogues:{},traders:{},
            awayOffers:offers.save(),awayBank:awayBankDomain.save(),testOwners:{game,local,root}};
    }
    function reload(s=JSON.parse(JSON.stringify(save()))) {
        ({game,local,root}=s.testOwners); hero.money=s.character.money;
        calendar=new Game_Time(s['current time']); offers.load(s.awayOffers); awayBankDomain.load(s.awayBank);
    }
    async function transfer() {
        const storage={setItem(_,value){this.value=value;}};
        await importSaveFile(encodeSaveFile(JSON.stringify(save())),{currentVersion:version,preflight:s=>offers.validate(s.awayOffers),storage,key:'test'});
        reload(JSON.parse(storage.value));
    }
    return {hero, flags, play, reload, transfer, save, get game(){return game.player;},get local(){return local;},get root(){return root;}};
}

test('ten hours stop at the well on both a fresh and an older life, even across a split spend', async()=>{
    for(const money of [0,2438]){
        const l=life(money);
        if(money) l.reload();
        assert.equal(offers.save(),undefined);
        assert.equal(card(),undefined);
        await spendAwayBank(10);
        l.reload();
        assert.equal((await spendAwayBank('all')).consumed,20);
        assert.equal(awayBankDomain.save().bankedMinutes,570);
        assert.match(awayBankDomain.projection().lastSpend,/Waiting for your answer: The count at the well/);
        assert.equal(card().idea,'idea-0001');
        act('sell');
        await l.transfer();
        assert.equal(l.hero.money,money+60);
        assert.equal(awayBankDomain.save().bankedMinutes,570);
        assert.equal(button('sell'),undefined);
    }
});

test('a quote cannot buy the balm, reveals no total and survives reload and file import until collected once',async()=>{
    const l=life(); l.play(DAY+30);
    assert.equal(button('repeat'),undefined);
    assert.match(button('buy').label,/Costs .*you have/i);
    act('sign');
    assert.equal(l.hero.money,0);
    assert.throws(()=>act('buy'),/Costs/);
    assert.throws(()=>act('collect'));
    const before=JSON.stringify(card()),saved=offers.save();
    l.reload(); await l.transfer();
    assert.deepEqual(offers.save(),saved);
    assert.equal(JSON.stringify(card()),before);
    l.play(DAY+210-1);
    assert.equal(button('collect'),undefined);
    assert.equal(button('buy'),undefined);
    l.play(1);
    const counted=button('collect').label;
    l.reload();
    assert.equal(button('collect').label,counted);
    act('collect');
    const paid=l.hero.money;
    assert.ok(paid>=59&&paid<=115);
    assert.equal((paid+25)%7,0);
    assert.ok(!before.includes(String(paid)));
    await l.transfer();
    assert.throws(()=>act('collect'));
    assert.equal(l.hero.money,paid);
    l.play(4*DAY); act('repeat');
    assert.equal(l.hero.money,paid);
    l.play(DAY); act('collect');
    assert.ok(l.hero.money>paid && l.hero.money<=paid+35);
});

test('the passing buyer leaves only her own choice, even if the life waits days',()=>{
    const l=life(); l.play(DAY+30); assert.ok(button('sell'));
    l.play(120); l.reload();
    assert.match(JSON.stringify(card()),/buyer has left/);
    assert.throws(()=>act('sell'));
    assert.ok(button('sign')&&button('skin')&&button('buy'));
    l.play(7*DAY);
    assert.ok(button('sign')&&button('skin'));
    assert.equal(button('buy'),undefined);
});

test('cash buys the one balm before dusk and the buyer trades exact graded stock on later visits',async()=>{
    const l=life(100); l.play(DAY+30); // about a new life's purse: short of the balm until the heap is sold
    assert.equal(button('trade'),undefined);
    assert.equal(button('buy').disabled,true);
    act('sell'); act('buy');
    assert.equal(l.hero.money,40); assert.equal(l.game.inventory[balm],1);
    assert.throws(()=>act('buy'));
    l.game.inventory[pelt]=2;
    await l.transfer();
    assert.equal(button('trade'),undefined);
    for(const n of [1,2]){
        l.play(3*DAY);
        act(button('trade').id);
        assert.equal(l.game.inventory[pelt]??0,2-n);
        assert.equal(l.hero.money,40+10*n);
    }
    assert.equal(button('trade'),undefined);
});

test('skinning spends three hours and grants the first level, honest hides and dated regard, with the cart still due',async()=>{
    const l=life(); l.play(DAY+30);
    const start=l.root.clock;
    assert.equal(neighborWorld(l.local.neighbors,2).regard.harl,undefined);
    assert.equal(l.game.skills.Butchering.xp,0);
    assert.ok(!Object.keys(l.game.inventory).some(key=>key.includes('Rat pelt')));
    assert.match(act('skin').messages.join(' '),/Gain 40 Butchering XP \(now level 1\), 12 whole/,'the level the game adds reaches the person who pressed'); await l.transfer();
    assert.equal(l.root.clock,start+180);
    assert.equal(l.hero.money,0);
    assert.deepEqual(l.game.skills.Butchering,{enabled:true,xp:40});
    const hides=Object.entries(l.game.inventory).filter(([key])=>JSON.parse(key).id==='Rat pelt');
    assert.equal(hides.length,1); assert.equal(hides[0][1],12);
    const {quality,completeness}=JSON.parse(hides[0][0]);
    assert.equal(gradedKey('Rat pelt',quality,completeness),pelt);
    assert.equal(supplyMatches({askId:'mender.patch',item:'Rat pelt',quantity:1,grade:null},hides[0][0]),true,'Three hours of skinning rats and nothing for someone asking for one');
    assert.equal(neighborWorld(l.local.neighbors,2).regard.harl,2);
    assert.throws(()=>act('cart'),/Costs/);
    l.hero.money=25; act('cart');
    assert.equal(l.hero.money,0); assert.equal(button('cart'),undefined);
});

test('paying the cart up front charges once and failed publication leaves the choice open',()=>{
    const l=life(25); l.play(DAY+30);
    act('cart'); l.flags.fail=true;
    assert.throws(()=>act('sell'),/Saving failed/);
    assert.equal(l.hero.money,0);
    l.flags.fail=false; act('sell');
    assert.equal(l.hero.money,85);
});

test('ordinary play waits for a live, free hero in the right world and place',()=>{
    for(const flag of ['dead','fighting','sleeping','travel','job','busy','elsewhere','watch','work','journey']){
        const l=life(); l.flags[flag]=true;
        if(flag==='dead')l.hero.is_alive=false;
        if(flag==='elsewhere')l.flags.place='Shack';
        if(flag==='watch')l.local.watching=true;
        if(flag==='work')l.local.neighbors.work={t:'test'};
        if(flag==='journey')l.root.actors.player.facts['original_frontier.travel.remaining']=10;
        l.play(DAY,{p00Travel:flag==='travel'});
        assert.equal(card(),undefined,flag);
    }
    const l=life(); l.play(DAY-1); assert.equal(card(),undefined);
    l.play(1); assert.ok(button('skin'));
});

test('another row uses the same wait, choice and native payment without a special handler',()=>{
    const row={key:'lamp',idea:'test',world:'base.frontier',place:'Village',wait:5,title:'A lamp',text:'A wick needs trimming.',
        options:[{id:'trim',label:'Trim it',gain:9,receipt:'The flame holds.'}]};
    const l=life(0,[row,{...row,key:'second'}]);
    l.play(5); assert.equal(card().idea,'test'); act('trim');
    assert.equal(l.hero.money,9);
    l.play(4); assert.equal(card(),undefined);
    l.play(1); act('trim'); assert.equal(l.hero.money,18);
});

test('ordinary PLAY card carries its idea and rejects a stale click after the buyer leaves',()=>{
    const l=life(); l.play(DAY+30);
    const doc={createElement:tag=>({tagName:tag.toUpperCase(),dataset:{},children:[],setAttribute(){},
        append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;},
        addEventListener(type,fn){this[type]=fn;}})};
    const row=createReturnDigestRow({doc,markRead(){}});
    row.update(null);
    const all=n=>[n,...n.children.flatMap(all)];
    const scene=all(row.node).find(n=>n.dataset.idea==='idea-0001');
    assert.ok(scene&&!row.node.hidden);
    const find=id=>all(scene).find(n=>n.dataset.returnAction===id);
    const old=find('sell');
    l.play(120); old.click();
    assert.equal(l.hero.money,0);
    find('sign').click();
    assert.equal(button('sign'),undefined);
});

test('two distinct lots have identical public quotes until noon and a forged claim is rejected',()=>{
    const l=life(2438); l.play(DAY+30); act('sign');
    const signed=l.save(), quotes=[], counted=[];
    for(const lot of [0,2**32-1]){
        signed.awayOffers.entries[0].lot=lot;
        l.reload(signed); quotes.push(card());
        l.play(1650); counted.push(button('collect').label);
    }
    assert.deepEqual(quotes[0],quotes[1]);
    assert.notEqual(counted[0],counted[1]);
    signed.awayOffers.entries[0].lot=-1;
    assert.throws(()=>offers.validate(signed.awayOffers),/Invalid/);
    assert.throws(()=>offers.validate({schema:1,since:5,entries:[{key:'well-count',at:4,option:'sign',chosen:4}]}),/Invalid/);
});

test('dusk closes the one sale on the Village clock and the buyer names a fixed departure',()=>{
    const l=life(2438); l.play(DAY+30);
    assert.match(button('sell').label,/10:30/);
    l.play(60); assert.match(button('sell').label,/10:30/);
    l.play(509); assert.equal(button('buy').disabled,false);
    l.play(1); assert.equal(button('buy'),undefined);
    assert.throws(()=>act('buy'));
    assert.ok(button('skin')&&button('sign'));
});

test('a spend notices later business once, then lets the player keep going',async()=>{
    const l=life(); l.play(DAY+30); act('sign');
    l.play(1640);
    assert.equal((await spendAwayBank('all')).consumed,10);
    assert.ok(button('collect'));
    assert.equal((await spendAwayBank(15)).consumed,15);
    assert.ok(button('collect'));
    const seller=life(); seller.play(DAY+30); act('sell');
    seller.game.inventory[pelt]=1; seller.play(3*DAY-510-5);
    assert.equal((await spendAwayBank(60)).consumed,5);
    assert.ok(button('trade'));
    assert.equal((await spendAwayBank(60)).consumed,60);
});

test('a sale quote stays bound to the offered grade when the pack changes',()=>{
    const l=life(); l.play(DAY+30); act('sell');
    l.game.inventory[pelt]=1; l.play(3*DAY);
    const id=card().actions[0].id;
    const other=gradedKey('Rat pelt',80,'whole');
    l.game.inventory={[other]:1};
    assert.throws(()=>act(id));
    assert.equal(l.game.inventory[other],1);
});

test('the player can leave the choice for later and still play the rest of the banked time', async()=>{
    const l=life(0);
    await spendAwayBank(600);
    assert.equal(card().pending,true);
    assert.equal(domainRegistry.project('awayBank').lastSpend,`Stopped after 30 min of 10 h. Waiting for your answer: ${card().title}. The rest stays banked.`);
    assert.equal(domainRegistry.project('awayBank').bankedMinutes,570);
    assert.equal(domainRegistry.project('awayOffers','stop',0),false);
    await spendAwayBank(570);
    assert.equal(domainRegistry.project('awayBank').bankedMinutes,0);
    assert.equal(card().pending,true, 'the claim still waits');
    assert.equal(l.hero.money,0);
});

test('a full pack gets one pelt sale, the worst first, since the buyer pays the same for any grade',()=>{
    const l=life(); l.play(DAY+30); act('sell');
    const scraps=gradedKey('Rat pelt',85,'scraps'), torn=gradedKey('Rat pelt',55,'damaged'), poor=gradedKey('Rat pelt',50,'whole');
    Object.assign(l.game.inventory,{[pelt]:1,[torn]:1,[poor]:1,[scraps]:1});
    l.play(3*DAY);
    for(const key of [scraps,torn,poor,pelt]){
        assert.equal(card().actions.filter(a=>a.id.startsWith('trade')).length,1);
        act(button('trade').id);
        assert.equal(l.game.inventory[key]??0,0,key);
    }
    assert.equal(button('trade'),undefined);
});
