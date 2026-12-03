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
