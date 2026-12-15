import {planProcessedMaterial} from '../../material_lineage.js';

// Shared with the native Tinkering patterns. A Cheap leather vest uses
// wolf rat leather. Dismantling it cannot produce wolf leather.
export const ratLeather = 'Piece of wolf rat leather';
const pattern = (result_id, count, material_id=ratLeather) => Object.freeze({material_id, count, result_id});
export const ratGarments = Object.freeze({
    Shirt: pattern('Cheap leather vest', 5),
    Pants: pattern('Cheap leather pants', 3),
    Shoes: pattern('Cheap leather shoes', 2),
});
export const wolfLeather = 'Piece of wolf leather';
export const wolfGarments = Object.freeze({
    Shirt: pattern('Leather vest',5,wolfLeather),
    Shoes: pattern('Leather shoes',2,wolfLeather),
});
export const garmentPattern = id => Object.values(ratGarments).find(row => row.result_id === id);

// A garment can be made, unpicked and made again. Keep a bounded reference
// to its physical copy here. The receipt retains both complete keys, including
// the previous generation of work, without recursively quoting it inside each
// new inventory key. The kit is retained and contributes no units of leather.
export function reclaimedLot({id,consumedKey,toolKey,outputCount},at) {
    const garment=JSON.parse(consumedKey),kit=JSON.parse(toolKey);
    const input=JSON.stringify({id:garment.id,quality:garment.quality,e2_instance:garment.e2_instance});
    const pattern=garment.id===wolfGarments.Shirt.result_id?wolfGarments.Shirt:garmentPattern(garment.id);
    return planProcessedMaterial({
        stock:{[input]:1},inputs:[{item_key:input,count:1}],
        sourceFacts:garment.lineage?{[input]:garment.lineage.facts}:{},
        output:{id:pattern.material_id,family:'animal-hide',count:outputCount},
        yieldRatio:{numerator:pattern.count-1,denominator:1},
        process:{id:'mender.reclaim',revision:1,at,world_id:'base.frontier',
            parameters:{receipt:id,kitQuality:kit.quality,kitAt:kit.lineage?.history.at(-1)?.at}},
    }).item_key;
}

export function leatherOrigin(key) {
    const source=JSON.parse(key).lineage?.history.at(-1);
    if(source?.process_id!=='mender.reclaim')return null;
    const garment=JSON.parse(source.inputs[0].item_key);
    if(!(garmentPattern(garment.id)||garment.id===wolfGarments.Shirt.result_id)||!/^e2\.\d+$/.test(garment.e2_instance))return null;
    return {id:garment.id,copy:garment.e2_instance.slice(3),
        quality:source.parameters.kitQuality,receipt:source.parameters.receipt};
}
export function garmentSources(lineage) {
    if(lineage?.family!=='leather-clothing')return [];
    return lineage.history.at(-1).inputs.flatMap(input=>{
        const origin=leatherOrigin(input.item_key);
        return origin?[{count:input.count,...origin}]:[];
    });
}

// Several cuts can share a work minute. Their individual harvests still
// distinguish them. Reveal only the material, grade and recorded times.
export function cutHistory(key) {
    const {id,quality,lineage}=JSON.parse(key);
    const cut=lineage?.history.at(-1);
    if(![ratLeather,wolfLeather].includes(id)||cut?.process_id!==id)return null;
    const inputs=cut.inputs.map(input=>{
        const parent=JSON.parse(input.item_key);
        return {id:parent.id,count:input.count,at:parent.lineage?.history.at(-1)?.at,quality:parent.quality};
    });
    return {id,quality,at:cut.at,inputs};
}
