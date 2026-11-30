import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {census} from '../prototypes/world-atlas/census-rules.mjs';
import {censusDirectory,censusWorlds} from '../prototypes/world-atlas/census-worlds.mjs';
import books from '../docs/gm/dispatch/batch-reading-2026-10-27/plans/books.json' with {type:'json'};

test('every census world reads a folder the book registry names',()=>{
    for(const [slug,[world]] of Object.entries(censusWorlds))
        assert.ok(books.books.some(book=>book.world===world&&book.dir===censusDirectory(slug)),slug);
});
test('a reader root supplies rulebook rows and a quarantine subfolder stays out',t=>{
    const root=mkdtempSync(join(tmpdir(),'census-discovery-')),prior=process.env.ATLAS_READER_ROOT;
    t.after(()=>{rmSync(root,{recursive:true,force:true});
        if(prior===undefined)delete process.env.ATLAS_READER_ROOT;else process.env.ATLAS_READER_ROOT=prior;});
    const dir=join(root,censusDirectory('shadowrun')),held=join(dir,'quarantine-not-shadowrun-2026-11-28');
    mkdirSync(held,{recursive:true});
    const line=id=>JSON.stringify({id,label:'T',locator:'en b1 pdf3 p2',results:[{what:'Allocate earned stat points.'}]})+'\n';
    writeFileSync(join(dir,'sr5c001_rules.jsonl'),line('fixture.rule.kept'));
    writeFileSync(join(held,'sr5c600_rules.jsonl'),line('fixture.rule.held'));
    process.env.ATLAS_READER_ROOT=root;
    const report=census(join(root,'elsewhere'));
    assert.equal(report.worlds.find(w=>w.world==='shadowrun').raw,1);
    assert.deepEqual(report.matches.map(m=>m.id),['fixture.rule.kept']);
});
