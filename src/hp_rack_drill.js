// Original supervised exercise. Mara rests her arm between sweeps. Read
// the last exchange on the school clock, including time spent elsewhere.
export const RACK_DRILL='book.hp.school.rack_drill';
export const fanRest=15;
export const crossingMinutes=2;
const tutor='book.hp.school.tutor';
const key=name=>JSON.stringify({id:'book.hp.school.'+name});

export function rackDrill(state) {
    const known=state.simulation.knowledge?.player;
    const fan=known?.[RACK_DRILL+'.fan'];
    const elapsed=state.clock-fan?.at;
    const left=fan?.value==='resting' && elapsed>=0 ? fanRest-elapsed : -1;
    const stock=state.simulation.owners?.[tutor]||{};
    const done=state.actors.player.completed||{};
    const count=name=>done[RACK_DRILL+'.'+name]||0;
    const placed=count('slip')+count('screen')+count('class_screen')-count('collect');
    return {
        basket:Math.max(0,Math.min(placed,stock[key('feather')]||0)),
        classPane:!!known?.['book.hp.school.assessed_repair.contributed'] && stock[key('glass_pane')]>0,
        last:known?.[RACK_DRILL+'.last']?.value,
        rhythm:known?.[RACK_DRILL+'.rhythm']?.value,
        expired:fan?.value==='resting' && left<crossingMinutes,
        inTime:left>=crossingMinutes,
        open:left>=0,
        startWithin:Math.max(0,left-crossingMinutes)
    };
}
