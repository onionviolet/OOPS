// RWT34–35 consumer. The authored academy exercise applies the former owner's
// hostility and the Cicada's suppression from RI ch138 to an ordinary mortal Gu.
import {beginGuRefinement, stepGuRefinement} from './gu_refinement.js';
import {runWillContest} from './gu_will_contest.js';
import {registerGuRefiner} from './gu_refiner_registry.js';
import {itemKey} from './window_chain.js';

export const RI_MARKED_PACK = 'book.ri.lead.marked_gu';
export const RI_MARKED_SPECIMEN = `${RI_MARKED_PACK}.chipped_light`;
export const RI_MARKED_LOAN = `${RI_MARKED_PACK}.loan`;
export const RI_MARKED_RESULT = `${RI_MARKED_PACK}.result`;

const PLAYER = 'player';
const ELDER = 'book.ri.lead.academy_elder';
const WORLD = 'book.ri.lead.world';
const ESSENCE = 'book.ri.lead.primeval';
const IMPRINT = `${RI_MARKED_PACK}.imprint`;
const IMPRINT_AT = `${RI_MARKED_PACK}.imprinted_at`;
const HOSTILITY = `${RI_MARKED_PACK}.hostility`;
const WARY = `${RI_MARKED_PACK}.wary`;
const GU_KEY = itemKey(RI_MARKED_SPECIMEN);
const LOAN = Object.freeze({type: 'custody', loanId: RI_MARKED_LOAN, key: GU_KEY, count: 1});

export const RI_MARKED_ROUTES = Object.freeze({
    // Authored. A quick attempt pays for the resistance. Screening off a space
    // takes longer and allows the sourced first-life use of the Cicada's aura.
    contest_mark: Object.freeze({parts: 12, minutes: 10, aura: false}),
    quiet_mark: Object.freeze({parts: 1, minutes: 25, aura: true}),
});

const fact = (key, value) => ({type: 'fact', actor: PLAYER, scope: 'actor', key, value});
const note = value => ({type: 'knowledge', actor: PLAYER, key: RI_MARKED_RESULT, stage: 'understood', value});

export function settleMarkedGu(state, effect) {
    const facts = state.actors.player.facts;
    if(effect.operation === 'take_on_loan') {
        return [
            {type: 'item', actor: ELDER, key: GU_KEY, amount: 1},
            {...LOAN, actor: ELDER, from: ELDER, to: PLAYER},
            fact(IMPRINT, ELDER),
            fact(IMPRINT_AT, state.clock),
            // Authored resistance from the former keeper, separate from the
            // living Gu's own resistance and the elder's active imprint.
            fact(HOSTILITY, 7),
        ];
    }
    const loan = state.simulation.custody[RI_MARKED_LOAN];
    if(!loan || loan.owner !== ELDER || loan.holder !== PLAYER || loan.key !== GU_KEY ||
        loan.count !== 1 || facts[IMPRINT] !== ELDER) throw Error('You need the elder’s chipped Little Light Gu in your hand.');
    if(effect.operation === 'give_back_loan') return [{...LOAN, actor: PLAYER, from: PLAYER, to: ELDER, returning: true}];

    const route = RI_MARKED_ROUTES[effect.operation];
    const gu = {
        id: RI_MARKED_SPECIMEN, kind: 'little-light', rank: 1, holder: loan.holder, alive: true,
        imprint: {by: facts[IMPRINT], strength: 1, at: facts[IMPRINT_AT]},
        hostility: {by: 'academy.former_keeper', strength: facts[HOSTILITY]},
        wary: facts[WARY] ?? 0, provenance: {loan: RI_MARKED_LOAN},
    };
    const rank = Object.entries(facts).reduce((rank, [key, value]) =>
        key.startsWith('book.ri.lead.') && key.endsWith('.reserve_grade') && typeof value === 'string'
            ? Math.max(rank, value.startsWith('rank_three') ? 3 : value.startsWith('rank_two') ? 2 : 1)
            : rank, 1);
    // In this selected mortal case the Cicada cows the Gu and bypasses the
    // struggle entirely, as in ch138. It does not change possession on its own.
    const contest = route.aura ? {held: true, parts: route.parts} : runWillContest({
        seed: state.simulation.seed, drawKey: `${gu.id}:${gu.wary}`,
        gu: gu.id, condition: gu, refiner: {rank}, ceiling: route.parts, material: ESSENCE, minutes: route.minutes,
    });
    const id = `${RI_MARKED_PACK}.claim`;
    const recipe = {
        id, revision: 1, kind: gu.kind, rank: gu.rank, precursorKind: gu.kind, claim: 'marked',
        stages: [{id: 'wear_will', inputs: [{material: ESSENCE, amount: contest.parts}], onPrecursorControlFailure: 'wary'}],
    };
    const world = {gu: [gu], stocks: {[PLAYER]: {[ESSENCE]: route.parts}}, attempts: []};
    const result = stepGuRefinement(beginGuRefinement(world, {id, refiner: PLAYER, recipe, precursor: gu.id, at: state.clock}),
        id, {controlFailed: !contest.held});
    const settled = result.gu[0], refund = result.stocks[PLAYER][ESSENCE];
    const effects = refund ? [{type: 'energy', actor: PLAYER, energyId: ESSENCE, operation: 'recover', amount: refund}] : [];
    if(result.attempts[0].status !== 'complete') return [...effects, fact(WARY, settled.wary),
        note(`The Gu snapped its wings shut. Its own will resisted, the elder’s imprint still holds, and the former keeper’s hostility surged through it. You spent ${contest.parts} parts. The same chipped Gu stays in your hand on loan. It will not give you light.`)];
    return [...effects, fact(IMPRINT, settled.imprint.by), fact(IMPRINT_AT, settled.imprint.at), fact(HOSTILITY, 0), fact(WARY, 0),
        {...LOAN, operation: 'release', actor: ELDER, from: PLAYER, to: ELDER},
        note(`${route.aura ? 'The Cicada’s aura quieted the Gu.' : 'The Gu’s resistance gave way.'} Your imprint holds now. The elder releases the loan as agreed. The same chipped Gu is yours and answers when you call for light. You spent ${contest.parts} ${contest.parts === 1 ? 'part' : 'parts'}.`)];
}

registerGuRefiner(WORLD, {
    pack: RI_MARKED_PACK,
    operations: ['take_on_loan', 'give_back_loan', ...Object.keys(RI_MARKED_ROUTES)],
    consequences: settleMarkedGu,
});
