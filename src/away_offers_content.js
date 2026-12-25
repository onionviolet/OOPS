import {LOTM_FLAT_PLACE} from './lotm_home_world.js';
import {COPYING_HAND,meritRes} from './book_world_lotm_merit.js';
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

const well = {
    key:'well-count', tally:'rats', idea:'idea-0001', world:'base.frontier', place:'Village',
    wait:1440, bankWait:30, // One live day, or half the short bank button.
    title:'The count at the well',
    text:'Harl’s patrol found a nest of wolf rats dead under the field wall. She had the lot carted to the well. “You live nearest. I need a name on the claim.”',
    talk:'A man at the well says town pays half again as much.',
    fee:{
        id:'cart', amount:cart, reason:'the cart', label:'Pay the Pennicks for the cart now. Clear what the claim would owe them.',
        owed:'Red and Gray Pennick lent the cart.', receipt:'Gray takes the cart money. Red makes him count it twice.'
    },
    shop:{
        label:'Buy from Dunstan before dusk (18:00). Get one healing balm.', item:'Healing balm',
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
            item:{item:'Rat pelt',species:'Wolf rat',quality,completeness:'whole',count:pelts}, regard:{who:'harl',amount:regard},
            label:({fee})=>`Skin them with Harl. Costs ${formatDuration(work)}. No coin.${fee ? ' Then you owe the Pennicks for the cart.' : ''}`,
            after:`Gain ${xp} Butchering XP, ${pelts} whole rat pelts at ${quality}% and +${regard} regard from Harl.`,
            receipt:'Harl holds a hide up to the light. “See? No holes.”'
        }
    ]
};

// A shift is two ordinary hides at the buyer's rate, or seven half-hour files at
// one merit apiece. Whole units give the teacher 3/20 or 1/7. No player XP.
const village = 'base.frontier', tingen = 'book.lotm.tingen';
const bread = {item:'Stale bread', count:2};
export const AWAY_OFFERS = [well, {
    key:'rats', habit:true, world:village,
    kills:['Starving wolf rat','Wolf rat','Elite wolf rat','Elite wolf rat guardian','Wall rat'],
    skill:'Pest killer', pupil:'Gray Pennick', who:'Red Pennick', work:180,
    title:'The mill broom', stopped:'A hole in the sack',
    ask:'Gray Pennick stands at the cave mouth with a mill broom, holding it like a spear. “Which hole do I watch?”',
    miss:'Red Pennick brings a flour sack with a hole you could put a thumb through. There are droppings in the loft again.',
    late:'Red taps the flour off the broom. “You said you’d see to the rats.”',
    again:'Red has sewn up the sack. The hole is on the other side now.',
    act:'hunted wolf rats', task:'Kill a wolf rat', unit:'wolf rats', single:'wolf rat',
    lesson:'Gray turns the broom round. The handle fits down the hole.', booked:'Red chalks the date on the mill door.',
    shift:'Gray hunts rats for the mill', teach:'Show Gray where to wait.', job:'Gray caught two rats and sold the pelts', share:3, gross:2*hide,
    // One of a shift's two. A careful novice's fresh hide, at what the buyer pays for any other.
    hold:{item:'Rat pelt', job:'Gray caught two rats', price:hide, goal:{askId:'mender.patch',item:'Rat pelt',quantity:1,grade:null}, made:{species:'Wolf rat',quality:70,completeness:'whole'}},
    name:'Give Red a hunting day.', bonus:2, most:10, payment:'Red pays', arrange:15,
    close:'Leave the broom at the mill.', gift:bread, kept:'Red gives you the two stale loaves saved for you.'
}, {
    key:'sales', habit:true, world:village, vendor:'villageTrader', who:'Dunstan',
    asks:{place:'Village'},
    title:'The end of the counter', stopped:'Two loaves',
    ask:'Dunstan moves the scales along a little. There is room for your elbows now. “When shall I expect you?”',
    miss:'Dunstan has two loaves going hard on the shelf that he says are yours.',
    late:['There’s a stack of hides on Dunstan’s counter, and they aren’t yours. “The runner came by. I’d have taken yours first.”',
        'Dunstan turns the strip of paper round for you to read. He has drawn a line through your day.',
        'Dunstan leaves the scales where they are. “Give me a day you mean.”'],
    again:'Dunstan cuts a slice off your loaf. It takes both hands.',
    act:'sold to Dunstan', task:'Sell something to Dunstan', unit:'sales',
    booked:'Dunstan pencils the day on a strip of brown paper.',
    name:'Ask him to keep a day for you.', arrange:10,
    // On the day-17 test life twenty adds 160 to 180 wen to a day's sales of about 340, and a selling trip to the Slums can beat it.
    // A hundred doubled that life's income, so keeping the day was always best.
    favor:{after:3, units:20,
        soon:'Dunstan buys as if his shelf were empty: the price won’t drop for your first 20 things, that day and every kept day after.',
        now:'That day he buys as if his shelf were empty: the price won’t drop for your first 20 things.',
        mark:'full price for 20 things', lost:'His price drops as you sell again.'},
    close:'Tell him not to wait for you.', gift:bread, kept:'You take the two stale loaves Dunstan put by.'
}, {
    key:'copy', habit:true, world:tingen,
    commands:['merit_case_file_copy','merit_cited_file_copy','merit_case_file_copy_home','merit_cited_file_copy_home','copy_file.submit'].map(id=>'book.lotm.'+id),
    skill:'Copying hand', power:COPYING_HAND, resource:meritRes.earned, currency:'merit',
    pupil:'Bredt', who:'Warden Hale', work:60,
    title:'The margin', stopped:'The bottom tray',
    ask:'Bredt has copied the case number three times. It still runs into the margin. “Where do you start?”',
    miss:'Warden Hale lifts the bottom tray. The oldest file has left a brown rectangle on the desk.',
    late:'Hale opens the duty book at your name. The ink beside it is quite dry.',
    again:'Hale brings the files this time. The bottom tray comes with them.',
    act:'copied case files', task:'Finish a case copy', unit:'case copies',
    lesson:'Bredt fits the whole number in. There’s room for the year.', booked:'Hale blots the entry.',
    shift:'Bredt copies seven files', teach:'Rule a page for Bredt and check the first file.', job:'Bredt copied seven files', share:1, gross:7,
    name:'Put your name in Hale’s duty book.', bonus:1, most:3, payment:'Hale adds a bonus of', arrange:10,
    close:'Hand back the pen.', gift:{amount:1}, kept:'Hale signs the slip for your neatness bonus.'
}, {
    key:'supper', habit:true, world:tingen, who:'Melissa', cast:true, home:LOTM_FLAT_PLACE,
    // Only completed evenings at home with a sibling. No inference from
    // relocation, a meal title, or being at the flat at the right hour.
    commands:['c.dinner','k.dinner','m.dinner','n.evening','v.dinner','v.evening','x.dinner','aa.evening','au.family','az.return-for-dinner'].map(id=>'book.lotm.kj3'+id),
    asks:{place:LOTM_FLAT_PLACE,from:7,until:23},
    title:'Three places', stopped:'The third plate',
    ask:'Melissa sets the clock beside your plate. “Which evening shall we keep? I can have this in pieces the rest of the week.”',
    miss:'Melissa still sets out three plates. Yours went back in the cupboard clean again last night.',
    late:'Melissa comes to find you with your fork in her coat pocket. “I wrote the day down.”',
    again:'Melissa has the third plate under her arm, wrapped in newspaper. “Do we still need this one?”',
    act:'spent time with your family', task:'Spend the evening with your family', unit:'family visits',
    booked:'Melissa circles the date twice.',
    name:'Mark an evening on her calendar.', bonus:2, most:10, payment:'Benson puts in', purpose:' for your fare', arrange:10,
    meet:{work:60,from:18,until:23,label:'Sit down with the family.',where:'Be at the flat between 18:00 and 23:00.'},
    close:'Tell her to eat without you.', gift:{amount:6}, kept:'Melissa gives you the fare she saved for your ride home.'
}];

// Dunstan's first agreement counted what you bought and paid coins. Nobody is offered it any more.
// Someone who already agreed keeps those terms until they miss a day or call it off.
export const PAST_OFFERS = Object.freeze([{
    key:'shop', habit:true, past:true, world:village, vendor:'villageTrader', who:'Dunstan',
    title:'The end of the counter', stopped:'Two loaves',
    ask:'Dunstan moves the scales along a little. There is room for your elbows now. “When shall I expect you?”',
    miss:'Dunstan has two loaves going hard on the shelf that he says are yours.',
    late:'Dunstan turns a loaf over. Your name is still on the slip underneath.',
    again:'Dunstan cuts a slice off your loaf. It takes both hands.',
    act:'bought from Dunstan', task:'Buy something from Dunstan', unit:'purchases',
    booked:'Dunstan pencils the day on a strip of brown paper.',
    name:'Ask him to keep a shopping day.', bonus:2, most:6, payment:'Dunstan gives you back', arrange:10,
    close:'Tell him to sell the next batch.', gift:bread, kept:'You take the two stale loaves Dunstan put by.'
}]);
