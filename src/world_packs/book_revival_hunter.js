// SSS-Class Revival Hunter, licensed English chapters 3, 4, 16 and 17.
// These two named deaths change a local scene. The rest of the Tower is outside the seat.
import {all,eq,windowKit} from '../window_chain.js';

export const REVIVAL_HUNTER='book.sss.revival';
const {local:id,note,status,event:setWorld}=windowKit({prefix:REVIVAL_HUNTER});
const worldId=id('world'),studio=id('studio'),alley=id('alley'),hotel=id('hotel'),mansion=id('mansion');
const fireEmperor=id('yoo_soo_ha'),maiden=id('hellfire_maiden');
const envy=id('copy_on_death'),clockwork=id('returners_clockwork'),fire=id('careful_of_fire');
const phase=name=>eq(`world.${id('scene')}`,name);
const owns=name=>eq(`power.${name}.owned`);
const ready=all(eq('actor.life','alive'),eq('native.ready'),eq('native.alive'),
    eq('body.ownerId','player'),eq('body.controllerId','player'),eq('body.mobile'));
const move=location=>({type:'relocate',actor:'player',location});
const power=(actor,powerId)=>({type:'power',operation:'learn',actor,powerId});
const copyPower=(target,powerId)=>({type:'power',operation:'copy',actor:'player',target,powerId});
const death=reason=>({type:'life',actor:'player',status:'dead',lethal:true,reason});
const returnAlive=reason=>({type:'life',actor:'player',status:'alive',resurrection:true,reason});

function action(name,label,location,scene,description,effects,options={}) {
    const {needs=[],targetId,powerId}=options;
    const visibleWhen=phase(scene);
    return {id:id(name),revision:1,label,description,worldId,location,actorId:'player',
        group:'structured_local',audience:['$actor'],once:true,duration:0,visibleWhen,
        requires:all(ready,visibleWhen,...needs),costs:[],effects,
        ...(targetId&&{targetId,coLocated:true}),...(powerId&&{powerId})};
}

export const revivalHunter={
    schema:2,id:REVIVAL_HUNTER,revision:1,title:'SSS-Class Revival Hunter · Kim Gong-Ja',
    description:'A low-ranked hunter meets the Fire Emperor. What comes back with him after the encounter?',
    compatibility:{legacy:'preserve-dormant',origin:'mandatory'},capabilities:['jobs'],
    world:{id:worldId,label:'The Tower'},
    locations:[
        {id:studio,label:'Gong-Ja’s studio',underRoof:true,
            description:'Newspaper clippings on the walls. An old television is tuned to Tower news.'},
        {id:alley,label:'Ascending City alley',underRoof:false,
            description:'There are voices from around the corner. Someone has been cornered.'},
        {id:hotel,label:'Gong-Ja’s hotel room',underRoof:true,
            description:'A room near the route to the tenth floor.'},
        {id:mansion,label:'Infernal Mansion',underRoof:true,
            description:'The tenth-floor trial. Fire spreads as the dolls begin their game.'}
    ],
    starts:[{id:id('start'),locationId:studio,
        description:'You are Kim Gong-Ja, a Class F hunter. You hold a new ability that only answers after an enemy kills you.',
        body:{id:id('body'),ownerId:'player',controllerId:'player',form:'human',lifeStage:'adult',hands:2,mobile:true},
        effects:[power('player',envy),power(fireEmperor,clockwork),power(maiden,fire),
            setWorld('scene','before_first'),setWorld('minutes_before_death',1440),setWorld('comment_posted',false),
            note('class','Class F. You have one ability that can copy a killer’s skill.'),
            note('day','The television carries a live interview with the Fire Emperor.')]}],
    sources:[],
    simulation:{
        people:[{id:fireEmperor,revision:1,label:'Yoo Soo-Ha',worldId,location:alley,inventory:'simulation',provision:false},
            {id:maiden,revision:1,label:'Hellfire Maiden',worldId,location:mansion,inventory:'simulation',provision:false}],
        powers:[
            {id:envy,revision:1,label:'I Want To Be Like You',model:'practice',capacity:1},
            {id:clockwork,revision:1,label:'Returner’s Clockwork',model:'practice',capacity:1},
            {id:fire,revision:1,label:'Always Be Careful of Fire',model:'practice',capacity:1}
        ],
        events:[{id:id('penalty_ends'),revision:1,label:'Memory ends',mode:'ambient',interval:2,maxOccurrences:1,
            requires:phase('penalty'),
            effects:[returnAlive('Class E penalty ended before the return to the hotel.'),move(hotel),
                setWorld('scene','returned_to_hotel'),setWorld('minutes_before_death',1440),
                note('penalty','You wake in the hotel. The memory is over, but you remember what happened in the mansion long before your visit.'),
                note('day','The hotel room is as it was the day before the trial. Your second copied skill is still with you.')]}],
        commands:[
            action('post_comment','Comment on the interview',studio,'before_first','Leave a comment about the Fire Emperor before you go out.',
                [setWorld('comment_posted',true),note('day','You left a comment beneath the live interview.')]),
            action('go_out','Go out into the city',studio,'before_first','Leave the studio. This takes you to the next evening in the city.',
                [move(alley),setWorld('scene','alley'),setWorld('minutes_before_death',0)],
                {needs:[eq(`world.${id('comment_posted')}`,true,'Leave your comment on the interview first.')]}),
            action('witness','Follow the voices in the alley',alley,'alley','Go closer and see who is there.',
                [death('Yoo Soo-Ha killed Gong-Ja at the alley.'),
                    copyPower(fireEmperor,clockwork),
                    returnAlive('The newly copied Returner’s Clockwork returned Gong-Ja after the same death.'),
                    move(studio),setWorld('scene','returned_to_studio'),setWorld('minutes_before_death',1440),
                    setWorld('comment_posted',false),
                    note('emperor','Yoo Soo-Ha saw you in the alley. You remember what he did next.'),
                    note('day','The same interview is live again. The comment you left is gone.'),
                    note('copy','You caught the gold card when Yoo Soo-Ha killed you. His Returner’s Clockwork brought you back twenty-four hours.'),
                    note('penalty','You returned as Class F. There was no penalty.')],
                {needs:[owns(envy)],targetId:fireEmperor}),
            action('next_trial','Continue to the tenth-floor trial',studio,'returned_to_studio',
                'Advance to a later chapter, after Gong-Ja has reached Class E.',
                [move(hotel),setWorld('scene','before_trial'),setWorld('minutes_before_death',1440),
                    note('class','You have reached Class E. Returner’s Clockwork and the copying skill are still yours.'),
                    note('penalty','Returner’s Clockwork warned of a penalty for higher classes.')],
                {needs:[owns(clockwork)]}),
            action('enter_trial','Enter the Infernal Mansion',hotel,'before_trial','Go to the tenth floor as Gong-Ja did the next day.',
                [move(mansion),setWorld('scene','unprotected_trial'),setWorld('minutes_before_death',0)]),
            action('approach_doll','Search among the dolls',mansion,'unprotected_trial',
                'Go closer while your protection lasts. You have yet to find the doll behind the fire.',
                [death('The Hellfire Maiden’s fire overtook Gong-Ja.'),
                    copyPower(maiden,fire),
                    {type:'life',actor:'player',status:'incapacitated',resurrection:true,
                        reason:'Returner’s Clockwork holds Gong-Ja in the killer’s memory, unable to act.'},
                    setWorld('scene','penalty'),
                    note('copy','You passed over the gold card and chose the Hellfire Maiden’s protection from fire.'),
                    note('penalty','The return has begun. Before you wake, you have to witness part of the killer’s past.'),
                    {type:'event',actor:maiden,target:'player',eventId:id('penalty_ends'),delay:2}],
                {needs:[owns(envy),owns(clockwork)],targetId:maiden}),
            action('return_trial','Return to the mansion with its fire protection',hotel,'returned_to_hotel',
                'Use the skill you brought back. The heat will no longer force you to leave the dolls.',
                [move(mansion),setWorld('scene','protected_trial'),setWorld('minutes_before_death',0),
                    note('protection','You can stay with the dolls and look for a way to help them. The fire no longer drives you away.')],
                {needs:[owns(fire)],powerId:fire})
        ]
    },
    presentation:{
        people:{[fireEmperor]:{introductionKnowledgeKey:id('emperor')},[maiden]:{introductionKnowledgeKey:id('maiden')}},
        status:[status('class','Hunter class'),status('day','What you see'),status('copy','Copied skill'),
            status('penalty','Return penalty'),status('protection','The next visit')]
    }
};
