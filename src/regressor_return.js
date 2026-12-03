import {check} from './basics.js';
import {applySituationEffect} from './causal_situations.js';
import {scopedRestart} from './harm_restart_scope.js';

export const REGRESSOR_PACK='book.rt.regression';
export const regressorId=name=>`${REGRESSOR_PACK}.${name}`;
export const REGRESSOR_WORLD=regressorId('world');
export const REGRESSOR_SITUATION=regressorId('second_return');
export const REGRESSOR_CLOSE=regressorId('close_eyes');
export const REGRESSOR_RETURN_ACTION='regressor:second-return';
export const regressorSeat=save=>save.content_packs?.structured?.packId===REGRESSOR_PACK&&
    save.expansion?.actors?.player?.worldId===REGRESSOR_WORLD;

export function restoreRegressorCheckpoint(source,anchor){
    const live=source.expansion;
    const record=source.content_packs.structured;
    const checkpoint=anchor?.expansion;
    const before=anchor?.content_packs?.structured;
    const learned=live.simulation?.knowledge.player?.[regressorId('method')];
    const hasWork=live.pending.length||live.simulation?.jobs.some(job=>job.participants.includes('player'))||live.simulation?.sessions.player;
    check(live.simulation?.people.player?.life==='alive'&&!hasWork&&source['current location']===regressorId('sickroom')&&
        live.simulation.situations?.[REGRESSOR_SITUATION]?.phase==='illness'&&
        learned?.basis?.kind==='instruction'&&learned.basis.attributedTo===regressorId('young_hoon')&&learned.stage==='understood',
    'Seo can return only at the end of this remembered illness.');
    check(anchor&&regressorSeat(anchor)&&record.instanceId===before.instanceId&&record.contentHash===before.contentHash&&
        anchor['current location']===regressorId('forest')&&checkpoint.simulation.situations?.[REGRESSOR_SITUATION]?.phase==='opening'&&
        !checkpoint.simulation.knowledge.player?.[regressorId('method')]&&checkpoint.clock<learned.at,
    'The original forest checkpoint is missing or belongs to another life.');

    const next=scopedRestart(source,anchor,REGRESSOR_WORLD);
    const state=next.expansion,sim=state.simulation;
    const originSequence=++state.sequence;
    const instanceId=`${REGRESSOR_PACK}.run.${before.seed}.${originSequence}`;
    const lifeId=instanceId+'.life',bodyInstanceId=instanceId+'.body';
    next.content_packs.structured={...before,originSequence,instanceId,lifeId,bodyInstanceId,initializedAt:state.clock};
    state.worlds[REGRESSOR_WORLD].facts[regressorId('instance')]=instanceId;
    sim.claims[regressorId('origin')].cause=instanceId;
    sim.people.player.lifeId=lifeId;
    sim.people.player.body.instanceId=bodyInstanceId;
    const cause=`regression:${originSequence}`;
    applySituationEffect(state,{operation:'advance',situationId:REGRESSOR_SITUATION,expected:['opening'],phase:'returned'},null,cause);
    const memory=sim.knowledge.player;
    // Keep the teacher and lesson receipt. Only the mode of access changes.
    memory[regressorId('method')]={...learned,basis:{...learned.basis,kind:'recollection'}};
    memory[regressorId('return_note')]={stage:'understood',at:state.clock,cause,
        value:'The first morning has come around again. I remember Young-hoon’s lesson. The old staff and reserve are gone, and this body has never worked through the form.',
        basis:{kind:'observation',attributedTo:'player',situationId:REGRESSOR_SITUATION}};
    next.total_deaths=(source.total_deaths||0)+1;
    return next;
}
