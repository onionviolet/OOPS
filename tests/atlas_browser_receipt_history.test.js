import assert from 'node:assert/strict';
import test from 'node:test';
import {cp,mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadNativePlayEvidence,loadNativePlayHistory,NATIVE_EVIDENCE_CARDS} from '../prototypes/world-atlas/atlas-native-evidence.mjs';

const repo=fileURLToPath(new URL('..',import.meta.url));
const card=NATIVE_EVIDENCE_CARDS.find(row=>row.id==='harry-library');
const folder=dirname(card.receipts[0].path);

test('library comparison keeps the older and newer captures in order under separate historic builds',async()=>{
    const history=await loadNativePlayHistory(repo,card.id);
    assert.deepEqual(history.frames.map(frame=>frame.id),['before','after']);
    assert.notEqual(history.frames[0].build,history.frames[1].build);
    const report=await loadNativePlayEvidence(repo,{cards:[card]});
    const entry=report.entries[0];
    assert.equal(entry.playStatus,'Playable');
    assert.equal(entry.playReceipt.build,history.frames[1].build);
    assert.equal(entry.browserHistory,'/native-play-history/harry-library');
    assert(!JSON.stringify(history).includes('docs/representations/'));
    const png=await loadNativePlayHistory(repo,card.id,'before');
    assert.equal(png.subarray(1,4).toString(),'PNG');
    assert.equal(await loadNativePlayHistory(repo,card.id,'proof.json'),null);
    assert.equal(await loadNativePlayHistory(repo,'unknown','before'),null);
});

test('altered images or absent receipt withhold historical comparison without fabricating current play',async()=>{
    const root=await mkdtemp(join(tmpdir(),'atlas-library-history-'));
    try{
        await mkdir(join(root,dirname(folder)),{recursive:true});
        await cp(join(repo,folder),join(root,folder),{recursive:true});
        await writeFile(join(root,folder,'before-1920.png'),'different capture');
        assert.equal(await loadNativePlayHistory(root,card.id),null);
        assert.equal(await loadNativePlayHistory(root,card.id,'after'),null);
        let report=await loadNativePlayEvidence(root,{cards:[card]});
        assert.equal(report.entries[0].playStatus,'Playable','image failure keeps independent evidence');
        await rm(join(root,card.receipts[0].path));
        assert.equal(await loadNativePlayHistory(root,card.id),null);
        report=await loadNativePlayEvidence(root,{cards:[card]});
        assert.equal(report.entries[0].browserHistory,null);
        assert.equal(report.entries[0].playStatus,'Partial');
    }finally{
        await rm(root,{recursive:true,force:true});
    }
});

test('public cards distinguish matched pairs, exact single captures and receipt-only records',async()=>{
    const {entries}=await loadNativePlayEvidence(repo);
    const groups=Object.groupBy(entries,entry=>entry.visualEvidence);
    assert.deepEqual(groups.pair.map(entry=>entry.id).sort(),['fang-kitchen','harry-library','klein-office']);
    assert.equal(groups.capture.length,9);
    assert.equal(groups.unmapped.length,entries.length-groups.pair.length-groups.capture.length);
    for (const id of ['klein-home','harry-tower']) assert.ok(groups.unmapped.some(row=>row.id===id),id);
    const inn=await loadNativePlayHistory(repo,'wandering-inn-door');
    assert.equal(inn.frames[0].id,'sample-delivered');
    assert.equal(inn.frames[0].build,'17d70a9742f07ed50c0397041fcf40146b067a8f5ee0d3705c01a53df37f7931');
    assert.equal(await loadNativePlayHistory(repo,'wandering-inn-door','stranded'),null);
    for(const entry of groups.unmapped)assert.equal(await loadNativePlayHistory(repo,entry.id),null);
    for(const entry of [...groups.pair,...groups.capture]){
        const manifest=await loadNativePlayHistory(repo,entry.id);
        assert.equal(manifest.kind,entry.visualEvidence);
        assert.equal(manifest.frames.length,entry.visualEvidence==='pair'?2:1);
        for(const frame of manifest.frames){
            const receipt=entry.receipts.find(proof=>proof.id===frame.receiptId);
            assert.equal(receipt.status,'verified');
            assert.equal(frame.date,receipt.evidenceDate);
            assert.equal(frame.scope,receipt.scope);
            if(entry.id!=='harry-library')assert.equal(frame.build,receipt.testedBundleSha256);
        }
        if(entry.id==='fang-kitchen'||entry.id==='klein-office'){
            const [before,after]=manifest.frames;
            assert.equal(before.build===after.build,entry.id==='klein-office');
            assert.notEqual(before.stylesheet,after.stylesheet);
        }
    }
    assert.equal(await loadNativePlayHistory(repo,'tingen-clerk-launch','gu-house'),null);
    assert.equal(await loadNativePlayHistory(repo,'fang-kitchen','piece'),null);
});
