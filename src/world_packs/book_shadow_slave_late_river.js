// The held Volume 11 scenes are scoped in the late Great River receipt.
const PACK='book.ss.late_river';
const id=name=>`${PACK}.${name}`;
const world=id('world');
const nephis=id('nephis');
const vile=id('vile');
const mordret=id('mordret');
const situationId=id('return');
const eq=(fact,value,reason)=>({fact,op:'eq',value,...(reason?{reason}:{})});
const all=(...rules)=>({all:rules});
const phase=(value,reason)=>eq(`situation.${situationId}.phase`,value,reason);
const has=name=>eq(`knowledge.${id(name)}.understood`,true);
const own=all(eq('actor.life','alive'),eq('native.alive',true),eq('native.ready',true),
    eq('body.ownerId','player'),eq('body.controllerId','player'));
const move=(name,actor='player')=>({type:'relocate',actor,location:id(name)});
const advance=(from,to)=>({type:'situation',situationId,operation:'advance',expected:[from],phase:to});
const know=(name,value,{actor='player',kind='observation',attributedTo=actor}={})=>({type:'knowledge',actor,
    key:id(name),stage:'understood',value,basis:{kind,attributedTo,situationId}});
const place=(name,label,description,underRoof=false)=>({id:id(name),label,description,underRoof});
const body=actor=>({id:actor+'.body',ownerId:actor,controllerId:actor,form:'human',lifeStage:'adult',hands:2,mobile:true});
const person=(actor,label,location)=>({id:actor,revision:1,label,worldId:world,location:id(location),
    inventory:'simulation',provision:false,body:body(actor),vitals:{health:60,max_health:60,stamina:40,max_stamina:40}});
const bodyVile=(key,value)=>({type:'body',actor:vile,key,value});
const party=operation=>({type:'party',actor:'player',target:vile,operation});
const command=(name,label,at,description,extra={})=>({id:id(name),revision:1,label,worldId:world,
    group:'structured_local',actorId:'player',audience:['$actor'],location:at==null?null:id(at),
    requires:own,once:true,description,costs:[],effects:[],...extra});
const talk=(name,label,at,partner,description,terms,effects)=>command(name,label,at,description,
    {targetId:partner,coLocated:true,requires:all(own,terms),effects});
const travel=(name,label,at,to,description,minutes,partner,terms,effects)=>{
    const requires=all(own,terms);
    return command(name,label,at,description,{targetId:partner,coLocated:true,requires,duration:minutes,
        completionRequires:requires,completionCoLocated:true,completionFailure:'refund',reservationReturns:1,cancellation:'refund',
        effects:[move(to),move(to,partner),...effects]});
};
const activeVile=all(eq('target.life','alive'),eq('target.body.stored',false,'Vile is absent from the active party.'),
    eq(`claim.${id('vile_custody')}.owner`,'player'));

export const shadowSlaveLateRiver={
    schema:2,id:PACK,revision:1,title:'Shadow Slave · Returning through the Estuary',
    description:'An authored late episode as Sunny. Follow Ananke’s thread through the broken-time maze and find a route home.',
    compatibility:{legacy:'preserve-dormant',origin:'mandatory'},capabilities:['jobs'],
    world:{id:world,label:'Shadow Slave · Later Tomb of Ariel episode'},
    locations:[
        place('maze','Broken-time maze · Sunny’s thread','Ananke’s silver thread runs through the dark between moments.'),
        place('other_thread','Broken-time maze · Nephis’s thread','A different thread brought Nephis through moments of her own.'),
        place('verge','Verge · After the Defilement','A shared fragment in the maze, before the suns disappear from the water.'),
        place('shore','Estuary lake · Shore','The lake at the heart of the Tomb. A way back has yet to arrive.'),
        place('deck','Night Garden · Estuary boarding','The ship lies at the Estuary. Crossing its deck brings you aboard.'),
        place('outside','Present Dream Realm · Glass Hell','The Night Garden has taken the travelers out of the Tomb.'),
    ],
    starts:[{id:id('start'),locationId:id('maze'),body:{...body('player'),id:id('sunny_body')},
        description:'An authored late-volume seat as Sunny. The Spell has already answered again. You and Vile follow a silver thread through the broken-time maze.',
        effects:[{type:'situation',situationId,operation:'begin'},
            {type:'claim',key:id('vile_custody'),operation:'acquire'},party('join'),
            know('vile_intro','Vile, your seventh Shadow, joined you at Ananke’s thread.'),
            know('spell_return','The Spell has greeted me by my True Name again. I still have to find a way out of the maze.')] }],
    simulation:{
        people:[person(nephis,'Nephis','other_thread'),person(mordret,'Mordret','shore'),{
            ...person(vile,'Vile','maze'),body:{...body(vile),form:'shadow',stored:false},
        }],
        situations:[{id:situationId,revision:1,label:'The return from the Tomb',
            context:{worldId:world,instanceId:id('tomb'),continuityId:id('late_volume_11'),eraId:id('post_fate_recovery'),regionId:id('estuary')},
            initialPhase:'separated',phases:['separated','verge','dismissed','reunited','shore','aboard','outside'],
            participants:['player',nephis,vile,mordret],privateTruth:{separateRecollection:true}}],
        events:[{id:id('nephis_recall'),revision:1,label:'Nephis remembers in the maze',actorId:nephis,
            worldId:world,automatic:true,interval:1,mode:'ambient',chance:1,public:false,maxOccurrences:1,
            requires:all(eq('location',id('other_thread')),phase('separated')),
            effects:[know('remembered', 'I remember waiting for word of Sunny on the Forgotten Shore, and the years we knew each other before he vanished.',
                {actor:nephis,kind:'recollection'}),move('verge',nephis)]}],
        commands:[
            talk('listen','Listen to Vile along the thread',null,vile,
                'Vile has picked up some of your vocabulary. See what he does with it.',activeVile,
                [know('vile_voice','Vile keeps trying out the latest curse, especially when I want him to be quiet.'),
                    know('vile_words','The word makes Sunny stop and listen.',{actor:vile})]),
            travel('follow','Follow the silver thread to Verge','maze','verge',
                'Cross this portion of the maze with Vile. Ananke’s thread leads to a fragment of the city.',4,vile,
                all(phase('separated'),activeVile),[advance('separated','verge'),
                    know('at_verge','The thread led to Verge after the Defilement. We are still inside the maze.')]),
            talk('dismiss','Dismiss Vile before the reunion','verge',vile,
                'Recall the Shadow traveling at your side before walking over to Nephis.',all(phase('verge'),activeVile),
                [bodyVile('stored',true),party('leave'),advance('verge','dismissed'),
                    know('vile_dismissed','I dismissed Vile at Verge before walking over to Nephis.')]),
            talk('reunion','Speak with Nephis at the water','verge',nephis,
                'Ask what she remembers here in Verge.',all(phase('dismissed','Dismiss Vile before approaching Nephis.'),
                    eq(`target.knowledge.${id('remembered')}.understood`,true)),
                [advance('dismissed','reunited'),know('nephis_intro','Ananke’s thread led Nephis to the same part of Verge.'),
                    know('recognition','Nephis remembers when I left her at the Dark City and at Verge. She knows me here, before either of us returns.',
                        {attributedTo:nephis}),
                    know('reunion_witness','I met Sunny in Verge and told him I remembered the times he left me.',{actor:nephis})]),
            travel('estuary','Follow both threads to the Estuary','verge','shore',
                'Leave this fragment of Verge with Nephis. The two of you are still inside the Tomb.',5,nephis,
                phase('reunited'),[move('shore',vile),advance('reunited','shore'),know('shore','We reached the heart of the Estuary. We have not yet left the Tomb.')]),
            talk('invitation','Hear Mordret’s offer of passage','shore',mordret,
                'Ask how the Night Garden found you, and whether you can board.',phase('shore'),
                [know('mordret_intro','Mordret arrived at the Estuary with the Night Garden.'),
                    know('invitation','Mordret says the Night Garden followed a connection to Sunny. He offers us passage out of the Tomb.',{attributedTo:mordret})]),
            travel('board','Board the Night Garden with Nephis','shore','deck',
                'Accept Mordret’s offer and board together. The ship is still at the Estuary.',2,nephis,
                all(phase('shore'),has('invitation')),[move('deck',mordret),move('deck',vile),advance('shore','aboard'),
                    know('aboard','We boarded the Night Garden. We have not crossed out of the Tomb yet.')]),
            travel('sail','Take the Night Garden’s passage home','deck','outside',
                'Travel with Nephis aboard the Night Garden and leave the Tomb for the present Dream Realm.',4,nephis,
                phase('aboard'),[move('outside',mordret),move('outside',vile),advance('aboard','outside'),
                    know('arrived','The Night Garden brought Nephis and me out of the Tomb. We reached the Glass Hell in the present together.'),
                    know('arrival_witness','I arrived in the present with Sunny aboard the Night Garden.',{actor:nephis})]),
        ],
    },
    presentation:{people:{[nephis]:{introductionKnowledgeKey:id('nephis_intro')},
        [vile]:{introductionKnowledgeKey:id('vile_intro')},[mordret]:{introductionKnowledgeKey:id('mordret_intro')}},
        status:[['spell_return','Your True Name'],['vile_voice','Vile’s voice'],['at_verge','River position'],['vile_dismissed','Vile’s dismissal'],
            ['recognition','Nephis’s recollection'],['shore','Estuary shore'],['invitation','Night Garden invitation'],
            ['aboard','Boarding'],['arrived','Return to the present']].map(([name,label])=>({id:id(name+'_status'),label,knowledgeKey:id(name)}))},
};
