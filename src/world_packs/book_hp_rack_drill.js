// Codex proposal, 2026-12-14. An original exercise with Mara and the
// existing feather, rack and ordinary glass. The D7 lesson still owns
// levitation and its stamina cost. None of the moves below cast a spell.
import {RACK_DRILL as id,fanRest,crossingMinutes} from '../hp_rack_drill.js';
import {hpSchoolAssessmentExtension} from './book_hp_school_extension.js';
import {formatDuration} from '../number_format.js';

const prefix='book.hp.school.',tutor=prefix+'tutor';
const item=(name,amount,actor='player')=>({type:'item',key:JSON.stringify({id:prefix+name}),amount,actor});
const note=(name,value)=>({type:'knowledge',actor:'player',key:id+'.'+name,stage:'understood',value});
const eq=(fact,value=true)=>({fact,op:'eq',value});
const admitted=eq('structured.extension.'+id+'.admitted');
const present=[admitted,eq('actor.life','alive'),eq('native.ready')];
const lull=eq('hp.rack.inTime'),wind=eq('hp.rack.inTime',false);
const lifted=item('raised_feather',-1),caught=item('feather',1,tutor);
const rest=[note('fan','resting'),note('rhythm',`After a sweep Mara rests for ${formatDuration(fanRest)}. A feather needs ${formatDuration(crossingMinutes)} to cross.`)];
const ready=note('fan','ready');
function move(name,label,duration,description,when,costs,effects,result,through=[]) {
    return {id:id+'.'+name,revision:1,label,description,group:'structured_local',
        worldId:prefix+'world',actorId:'player',location:prefix+'commons',audience:['$actor'],
        targetId:tutor,coLocated:true,participants:['$target'],duration,queueRepeatable:false,
        visibleWhen:{all:[admitted,...when]},requires:{all:[...present,...when]},
        cancellation:'refund',reservationReturns:1,completionCoLocated:true,completionFailure:'refund',
        completionRequires:{all:[...present,...through]},costs,effects:[...effects,note('last',result)]};
}

export const hpRackDrillExtension={
    schema:1,id,revision:1,base:{...hpSchoolAssessmentExtension.base},
    label:'Mara’s fan drill',
    description:'Guide one raised feather across the draft into Mara’s basket. You can take it back. Joining costs nothing.',
    requires:{all:[eq('knowledge.'+prefix+'tutor_known.understood'),eq('power.'+prefix+'levitation.owned')]},
    reason:'Learn feather levitation with Mara first.',
    commands:[
        move('watch','Watch the fan',3,'Watch one sweep without putting a feather at risk. The clock keeps running.',
            [wind],[],rest,'You saw Mara lower her fan after a sweep.'),
        move('gust','Try the draft',crossingMinutes,'Let one feather go without shelter. A gust can blow it back to your hand.',
            [wind],[lifted],[item('feather',1),...rest],'Mara’s gust blew the feather back into your hand.'),
        move('slip','Send in the lull',crossingMinutes,'Release one feather from the high rack before the next sweep.',
            [lull],[lifted],[caught,ready],'Your feather reached the basket. Mara raised her fan again.',[eq('hp.rack.open')]),
        move('screen','Set your pane',4,'Take two minutes to prop a pane beside the high rack, then let the feather cross. You get the pane back.',
            [eq('hp.rack.personalPane')],[lifted,item('glass_pane',-1)],[caught,item('glass_pane',1),ready],
            'The pane turned the draft. Mara caught your feather and returned the pane.'),
        move('class_screen','Use the class pane',crossingMinutes,'Mara can use the pane you gave the class. It is already mounted, saving two minutes.',
            [eq('hp.rack.classPane')],[lifted,item('glass_pane',-1,tutor)],[caught,item('glass_pane',1,tutor),ready],
            'Mara used the classroom pane. The feather is in her basket and the pane stays with her.'),
        move('collect','Take one back',1,'Ask Mara to hand you one of your feathers from the basket.',
            [eq('hp.rack.collect')],[item('feather',-1,tutor)],[item('feather',1)],'Mara handed one feather back to you.')
    ],
    status:[{id:id+'.result',label:'Last rack drill',knowledgeKey:id+'.last'},
        {id:id+'.observation',label:'Fan timing',knowledgeKey:id+'.rhythm'}]
};
