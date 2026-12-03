// An original noncombat native seat. The ward's authority, vessel ownership,
// and collective settlement all use their existing narrow runtime owners.
import {defineOath,oathAuthority} from '../kernel_oath.js';
import {domainRegistry,registerDomain} from '../domain_registry.js';

const pack = 'original.riverward_hall';
const id = name => pack + '.' + name;
const world = id('world');
const landing = id('landing');
const hall = id('hall');
const door = id('front_door');
const ward = id('ward_active');
const open = id('door_open');
const keeper = id('keeper');
const payer = id('treasurer');
const first = id('senna');
const replacement = id('elio');
const treasury = id('treasury');
const vessel = id('vessel');
const vesselTitle = id('vessel_title');
const shape = id('vessel_shape');
const source = id('vessel_handling');
const focus = id('handling_focus');
const quorum = id('witness_seat');
const seal = id('lighting_seal');
const lamp = id('lamp_lit');
const key = name => JSON.stringify({id:id(name)});
const water = key('water');
const shell = key('cup');
const eq = (fact,value,reason) => ({fact,op:'eq',value,...(reason ? {reason} : {})});
const all = (...rules) => ({all:rules});
const held = (item,count,reason) => ({fact:'item.' + key(item),op:'gte',value:count,...(reason ? {reason} : {})});
const set = (key,value) => ({type:'world',worldId:world,key,value});
const item = (name,amount,actor='player') => ({type:'item',actor,key:key(name),amount});
const note = (key,value) => ({type:'knowledge',actor:'player',key:id(key),stage:'understood',value});
const move = (location,actor='player') => ({type:'relocate',location,actor});
const transfer = (name,from,to) => ({type:'transfer',from,to,key:key(name),count:1});
const title = (key,actor,operation,target) => ({type:'claim',key,actor,operation,...(target ? {target} : {})});
const compartment = (operation,count) => ({type:'container',containerId:vessel,operation,...(count ? {count} : {})});
const able = all(eq('actor.life','alive'),eq('native.alive',true),eq('native.ready',true),
    eq('body.ownerId','player'),eq('body.controllerId','player'));
const time = (duration,requires) => ({duration,completionRequires:requires,completionCoLocated:true,
    completionFailure:'refund',cancellation:'refund',reservationReturns:1});
const act = (name,label,extra) => ({id:id(name),label,revision:1,group:'structured_local',worldId:world,location:hall,actorId:'player',
    audience:['$actor'],once:true,requires:able,costs:[],effects:[],...extra});

const wardAuthority = oathAuthority([defineOath({
    id:id('seal_terms'),vower:keeper,parties:[keeper],madeAt:0,enforce:'prevent',
    terms:[{id:'closed_front_door',kind:'forbid',match:{op:'open',roles:{door}}}],
    penalty:{effects:[],cause:id('prevented_opening')},
})]);
const request = op => ({method:id('door_method'),op,bindings:{door:{id:door}}});
const doorCommands = [
    act('open_front','Open the front door',{location:landing,
        requires:all(able,eq('world.'+open,false,'The front door is already open.')),
        effects:[set(open,true),note('door_report','The authorized opening swung the front door open.')]}),
    act('walk_front','Walk through the front door · 1 min',{location:landing,
        requires:all(able,eq('world.'+open,true,'The front door must actually open before you can walk through it.')),
        ...time(1,all(able,eq('world.'+open,true))),effects:[move(hall)]}),
    act('issue_pass','Accept the keeper’s side-stair pass',{
        location:landing,targetId:keeper,coLocated:true,effects:[transfer('pass',keeper,'player'),
            note('door_report','The keeper issued a side-stair pass. It gives no permission to open the front door.')]}),
    act('walk_stair','Take the authorized side stair · 2 min',{location:landing,
        requires:all(able,held('pass',1,'Accept the keeper’s pass first.')),
        ...time(2,all(able,held('pass',1))),
        effects:[move(hall),note('door_report','You reached the hall by the side stair. The front door stayed closed.'),
            note('treasurer_met','The treasurer is ready to sign for the lamp.'),
            note('senna_met','Senna agreed to serve as the first witness.'),
            note('elio_met','Elio is available to replace a witness who withdraws.'),
            note('treasury_met','The hall’s treasury keeps its marks separate from personal purses.')]}),
    act('return_stair','Return by the side stair · 2 min',{once:false,requires:all(able,held('pass',1,'Keep the keeper’s pass.')),
        ...time(2,all(able,held('pass',1))),effects:[move(landing)]}),
];

const holdVessel = all(held('cup',1,'Hold the actual vessel.'),eq('claim.'+vesselTitle+'.owner','player','The vessel title must remain yours.'));
const inVessel = count => ({fact:'container.'+vessel+'.item.'+water,op:'gte',value:count,
    reason:'The vessel needs '+count+' measure'+(count===1?'':'s')+' of water.'});
const isShape = (value,reason) => eq('world.'+shape,value,reason);
const cup = all(able,holdVessel,isShape('cup','Reverse the pitcher shape first.'));
const pitcher = all(able,holdVessel,isShape('pitcher','Only the pitcher form has a narrow pouring lip.'));
const vesselCommands = [
    act('fill_vessel','Fill the cup with two measures',{
        description:'Move both carried measures into the cup for 1 handling focus.',
        requires:all(cup,held('water',2,'You need two carried measures.'),eq('container.'+vessel+'.item.'+water,0)),
        effects:[compartment('storeCount',2),note('vessel_report','Two measures are inside this cup. No water remains in your carried stock.')]}),
    act('shape_pitcher','Shape the filled cup into a pitcher · 2 min, 1 wax',{
        requires:all(cup,inVessel(2),held('wax',1,'The shaping takes one binding wax.')),
        ...time(2,all(cup,inVessel(2))),costs:[item('wax',-1)],
        effects:[set(shape,'pitcher'),note('vessel_report','The same vessel has a pouring lip. Both measures remain inside, and the binding wax is spent.')]}),
    act('pour_measure','Decant one measure through the pouring lip',{
        description:'Draw one measure into carried stock for 1 handling focus.',
        requires:all(pitcher,inVessel(1)),effects:[compartment('retrieveCount',1),
            note('vessel_report','One measure is in your carried stock. One measure remains in the pitcher.')]}),
    act('reverse_shape','End the pitcher shape',{
        requires:pitcher,effects:[set(shape,'cup'),note('vessel_report','The same vessel is a cup again. The wax remains spent and any water still inside stays there.')]}),
    act('empty_cup','Empty the restored cup',{
        description:'Draw the remaining measure into carried stock for 1 handling focus.',
        requires:all(cup,inVessel(1),eq('completed.'+id('reverse_shape'),true,'End the pitcher shape before emptying the restored cup.')),
        effects:[compartment('retrieveCount'),note('vessel_report','The remaining water came out of the restored cup. The compartment is empty.')]}),
];

const witness = (actor,reason) => eq('claim.'+quorum+'.owner',actor,reason);
const paidSeal = eq('claim.'+seal+'.held',true,'The hall lamp is already lit and the seal has settled.');
const currentWitness = actor => all(able,witness(actor,
    actor===first?'Senna is no longer your witness. Seat Elio before lighting.':'Seat Elio as witness before lighting.'),paidSeal);
function lighting(actor,name) {
    const requirement = currentWitness(actor);
    return act(name,'Light the lamp with '+(actor===first?'Senna':'Elio')+' · 3 min, 2 hall marks',{
        description:'The treasurer and current witness must both take part. The hall treasury pays each one mark upon completion.',
        participants:[payer,actor],participantsCoLocated:true,requires:requirement,...time(3,requirement),
        effects:[transfer('mark',treasury,payer),transfer('mark',treasury,actor),title(seal,'player','settle'),set(lamp,true),
            note('quorum_report','The lamp is lit. The hall treasury paid one mark to the treasurer and one to '+(actor===first?'Senna.':'Elio.'))]});
}
const officeCommands = [
    act('withdraw_witness','Hear Senna withdraw from the witness seat',{
        targetId:first,coLocated:true,requires:all(able,paidSeal,witness(first,'Senna no longer holds the seat.')),
        effects:[title(quorum,first,'transfer',payer),move(landing,first),
            note('quorum_report','Senna withdrew and left the hall. The treasurer holds the vacant seat. Lighting needs a witness; the treasury keeps its marks.')]}),
    act('seat_replacement','Seat Elio as witness · 1 min',{
        targetId:replacement,coLocated:true,participants:['$target'],
        requires:all(able,paidSeal,witness(payer,'The witness seat must be vacant first.')),
        ...time(1,all(able,paidSeal,witness(payer))),
        effects:[title(quorum,payer,'transfer',replacement),note('quorum_report','Elio agreed to act as witness. The treasurer and Elio can now light the lamp together.')]}),
    lighting(first,'light_senna'),
    lighting(replacement,'light_elio'),
    act('read_lit_ledger','Read the service ledger by the lamp',{
        requires:all(able,eq('world.'+lamp,true,'A complete lighting with a treasurer and a witness must light the lamp.')),
        effects:[note('ledger_report','By the lit lamp, you read the service ledger and recorded the completed ceremony.')]}),
];

const people = [
    [keeper,'Hall keeper',landing,'keeper_met'],[payer,'Hall treasurer',hall,'treasurer_met'],
    [first,'Senna · witness',hall,'senna_met'],[replacement,'Elio · relief witness',hall,'elio_met'],
    [treasury,'Riverward Hall treasury',hall,'treasury_met']
];

export const riverwardHall = {
    schema:2,id:pack,revision:1,title:'Riverward Hall · ward, vessel and lamp',
    description:'Visit an original hall where the door ward, the shape of a vessel and the lighting quorum each change practical work.',
    compatibility:{legacy:'preserve-dormant',origin:'mandatory'},capabilities:['native-stock','jobs'],
    world:{id:world,label:'Riverward Hall'},
    locations:[{id:landing,label:'Riverward landing',underRoof:true,description:'The sealed front door gives onto a side stair.'},
        {id:hall,label:'Riverward work hall',underRoof:true,description:'A vessel bench and an unlit ledger table.'}],
    items:[
        ['pass','Side-stair pass','Permission for the side stair.'],['cup','Riverward vessel','One experimental vessel with a permanent compartment. Its working shape is recorded at the bench.'],
        ['water','Water measure','One measured share of water.'],['wax','Binding wax','Consumed when shaping a filled vessel.'],['mark','Hall mark','Shared treasury pay.']
    ].map(([name,label,description])=>({id:id(name),label,description,value:0})),
    units:[{id:id('vessel_body'),titleOwner:'player',titleClaimId:vesselTitle,keys:[shell]}],
    sources:[{id:source,revision:1,label:'Vessel handling',kind:'trait',origin:'acquired',grants:[]}],
    starts:[{id:id('start'),locationId:landing,description:'The keeper seals the front door against opening. The side stair has separate terms. Ask about a pass to reach the working hall.',
        body:{id:id('body'),ownerId:'player',controllerId:'player',form:'human',lifeStage:'adult',hands:2,mobile:true},
        effects:[set(ward,true),set(open,false),set(shape,'cup'),set(lamp,false),
            item('pass',1,keeper),item('cup',1),item('water',2),item('wax',1),item('mark',4,treasury),
            {type:'source',sourceId:source,operation:'grant',origin:'acquired',awakened:true,active:true},
            {type:'energy',energyId:focus,operation:'learn'},{type:'energy',energyId:focus,operation:'recover',amount:4},
            compartment('install'),title(vesselTitle,'player','acquire'),title(quorum,first,'acquire'),title(seal,'player','acquire'),
            note('keeper_met','The keeper offers passage on the side stair while the ward stays in force.')]}],
    simulation:{
        people:people.map(([actor,label,location])=>({id:actor,revision:1,label,worldId:world,location,inventory:'simulation',
            provision:false,body:{id:actor+'.body',form:actor===treasury?'institution':'human',ownerId:actor,controllerId:actor},
            vitals:{health:60,max_health:60,stamina:40,max_stamina:40}})),
        energies:[{id:focus,revision:1,label:'Vessel handling focus',capacity:4,output:1,control:1,
            efficiencyNumerator:1,efficiencyDenominator:1,strainLimit:0,strainPerUse:0}],
        containers:[{id:vessel,revision:1,label:'Riverward vessel',holder:'player',worldId:world,sourceId:source,energyId:focus,
            category:'storage',capacity:2,cargoUnits:'Water measures',stack:{key:water,accessKey:shell},objects:[],knowledgeKey:id('vessel_report'),
            output:1,control:1,trainedOutput:1,developmentThreshold:1}],
        commands:[...doorCommands,...vesselCommands,...officeCommands],events:[]
    },
    presentation:{people:Object.fromEntries(people.map(([actor,,,intro])=>[actor,{introductionKnowledgeKey:id(intro)}])),
        status:[['Door and passage','door_report'],['Vessel and contents','vessel_report'],['Lamp quorum','quorum_report'],['Service ledger','ledger_report']]
            .map(([label,name])=>({id:id(name+'_status'),label,knowledgeKey:id(name)}))}
};

export function registerRiverwardAuthority() {
    if(domainRegistry.list().some(domain=>domain.id==='riverward_authority'))return;
    const authorityFor = op => state => state.worlds[world]?.facts[ward]&&!wardAuthority({at:state.clock,...request(op)}).ok
        ?['The ward forbids opening this door. The keeper may authorize the separate side stair.']:[];
    registerDomain({id:'riverward_authority',commandGuards:{
        [id('open_front')]:authorityFor('open'),
        [id('walk_stair')]:authorityFor('cross')
    }});
}
