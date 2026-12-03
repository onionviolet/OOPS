// Held English EPUB, book 1 chapter 2. One of Shane's first paid Minor Wishes.
import {all,eq,gte,itemKey,windowKit} from '../window_chain.js';

export const WISH_STEAK='book.wus.steak';
const {local:id,note,status,done,vital}=windowKit({prefix:WISH_STEAK});
const worldId=id('world'),location=id('park'),benny=id('benny');
const wish=id('minor_wish'),mastery=id('benny_gamecraft'),quota=id('remaining_wishes');
const meal=id('steak_dinner'),mealKey=itemKey(meal);
const ready=all(eq('actor.life','alive'),eq('native.ready'),eq('native.alive'),
    eq('body.ownerId','player'),eq('body.controllerId','player'),eq('body.mobile'),
    eq('target.life','alive'));
const power=(actor,powerId)=>({type:'power',operation:'learn',actor,powerId});
const canWish=all(eq(`power.${wish}.owned`),gte(`resource.${quota}`,1));

function action(name,label,description,visibleWhen,effects,...needs) {
    return {id:id(name),revision:1,label,description,worldId,location,actorId:'player',targetId:benny,coLocated:true,
        group:'structured_local',audience:['$actor'],once:true,duration:0,visibleWhen,
        requires:all(ready,visibleWhen,...needs),costs:[],effects};
}

export const wishSteak={
    schema:2,id:WISH_STEAK,revision:1,title:'Wish Upon the Stars · Shane Wyndham',
    description:'Try an early Minor Wish with Benny in the park.',
    compatibility:{legacy:'preserve-dormant',origin:'mandatory'},capabilities:['native-stock'],
    world:{id:worldId,label:'Wish Upon the Stars'},
    locations:[{id:location,label:'Benny’s spot in the park',underRoof:false,
        description:'Benny is waiting by his usual tree. The two of you can talk in private.'}],
    items:[{id:meal,label:'Benny’s steak dinner',description:'The steak and sides from his first Minor Wish.',value:0}],
    starts:[{id:id('start'),locationId:location,description:'You are Shane Wyndham. You have just discovered Minor Wish, and Benny has volunteered to try it.',
        body:{id:id('body'),ownerId:'player',controllerId:'player',form:'human',lifeStage:'adult',hands:2,mobile:true},
        effects:[power('player',wish),power(benny,mastery),{type:'resource',actor:'player',key:quota,amount:3},
            note('benny','Benny volunteered for your first test. He knows that you can grant wishes.'),
            note('terms','You can grant three Minor Wishes today. They need to be within your reach and fairly paid.')]}],
    sources:[],
    simulation:{
        people:[{id:benny,revision:1,label:'Benny',worldId,location,inventory:'simulation',provision:false}],
        powers:[{id:wish,revision:1,label:'Minor Wish',model:'practice',capacity:1},
            {id:mastery,revision:1,label:'Benny’s Doom Sovereign experience',model:'practice',capacity:1}],
        commands:[
            action('consider_ability','Hear Benny’s first wish','Benny wants to know whether you can give him an ability.',canWish,
                [note('terms','Benny’s first wish asks for an ability beyond your reach. You told him. He offers to try something smaller.')]),
            action('discuss_dinner','Agree on a steak dinner and its payment','Benny asks for a steak dinner you can grant. Ask what he is willing to trade.',
                done('consider_ability'),[note('terms','Benny agrees to give you his Doom Sovereign experience for a steak dinner. Neither has changed hands.')],canWish),
            action('grant_dinner','Grant the dinner for Benny’s game experience',
                'Benny gives up the experience he agreed to trade. One Minor Wish serves dinner and leaves you winded.',
                done('discuss_dinner'),[
                    {type:'power',operation:'transfer',actor:'player',target:benny,powerId:mastery,copyMastery:true},
                    {type:'resource',actor:'player',key:quota,amount:-1},
                    {type:'item',actor:benny,key:mealKey,amount:1},vital('stamina',-16),
                    note('terms','You remember games that Benny played. Benny received his steak dinner, and two Minor Wishes remain.'),
                    {...note('dinner','My dinner arrived. I can no longer call up the game experience I traded.'),actor:benny}
                ],canWish,gte('vital.stamina',16,'Catch your breath before granting the wish.')),
            action('taste_dinner','Let Benny try his dinner','Benny has the meal. Let him take the first bite.',
                done('grant_dinner'),[{type:'item',actor:benny,key:mealKey,amount:-1},
                    note('meal','Benny ate the steak and wants to know if he can pay in credits next time.')],
                gte(`target.item.${mealKey}`,1))
        ]
    },
    presentation:{people:{[benny]:{introductionKnowledgeKey:id('benny')}},
        status:[status('terms','Wish and payment'),status('meal','Dinner')]}
};
