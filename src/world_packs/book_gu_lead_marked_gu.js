// Authored Gu-room exercise after Fang Yuan's earned assessment. It uses
// ch138's resistance and aura without moving the Plunder Gu encounter earlier.
import {extensionFact} from '../structured_pack_extensions.js';
import {all, eq, heldBodyReady, itemKey, windowKit} from '../window_chain.js';
import {RI_MARKED_PACK as ID, RI_MARKED_SPECIMEN, RI_MARKED_LOAN, RI_MARKED_ROUTES} from '../ri_marked_gu.js';
import {GU_LEAD, riLeadId as id} from './book_gu_lead_life.js';
import {GU_LEAD_REFINEMENT} from './book_gu_lead_refinement.js';
import {GU_LEAD_VITAL} from './book_gu_lead_vital.js';

const baseHash = 'sha256:9efca86558d35ae4ca0bce01755dd50761bf4c3aee82d1cd72d8b72d50f2001c';
const academy = id('academy');
const elder = id('academy_elder');
const world = id('world');
const kit = windowKit({prefix: ID, energyId: id('primeval'), reserveReason: parts => `Bring ${parts} parts of primeval essence.`});
const eligible = all(heldBodyReady({claim: id('academy_roll'), faculty: id('aperture'), place: academy}),
    eq(`completed.${GU_LEAD_VITAL}.show_elder`));
const admitted = eq(extensionFact(ID));
const bond = eq(`actor.${GU_LEAD_VITAL}.vital_bond`, 'spring_autumn_cicada', 'You need the vital bond you recognized at the inn.');
const carried = eq(`item.${itemKey(RI_MARKED_SPECIMEN)}`, 1, 'Keep the chipped Little Light Gu in your hand.');
const loaned = all(carried, eq(`custody.${RI_MARKED_LOAN}.holder`, 'player'),
    eq(`custody.${RI_MARKED_LOAN}.owner`, elder), kit.field('imprint', elder));
const named = {targetId: elder, coLocated: true, participants: ['$target']};
const refine = operation => ({type: 'guRefine', actor: 'player', world, operation});

function action(operation, label, description, visible, {route, once = false, parts = route?.parts, target, needs = [], effects} = {}) {
    const duration = route?.minutes ?? 0;
    const support = all(eligible, admitted, visible, ...needs, ...(route?.aura ? [bond] : []));
    return {
        id: kit.local(operation), revision: 1, label, description, worldId: world, group: 'structured_local',
        actorId: 'player', location: academy, audience: ['$actor'], once, duration, queueRepeatable: false, ...target,
        visibleWhen: all(admitted, visible), requires: parts ? all(support, kit.reserve(parts)) : support,
        ...(duration ? {completionRequires: support, completionCoLocated: true, completionFailure: 'refund',
            cancellation: 'refund', reservationReturns: 1} : {}),
        costs: parts ? [kit.spend(parts)] : [],
        effects: effects ?? [kit.note('result', 'You finished the attempt.'), refine(operation)],
    };
}

export const guLeadMarkedGu = {
    schema: 1, id: ID, revision: 1, base: {id: GU_LEAD, revision: 1, contentHash: baseHash}, dependsOn: [GU_LEAD_VITAL],
    label: 'Try the elder’s marked Little Light Gu',
    description: 'Borrow a chipped Gu after your assessment. The elder will give it to you if you can get it to answer to your own essence.',
    requires: eligible, reason: 'Show the elder your refined Moonlight Gu at the academy first.',
    items: [{id: RI_MARKED_SPECIMEN, label: 'Little Light Gu · chipped wing',
        description: 'A pale Gu with a chip in its left wing. Look at the Gu-room account to see whose imprint it answers to.', value: 0}],
    status: [kit.status('result', 'The chipped Little Light Gu'), kit.status('shelf', 'The back shelf')],
    commands: [
        action('take_on_loan', 'Borrow the chipped Little Light Gu',
            'Take the Gu on loan. It is alive and has a will of its own. The elder’s imprint still holds. The last keeper left an old hostility in it. The elder will release the loan if you can claim it.',
            eligible, {once: true, target: named, effects: [
                kit.note('result', 'You hold the chipped Little Light Gu on loan. It answers to the elder’s imprint. You can feel the Gu’s own will fluttering beneath the old keeper’s hostility.'), refine('take_on_loan'),
            ]}),
        action('contest_mark', 'Refine the marked Gu by hand',
            'Hold the Gu and work through its will, the elder’s imprint, and the old keeper’s hostility. Set aside up to twelve parts of essence. If the Gu breaks your hold, it stays on loan and keeps the elder’s imprint. Stopping before the attempt finishes returns the reserved essence.',
            loaned, {route: RI_MARKED_ROUTES.contest_mark}),
        action('quiet_mark', 'Screen off a corner and quiet the Gu',
            'Take time to hang a screen so the elder does not see what quiets the Gu. Let a trace of the Cicada’s aura reach it, then send one part of essence through it. Stopping before the attempt finishes returns the reserved essence.',
            loaned, {route: RI_MARKED_ROUTES.quiet_mark}),
        action('give_back_loan', 'Give the chipped Little Light Gu back',
            'Return the exact Gu to the elder and close the loan.',
            loaned, {once: true, target: named, effects: [
                kit.note('result', 'The elder takes the Gu with the chipped wing back. It still answers to his imprint.'), refine('give_back_loan'),
            ]}),
        action('light_shelf', 'Light the back shelf with the chipped Gu',
            'Spend one part of essence to light the cramped back shelf and help the elder read the faded tally slips. He will pay two primeval stones for the help.',
            kit.done('take_on_loan'), {once: true, parts: 1, target: named,
                needs: [carried, kit.field('imprint', 'player', 'The chipped Gu answers only to its current imprint. Refine it to make it give you light.')],
                effects: [kit.item(`${GU_LEAD_REFINEMENT}.primeval_stone`, 2),
                kit.note('shelf', 'The chipped wing flares on your command. You hold the light steady until the elder sorts the faded tally slips. He puts two primeval stones in your hand. The Gu settles back in your hand.'),
            ]}),
    ],
};

export async function registerGuLeadMarkedGu(register, base) {
    if(!register.bundledInstantExtension || base.contentHash !== baseHash) return null;
    return register.bundledInstantExtension(guLeadMarkedGu, base);
}
