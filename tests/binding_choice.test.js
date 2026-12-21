import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarMinutes} from '../src/world_rhythm.js';
import {planProcessedMaterial} from '../src/material_lineage.js';
import {quoteBinding,testedKey} from '../src/hide_binding.js';
import {repeatBinding} from '../src/binding_methods.js';
import {bindingLabels,bindingOptions,repeatChoice,repeatReceipt} from '../src/ui/binding_choice.js';

const start=calendarMinutes({year:999,month:4,day:1,hour:14,minute:11});
const log='{"id":"Rough wood log"}';
const pelt=(minutes,quality=80,completeness='damaged',specimen=minutes,treatment)=>{
    const source=JSON.stringify({id:'harvested-carcass',specimen});
    return planProcessedMaterial({
        stock:{[source]:1},inputs:[{item_key:source,count:1}],
        output:{id:'Rat pelt',family:'animal-hide',quality,completeness,count:1,treatment},
        process:{id:'harvest.pelt',revision:1,at:start+minutes,world_id:'base.frontier',parameters:{}}
    }).item_key;
};
const original=pelt(0),twin=pelt(26),sibling=pelt(83),better=pelt(-120,85);
const saved={name:'Orchard lining',key:original,allowChange:true};
const rows=(...keys)=>keys.map(key=>({key,count:1}));
const method={method:'fold',saved,key:better};
function review(selected,{policy=saved,keys=[selected],favorites={},facts={[testedKey(original)]:true},cut='fold'}={}) {
    const learned={...method,saved:policy,method:cut};
    const stock=rows(...keys),labels=bindingLabels(stock,[learned]);
    const inventory=Object.fromEntries([[log,2],...stock.map(r=>[r.key,r.count])]);
    learned.repeat=repeatBinding(learned,selected,favorites,(action,key)=>quoteBinding({action,key,inventory,
        facts,world:'base.frontier',materialClock:start+2000}));
    return {quote:learned.repeat,choice:repeatChoice(learned,selected,labels)};
}

test('different minutes distinguish equal pelts and retain the spent original and stack size',()=>{
    const stock=[...rows(twin),{key:sibling,count:2}];
    const labels=bindingLabels(stock,[method]);
    assert.match(labels.get(twin).short,/^Rat pelt · 01\/04 14:37 · damaged, 80%$/);
    assert.match(labels.get(sibling).short,/15:34 .*×2$/);
    assert.match(labels.get(original).full,/14:11 .*batch 518012051$/);
    assert.equal(labels.get(original).count,0);
    assert.equal(review(twin).choice.key,twin);
    assert.equal(review(sibling).quote.spend[0].key,sibling);
});

test('same-minute siblings stay distinct across sorting and spending, including an absent original',()=>{
    const a=pelt(0,80,'damaged','a'),b=pelt(0,80,'damaged','b'),c=pelt(0,80,'damaged','c');
    const initial=bindingLabels(rows(a,b,c),[method]);
    const ordered=bindingLabels(rows(c,b,a),[method]);
    const after=bindingLabels(rows(c,b),[method],initial);
    assert.equal(new Set([...initial.values()].map(v=>v.short)).size,4);
    for(const key of [b,c,original]) {
        assert.equal(initial.get(key).short,ordered.get(key).short);
        assert.equal(initial.get(key).short,after.get(key).short);
    }
    assert.equal(review(c,{keys:[a,b,c]}).quote.spend[0].key,c);
});

test('group by material including treatment, never auto-pick, invent a time or guess between methods',()=>{
    const older='{"id":"Rat pelt"}',oiled=pelt(30,80,'damaged','t','oiled');
    const stock=rows(better,twin,sibling,older,oiled),labels=bindingLabels(stock,[method]);
    assert.match(labels.get(oiled).short,/oiled/);
    assert.equal(labels.get(older).short,'Rat pelt');
    const {match,other}=bindingOptions(stock,[method],labels);
    assert.deepEqual(match.map(([key])=>key),[twin,sibling]);
    assert.deepEqual(other.map(([key])=>key),[better,older,oiled]);
    assert.equal(bindingOptions(stock,[method,{...method,method:'thin'}],labels).match.length,0);
    const blank=review('',{keys:[twin]});
    assert.equal(blank.quote.eligible,false);
    assert.match(blank.choice.reason,/Choose a substitute/);
    assert.match(review('',{keys:[]}).choice.reason,/Bring another hide/);
    assert.match(review('',{keys:[],favorites:{[log]:true}}).choice.reason,/favorite/);
});

test('the comparison is to the saved hide, even when last success was different',()=>{
    assert.match(review(twin).choice.note,/Same kit quality/);
    const {choice,quote}=review(better);
    assert.equal(choice.result,'Weak kit · quality 45');
    assert.match(choice.note,/\+5 kit quality/);
    assert.deepEqual(quote.spend,[{key:better,count:1},{key:log,count:1}]);
    const blocked=review(pelt(8,75)).choice;
    assert.match(blocked.reason,/Too little fiber/);
    assert.equal(blocked.result,undefined);
});

test('a locked method spends its original or explains why it cannot, never the selected replacement',()=>{
    const policy={...saved,allowChange:false};
    const {choice,quote}=review(twin,{policy,keys:[original,twin]});
    assert.equal(choice.locked,true);
    assert.equal(choice.key,original);
    assert.equal(choice.key,quote.spend[0].key);
    assert.match(choice.identity,/14:11/);
    assert.match(choice.manual.full,/14:37 .*batch 518012077/);
    assert.match(review(twin,{policy}).choice.reason,/Edit method/);
    assert.match(review(twin,{favorites:{[twin]:true}}).choice.reason,/favorite/);
});

test('an untried success and a tear have the same public stakes until the attempt',()=>{
    const win=review(pelt(41,75,'whole')),tear=review(pelt(42,80,'scraps'));
    assert.equal(win.quote.outcome,'full');
    assert.equal(tear.quote.outcome,'fail');
    for(const field of ['result','cost','note','risk'])assert.equal(win.choice[field],tear.choice[field]);
    assert.equal(tear.choice.risk,true);
    assert.match(tear.choice.note,/No kit, no log spent/);
    assert.equal(tear.quote.spend.length,1);
    assert.equal(tear.quote.receive.length,0);
});

test('the receipt follows the settled lot and distinguishes a torn hide from a kit',()=>{
    const scraps=pelt(59,80,'scraps');
    const labels=bindingLabels(rows(twin,sibling,scraps),[method]);
    const torn=repeatReceipt(review(scraps).quote,labels);
    assert.match(torn.line,/15:10 tore .*No kit. No log spent/);
    assert.match(torn.detail,/batch 518012110/);
    const made=repeatReceipt(review(sibling).quote,labels);
    assert.match(made.line,/15:34 .*1 log .*weak kit · quality 40/);
    assert.match(made.detail,/batch 518012134/);
    assert.doesNotMatch(made.detail,/518012077/);
    assert.equal(repeatReceipt({summary:'Earlier attempt'},labels),null);
});

test('a reinforced fold shows the extra cost and compares like cuts',()=>{
    const facts={[testedKey(original)]:true,'mender.bindingTrim':JSON.stringify({key:pelt(4,70,'scraps')})};
    const {quote,choice}=review(twin,{cut:'brace',facts});
    assert.match(choice.note,/Same kit quality/);
    assert.match(choice.cost,/saved strip/);
    assert.match(repeatReceipt(quote,bindingLabels(rows(twin),[method])).line,/saved strip/);
});

test('practice calls out the new duration on the third and sixth successful kits, never on a tear',()=>{
    const scraps=pelt(59,80,'scraps');
    const labels=bindingLabels(rows(twin,scraps),[method]);
    const receipt=(n,key=twin)=>repeatReceipt(review(key,{facts:{[testedKey(original)]:true,'mender.practice.fold':n}}).quote,labels).line;
    assert.match(receipt(2),/5 min\. Your next successful kit with this fold takes 4 min, down from 5/);
    assert.match(receipt(5),/3 min, down from 4/);
    for(const n of [0,1,3,4,6,8])assert.doesNotMatch(receipt(n),/down from/);
    assert.doesNotMatch(receipt(2,scraps),/down from/);
});
