import test from 'node:test';
import assert from 'node:assert/strict';
import {MOL_PRACTICE_COPIES,rememberMolPracticeReports} from '../src/mol_late_practice.js';

test('a returned copy stays the reporter until the next cycle removes that actor',()=>{
    const [library,workshop]=MOL_PRACTICE_COPIES;
    const report={value:library.finding,stage:'understood',at:8,cause:'simulation:12',
        basis:{kind:'instruction',attributedTo:library.actor,situationId:'book.mol.visitor_branch'}};
    const state={motherOfLearning:{latePractice:true},simulation:{
        people:{[library.actor]:{life:'alive'}},
        knowledge:{player:{[library.report]:report},[workshop.actor]:{[workshop.findingId]:{value:workshop.finding}}}
    }};
    rememberMolPracticeReports(state);
    assert.equal(report.basis.attributedTo,library.actor);
    delete state.simulation.people[library.actor];
    rememberMolPracticeReports(state);
    assert.equal(report.basis.attributedTo,'player');
    assert.equal(report.basis.kind,'recollection');
    assert.equal(report.cause,'simulation:12');
    assert.match(report.value,/library copy reporting/);
    assert.equal(state.simulation.knowledge.player[workshop.report],undefined);
    const once=structuredClone(report);
    rememberMolPracticeReports(state);
    assert.deepEqual(report,once);
});
