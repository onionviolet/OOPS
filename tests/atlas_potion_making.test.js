import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {potionMaking} from '../prototypes/world-atlas/potion-making.mjs';
import {pageRows,readLedger} from '../prototypes/world-atlas/codex.mjs';

test('Making targets exact existing potion ledger rows and preserves lesson outcomes', () => {
    const making=potionMaking();
    for (const [world,rows] of Object.entries(making)) {
        const ledger=world+'_potions';
        const records=readLedger(ledger).rows;
        for (const row of rows) {
            const results=pageRows(ledger,records,{q:row.ledger});
            assert(results.rows.some(entry=>entry.id===row.ledger),row.ledger);
        }
    }
    const cure=making.hp.find(row=>row.id==='cure');
    assert.match(cure.variants[0].steps[1],/off the fire · 5 min/);
    assert.match(cure.variants[1].steps[1],/over the fire · 10 min/);
    assert.match(cure.variants[1].result,/green sludge/);
    assert(making.lotm.find(row=>row.id==='spectator').receipt);
    assert(making.hp.find(row=>row.id==='draught').receipt);
    assert.equal(making.lotm.find(row=>row.id==='seer').receipt,undefined);
});

test('missing or changed historical evidence leaves the native guide but no verified receipt', async () => {
    const root=await mkdtemp(join(tmpdir(),'atlas-potion-receipt-'));
    try {
        for (const scenario of ['missing','changed']) {
            const {lotm,hp}=potionMaking(root);
            assert.equal(lotm.length+hp.length,4,scenario);
            assert(!lotm.some(row=>row.receipt) && !hp.some(row=>row.receipt),scenario);
            if (scenario==='missing') {
                const file=join(root,potionMaking().hp[1].receipt.id);
                await mkdir(dirname(file),{recursive:true});
                await writeFile(file,'Altered classroom receipt');
            }
        }
    } finally {await rm(root,{recursive:true,force:true});}
});
