// A beginner's worst piece rounds down to 8. The work ledger used to refuse it, which emptied the
// material list for linen clothes and broke the craft.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkLedger, modifyWorkLedgerQuality} from '../src/work_ledger_system.js';
import {config} from '../src/config.js';

const context = {actorId: 'player', locationId: 'Village', category: 'crafting', subcategory: 'equipment', qualityCap: 100};
test('the lowest quality a recipe can give passes through the work ledger', () => {
    for (const step of [config.item_crafting_quality_precision, config.equipment_crafting_quality_precision]) {
        const lowest = Math.floor(10 / step) * step;
        assert.equal(modifyWorkLedgerQuality(createWorkLedger(), lowest, context).value, lowest);
    }
    for (const bad of [0, -4, NaN, 260]) assert.throws(() => modifyWorkLedgerQuality(createWorkLedger(), bad, context));
});
