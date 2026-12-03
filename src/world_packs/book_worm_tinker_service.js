// Original civilian work in Brockton Bay. Worm W229 p391–392 attributes a
// maintenance need to Lily's equipment. W190 p43–51 gives Accord's account
// of tool dependence. This linen-carrier press and the terms are authored.
const prefix = 'book.worm.tinker_service';
const id = name => prefix + '.' + name;
const world = id('world');
const depot = id('harbor_depot');
const north = id('north_depot');
const maker = id('inez');
const runner = id('noor');
const clerk = id('ada');
const kit = 'press_housing';
const upkeep = 'service_pack';
const toolkit = 'inez_case';
const press = 'harbor_press';
const linen = 'linen';
const packed = 'packed_linen';
const itemKey = name => JSON.stringify({id:id(name)});
const eq = (fact,value,reason) => ({fact,op:'eq',value,...(reason?{reason}:{})});
const all = (...rules) => ({all:rules});
const fact = (name,value) => ({type:'world',worldId:world,key:id(name),value});
const note = (name,value) => ({type:'knowledge',actor:'player',key:id(name),stage:'understood',value});
const item = (name,amount,actor='player') => ({type:'item',actor,key:itemKey(name),amount});
const transfer = (name,from,to) => ({type:'transfer',from,to,key:itemKey(name),count:1});
const move = (actor,location) => ({type:'relocate',actor,location});
const done = name => eq('completed.'+id(name),true);
const at = (name,value,reason) => eq('world.'+id(name),value,reason);
const have = (name,reason,scope='item') => ({fact:scope+'.'+itemKey(name),op:'gte',value:1,reason});
const live = eq('target.life','alive','The depot worker must be available.');
const ownBody = all(eq('actor.life','alive'),eq('native.ready',true),eq('native.alive',true),
    eq('body.id',id('body')),eq('body.ownerId','player'),eq('body.controllerId','player'));
const present = actor => ({targetId:actor,coLocated:true,participants:['$target']});
const actualPress = have(press,'Keep the depot’s original press at the bench.');
const actualKit = have(toolkit,'Inez needs her own tool case to clear this press.','target.item');
const blank = have(linen,'You need one unpacked linen bundle.');
const servicePack = have(upkeep,'Bring one of the depot’s service packs.');
const clearance = at('cleared',true,'Inez’s clearance has expired. Bring back her case and have her service the press.');
const makerSupport = all(ownBody,live,actualKit);
const serviceSupport = all(makerSupport,actualPress);
const dispatchSupport = all(ownBody,live,actualPress,clearance);
const delay = {type:'event',eventId:id('clearance_expires'),delay:3};

function attendant(name,label,location) {
    return {id:name,revision:1,label,worldId:world,location,inventory:'simulation',provision:false,
        body:{id:name+'.body',ownerId:name,controllerId:name,form:'human',hands:2,mobile:true},
        vitals:{health:60,max_health:60,stamina:40,max_stamina:40}};
}
function command(name,label,description,fields) {
    return {id:id(name),revision:1,label,description,group:'structured_local',worldId:world,actorId:'player',
        location:depot,audience:['$actor'],once:true,costs:[],...fields};
}
function work(duration,support) {
    return {duration,cancellation:'refund',reservationReturns:1,completionRequires:support,
        completionCoLocated:true,completionFailure:'refund'};
}
const packedForAda = text => [item(packed,1,clerk),note('dispatch',text)];

export const wormTinkerService = {
    schema:2,id:prefix,revision:1,title:'Worm · Harbor linen press',
    description:'Help a Tinker commission and keep a civilian depot press in service. A finished press and the tools that maintain it have separate jobs.',
    compatibility:{legacy:'preserve-dormant',origin:'mandatory'},capabilities:['native-stock','jobs'],
    world:{id:world,label:'Worm · Brockton Bay supply depots'},
    locations:[
        {id:depot,label:'Harbor linen depot',underRoof:true,description:'Inez has a bench beside Ada’s outgoing linen shelves. Noor runs the shared tool route.'},
        {id:north,label:'North linen depot',underRoof:true,description:'Noor carries work between the depots.'},
    ],
    items:[
        {id:id(kit),label:'Depot press housing',value:0,description:'The single housing allotted to Inez’s press commission.'},
        {id:id(upkeep),label:'Depot service pack',value:0,description:'An abstract supply for one authorized service at the Tinker’s bench.'},
        {id:id(toolkit),label:'Inez’s blue tool case',value:0,description:'Inez’s own case. Noor can carry it to another depot.'},
        {id:id(press),label:'Harbor linen press',value:0,description:'The depot’s single press for closing linen carriers. It stays at the bench during your shift.'},
        {id:id(linen),label:'Unpacked linen bundle',value:0,description:'Ordinary depot linen awaiting a dispatch carrier.'},
        {id:id(packed),label:'Packed linen carrier',value:0,description:'A carrier of ordinary linen under Ada’s dispatch custody.'},
    ],
    starts:[{id:id('start'),locationId:depot,
        description:'An original civilian shift in Brockton Bay. You run depot stock. Inez does the Tinker work.',
        body:{id:id('body'),ownerId:'player',controllerId:'player',form:'human',lifeStage:'adult',hands:2,mobile:true},
        effects:[item(kit,1),item(upkeep,2),item(linen,3),item(toolkit,1,maker),fact('cleared',false),fact('outage',false),fact('dispatch_finished',false),
            note('inez_met','Inez does the Tinker work at her bench.'),
            note('case','Inez’s blue case is at the Harbor bench.'),
            note('ada_met','Ada keeps the completed linen carriers at the dispatch desk.'),
            note('noor_met','Noor carries shared tools between the depots.'),
            note('press','The press has yet to be commissioned. The allotted housing is in your custody.')]}],
    simulation:{
        people:[attendant(maker,'Inez · depot Tinker',depot),attendant(clerk,'Ada · dispatch clerk',depot),attendant(runner,'Noor · depot runner',depot)],
        events:[{id:id('clearance_expires'),revision:1,label:'The press’s service clearance ends',group:'structured_local',
            worldId:world,actorId:'player',interval:1,chance:1,maxOccurrences:1,mode:'ambient',public:false,
            effects:[fact('cleared',false),fact('outage',true),
                note('press','The press’s temporary clearance has ended. The original press is still at the bench. Inez needs her blue case back to service it.')]}],
        commands:[
            command('commission','Commission the linen press with Inez',
                'Set aside the one depot housing. Inez does the bench work and clears the press for a trial carrier.',{
                ...present(maker),...work(4,makerSupport),requires:all(makerSupport,have(kit,'Bring the depot’s press housing.')),
                costs:[item(kit,-1)],effects:[item(press,1),fact('cleared',true),
                    note('press','Inez hands you custody of the original Harbor linen press. It is cleared for its first load.')],
            }),
            command('trial','Pack the trial linen carrier',
                'Reserve one unpacked bundle at the cleared press. Ada takes the finished trial carrier.',{
                visibleWhen:done('commission'),...present(clerk),...work(2,dispatchSupport),
                requires:all(dispatchSupport,done('commission'),blank),costs:[item(linen,-1)],
                effects:[...packedForAda('Ada checks in the trial carrier. One bundle has reached dispatch.'),fact('cleared',false),
                    note('press','The trial carrier is packed. Inez asks for a service check before the longer dispatch load.')],
            }),
            command('routine','Have Inez service the press',
                'Set aside one service pack. Inez uses her own case and clears the original press for the dispatch load.',{
                visibleWhen:done('trial'),...present(maker),...work(2,serviceSupport),
                requires:all(serviceSupport,done('trial'),servicePack),costs:[item(upkeep,-1)],
                effects:[fact('cleared',true),note('press','Inez has checked the same press. It is cleared for the dispatch load.')],
            }),
            command('lend_case','Send Inez’s case with Noor',
                'The North depot asks to borrow her case. Inez allows it and gives the press three minutes of clearance after Noor leaves. The dispatch load takes five.',{
                visibleWhen:all(done('routine'),at('dispatch_finished',false)),...present(maker),
                requires:all(serviceSupport,done('routine'),clearance,at('dispatch_finished',false)),
                effects:[transfer(toolkit,maker,runner),move(runner,north),delay,
                    note('case','Noor took Inez’s blue case to the North depot. The Harbor press has three minutes of clearance left.')],
            }),
            command('dispatch','Pack the dispatch linen carrier',
                'Reserve the bundle for five minutes. If the press loses clearance before the carrier is ready, you get the unpacked bundle back.',{
                visibleWhen:done('routine'),...present(clerk),...work(5,dispatchSupport),
                requires:all(dispatchSupport,done('routine'),blank),costs:[item(linen,-1)],
                effects:[...packedForAda('Ada checks in the finished dispatch carrier. The depot has two packed linen carriers.'),fact('dispatch_finished',true)],
            }),
            command('recall_case','Ask Noor to bring the case back',
                'Contact the North depot. Noor brings the same blue case back to Inez. The press still needs her service check.',{
                visibleWhen:at('outage',true),targetId:runner,participants:['$target'],participantsCoLocated:false,
                duration:3,cancellation:'refund',completionFailure:'refund',
                requires:all(ownBody,live,at('outage',true),have(toolkit,'Noor needs to be carrying Inez’s blue case.','target.item')),
                completionRequires:all(ownBody,live,have(toolkit,'Noor needs the same blue case.','target.item')),
                effects:[move(runner,depot),transfer(toolkit,runner,maker),
                    note('case','Noor returned Inez’s exact blue case. Inez can now service the original press.')],
            }),
            command('restore','Have Inez clear the press again',
                'Set aside one service pack for Inez. With her case back, she can clear the press for a fresh attempt at the dispatch load.',{
                visibleWhen:at('outage',true),...present(maker),...work(2,serviceSupport),
                requires:all(serviceSupport,at('outage',true),servicePack),costs:[item(upkeep,-1)],
                effects:[fact('cleared',true),note('press','Inez has cleared the original Harbor press again. The dispatch load can run.')],
            }),
        ],
    },
    presentation:{people:{
        [maker]:{introductionKnowledgeKey:id('inez_met')},[clerk]:{introductionKnowledgeKey:id('ada_met')},
        [runner]:{introductionKnowledgeKey:id('noor_met')},
    },status:[['Harbor press','press'],['Blue tool case','case'],['Linen dispatch','dispatch']]
        .map(([label,name]) => ({id:id(name+'_status'),label,knowledgeKey:id(name)}))},
};
