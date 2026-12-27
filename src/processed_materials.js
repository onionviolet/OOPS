// Native adapters from the existing recipe, gathering and harvest owners to
// the shared fabrication law (craft_assembly.js). Actual owners provide
// settled output, consumed keys and played clock; this has no state. Which
// item is made from what, in which unit and with what remainder is pack data
// (craft_assembly_village.js and the other packs), never a branch here.
import {fabricationPack, findProcess, knownFabricationFamily, planPartitionProcess, processYield} from './craft_assembly.js';
import './craft_assembly_packs.js';
import {planProcessedMaterial, readMaterialLineage} from './material_lineage.js';
export {FORGE_OFFCUT, IRON_SLAG} from './craft_assembly_village.js';
export {treatedRecipeQuality} from './material_treatment.js';
const idOf = key => JSON.parse(key).id;
export const nativeLineageFamily = id => knownFabricationFamily(id);
const familiesOf = world => fabricationPack(world)?.families ?? {};

// The native preparation is named for its product. A newly cut piece
// and a reclaimed one can share a grade without sharing a source.
function processedInput(process,key) {
    if(!process?.poolProcessed)return false;
    const value=JSON.parse(key);
    return value.lineage?.history.at(-1)?.process_id===value.id;
}
function trackedInput(process,key) {
    return processedInput(process,key)||readMaterialLineage(key)?.history.at(-1).process_id===process.trackInput;
}

// Piles of one material that would come out the same piece: same grade, condition and treatment, whoever made it and when.
// A lot this world tracks by its own origin (trackInput) stays apart and is only spent when it is chosen.
// The caller has already matched the material's id.
const stockOf=new Map();
function sameStock(world,key) {
    let stock=stockOf.get(key);
    if(!stock){
        const {id,lineage,...rest}=key.startsWith('{')?JSON.parse(key):{};
        stock={from:lineage?.history.at(-1)?.process_id,
            kind:JSON.stringify([Object.entries(rest).sort(([a],[b])=>a<b?-1:1),lineage?.facts?.completeness??'',lineage?.facts?.treatment??''])};
        if(stockOf.size>2000)stockOf.clear();
        stockOf.set(key,stock);
    }
    return stock.from&&fabricationPack(world).processes.some(p=>p.trackInput===stock.from)?key:stock.kind;
}
// Parts with a process of their own say there how they pool. Every other part adds up the same stock.
const addsUp=(world,process,id,resultId)=>!!fabricationPack(world)&&(!process||processYield(process,id)!==resultId);

// One row per grade of prepared stock. Preserve the selected piece, and
// keep ordinary stacks and recovered garments individually addressable.
export function componentChoices(entries,resultId,world,canSpend,retained) {
    const process=findProcess(world,'component',resultId);
    const groups=new Map(),same=new Map(),choices=[];
    for(const entry of entries){
        const key=entry.item.getInventoryKey();
        if(addsUp(world,process,entry.item.id,resultId)&&canSpend(key)){
            // Any of these piles makes the same piece, so one row stands for them all.
            const stock=entry.item.id+sameStock(world,key),row=same.get(stock);
            if(!row){const choice={entry};same.set(stock,choice);choices.push(choice);}
            else if(key===retained)row.entry=entry;
            continue;
        }
        if(!processedInput(process,key)||processYield(process,entry.item.id)!==resultId){
            choices.push({entry});
            continue;
        }
        const group=entry.item.id+'@'+entry.item.quality;
        let choice=groups.get(group);
        if(!choice){
            choice={entry,cuts:[],held:0};
            choices.push(choice);
            groups.set(group,choice);
        }
        if(!canSpend(key)){choice.held+=entry.count;continue;}
        if(!choice.cuts.length||key===retained)choice.entry=entry;
        choice.cuts.push({item_key:key,count:entry.count});
    }
    for(const choice of groups.values())choice.cuts.sort((a,b)=>a.item_key<b.item_key?-1:a.item_key>b.item_key?1:0);
    return choices;
}

// Component stock pools compatible lots: the selected lot goes first, then
// other spendable lots of the same item in stable key order, when the
// world's process for this component pools its inputs.
export function componentInputLots(inventory, selectedKey, resultId, world, canSpend) {
    const selected = inventory[selectedKey];
    if (!selected?.count || !canSpend(selectedKey)) return [];
    const rows = [{item_key: selectedKey, count: selected.count}];
    const process = findProcess(world, 'component', resultId);
    if (addsUp(world, process, selected.item.id, resultId)) {
        const stock = sameStock(world, selectedKey);
        for (const key of Object.keys(inventory).sort()) {
            if (key !== selectedKey && inventory[key].item.id === selected.item.id && inventory[key].count && canSpend(key) && sameStock(world, key) === stock)
                rows.push({item_key: key, count: inventory[key].count});
        }
        return rows;
    }
    if (!process.pool) return rows;
    // A marked lot opts into this process. Choosing an ordinary stack
    // keeps the original single-stack spend, even with reclaimed stock.
    if (process.trackInput && !trackedInput(process,selectedKey)) return rows;
    const cut=processedInput(process,selectedKey);
    for (const key of Object.keys(inventory).sort()) {
        if (key !== selectedKey && inventory[key].item.id === selected.item.id && inventory[key].count) {
            if (process.trackInput && inventory[key].item.quality !== selected.item.quality) continue;
            if (cut && !processedInput(process,key)) continue;
            if (!canSpend(key)) continue;
            rows.push({item_key: key, count: inventory[key].count});
        }
    }
    return rows;
}

export function allocateComponentLots(lots, required) {
    const allocations = [];
    for (const row of lots) {
        if (required === 0) break;
        const count = Math.min(row.count, required);
        allocations.push({item_key: row.item_key, count});
        required -= count;
    }
    if (required !== 0) throw Error('Selected component material is no longer sufficient.');
    return allocations;
}

// A component process with remainders (the forge) settles here when its
// first allocation is that process's own stock; otherwise the native
// grant stands.
export function forgeAxeHeadOutputs({resultId, allocations, stock, crafted, clock, world}) {
    const process = findProcess(world, 'component', resultId);
    if (!process?.remainders || processYield(process, idOf(allocations[0].item_key)) !== resultId) return null;
    return planPartitionProcess(process, {resultId, allocations, stock, crafted, clock, world, families: familiesOf(world)}).outputs;
}
// Pooled components without remainders (medium handles) stay traceable
// after the native quality roll. Legacy stacks still supply stock.
export function componentCraftEntries({parsedKey, allocations, crafted, rolls, clock, world}) {
    const rows = Object.entries(crafted).map(([quality, count]) => ({quality: Number(quality), count}));
    const process = findProcess(world, 'component', parsedKey.id);
    // A process may record a particular origin while leaving older stock
    // and ordinary purchases stackable exactly as before.
    if (process?.trackInput && allocations.some(row=>trackedInput(process,row.item_key))) {
        // Match each roll to just its share of stock. A second pair made
        // from plain leather must not inherit the first pair's receipt.
        const remaining=allocations.map(row=>({...row}));
        const outputs=new Map();
        for(const quality of rolls ?? rows.flatMap(row=>Array(row.count).fill(row.quality))) {
            const taken=allocateComponentLots(remaining,process.product.unitsPerItem);
            for(const row of taken) {
                remaining[0].count-=row.count;
                if(!remaining[0].count)remaining.shift();
            }
            const tracked=taken.some(row=>trackedInput(process,row.item_key));
            const key=tracked?planPartitionProcess(process,{resultId:parsedKey.id,allocations:taken,
                crafted:{[quality]:1},clock,world,families:familiesOf(world)}).outputs[0].item_key:
                JSON.stringify({...parsedKey,quality});
            outputs.set(key,(outputs.get(key)??0)+1);
        }
        if(remaining.length)throw Error('Component stock exceeds the selected patterns.');
        return [...outputs].map(([item_key,count])=>({item_key,count}));
    }
    if (process && !process.remainders && !process.trackInput) {
        return planPartitionProcess(process, {resultId: parsedKey.id, allocations, crafted, clock, world,
            families: familiesOf(world)}).outputs;
    }
    return rows.map(({quality, count}) => ({item_key: JSON.stringify({...parsedKey, quality}), count}));
}

// Gathering owns the draw and quantity. This attaches its actual location and
// activity to the awarded lot using the same native lineage key as other sources.
export function gatheredIronKey({id, count, world, location, activity, clock}) {
    const row = fabricationPack(world)?.gathered?.find(g => g.ids.includes(id));
    if (!row) return null;
    const source = JSON.stringify({id: row.source, location, activity});
    return planProcessedMaterial({
        stock: {[source]: count}, inputs: [{item_key: source, count}],
        output: {id, family: row.family, count},
        process: {id: row.process, revision: row.revision, at: clock, world_id: world, parameters: {location, activity}},
        sourceFacts: {[source]: {origin_world: world}}
    }).item_key;
}

// The native smelting result determines what settles; the process row says
// what each attempt's ore holds, what becomes slag and what a failed
// reduction traps. Fuel is a spent support outside the ore balance.
export function smeltIronOutputs({resultId, recipeId, count, attempts, allocations, clock, world}) {
    const process = findProcess(world, 'attempts', resultId);
    if (!process || recipeId !== resultId) return null;
    return planPartitionProcess(process, {resultId, allocations, count, attempts, clock, world, families: familiesOf(world)}).outputs;
}

export function harvestedMaterialOutput(specimen, output, context) {
    const sourceKey = JSON.stringify({id:'harvested-carcass',specimen:specimen.key});
    const plan = planProcessedMaterial({stock:{[sourceKey]:1},inputs:[{item_key:sourceKey,count:1}],
        output:{id:JSON.parse(output.item_key).id,family:nativeLineageFamily(JSON.parse(output.item_key).id),count:output.count,quality:output.quality,completeness:output.completeness},
        process:{id:`harvest.${output.part}`,revision:1,at:context.clock,world_id:'base.frontier',parameters:{skill:context.skill,tool:context.tool,part:output.part,yield:output.count}},
        sourceFacts:{[sourceKey]:{born:specimen.born,origin_world:'base.frontier',evidence:{specimen:structuredClone(specimen),processed_at:context.clock}}},
        // One real carcass yields several parts under the existing harvest law.
        yieldRatio:{numerator:output.count,denominator:1}});
    return {...output,item_key:plan.item_key};
}
export function recipeMaterialOutput({resultId,count,quality,allocations,recipeId,clock,world}) {
    const family=nativeLineageFamily(resultId);
    const stock=Object.fromEntries(allocations.map(r=>[r.item_key,r.count]));
    const process=findProcess(world,'recipe',resultId);
    if(process && recipeId===resultId) {
        return planPartitionProcess(process,{resultId,allocations,count,clock,world,families:familiesOf(world)}).outputs[0].item_key;
    }
    if(!family || !allocations.some(r => readMaterialLineage(r.item_key))) return null;
    return planProcessedMaterial({stock,inputs:allocations,output:{id:resultId,family,count,...(quality!=null?{quality}:{})},
        process:{id:recipeId,revision:1,at:clock,world_id:world,parameters:{yield:count}}}).item_key;
}
// This records the exact existing recipe allocator's chosen decrements BEFORE
// it spends them. It never chooses a substitute, reserves stock or rolls output.
export function allocatedRecipeInputs(materials, requirements, attempts) {
    const spent=new Map();
    for(let i=0;i<requirements.length;i++) {
        let left=(materials[i].need??requirements[i].count)*attempts;
        for(const row of materials[i].items) {
            const key=row.item.getInventoryKey(),take=Math.min(row.count-(spent.get(key)||0),left);
            if(take>0){spent.set(key,(spent.get(key)||0)+take);left-=take;}
            if(left<=0)break;
        }
        if(left>0)throw Error('Selected material stock changed before processing.');
    }
    return [...spent].map(([item_key,count])=>({item_key,count}));
}
export function lineagePresentation(key,clock) {
    const l=readMaterialLineage(key);if(!l)return null;
    const process=l.history.at(-1),observations=[],visited=new Set([key]),seenObservations=new Set();
    function visit(lineage) {
        for(const e of lineage.history) for(const input of e.inputs) {
            const specimen=input.facts?.evidence?.specimen;
            for(const o of specimen?.observations||[]) {
                // Two preparations of one source can meet again in a recipe.
                // Keep both causal parents, but display each source reading once.
                const identity=JSON.stringify([specimen.key,o]);
                if(seenObservations.has(identity))continue;
                seenObservations.add(identity);
                observations.push({at:o.at,min:o.ageEstimate.min,max:o.ageEstimate.max,skill:o.skill,freshness:o.freshness,integrity:o.integrity});
            }
            if(!visited.has(input.item_key)) {
                visited.add(input.item_key);
                const parent=readMaterialLineage(input.item_key);if(parent)visit(parent);
            }
        }
    }
    visit(l);
    // A3: the lot's path from harvest to this piece, newest step last, in plain words.
    const NAMES={'hide.smoked':'smoked','hide.oiled':'oiled','mender.fit_tool':'fitted on a frame','mender.bind':'bound','mender.fine_lining':'cut as lining'};
    const grade=f=>[f?.completeness,f?.quality!=null&&f.quality+'%'].filter(Boolean).join(' ');
    const chain=[];
    const walk=(lineage,depth)=>{
        if(depth>6)return;
        for(const e of lineage.history){
            // A step with no player word for it is left out rather than shown by its program name.
            const pelts=e.inputs.filter(i=>{try{return !['Rough wood log','Lamp oil'].includes(JSON.parse(i.item_key).id);}catch{return false;}});
            for(const i of pelts){const parent=readMaterialLineage(i.item_key);if(parent&&parent!==lineage)walk(parent,depth+1);}
            const from=pelts.map(i=>[i.count,grade(i.facts)].filter(Boolean).join(' ')).join(', ');
            const p=e.parameters||{};
            if(NAMES[e.process_id])chain.push(`${NAMES[e.process_id]} from ${from}${p.fit!=null?` (fit ${p.fit}‰, ${p.outcome||'full'})`:''}`);
        }
    };
    walk(l,0);
    return {process:process.process_id,at:process.at,parents:process.inputs.length,observations,chain:[...new Set(chain)],
        // A mixed output has batch provenance, not an invented exact birth of
        // each unit. Old readings remain observations of their original source.
        note:'One processed cohort. Split units retain this batch history; unlike cohorts remain separately selectable.',
        elapsed:Math.max(0,clock-process.at)};
}
