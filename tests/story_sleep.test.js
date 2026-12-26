import test from 'node:test';
import assert from 'node:assert/strict';
import {createContentRegistry,createExpansionState} from '../src/expansion_engine.js';
import {enrollSimulation,controllerWakeTimes} from '../src/simulation.js';
const stage=value=>({fact:'situation.fixture.cart.phase',op:'eq',value});
// A helper whose story is over has nothing left to decide, so it should not be asked again every minute.
for(const [name,action,requires] of [['its plan waits on a story stage',{when:stage('offered')},undefined],['only its command waits on a story stage',{},stage('offered')]])
 test(`a helper sleeps once its story is over: ${name}`,()=>{
  const registry=createContentRegistry({worlds:[{id:'base.frontier'}],simulation:{
   people:[{id:'fixture.worker',revision:1,label:'Local worker',worldId:'base.frontier',location:'Village',inventory:'simulation'}],
   commands:[{id:'fixture.work',revision:1,label:'Work',actorId:'fixture.worker',duration:3,costs:[],effects:[],...(requires?{requires}:{})}],
   controllers:[{id:'fixture.controller',revision:1,label:'Work plan',actorId:'fixture.worker',interval:1,actions:[{commandId:'fixture.work',priority:1,...action}]}]}});
  const {state}=enrollSimulation(createExpansionState(37),registry,{actorId:'player',facts:{location:'Village'},external:{},gameplay:{player:{inventory:{},skills:{},reputation:{}}}});
  state.simulation.constructs={};
  state.simulation.situations={'fixture.cart':{phase:'done'}};
  assert.equal(controllerWakeTimes(state,registry).get('fixture.controller'),Infinity);
  state.simulation.situations['fixture.cart'].phase='offered';
  assert.equal(controllerWakeTimes(state,registry).get('fixture.controller'),1,'and wakes while the offer is open');
 });
