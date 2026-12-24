import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {get_hit_chance, dodgeRating, feltInFights} from '../src/combat_math.js';
import {fighterReadout} from '../src/combat_readout.js';
import {supplyMatches} from '../src/traveler_supplies.js';
import {encounterCaption} from '../src/opponent_board.js';

// What combat rolls against (src/models/combat.js): agility and intuition, the crowd, and skills that name the enemy.
const rolled=(foe,hero,foes=1)=>get_hit_chance(foe.attack_points,hero.agility*Math.sqrt(hero.intuition)*foes**(-1/3));

test('the hit chance shown for an enemy equals the share of blows that land',()=>{
    const hero={agility:9,intuition:9,attack_points:30,evasion_points:dodgeRating({agility:9,intuition:9}),attack_power:5,attack_speed:1,attack_count:1,health:50,max_health:60,defense:0};
    const foe={agility:8,intuition:1,attack_points:12,evasion_points:8,attack_power:5,attack_speed:1,attack_count:1,health:20,max_health:20,defense:0};
    const fighter=(stats,tags)=>({name:'x',tags,is_alive:true,getFullStats:()=>stats,getEquipment:()=>({}),hasShield:()=>false,getBlockStrength:()=>0});
    const combat={attackers:[fighter(hero,{main_character:true})],defenders:[fighter(foe,{beast:true})]};
    const r=fighterReadout(combat,{fighter_index:0,is_attacker:false},{skills:{},tagSkills:{},hitChance:get_hit_chance});
    assert.equal(r.hitPct,Math.round(100*rolled(foe,hero)));
});

test('no bonus list, skill or stance promises a dodge the fight never rolls',async()=>{
    assert.equal(feltInFights('evasion_points'),false);
    assert.equal(feltInFights('attack_points'),true);
    const skills=await readFile(new URL('../src/data/skills.js',import.meta.url),'utf8');
    assert.doesNotMatch(skills,/Multiplies EP by/);
    assert.doesNotMatch(skills,/attack speed, EP and AP/);
    const display=await readFile(new URL('../src/display.js',import.meta.url),'utf8');
    assert.doesNotMatch(display,/square root of intuition and Evasion skill/);
});

test('a graded pelt from before harvest records still counts for the mender, and a worked one does not',()=>{
    const goal={askId:'mender.patch',item:'Rat pelt',quantity:1,grade:null};
    for(const key of [{id:'Rat pelt'},{id:'Rat pelt',quality:70},{id:'Rat pelt',quality:70,completeness:'damaged'}])
        assert.equal(supplyMatches(goal,JSON.stringify(key)),true,JSON.stringify(key));
    for(const key of [{id:'Processed rat pelt'},{id:'Rat pelt',quality:70,treatment:'salted'},{id:'Rat pelt',quality:70,componentLineage:{}},{id:'Rat pelt',quality:70,lineage:null}])
        assert.equal(supplyMatches(goal,JSON.stringify(key)),false,JSON.stringify(key));
});

test('the fight header counts the same way as Next step',()=>{
    const board={opponents:[{defeated:false}],encounter:{cleared:'5 of 15 cleared',clears:'Clears: [0]'}};
    assert.equal(encounterCaption(board),'1 opponent · inspect · 5 of 15 cleared · Clears: [0]');
});

test('the Defensive stance says it needs a shield before anyone picks it',async()=>{
    const source=await readFile(new URL('../src/combat_stances.js',import.meta.url),'utf8');
    const row=source.slice(source.indexOf('stances["defensive"]'),source.indexOf('stances["wide"]'));
    assert.match(row,/description: "[^"]*Without a shield/);
});
