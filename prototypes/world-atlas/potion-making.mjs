import {fileURLToPath} from 'node:url';
import {rowById} from '../../src/lotm_formula_rows.js';
import {benchCommands} from '../../src/book_world_lotm_bench.js';
import {SEER_BREW_BINDING} from '../../src/lotm_seer_brew.js';
import {HP_LEAD_MAKING,hpLeadMakingCommands} from '../../src/hp_lead_making.js';
import {readPinnedPlayReceipt} from './pinned-play-receipt.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const path='docs/representations/evidence/potion-bench-sol-2026-11-20/RECEIPT.md';
const fingerprint='af7c41b7b3931e46a7c05493b11e95c14dac54935d4f9a5a9fa78a3c0f1324b7';
const benchBuild='9fb0584e5a6d61bc5816a935a178d0c622cb06ad5954dbeaf8d128f2e2643b8f';
const receipt=(evidenceRoot,life,action,checks)=>readPinnedPlayReceipt(evidenceRoot,{
    path,fingerprint,life,action,format:'text',
    playedBuild:text=>[benchBuild,...checks].every(check=>text.includes(check))?benchBuild:null,
});

// Editorial joins target individual records in the existing ledgers. A Codex
// row's evidence rung never fills in the native proof for a Making route.
export function potionMaking(evidenceRoot=root) {
    const spectator=rowById('visionary_9');
    const spectatorBound=spectator?.status==='brewable'&&
        benchCommands.some(command=>command.id==='book.lotm.bf_collect_'+spectator.id);
    const spectatorReceipt=spectatorBound&&receipt(evidenceRoot,'Legacy Tingen workroom fixture',
        'Start, reload and bottle one Spectator dose', ['prepared Spectator fixture','refused early bottling','Tingen ingestion']);
    const draughtReceipt=receipt(evidenceRoot,'Fresh Village life at the Hogwarts teaching bench',
        'Prepare and hand in one classroom Draught of Living Death',
        ['Hogwarts, fresh Village life','The teacher accepted it','Hogwarts, Save at seven strokes']);
    const [cure,early]=HP_LEAD_MAKING.rows;
    return {
        lotm: [
            {id:'seer',title:'Seer',ledger:'lotm.potion.fool_9',reader:['lotm.potion.seer','lotm.potion.seer-sequence'],
                place:'Klein’s Tingen story · Old Neil’s instruction',binding:'Declared story-scene binding',
                start:'Reach Old Neil’s measured cup scene in the Klein cast. Watch him measure the main ingredients and let the fog settle.',
                outcome:'Drinking is a separate action. The extra-blood variant can leave more residual risk.',
                basis:Object.values(SEER_BREW_BINDING).join(' · ')},
            ...(spectatorBound?[{id:'spectator',title:'Spectator',ledger:'lotm.potion.visionary_9',
                place:spectator.bench+' · legacy Tingen life',binding:'Bound workroom controls',
                start:'Report in, buy the formula and gather the listed lots before starting at Hale’s bench.',
                inputs:spectator.slots.map(slot=>slot.qty+' lot · '+slot.select.material),
                outcome:`Wait ${spectator.minutes} minutes, return to the same formula and bottle one held dose. The controls refuse early bottling.`,
                basis:'src/lotm_formula_rows.js · src/book_world_lotm_bench.js',
                scope:'A prepared legacy-life fixture proved bottling and reload. Ingestion is outside this receipt.',
                receipt:spectatorReceipt}]:[]),
        ],
        hp: [
            ...(hpLeadMakingCommands.length?[{id:'cure',title:'Cure for Boils',ledger:'hp.potion.cure_for_boils',reader:['hp.potion.boil-cure'],
                place:'Harry’s first-year Potions lesson',binding:'Bound Harry lesson controls',
                start:'Attend the Potions lesson to learn the formula and receive its supplies.',
                inputs:cure.inputs.map(input=>input.qty+' · '+input.label),
                variants:[cure,early].map(row=>({label:row.label,steps:row.procedure.steps.map(step=>step.label+' · '+step.minutes+' min'),
                    result:row.product.label+' · '+row.use.label})),
                outcome:'The point at which the quills go in changes what you can hand in.',
                basis:'src/hp_lead_making.js',
                scope:'The historical composed Harry route recorded both flask outcomes. This guide has no build-pinned Harry lesson receipt.',
                history:'docs/representations/evidence/potion-ui-2026-11-20/harry-proof.json'}]:[]),
            {id:'draught',title:'Draught of Living Death',ledger:'hp.potion.draught_of_living_death',
                place:'Hogwarts teaching bench · Village practice life',binding:'Bound Potioneering controls',
                start:'Open Potioneering, then use the button labelled “Set up the Polyjuice bench” to open the shared classroom bench. Choose the Draught of Living Death.',
                outcome:'Crush the bean to reach lilac. Seven counterclockwise strokes followed by one clockwise stroke reach pale pink. Hand the flask in for assessment.',
                basis:'src/hp_brewing_panel.js',
                scope:'The receipt covers the classroom exercise and persistence. Full Polyjuice brewing and transformation have separate evidence.',
                receipt:draughtReceipt},
        ],
    };
}
