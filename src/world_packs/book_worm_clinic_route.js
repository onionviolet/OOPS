// Worm, supplied English W291 p414–454, p530–544. An original nonviolent
// errand uses a limited path question, a local blind spot and physical custody.
const prefix = 'book.worm.clinic_route';
const id = name => prefix + '.' + name;
const world = id('world');
const desk = id('aid_desk');
const clinic = id('clinic');
const keeper = id('desk_keeper');
const clerk = id('clinic_clerk');
const pouch = JSON.stringify({id:id('pouch')});
const closure = id('crossing_closed');
const sighted = id('closure_observed');
const story = id('route_question');
const eq = (fact, value, reason) => ({fact,op:'eq',value,...(reason ? {reason} : {})});
const all = (...rules) => ({all:rules});
const worldFact = (key,value) => ({type:'world',worldId:world,key,value});
const note = (name,value,kind='observation') => ({type:'knowledge',actor:'player',key:id(name),stage:'understood',value,
    basis:{kind,attributedTo:'player',situationId:story}});
const time = (duration,requires) => ({duration,cancellation:'refund',reservationReturns:1,completionRequires:requires,
    completionCoLocated:true,completionFailure:'refund'});
const ownBody = all(eq('actor.life','alive'),eq('native.ready',true),eq('native.alive',true),
    eq('body.ownerId','player'),eq('body.controllerId','player'),eq('body.id',id('body')));
const carrying = {fact:'item.'+pouch,op:'gte',value:1,reason:'Collect the sealed clinic pouch first.'};
const open = eq('world.'+closure,false,'The footbridge has closed. Check the crossing notice for a detour.');
const closed = eq('world.'+closure,true,'There is no change to the crossing to inspect yet.');
const observed = eq('actor.'+sighted,true,'Check the crossing notice. The path cannot see through the works screen.');
const inspector = eq('target.life','alive');
const move = location => ({type:'relocate',location});
const transfer = (from,to) => ({type:'transfer',from,to,key:pouch,count:1});
const command = (name,label,detail) => ({id:id(name),revision:1,label,group:'structured_local',worldId:world,
    actorId:'player',location:desk,audience:['$actor'],once:true,requires:ownBody,costs:[],effects:[],...detail});
function attendant(actor,label,location) {
    return {id:actor,revision:1,label,worldId:world,location,inventory:'simulation',provision:false,
        body:{id:actor+'.body',ownerId:actor,controllerId:actor,form:'human',hands:2,mobile:true},
        vitals:{health:60,max_health:60,stamina:40,max_stamina:40}};
}
const footbridge = all(ownBody,carrying,open);
const walkway = all(ownBody,carrying,observed);
const reachClinic = route => [move(clinic),note('clinic_clerk_met','The clerk is at the clinic desk.'),
    note('walked','You reached the clinic ' + route + '. The pouch is still with you.')];

export const wormClinicRoute = {
    schema:2,id:prefix,revision:1,title:'Worm · Clinic pouch route',
    description:'In this original Brockton Bay errand, read an estimate, ask for a path and take the physical route yourself.',
    compatibility:{legacy:'preserve-dormant',origin:'mandatory'},capabilities:['native-stock','jobs'],
    world:{id:world,label:'Worm · Brockton Bay aid route'},
    locations:[
        {id:desk,label:'Harbor aid desk',underRoof:true,description:'The volunteer sorts sealed clinic pouches. A works screen hides the footbridge landing.'},
        {id:clinic,label:'Harbor clinic',underRoof:true,description:'The clerk can sign for one sealed pouch.'}
    ],
    items:[{id:id('pouch'),label:'Sealed clinic pouch',value:0,description:'One sealed pouch assigned to the clinic clerk.'}],
    starts:[{id:id('start'),locationId:desk,
        description:'An optional courier scene from Contessa’s perspective. Your goal is to deliver one sealed pouch to the clinic. The works screen makes the footbridge landing a blind spot.',
        body:{id:id('body'),ownerId:'player',controllerId:'player',form:'human',lifeStage:'adult',hands:2,mobile:true},
        effects:[{type:'situation',situationId:story,operation:'begin'},worldFact(closure,false),
            {type:'item',actor:keeper,key:pouch,amount:1},note('desk_keeper_met','The volunteer is sorting parcels at the aid desk.'),
            {type:'event',eventId:id('close_crossing'),delay:20}]}],
    simulation:{
        people:[attendant(keeper,'Aid desk volunteer',desk),attendant(clerk,'Clinic clerk',clinic)],
        situations:[{id:story,revision:1,label:'A clinic pouch to deliver',
            context:{worldId:world,instanceId:prefix,continuityId:prefix,eraId:id('aid_shift'),regionId:desk},
            initialPhase:'errand',phases:['errand'],privateTruth:{screen:'unseen foothold of a local blind area'},participants:['player',keeper,clerk]}],
        events:[{id:id('close_crossing'),revision:1,label:'The street crew shuts the footbridge',group:'structured_local',
            worldId:world,actorId:'player',interval:1,chance:1,maxOccurrences:1,mode:'ambient',public:false,effects:[worldFact(closure,true)]}],
        commands:[
            command('read_forecast','Read the walking estimate',{
                effects:[note('forecast','The board estimates 2 minutes on foot if the footbridge is open. It gives no delivery instructions or live crossing status.','inference')]
            }),
            command('ask_path','Ask for a path to deliver the pouch',{
                effects:[note('path','Take the pouch from the aid desk, cross the footbridge if it is open, then hand it to the clinic clerk. The works screen hides what changes at the landing.','inference')]
            }),
            command('collect','Collect the sealed clinic pouch · 1 min',{
                targetId:keeper,coLocated:true,participants:['$target'],
                requires:all(ownBody,inspector),...time(1,all(ownBody,inspector)),
                effects:[transfer(keeper,'player'),note('receipt','The aid desk passed one sealed pouch into your custody.')]
            }),
            command('sort_forms','Help sort tomorrow’s forms · 18 min',{
                ...time(18,ownBody),effects:[note('desk_work','You sorted the volunteer’s next stack of intake forms. Time passed at the aid desk.')]
            }),
            command('footbridge','Take the footbridge · 2 min',{
                description:'The crossing must stay open for the full walk. The clinic can only sign once you arrive.',
                requires:footbridge,...time(2,footbridge),
                effects:reachClinic('by the footbridge')
            }),
            command('inspect','Check the crossing notice · 1 min',{
                requires:all(ownBody,closed),...time(1,all(ownBody,closed)),
                effects:[{type:'observation',scope:'world',key:closure,as:sighted},
                    note('crossing','The street crew closed the footbridge. The notice confirms the covered walkway is open.')]
            }),
            command('ask_detour','Ask for a path around the closure',{
                requires:all(ownBody,observed),
                effects:[note('detour','Carry the same pouch along the covered walkway. Have the clerk sign for it after arrival.','inference')]
            }),
            command('walkway','Take the covered walkway · 5 min',{
                requires:walkway,...time(5,walkway),
                effects:reachClinic('on the covered walkway')
            }),
            command('deliver','Have the clinic clerk sign · 1 min',{
                location:clinic,targetId:clerk,coLocated:true,participants:['$target'],
                requires:all(ownBody,carrying,inspector),...time(1,all(ownBody,carrying,inspector)),
                effects:[transfer('player',clerk),note('receipt','The clinic clerk signed and took the one sealed pouch. Delivery is complete.')]
            })
        ]
    },
    presentation:{people:{[keeper]:{introductionKnowledgeKey:id('desk_keeper_met')},
        [clerk]:{introductionKnowledgeKey:id('clinic_clerk_met')}},status:[
        ['Walking estimate','forecast'],['First path','path'],['Observed route','crossing'],['Revised path','detour'],['Walk','walked'],['Custody','receipt']
    ].map(([label,name])=>({id:id(name+'_status'),label,knowledgeKey:id(name)}))}
};
