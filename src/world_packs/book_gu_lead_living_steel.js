// Qing Mao, volume two chapter 177.
import {extensionFact} from '../structured_pack_extensions.js';
import {all, eq, gte, heldBodyReady, itemKey, windowKit} from '../window_chain.js';
import {GU_LEAD, riLeadId as id} from './book_gu_lead_life.js';
import {GU_LEAD_REFINEMENT} from './book_gu_lead_refinement.js';
import {GU_LEAD_THUNDER_CROWN} from './book_gu_lead_thunder_crown.js';
import {GU_LEAD_INVESTIGATOR} from './book_gu_lead_investigator.js';

export const GU_LEAD_LIVING_STEEL = id('living_steel');
const baseHash = 'sha256:9efca86558d35ae4ca0bce01755dd50761bf4c3aee82d1cd72d8b72d50f2001c';
const predecessorHash = 'sha256:70c33ad04c24b4f51757f1aa53158be917726134e43332d3dba4ef5f728e180e';
const world = id('world');
const academy = id('academy');
const kit = windowKit({prefix: GU_LEAD_LIVING_STEEL, energyId: id('primeval')});
const {local, done, field, set, event, note, status, stock, item} = kit;
const stone = `${GU_LEAD_REFINEMENT}.primeval_stone`;
const centipede = `${GU_LEAD_THUNDER_CROWN}.chainsaw_golden_centipede`;
const steel = local('living_steel_gu');
// Authored compression, not canon: chapter 177 does not say how Fang Yuan came to hold the Gu (OQ8).
// The default is an off-screen clan-store purchase at the start of the window, at a catalogue price.
// The 1,200 figure is an authored dial: a Rank One listing opens at 500 stones in the relic market.
const steelPrice = 1200;
const admitted = eq(extensionFact(GU_LEAD_LIVING_STEEL));
const bargained = all(eq(extensionFact(GU_LEAD_INVESTIGATOR)),
    eq(`completed.${GU_LEAD_INVESTIGATOR}.bargain_again_with_mo_chen`));
const ready = heldBodyReady({claim: id('academy_roll'), faculty: id('aperture'), place: academy});
const act = kit.chain({worldId: world, location: academy, admitted, ready,
    defaultReason: 'Finish the previous step and stay in the village.'});

export const guLeadLivingSteel = kit.window({
    base: {id: GU_LEAD, revision: 1, contentHash: baseHash},
    label: 'Fang Yuan mends the centipede and counts his time',
    description: 'A purchased Living Steel Gu, a centipede made whole, a Cicada that will not stay small and a plan to leave.',
    requires: all(ready, bargained, stock(centipede), gte(`item.${itemKey(stone)}`, steelPrice + 100)),
    reason: 'Keep your centipede and enough stones for a Rank Two Gu.',
    items: [{id: steel, label: 'Living Steel Gu', value: 0,
        description: 'Rank Two. A fist-sized black briquette full of holes. Fed essence it floats, turns and pours out steel smoke that closes the wounds of a Gu worm. It shrinks to a pearl and is gone when it is done. Bought from the clan store off the page: the text does not say where you got it.'}],
    status: [status('store', 'The clan store'), status('centipede', 'The centipede'), status('cicada', 'The Spring Autumn Cicada'),
        status('leaving', 'Leaving the village')],
    commands: [
        act('buy_a_living_steel_gu_from_the_clan_store', 'Buy a Living Steel Gu from the clan store', 30, bargained,
            'Authored compression, not canon: the chapter opens with the Gu already in your hand. You paid the store its catalogue price of 1,200 stones for one.',
            [item(steel, 1), set('store', 'bought_off_screen_authored_compression_not_canon'),
                note('store', 'Your centipede needs a healing Gu of its own kind. You spend twelve hundred stones on a Living Steel Gu from the clan store. The chapter does not say where it came from. The game fills the gap with this purchase.')],
            {needs: [stock(centipede)], costs: [item(stone, -steelPrice)],
                atStart: [gte(`item.${itemKey(stone)}`, steelPrice, 'Carry 1,200 primeval stones first.')]}),
        act('feed_the_living_steel_gu_to_the_centipede', 'Let the Living Steel Gu mend the centipede', 60, done('buy_a_living_steel_gu_from_the_clan_store'),
            'Pour your essence into it. Black steel smoke covers the centipede’s wounds for an hour, and its razors grow back as you watch. Spend one part.',
            [item(steel, -1), set('centipede', 'razors_regrown_five_or_six_light_scars_remain'),
                note('centipede', 'The Gu shrinks from a fist to a pearl and is gone. The centipede’s razors shine again and five or six scars are left. They will fade in weeks. Without the Gu it would have taken half a year.')],
            {needs: [stock(steel), stock(centipede), field('store', 'bought_off_screen_authored_compression_not_canon')], parts: 1}),
        act('feel_the_cicada_crowd_the_aperture', 'Feel the Spring Autumn Cicada crowd the aperture', 10, done('feed_the_living_steel_gu_to_the_centipede'),
            'Cold sweat starts and your hand goes to your stomach. The sea is still and every other Gu is pressed to one side. The Cicada has both wings back and is healing faster each day.',
            [set('cicada', 'rank_six_recovering_faster_and_outgrowing_a_rank_three_aperture'),
                note('cicada', 'A Rank Six Gu in a Rank Three aperture. It will not stay small. Raising your cultivation to Rank Six takes far longer than you have. Taking it out would show every Gu Master in the village what you carry and leave it unable to defend itself. If this goes on you may die before the investigators work it out.')],
            {needs: [field('centipede', 'razors_regrown_five_or_six_light_scars_remain')]}),
        act('settle_on_the_forty_thousand_and_the_lotus', 'Settle on the stones, the lotus and the road', 15, done('feel_the_cicada_crowd_the_aperture'),
            'The investigators can only be delayed. The Cicada will not wait. Take Mo Chen’s forty thousand stones and the Heavenly Essence Treasure Lotus and go.',
            [set('leaving', 'plan_forty_thousand_stones_then_the_lotus_then_go'),
                event('tie_ruo_nan', 'followed_the_wine_to_the_inn_and_suspects_a_liquor_worm_long_before_the_gambling_rocks'),
                event('fang_zheng', 'learned_the_drunk_years_were_a_cover_and_feels_he_was_played'),
                note('leaving', 'Every hour costs you lifespan. You cannot deal with Tie Xue Leng and his daughter now. You will take Mo Chen’s forty thousand stones, take the lotus and leave, and settle the investigators later.')],
            {needs: [field('cicada', 'rank_six_recovering_faster_and_outgrowing_a_rank_three_aperture')]})
    ]
});

export async function registerGuLeadLivingSteel(register, base) {
    if (!register.extension || base.contentHash !== baseHash ||
        !base.extensions?.some(e => e.id === GU_LEAD_INVESTIGATOR && e.revision === 1 && e.contentHash === predecessorHash)) return null;
    return register.extension(guLeadLivingSteel, base);
}
