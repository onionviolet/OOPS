import test from 'node:test';
import assert from 'node:assert/strict';
import {loadNative, STANCE_LOCATION_STUBS} from './helpers/native_loader.mjs';

// Native catalog/actor/component, with only browser presentation disconnected.
async function nativeModels() {
    const native = await loadNative(`
        export {character} from './src/data/character.js';
        export {format_skill_rewards} from './src/models/skill.js';
        export {skills} from './src/data/skills.js';
        export {config} from './src/config.js';
        export {fill_availability_methods} from './src/component_management.js';`, {stubs: STANCE_LOCATION_STUBS, prefix: 'micro-p1-'});
    native.fill_availability_methods();
    return {native};
}

test('native capped grants preserve ordering, uncapped restoration and parent catch-up', async () => {
    const {native: {character, skills, config}} = await nativeModels();
    const grant = (id, xp, options = {}) => character.addXPToSkill({skill: skills[id], xp_to_add: xp,
        use_bonus: false, cap_gained_xp: true, add_to_parent: false, ...options});
    const xp = id => character.getSkillXPObject({skill_id: id});
    const limit = skills.Combat.base_xp_cost * config.skill_xp_gains_cap;
    grant('Combat', 1000);
    assert.equal(xp('Combat').total_xp, limit, 'finite capped native grant');
    // Frontier overflow is banked (GTL6): a later below-cap gain releases as much again.
    grant('Combat', limit / 2);
    assert.equal(xp('Combat').total_xp, limit * 2, 'below-cap grant survives and draws an equal banked amount');
    grant('Combat', limit);
    assert.equal(xp('Combat').total_xp, limit * 3, 'exact boundary survives with no draw past the cap');

    const lvl = character.getLevelableComponent();
    lvl.xp_bonuses.total_multiplier.all_skill = 3;
    grant('Combat', limit / 2, {use_bonus: true});
    assert.equal(xp('Combat').total_xp, limit * 4, 'bonus applied before cap');
    lvl.xp_bonuses.total_multiplier.all_skill = 1;

    grant('Swords', 1000, {add_to_parent: true});
    const childLimit = skills.Swords.base_xp_cost * config.skill_xp_gains_cap;
    assert.equal(xp('Swords').total_xp, childLimit);
    assert.equal(xp('Weapon mastery').total_xp, childLimit,
        'parent receives accepted grant without a second cap or multiplier');
    grant('Weapon mastery', 1000, {cap_gained_xp: false});
    const parentBefore = xp('Weapon mastery').total_xp;
    grant('Swords', 1000, {add_to_parent: true, use_bonus: true});
    assert.equal(xp('Swords').total_xp, childLimit * 2, 'parent catch-up multiplier precedes cap');
    assert.equal(xp('Weapon mastery').total_xp, parentBefore, 'ahead parent gets no extra XP');

    grant('Sleeping', 10000, {cap_gained_xp: false});
    const saved = structuredClone(xp('Sleeping'));
    const milestones = structuredClone(lvl.stats.flat.skill_milestones);
    grant('Sleeping', 1, {cap_gained_xp: false});
    assert.deepEqual(lvl.stats.flat.skill_milestones, milestones, 'old milestone stats are not granted twice');
    delete lvl.skill_progress.Sleeping;
    grant('Sleeping', saved.total_xp, {cap_gained_xp: false});
    assert.deepEqual(structuredClone(xp('Sleeping')), saved, 'load reconstructs earned XP exactly without cap');

    grant('Smelting', 10000, {cap_gained_xp: false});
    assert.equal(xp('Smelting').total_xp, 10000, 'bulk crafting grant retains its caller policy');

    grant('Sleeping', 1e8, {cap_gained_xp: false});
    assert.equal(xp('Sleeping').xp_to_next_lvl, Infinity);
    const maxXP = xp('Sleeping').total_xp;
    grant('Sleeping', 1000);
    assert.equal(xp('Sleeping').total_xp, maxXP + 1000, 'max-level sentinel keeps existing semantics');
});

test('a milestone counts undiscovered skills without naming them or showing question marks',async()=>{
    const {native:{skills,format_skill_rewards}}=await nativeModels();
    const skill=skills['Spatial awareness'];
    const {message,gains}=skill.add_xp({xp_to_add:skill.base_xp_cost});
    assert.deepEqual(gains.xp_multipliers,{Evasion:1.1,'Shield blocking':1.1});
    for(const text of [message,format_skill_rewards(skill.milestones[1])]){
        assert.doesNotMatch(text,/\?{2}|Evasion|Shield blocking/);
        assert.match(text,/1\.1 XP for 2 undiscovered skills/);
    }
    skills.Evasion.add_xp({xp_to_add:skills.Evasion.base_xp_cost});
    const mixed=format_skill_rewards(skill.milestones[1]);
    assert.match(mixed,/Evasion/);
    assert.match(mixed,/1\.1 XP for an undiscovered skill/);
});
