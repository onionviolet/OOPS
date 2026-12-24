import {gradedKey} from './harvest.js';
import {moneyText} from './reveal_chain.js';
import {formatDuration} from './number_format.js';

// Proposed terms in wen and played minutes. Format prices when the life reads them.
const cart = 25; // Two watch shifts for a cart and two millers' trouble.
const heap = 85; // Leaves 60 in hand: four turns in the fields, a little over half a new hand's day (15 per two hours).
// Bigger sums made a day's fieldwork pointless. A rich life picks for what lasts, not for the coin.
const rate = 7; // Under twice a tail's base value of 4, because the count also proves the field is clear.
const hide = 10; // Rat pelt's ordinary value even after local shops have bought too many.
const visits = 3; // A short circuit of nearby villages with a day here on each circuit.
const claims = 4; // A patrol needs several days to find another small nest.
const work = 180; // A morning to sort, skin and stretch the usable hides together.
const xp = 40; // The first Butchering level costs 40 XP.
const pelts = 12; // A dozen salvageable coats even on the poorest count.
const quality = 60; // Whole but cooling, below the fresh novice grade of 70%.
const regard = 2; // From a stranger to someone Harl trusts, halfway to a friend's lesson.

export const AWAY_OFFERS = [{
    key:'well-count', idea:'idea-0001', world:'base.frontier', place:'Village',
    wait:30, // Half of even the short bank button leaves time in hand.
    title:'The count at the well',
    text:'Harl’s patrol found a nest of wolf rats dead under the field wall. She had the lot carted to the well. “You live nearest. I need a name on the claim.”',
    talk:'A man at the well says town pays half again as much.',
    fee:{
        id:'cart', amount:cart, reason:'the cart', label:'Pay the Pennicks now.',
        owed:'Red and Gray Pennick lent the cart.', receipt:'Gray takes the cart money. Red makes him count it twice.'
    },
    shop:{
        label:'Buy Dunstan’s healing balm before dusk (18:00).', item:'Healing balm',
        receipt:'Dunstan wraps the jar in straw.', closed:'Dunstan packed up his balm at dusk.',
        price:120, // Its normal value: out of reach of a new purse (about 100) until the heap is sold.
        until:18*60 // The Village calendar changes from Day to Dusk at 18:00.
    },
    options:[
        {
            id:'sell', gain:heap, deduct:true,
            expires:120, // Two hours to finish loading before the buyer takes the road.
            left:'The hide buyer has left.',
            label:({until})=>`Sell the heap to the hide buyer before ${until}.`,
            after:()=>`She’ll buy rat pelts for ${moneyText(hide)} each every ${visits} days.`,
            receipt:'The buyer ties the last sack. “I’ll know you next time.”',
            trade:{
                every:visits, item:'Rat pelt', rate:hide, label:'Sell a rat pelt to the buyer',
                empty:()=>`The buyer is here. She pays ${moneyText(hide)} per rat pelt. You have none.`,
                absent:`The buyer comes back every ${visits} days.`
            }
        },
        {
            id:'sign', deduct:true,
            label:()=>`Sign Hesk’s book. ${moneyText(rate)} per sound tail. Spoiled tails don’t count. Collect from him tomorrow at noon. You get first pick of later claims.`,
            receipt:'Hesk writes your name at the head of the page.',
            claim:{
                rate, min:12, max:20, // Spoilage puts eight of nine counts above the cash offer, by up to twice.
                noon:12*60, // The elder counts in daylight and pays after the morning round.
                waiting:when=>`Hesk is still counting. ${moneyText(rate)} per sound tail. Collect ${when} at noon.`,
                collect:'Collect from Hesk.', units:'sound tails',
                every:claims, repeat:()=>`Hesk offers you a small claim first. Sign for ${moneyText(rate)} per sound tail tomorrow at noon.`,
                smallMin:3, smallMax:5 // These claims pay 21 to 35: a turn or two in the fields.
            }
        },
        {
            id:'skin', work, xp:{skill:'Butchering',amount:xp},
            item:{key:gradedKey('Rat pelt',quality,'whole'),count:pelts}, regard:{who:'harl',amount:regard},
            label:({fee})=>`Skin them with Harl. Costs ${formatDuration(work)}. No coin.${fee ? ' You still owe for the cart.' : ''}`,
            after:`Gain ${xp} Butchering XP, ${pelts} whole rat pelts at ${quality}% and +${regard} regard from Harl.`,
            receipt:'Harl holds a hide up to the light. “See? No holes.”'
        }
    ]
}];
