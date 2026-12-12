import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneChoices} from '../prototypes/world-atlas/scene-choices.mjs';

test('archived choices stay separate from manual and later readings, including on search', () => {
    const make = (key, taken) => ({shards:[key], detail:{options:[{text:'Take a carriage', locator:'Ch 6', taken}]}});
    const scenes = [make('s7v', false), make('w1s10', true), make('b4s42', null),
        make('lotm1c001', false), make('lotm2c001', false), {shards:['b4s43']}];
    assert.deepEqual(sceneChoices(scenes,{archive:true,query:' CARRIAGE '}),scenes.slice(0,3));
    assert.deepEqual(sceneChoices(scenes,{archive:true,untaken:true}),[scenes[0]]);
    assert.equal(sceneChoices(scenes,{query:'ch 6',untaken:true}).length,3);
    assert.deepEqual(sceneChoices(scenes,{query:'unrecorded'}),[]);
});
