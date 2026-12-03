// pirateaba, The Wandering Inn 3.33. This is one authored evening, with a finite door budget.
import {all,eq,gte,itemKey,windowKit} from '../window_chain.js';

export const WANDERING_INN_DOOR='book.twi.door';
const {local:id,note}=windowKit({prefix:WANDERING_INN_DOOR});
const worldId=id('world'),inn=id('inn'),shop=id('stitchworks');
const octavia=id('octavia'),moore=id('moore'),lyonette=id('lyonette');
const sample=id('potion_sample'),potion=itemKey(sample),reserveKey=id('door_charge'),link=id('pooled_link');
const ready=all(eq('actor.life','alive'),eq('native.ready'),eq('native.alive'),
    eq('body.ownerId','player'),eq('body.controllerId','player'),eq('body.mobile'));
const charge=n=>({type:'world',worldId,key:reserveKey,value:n});
const charged=n=>eq(`world.${reserveKey}`,n);
const move=location=>({type:'relocate',actor:'player',location});
const hand=(from,to)=>({type:'transfer',from,to,key:potion,count:1});
const firsthand=name=>eq(`knowledge.${id(name)}.seen`);
const keepsInn=all(eq(`claim.${id('host')}.held`),eq(`claim.${id('host')}.owner`,'player'));

function action(name,label,location,description,effects,{visibleWhen,needs=[],targetId,coLocated=false,duration=0}={}) {
    const requires=all(ready,...needs);
    return {id:id(name),revision:1,label,description,worldId,location,actorId:'player',group:'structured_local',
        audience:['$actor'],duration,once:true,requires,costs:[],effects,
        ...(visibleWhen&&{visibleWhen}),...(targetId&&{targetId,coLocated}),
        ...(duration?{completionRequires:requires,completionCoLocated:true,cancellation:'refund',completionFailure:'refund',reservationReturns:1}:{})};
}

// The chapter gives no unit count. Three quick crossings and one pooled refill are local game amounts.
// The potion errand is an authored branch grounded in Octavia's demonstration at this gathering.
const crossing=(name,label,from,to,before,message,...conditions)=>{
    const requires=all(charged(before),...conditions);
    return action(name,label,from,'The doorway is clear. One crossing uses some of its remaining mana.',
        [charge(before-1),move(to),note('last_passage',message)],{visibleWhen:requires,needs:[requires]});
};
const person=(pid,label,location,resources)=>({id:pid,revision:1,label,worldId,location,inventory:'simulation',provision:false,
    ...(resources&&{resources})});
const closed=charged(0);
const canLink=[closed,firsthand('blank_wall'),eq('target.life','alive'),eq('target.location',inn),
    gte(`target.resource.${link}`,1,'Wait until the mages can make another opening.')];

export const wanderingInnDoor={
    schema:2,id:WANDERING_INN_DOOR,revision:1,title:'The Wandering Inn · Erin Solstice',
    description:'It is supper time outside Liscor. A door in your inn opens onto Octavia’s shop in Celum.',
    compatibility:{legacy:'preserve-dormant',origin:'mandatory'},capabilities:['jobs','native-stock'],
    world:{id:worldId,label:'The Wandering Inn'},
    locations:[
        {id:inn,label:'The Wandering Inn outside Liscor',underRoof:true,description:'Lyonette is getting the kitchen ready. Moore and the other mages are near the door.'},
        {id:shop,label:'Stitchworks in Celum',underRoof:true,description:'Octavia works among shelves of potions. The doorway faces her workbench.'}
    ],
    items:[{id:sample,label:'Octavia’s sample potion',description:'A sealed sample for the mages at the inn.',value:0}],
    sources:[],
    starts:[{id:id('start'),locationId:inn,description:'You are Erin Solstice, the innkeeper. Try the door before dinner. Octavia is on the other side.',
        body:{id:id('body'),ownerId:'player',controllerId:'player',form:'human',lifeStage:'adult',hands:2,mobile:true},
        effects:[{type:'claim',operation:'acquire',key:id('host')},charge(3),
            {type:'world',worldId,key:id('reopened'),value:false},
            {type:'item',actor:octavia,key:potion,amount:1},
            note('door','The door links the inn and Octavia’s shop. Pisces warned you that the crossings use its mana.'),
            note('lyonette','Lyonette is seeing to supper at the inn.'),note('moore','Moore and the other mages are by the inn’s door.')]}],
    simulation:{
        people:[person(octavia,'Octavia',shop),person(moore,'Moore',inn,{[link]:1}),person(lyonette,'Lyonette',inn)],
        commands:[
            crossing('out_first','Step into Octavia’s shop',inn,shop,3,'You reach Octavia’s shop in Celum. Octavia is at her bench.'),
            crossing('return_early','Go back to the inn while the door still works',shop,inn,2,'You step back into the inn. The door remains open.',eq(`world.${id('reopened')}`,false)),
            crossing('out_last','Make one more trip to Celum',inn,shop,1,'You get through to Celum. The doorway goes dark behind you.'),
            action('check_door','Try the door from Celum',shop,'See whether opening it again will get you home.',
                [note('blank_wall','It opens onto bare wall. Octavia can see you, but the people at the inn cannot reach you through it.')],
                {visibleWhen:closed,needs:[closed]}),
            action('wait_for_link','Wait for the mages to reopen the door',shop,
                'Stay by the frame in Celum. The mages and their staff are on the inn side.',
                [{type:'resource',actor:moore,key:link,amount:-1},charge(2),
                    {type:'world',worldId,key:id('reopened'),value:true},
                    note('reopened','The inn comes into view again. Moore is holding his staff to the frame.')],
                {visibleWhen:all(closed,firsthand('blank_wall')),needs:canLink,targetId:moore,duration:2}),
            crossing('return_after_link','Go home through the reopened door',shop,inn,2,'You return to Liscor through the opening the mages restored.',firsthand('reopened')),
            action('take_sample','Accept Octavia’s potion sample',shop,
                'Take the sealed bottle from Octavia’s counter for the mages at the inn.',
                [hand(octavia,'player'),note('octavia','Octavia gave you a sealed sample for the mages.')],
                {targetId:octavia,coLocated:true,needs:[gte(`target.item.${potion}`,1,'Octavia has already given you her sample.')]}),
            action('deliver_sample','Give Lyonette the bottle for the mages',inn,
                'Hand it to Lyonette while she sees to supper. She can set it out at the mages’ table.',
                [hand('player',lyonette),note('delivery','Lyonette takes the sealed sample for the mages.')],
                {visibleWhen:firsthand('octavia'),targetId:lyonette,coLocated:true,
                    needs:[keepsInn,gte(`item.${potion}`,1,'Carry Octavia’s sample into the inn first.')]})
        ]
    },
    presentation:{
        people:{
            [octavia]:{introductionKnowledgeKey:id('octavia')},
            [moore]:{introductionKnowledgeKey:id('moore')},
            [lyonette]:{introductionKnowledgeKey:id('lyonette')}
        },
        status:[
            ['door','Door'],['last_passage','Last crossing'],['blank_wall','What you saw in Celum'],
            ['reopened','Help from Liscor'],['delivery','Supper service']
        ].map(([key,label])=>({id:id(key+'_status'),label,knowledgeKey:id(key)}))
    }
};
