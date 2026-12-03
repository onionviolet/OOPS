// Later Cyoria practice. The numbers and assignment texts are authored dials.
// The shared simulation owns worker bodies, queued work, reserve and knowledge.
import {formatDuration} from './number_format.js';
import {MOL_IDS as I,MOL_LOCATIONS as L,MOL_KEYS as K} from './book_world_mol_ids.js';

const prefix='book.mol.practice.';
const id=key=>prefix+key;
const enabled='mol.practice.enabled';
export const MOL_PRACTICE_MANA=id('mana');
export const MOL_ROOM_JOB=id('study_in_room');
export const MOL_ROOM_NOTE=id('room_notes');
export const MOL_ROOM_OUTSIDE=60;
export const MOL_ROOM_RATE=30;
export const MOL_PRACTICE_COPIES=Object.freeze([
    {key:'library',label:'Library copy',place:L.library,duration:8,
        finding:'The library catalogue lists a duplicate ward diagram under the old building name.'},
    {key:'workshop',label:'Workshop copy',place:L.workshop,duration:12,
        finding:'The etched reference plate omits the stabilizing stroke at its corner.'},
].map(row=>Object.freeze({...row,actor:id(row.key+'_copy'),dispatch:id(row.key+'_work'),
    findingId:id(row.key+'_finding'),report:id(row.key+'_report'),dismiss:id(row.key+'_dismiss')})));
const eq=(fact,value,reason)=>({fact,op:'eq',value,...(reason?{reason}:{})});
const needs=(...rules)=>({all:rules});
const on=eq(enabled,true);
const observe=(actor,key,value)=>({type:'knowledge',actor,key,stage:'understood',value});
const mana=(output)=>({type:'energy',actor:'player',energyId:MOL_PRACTICE_MANA,operation:'use',output,control:1});
const resource=(key,amount)=>({type:'resource',actor:'player',key:id(key),amount});
const item=(key,amount)=>({type:'item',actor:'player',key,amount});
const supply=key=>({fact:'resource.'+id(key),op:'gte',value:1});
const idle=(location)=>eq('location',location);
const reportReady=copy=>eq(id(copy.key+'_ready'),true,'Meet the copy after its work so it can tell you what it found.');
const section=location=>needs(on,idle(location));
const row=(key,label,location,terms)=>({id:id(key),revision:1,label,actorId:'player',worldId:I.world,location,
    group:'book_mol',duration:0,once:true,cancellation:'refund',visibleWhen:section(location),
    requires:section(location),costs:[],effects:[],...terms});
export const molPracticePeople=MOL_PRACTICE_COPIES.map(copy=>({
    id:copy.actor,revision:1,label:copy.label,worldId:I.world,location:L.house,
    inventory:'simulation',provision:false,resources:{},
    body:{id:copy.actor+'.body',ownerId:copy.actor,controllerId:copy.actor,form:'ectoplasm',hands:2,mobile:true},
    vitals:{health:3,max_health:3,stamina:3,max_stamina:3},
}));
export const molPracticeEnergy={id:MOL_PRACTICE_MANA,revision:1,label:'Shared practice mana',
    capacity:5,output:2,control:1,efficiencyNumerator:1,efficiencyDenominator:1,strainLimit:0,strainPerUse:0};
export const molPracticeOpeningEffects=[
    {type:'energy',actor:'player',energyId:MOL_PRACTICE_MANA,operation:'learn'},
    {type:'energy',actor:'player',energyId:MOL_PRACTICE_MANA,operation:'recover',amount:5},
    resource('supply_allotment',1),resource('prepaid_booking',1),
];
const instantiate=MOL_PRACTICE_COPIES.map(copy=>({type:'spawn',definitionId:copy.actor,personId:copy.actor}));
export const molPracticeCommands=[
    row('make_copies','Cast two practice copies',L.house,{
        description:'Costs one unit from your shared practice mana. The copies can work at the same time. Only a face-to-face report tells you what one found.',
        costs:[mana(1)],effects:instantiate,
    }),
    row('check_own_mana','Check a diagram using one unit of shared mana',L.house,{
        description:'This is the same reserve the copies draw on. Try it before and after commissioning both.',
        costs:[mana(1)],effects:[observe('player',id('own_check'),'I checked a diagram by running a trace of mana along its lines.')],
    }),
    ...MOL_PRACTICE_COPIES.flatMap(copy=>[
        row(copy.key+'_work','Send '+copy.label.toLowerCase(),copy.place,{
            actorId:copy.actor,group:'book_mol_npc',duration:copy.duration,visibleWhen:on,requires:on,
            completionRequires:on,completionCoLocated:false,completionFailure:'refund',audience:[copy.actor],
            description:'The copy travels, checks its assigned source and returns here. It charges two units from your reserve at departure.',
            costs:[mana(2)],effects:[observe(copy.actor,copy.findingId,copy.finding),
                {type:'relocate',actor:copy.actor,location:L.house}],
        }),
        row(copy.key+'_report','Hear the '+copy.label.toLowerCase()+'’s report',L.house,{
            targetId:copy.actor,coLocated:true,requires:needs(on,reportReady(copy)),
            visibleWhen:needs(on,eq(id(copy.key+'_made'),true)),
            description:'Ask the returned copy what it saw.',
            effects:[{...observe('player',copy.report,copy.finding),
                basis:{kind:'instruction',attributedTo:copy.actor,situationId:'book.mol.visitor_branch'}}],
        }),
        row(copy.key+'_dismiss','Dismiss the '+copy.label.toLowerCase(),L.house,{
            targetId:copy.actor,coLocated:true,requires:needs(on,reportReady(copy)),
            visibleWhen:needs(on,eq(id(copy.key+'_alive'),true)),
            description:'Dismiss the returned copy. Read its report first if you want to know what it found.',
            effects:[{type:'life',actor:copy.actor,status:'departed',reason:'Dismissed in person'}],
        }),
    ]),
    row('pack_room_kit','Pack food, notes and a mana crystal',L.workshop,{
        description:'Use your one supply allotment. The chamber seals for the session, so bring everything before starting.',
        requires:needs(on,supply('supply_allotment')),costs:[resource('supply_allotment',-1)],
        effects:[item(K.meal,1),item(K.paper,1),resource('mana_crystal',1)],
    }),
    row('study_in_room','Seal the Black Room and study',L.workshop,{
        duration:MOL_ROOM_OUTSIDE,cancellation:'none',
        description:'One hour outside gives thirty hours inside this booked practice session. This spends the prepaid booking. Bring packed food, notes and a separate crystal for your mana. Outside supplies and instruction cannot enter once sealed.',
        requires:needs(on,supply('mana_crystal'),supply('prepaid_booking')),
        costs:[resource('prepaid_booking',-1),item(K.meal,-1),item(K.paper,-1),resource('mana_crystal',-1)],
        effects:[{type:'energy',actor:'player',energyId:MOL_PRACTICE_MANA,operation:'recover',amount:2},
            observe('player',MOL_ROOM_NOTE,'I spent thirty hours working through my notes inside the chamber. An hour passed outside. The crystal restored two units of my practice mana.')],
    }),
];

export function molPracticeFacts(state){
    if(state.motherOfLearning?.latePractice!==true)return {};
    const facts={[enabled]:true};
    const simulation=state.simulation;
    for(const copy of MOL_PRACTICE_COPIES){
        const person=simulation.people[copy.actor],alive=person?.life==='alive';
        facts[id(copy.key+'_made')]=!!person;
        facts[id(copy.key+'_alive')]=alive;
        facts[id(copy.key+'_ready')]=alive&&person.location===L.house&&simulation.knowledge[copy.actor]?.[copy.findingId]?.value===copy.finding;
    }
    return facts;
}
export const molPracticeRoomJob=state=>state.simulation?.jobs.find(job=>job.commandId===MOL_ROOM_JOB);
export function molPracticeStatus(state){
    if(!state.motherOfLearning?.latePractice)return '';
    const reserve=state.simulation.energies?.player?.[MOL_PRACTICE_MANA]?.reserve;
    const room=molPracticeRoomJob(state);
    if(room){
        const outside=Math.max(0,Math.min(MOL_ROOM_OUTSIDE,state.clock+MOL_ROOM_OUTSIDE-room.due));
        return `Black Room sealed. Outside elapsed ${formatDuration(outside)} of ${formatDuration(MOL_ROOM_OUTSIDE)}. Inside elapsed ${formatDuration(outside*MOL_ROOM_RATE)}. Shared practice mana ${reserve}/5.`;
    }
    return `Shared practice mana ${reserve}/5. ${state.actors.player.completed[MOL_ROOM_JOB]?'This month’s Black Room booking has been used.':''}`.trim();
}

// A delivered report is remembered by the original. The next cycle has no
// live reporter to address yet, so the carried account becomes a recollection.
export function rememberMolPracticeReports(state){
    if(!state.motherOfLearning?.latePractice)return;
    const {people,knowledge}=state.simulation;
    for(const copy of MOL_PRACTICE_COPIES){
        const report=knowledge.player?.[copy.report];
        if(report?.basis?.attributedTo!==copy.actor||people[copy.actor])continue;
        report.value=`I remember the ${copy.label.toLowerCase()} reporting this. ${report.value}`;
        report.basis={...report.basis,kind:'recollection',attributedTo:'player'};
    }
}
