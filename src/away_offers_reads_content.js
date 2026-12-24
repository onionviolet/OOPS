// Rows for the two shared rules in away_offers_reads.js. A row says who, where,
// what thing or place, and the words. Terms come from the game's own recipe and values.
import {LOTM_FLAT_PLACE} from './lotm_home_world.js';

const village='base.frontier', tingen='book.lotm.tingen';

export const READ_ROWS=[{
    key:'boot', read:'order', idea:'idea-0002', world:village, place:'Village', who:'Harl', region:'Village',
    recipe:['butchering','Piece of wolf rat leather'], thing:'a piece of wolf rat leather', noun:'leather', wait:240, days:2, again:3,
    title:'Harl’s heel',
    text:'Harl has one boot off and her thumb through the heel. “I need a piece of wolf rat leather. I’m not walking the night watch on a wet foot.”',
    done:'Harl stamps twice in the mended boot and says nothing, which from her is a lot.',
    missed:'Harl has packed the boot with straw. It squeaks at every step past you.',
    elsewhere:'Harl has a lumpy new heel on her boot. Someone else cut it, and she walks as if it knows.'
},{
    key:'mill-gap', read:'order', toldBy:'boot', idea:'idea-0002', world:village, place:'Eastern mill', who:'Gray Pennick', region:'Village',
    recipe:['butchering','Processed rat pelt'], thing:'a processed rat pelt', noun:'pelt', wait:0, days:2, again:4,
    title:'The gap under the mill door',
    text:'Gray Pennick is on the floor by the mill door. “Harl says you do what you say. We need a processed rat pelt under here before the damp gets into the flour.”',
    done:'Gray tacks the pelt down and lies with his cheek to the boards, checking for wind.',
    missed:'Red has stuffed a sack under the mill door. Gray keeps kicking it and saying nothing to you.',
    elsewhere:'A strip of old carpet lies under the mill door. Red says it came off a cart, and does not say whose.'
},{
    key:'well-rope', read:'rule', idea:'idea-0022', world:village, place:'Village', who:'Old Hesk', region:'Village',
    wait:720, title:'The well rope', thing:'the well',
    text:'Hesk holds up the end of the well rope, more fray than rope. “Everybody drinks and nobody owns it. What do we chalk on the post?”',
    use:10, wear:.9, jar:1, turnMend:9, sweep:1, pull:1,
    fee:2, turnEvery:4, turnWork:60, thanksAt:40, gift:{item:'Stale bread',count:1},
    thanks:'Half a loaf is waiting on the post with your name chalked next to it.',
    hours:[6,20], why:'“Rope is coin or hours. Say which.”',
    kinds:{
        charge:'Chalk a coin a bucket. The jar buys rope.',
        turns:'Chalk a turn each. Everybody mends, you too.',
        free:'Chalk nothing. Anyone draws, nobody minds it.',
        shut:'Chalk hours and lock the lid from 20:00 to 06:00.'
    }
},{
    key:'stair-lamp', read:'rule', idea:'idea-0022', world:tingen, place:LOTM_FLAT_PLACE, who:'Melissa',
    wait:720, title:'The lamp on the stairs', thing:'the stair lamp',
    text:'Melissa strikes a third match at the lamp on the stairs. “The whole house climbs by it and only we fill it. Can you put something up on the wall?”',
    use:8, wear:.5, jar:1.2, turnMend:9, sweep:1, pull:1,
    fee:2, turnEvery:3, turnWork:30, thanksAt:40, gift:{money:4},
    thanks:'A neighbour has left a few pence on your step, folded in a scrap marked “lamp”.',
    hours:[6,22], why:'“Oil costs money and trimming costs an evening. Somebody pays one.”',
    kinds:{
        charge:'Put up two pence a night from each door for oil.',
        turns:'Put up a trimming rota. Every door takes a turn, yours too.',
        free:'Put up nothing. Whoever notices can fill it.',
        shut:'Put up lamp out at 22:00 until 06:00.'
    }
}];
