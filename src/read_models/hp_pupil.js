import {RACK_DRILL} from '../hp_rack_drill.js';
import {formatDuration} from '../number_format.js';

// Rearrange the existing public actions for the two objects on Mara's desk.
// The command preview owns the cost, eligibility, cancellation and settlement.
const prefix = 'book.hp.school.';
export const assessmentId = prefix+'assessed_repair';
const amount = (n,name) => n+' '+name+(n===1?'':'s');
const timing = slot => slot.open ? 'Start by '+slot.until : slot.next || 'No more classes this term';

// A pending move holds real stock outside both displayed inventories.
// These describe the existing job, including when loaded midway through.
export function drillMove(id) {
    if(!id?.startsWith(RACK_DRILL+'.'))return null;
    const [held,returned]={
        gust:['1 feather in the draft','Feather back on the rack.'],
        slip:['1 feather crossing the gap','Feather back on the rack.'],
        screen:['1 feather and your pane in use','Feather back on the rack. Pane back in hand.'],
        class_screen:['1 feather and the class pane in use','Feather back on the rack. Pane back with Mara.'],
        collect:['Mara is returning 1 feather','Feather back in the basket.'],
        watch:['Watching Mara’s sweep','No items spent.']
    }[id.slice(RACK_DRILL.length+1)]||[];
    return held?{held,returned}:null;
}

// Today's short line is an opportunity. A running job gets the strip instead.
export function pupilToday(view) {
    const d=view?.pupil;
    if(!d || !view.canWrite || view.jobs.length)return '';
    const ready=id=>view.actions.some(a=>a.id===prefix+id && a.eligible);
    if(d.drill?.inTime && (ready('rack_drill.slip') || ready('cast_levitation')))
        return 'Fan lull · start by '+d.drill.until;
    if(!d.paper)return '';
    if(d.charms.open && (ready('lesson_charms') || ready('lesson_repair')))return 'Lessons · start by '+d.charms.until;
    if(d.assessment.open && ready('assessed_repair.assessment'))return 'Assessment · start by '+d.assessment.until;
    if(d.plants.open && ready('lesson_plants'))return 'Plants · start by '+d.plants.until;
    if(d.charms.later && (!d.levitation.learned || !d.repair.learned))return 'Lessons at '+d.charms.later;
    if(d.plants.later && view.actions.some(a=>a.id===prefix+'lesson_plants' && !a.completed))return 'Plants at '+d.plants.later;
    return '';
}

export function pupilChoices(view) {
    const d=view.pupil;
    if(!d) return null;
    const actions=new Map(view.actions.map(a=>[a.id,a]));
    const jobs=new Set(view.jobs.map(j=>j.commandId));
    const groups=[], rows=new Map();
    const offer=view.extensions.find(e=>e.id===assessmentId);
    const drillOffer=view.extensions.find(e=>e.id===RACK_DRILL);
    function group(id,title,status,hint=''){
        const section={id,title,status,hint,ids:[]};
        groups.push(section);
        return section;
    }
    function add(section,key,label,detail,gap='',shared=false){
        const id=prefix+key, action=actions.get(id);
        if(!action || jobs.has(id) || (action.once && action.completed && !action.eligible))return;
        section.ids.push(id);
        rows.set(id,{section:section.id,label,detail,shared,gap:!action.eligible && !view.jobs.length ? gap : ''});
    }
    const stock=amount(d.paper,'sheet');
    const learn=group('lessons','Mara Reed · Lessons',stock);
    const paper=d.paper?'':'You need a sheet of parchment.';
    if(!d.levitation.learned) add(learn,'lesson_charms','Learn levitation','Feather to high rack',paper,!d.charms.open);
    if(!d.repair.learned) add(learn,'lesson_repair','Learn glass repair','Shards to pane',paper,!d.charms.open);
    if(learn.ids.length) {
        learn.hint=timing(d.charms)+' · 30 min · 1 sheet';
        if(d.charms.open && !view.jobs.length && learn.ids.length===2 && d.paper && !d.timeForBoth)
            learn.hint+=' · Only one fits this morning.';
    }
    const plants=actions.get(prefix+'lesson_plants');
    if(plants && !plants.completed && !jobs.has(plants.id)){
        if(d.plants.open) add(learn,'lesson_plants','Identify plants','Start by '+d.plants.until+' · 30 min and 1 sheet',paper);
        else if(d.plants.next)learn.next='Plants · '+d.plants.next;
    }

    if(d.levitation.learned) {
        const feathers=group('feathers','Levitation',d.feathers+' in hand · '+d.rack+' on rack');
        if(d.rack) add(feathers,'retrieve_feather','Take one down','By hand');
        if(d.levitation.practice) add(feathers,'cast_levitation','Lift a feather','1 stamina',
            d.feathers?'':d.rack?'Take a feather down first.':d.drill?.basket?'Take one back from Mara’s basket.':'You need a feather in hand.');
        if(!d.levitation.practice){
            feathers.hint='Practice once to lift a feather.';
            add(feathers,'practice_levitation','Practice levitation','3 min · 1 stamina');
        }
        if(drillOffer || d.drill){
            const r=d.drill;
            const fan=group('drill','Mara’s fan drill',r?r.basket+' in basket':'');
            if(drillOffer){
                fan.hint=drillOffer.description;
                fan.next=drillOffer.reasons.join(' ');
            }else{
                const busy=view.jobs.length>0;
                if(!view.jobs.some(job=>drillMove(job.commandId))){
                    fan.hint=r.inTime?'Fan down · Start by '+r.until+'.':
                        r.expired?'Too late for this lull. Watch for the next one.':'Get a feather past Mara’s fan into the basket.';
                    if(!busy && !d.rack)fan.next=!d.levitation.practice?'Practice levitation before your first lift.':
                        d.feathers?'Lift a feather onto the rack first.':r.basket?'Take a feather back from Mara first.':'You need a practice feather.';
                    else if(!busy && d.passed && !d.given && d.sets)fan.next='Repair for Mara to skip 2 min of pane setup.';
                }
                for(const [key,label,detail] of [
                    ['collect','Take one back','Basket to hand'],
                    ['slip','Send in lull','Rack to basket'],
                    ['class_screen','Use class pane','Mounted'],
                    ['screen','Set your pane','Pane returned'],
                    ['watch','Watch the fan','Find a lull'],
                    ['gust','Try the draft',r.rhythm?'Blows back to hand':'Feather may fall']
                ]){
                    const id='rack_drill.'+key,action=actions.get(prefix+id);
                    if(action)add(fan,id,label,formatDuration(action.duration)+' · '+detail,'',!d.rack && key!=='collect' && key!=='watch');
                }
            }
        }
    }
    const assess='assessed_repair.assessment', give='assessed_repair.contribution';
    if(d.repair.learned){
        const glass=group('glass','Glass repair',amount(d.sets,'set')+' · '+amount(d.panes,'pane')+' kept');
        const none=d.sets?'':'You have no complete sets of shards left.';
        const reserve=!d.given && (offer || actions.has(prefix+assess) || actions.has(prefix+give));
        if(!d.repair.practice)glass.hint='Practice once to rejoin the shards.';
        else if(!d.sets)glass.hint=none;
        else if(reserve && !view.jobs.length) {
            if(d.passed) glass.hint=d.sets===1?'Last set · A pane for you or Mara?':'Mara needs one set for the classroom.';
            else if(d.sets===1) glass.hint='Last set · Save it for assessment or use it now.';
            else glass.hint='One set for assessment, one for class.';
        }
        if(d.repair.practice) {
            if(d.passed) add(glass,give,'Repair for Mara','10 min · 1 set · 1 stamina',none,!d.sets);
            else add(glass,assess,'Show Mara','Keep pane · 10 min · 1 set · 1 sheet · 2 stamina',
                none || paper,!d.assessment.open || !d.sets);
            add(glass,'cast_repair_glass','Repair for me','1 pane · 1 set · 1 stamina',none,!d.sets);
        }
        if(!d.repair.practice)add(glass,'practice_repair_glass','Practice repair','3 min · 1 stamina');
        if(!d.passed && (offer || actions.has(prefix+assess)) && !jobs.has(prefix+assess))glass.next='Assessment · '+timing(d.assessment);
        if(d.given)glass.next='Mara received one classroom pane.';
    }
    // Once a method works, keep the next physical action above optional drills.
    if(!learn.ids.length && groups.length>1)groups.push(groups.shift());
    const other=group('supplies','Study and supplies',d.allowance+' left · '+d.debt+' owed');
    if(d.levitation.practice)add(other,'practice_levitation','Practice levitation','3 min · 1 stamina');
    if(d.repair.practice)add(other,'practice_repair_glass','Practice repair','3 min · 1 stamina');
    add(other,'study_notes','Study notes',d.paper===1?'10 min · Uses your last sheet':'10 min · 1 sheet',paper);
    add(other,'wait_hour','Wait an hour','No cost');
    if(d.debt)add(other,'repay','Repay the fund','Pay 4 to clear your debt');
    for(const [id,label,detail] of [
        ['borrow_wand','Borrow a wand','Leave yours with Mara.'],
        ['return_wand','Return the loan','Reclaim your fitted wand.']
    ])if(actions.get(prefix+id)?.eligible)add(other,id,label,detail);
    return {groups,rows,offer,drillOffer};
}

// These lines replace the long exercise history on the immediate result.
// The full, remembered outcomes remain in the pupil's Details.
export function pupilResult(view,id,times=1) {
    if(!view.pupil || !id?.startsWith(prefix))return '';
    if(id.startsWith(RACK_DRILL+'.'))return view.pupil.drill?.last || '';
    const key=id.slice(prefix.length);
    if(times>1){
        if(key==='study_notes')return `You spent ${times} sheets studying your notes.`;
        if(key==='wait_hour')return `${formatDuration(times*60)} passed in the study room.`;
        return '';
    }
    return ({
        lesson_charms:'You learned levitation. Practice once to lift a feather.',
        lesson_repair:'You learned glass repair. Practice once to rejoin a set of shards.',
        lesson_plants:'You compared the plant labels and wrote down what you saw.',
        practice_levitation:'You practiced the movement for levitation.',
        practice_repair_glass:'You practiced the movement for glass repair.',
        cast_levitation:'Your feather landed on the high rack. You can take it down by hand.',
        retrieve_feather:'You took one feather down. You can lift it again.',
        cast_repair_glass:'The shards rejoined. The pane is yours.',
        'assessed_repair.assessment':'Mara approved your repair. You kept the pane.',
        'assessed_repair.contribution':'You gave Mara a pane for the classroom.',
        borrow_wand:'Mara is holding your fitted wand while you use the practice wand.',
        return_wand:'You returned the practice wand and got yours back.',
        repay:'You paid off the supply fund.',
        study_notes:'You spent a sheet studying your notes.',
        wait_hour:'An hour passed in the study room.'
    })[key] || '';
}
