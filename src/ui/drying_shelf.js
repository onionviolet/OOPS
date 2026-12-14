import {kitElement as el} from './kit.js';
import {localWorkRows,optionalLine} from './local_work_rows.js';
import {shelfChoices} from '../read_models/drying_shelf.js';

// The ordinary fitting cards and history stay in their own disclosure. This
// view sends the same commands for the joint, stock and working shelf.
export function createDryingShelf(heading,invoke){
    const element=el('section','harbor-desk drying-shelf');
    const lead=el('p','harbor-result'),detail=el('p'),stock=el('p','harbor-cargo');
    const terms=el('p'),progress=el('p','harbor-cargo');
    const supply=el('div'),repair=el('div','harbor-routes'),work=el('div');
    const option=el('details'),seal=el('div');
    option.append(el('summary','','Stop the leak · Dry in 2 min'),seal);
    element.dataset.dryingShelf='';
    terms.id='shelf-brace-cost';
    lead.setAttribute('role','status');
    element.append(lead,detail,stock,supply,terms,repair,progress,work,option);
    const render=localWorkRows(heading,'shelf',{supply,repair,work,seal},invoke);
    function update(d,actions,enabled){
        const view=shelfChoices(d,actions);
        for(const [node,value] of [[lead,view.lead],[detail,view.detail],[stock,view.stock],
            [terms,view.terms],[progress,view.progress]])optionalLine(node,value);
        const count=render(view.rows,enabled);
        option.hidden=!count.seal;
        if(option.hidden)option.open=false;
    }
    return {element,update};
}
