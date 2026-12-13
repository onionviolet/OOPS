import test from 'node:test';
import assert from 'node:assert/strict';
import {repeatedLines,echoGuide} from '../scripts/lead_run/reading_echoes.mjs';

test('match a short message across scripts and punctuation without preserving private text',()=>{
 const a={id:'a',text:'c1p1 【記得回來！】\nc1p2 “Have you seen my keys?”'};
 const b={id:'b',text:'c3p4 「記得回來？」\nc3p7 "Have you seen my keys!"'};
 assert.deepEqual(repeatedLines([b,a,a]),[
  {from:'a',to:'b',first:'c1p1',second:'c3p4',gap:2},
  {from:'a',to:'b',first:'c1p2',second:'c3p7',gap:2},
 ]);
 assert.throws(()=>repeatedLines([a,{...b,text:'c1p1 Different'}]),/Conflicting/);
});
test('omit frequent, unquoted, same-chapter, same-window and very short matches',()=>{
 assert.deepEqual(repeatedLines([{id:'a',text:'c1p1 【記得回來！】\nc1p2 「別走」\nc1p3 “Is this the way?”\nc2p1 “Is this the way?”\nc2p2 Stay at home today.'},
  {id:'b',text:'c2p3 【記得回來】\nc3p1 【記得回來】\nc3p2 「別走」\nc3p3 Stay at home today.\nc3p4 「還是走吧」'},
  {id:'c',text:'c3p5 「還是走吧」'}]),[]);
});
test('the second reader gets a question and two valid points, no answer key',()=>{
 const points=new Map([['a',{chapter:3}],['b',{chapter:8}]]);
 const ask=echoGuide({first:'a',second:'b',answer:'SECRET'},points);
 assert.doesNotMatch(ask,/SECRET/);
 assert.match(ask,/another viewpoint/);
 assert.match(ask,/coincidence/);
 assert.throws(()=>echoGuide({first:'a',second:'c'},points));
 assert.throws(()=>echoGuide({first:'a',second:'a'},points));
});

test('chapter checks flag a rival paragraph without relocating the original or confusing neighboring evidence',async()=>{
    const {chapterCheck}=await import('../scripts/lead_run/reading_drift.mjs');
    const {passages}=await import('../scripts/lead_run/reading_layers.mjs');
    const window=passages([{prefix:'ac001',text:'=== Chapter 1\np1: A distant orchard.\np2: The counter was empty.\np3: Ticking.\n=== Chapter 2\np2: Della received thirty copper buttons.'}]);
    const check=chapterCheck(window),note={id:'a',first:'c1p2',second:'',evidence:'Della received thirty copper buttons.'};
    assert.deepEqual(check(note),[{id:'a',cited:'c1p2',candidate:'c2p2',hits:5}]);
    assert.equal(note.first,'c1p2');
    assert.deepEqual(check({...note,second:'c2p2'}),[]);
    assert.deepEqual(check({...note,evidence:'Thirty buttons.'}),[]);
    assert.throws(()=>check({...note,first:'c3p2'}));
    const adjacent=passages([{prefix:'ac001',text:'=== Chapter 1\np1: Della received thirty copper buttons.\np2: The counter was empty.\n=== Chapter 2\np2: Della received thirty copper buttons.'}]);
    assert.deepEqual(chapterCheck(adjacent)(note),[]);
});
