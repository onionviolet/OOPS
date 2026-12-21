// Project only carried choices and the last durable receipt. This is a second
// entrance to the native salvage transaction, not another inventory or clock.
import {canonicalDurabilityKey} from '../../absorb_e2/durability.js';
import {garmentPattern, garmentSources, ratGarments, wolfGarments} from './garments.js';
import {componentInputLots} from '../../processed_materials.js';
import {SALVAGE, leatherYield, quoteSalvage, recoveryRecipe, salvageTerms} from './salvage.js';

function selected(rows, key) {
    // A vanished selection must not become a different, now solitary copy.
    return rows.find(r => r.key === key) || (key == null && rows.length === 1 ? rows[0] : null);
}
function explainYield(offer, pattern, tools) {
    const grade = offer.toolQuality, pieces = pattern?.count ?? wolfGarments.Shirt.count;
    const at = q => leatherYield(pieces, offer.condition, offer.skillLevel, q);
    const sound = at(SALVAGE.fullQuality);
    const other=tools.filter(t=>t.quality>=SALVAGE.minimumQuality && t.condition>0 && t.key!==offer.toolKey);
    if (other.length===1 && at(other[0].quality)!==offer.outputCount) {
        const count=at(other[0].quality);
        return 'Your quality '+other[0].quality+' kit would recover '+count+(count===1?' piece.':' pieces.');
    }
    if (offer.outputCount < sound) return 'Loose binding loses one piece. A quality 60 kit would recover ' + sound + '.';
    if (offer.outputCount > sound) return 'Fine binding saves one extra piece.';
    if (offer.outputCount===pieces-1 && at(SALVAGE.minimumQuality)<sound) return 'A loose kit loses one piece. This is the most you can save.';
    if (offer.outputCount === pieces - 1) return 'One piece stays in the seams, even with a finer kit.';
    if (grade < SALVAGE.fullQuality) return 'A quality 60 kit would recover the same amount here.';
    if (at(SALVAGE.minimumQuality) < sound) return 'Sound binding saves one piece over a loose kit.';
    return '';
}
export function leatherworkView(inventory, host, wear, maker, selection = {}) {
    if (!host) return null;
    const tools=[],garments=[];
    for (const [key, row] of Object.entries(inventory)) {
        const id = row.item?.id;
        if (!(row.count > 0)) continue;
        if (id === SALVAGE.tool) tools.push({key, quality:row.item.quality, condition:wear.condition(key), count:row.count});
        if (recoveryRecipe(id)) garments.push({key, id, quality:row.item.quality, count:row.count,
            copy:JSON.parse(key).e2_instance, condition:wear.condition(key)});
    }
    const saved=host.history();
    const receipts=Object.values(saved?.receipts||{});
    const receipt=receipts.at(-1);
    // A survey kit goes into the ordinary stack. Keep the shortcut to
    // the last *leather* lot, with that reclaim's own source and tool.
    const leather=receipts.findLast(r=>r.recipe!==SALVAGE.craft);
    if (!tools.length && !receipt) return null;
    const kit=selected(tools,selection.toolKey),item=selected(garments,selection.itemKey);
    const view={tools,garments,kit,item,receipt};
    if(saved?.learned){
        const vests=garments.filter(g=>g.id==='Leather vest');
        view.survey={hasVest:vests.length>0,hasLog:inventory[SALVAGE.log]?.count>0,carried:inventory[SALVAGE.output]?.count||0,
            selected:!!item?.copy && vests.includes(item) && selection.surveyFor===item.key};
    }
    if(leather&&selection.open) {
        if(receipt!==leather)view.lastReclaim=leather;
        // No product inference from possession, name or grade. Two identical
        // pairs may have been made from different pieces of leather.
        const made=Object.keys(inventory).filter(key=>inventory[key].count>0 && garmentSources(JSON.parse(key).lineage)
            .some(source=>source.receipt===leather.id));
        if(made.length===1) {
            const key=made[0],{id,quality}=inventory[key].item;
            view.made={key,id,quality};
        }
    }
    // The shortcut reviews the actual recovered lot. A purchase of the
    // same material must never claim to have come from this receipt.
    const patternKnown=selection.open && host.canCraft('Shoes');
    if (leather && patternKnown && inventory[leather.outputKey]?.count) {
        const key=leather.outputKey,material=inventory[key].item.id;
        const pattern=[ratGarments.Shoes,wolfGarments.Shoes].find(row=>row.material_id===material);
        if(pattern && host.known(material)) {
            const lots=componentInputLots(inventory,key,pattern.result_id,maker.world,host.canSpend);
            const pieces=lots.reduce((n,row)=>n+row.count,0);
            if(pieces)view.shoes={pieces,need:pattern.count,material,key};
        }
    }
    if (maker.world!=='base.frontier'||maker.location!=='Village') view.reason='Return to the Village workbench.';
    else if (maker.blocked) view.reason=maker.blocked;
    else if (!tools.length) view.reason='Carry a leatherworking kit to reclaim another garment.';
    else if (!kit) view.reason='Choose the kit to use.';
    else if (kit.condition<=0 || kit.quality<SALVAGE.minimumQuality) view.reason='Choose a working kit of quality 40 or more.';
    else if (!garments.length) {
        if(!view.survey)view.reason='Bring a spare Leather vest, or unequip a cheap leather vest, pants or shoes.';
    }
    else if (!item) view.reason='Choose a garment.';
    else if (selection.open) {
        const c=host.context();
        if (c.favorites?.[item.key] || c.favorites?.[canonicalDurabilityKey(item.key)])
            view.reason='This garment is a favorite. Unmark it in Inventory first.';
        else if (!item.copy) view.inspect=true;
        else {
            try {
                const recipe=recoveryRecipe(item.id);
                const request={itemKey:item.key,toolKey:kit.key,sequence:c.state.sequence};
                const quote=quoteSalvage(c,{recipe,...request});
                const material=JSON.parse(quote.outputKey).id;
                if(view.survey && recipe===SALVAGE.salvage){
                    // Keep the comparison even if the log was spent elsewhere.
                    // Never turn a blocked survey request into a dismantling.
                    view.survey.alternative={count:quote.outputCount,bounty:quote.bounty.coin};
                    if(view.survey.selected){
                        const make=quoteSalvage(c,{recipe:SALVAGE.craft,...request});
                        view.action={recipe:make.recipe,terms:salvageTerms(make),minutes:make.duration,
                            material:JSON.parse(make.outputKey).id,count:make.outputCount,bounty:make.bounty.coin};
                        return view;
                    }
                }
                const shoes=recipe===SALVAGE.reclaim?ratGarments.Shoes:wolfGarments.Shoes;
                const pieces=Object.keys(inventory).filter(key=>inventory[key].item?.id===material && inventory[key].item.quality==null && host.canSpend(key))
                    .reduce((n,key)=>n+inventory[key].count,0);
                view.action={recipe,terms:salvageTerms(quote),minutes:quote.duration,material,
                    count:quote.outputCount,why:explainYield(quote,garmentPattern(item.id),tools),bounty:quote.bounty.coin,
                    shoes:patternKnown && pieces<shoes.count ?
                        (pieces+quote.outputCount>=shoes.count?'Enough for Shoes.':'One short of Shoes.'):null,
                    lesson:recipe===SALVAGE.salvage && !saved?.learned};
            } catch(error) {view.reason=error.message;}
        }
    }
    return view;
}
