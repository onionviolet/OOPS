import {createMemoryDomain} from './person_memory.js';
import {calendarMinutes} from './world_rhythm.js';
import {deferSimulationRender} from './simulation_render.js';
// One synchronous lifecycle. Native clock, transaction and storage owners stay outside.
export function createDomainRegistry() {
    const domains=new Map(),ownsCache=new Map(),commandGuards=new Map();
    let orderedDomains;
    function ordered() {
        if(orderedDomains)return orderedDomains;
        const result=[],visiting=new Set(),seen=new Set();
        function visit(id) {
            if(seen.has(id))return;
            const d=domains.get(id);if(!d)throw Error(`Missing domain dependency: ${id}`);
            if(visiting.has(id))throw Error(`Domain dependency cycle: ${id}`);
            visiting.add(id);for(const dep of d.deps??[])visit(dep);
            visiting.delete(id);seen.add(id);result.push(d);
        }
        for(const id of domains.keys())visit(id);
        return orderedDomains=Object.freeze(result);
    }
    function registerDomain(domain) {
        if(!domain||typeof domain.id!=='string'||!domain.id||domains.has(domain.id))throw Error('Domain needs a unique id.');
        if(domain.deps!=null&&(!Array.isArray(domain.deps)||domain.deps.some(id=>typeof id!=='string')))throw Error('Invalid domain dependencies.');
        for(const hook of ['initialState','save','validate','migrate','load','stage','tick','refresh','projection','ownsItemKey','moves'])if(domain[hook]!=null&&typeof domain[hook]!=='function')throw Error(`Invalid domain hook: ${hook}`);
        // Snapshot registration metadata so later caller edits cannot change the
        // lifecycle graph or command routing. Domain closure state stays owned.
        const commands=domain.commands && Object.freeze(Object.fromEntries(Object.entries(domain.commands).map(([name,command])=>
            [name,command && typeof command==='object'?Object.freeze({...command}):command])));
        const guardEntries=Object.entries(domain.commandGuards||{});
        if(guardEntries.some(([id,guard])=>!id||typeof guard!=='function'))throw Error('Invalid command guard.');
        if(domain.commandGuards)for(const [id,guard] of guardEntries) {
            const guards=commandGuards.get(id)||[];commandGuards.set(id,[...guards,guard]);
        }
        domains.set(domain.id,Object.freeze({...domain,
            ...(domain.deps?{deps:Object.freeze([...domain.deps])}:{}),
            ...(domain.panels?{panels:Object.freeze([...domain.panels])}:{}),
            ...(commands?{commands}:{})}));
        orderedDomains=undefined;ownsCache.clear();
        return domain;
    }
    return Object.freeze({registerDomain,
        list:()=>[...ordered()],
        initialize:()=>{for(const d of ordered())if(d.initialState)d.load?.(d.initialState());},
        save:envelope=>{for(const d of ordered()){if(!d.save)continue;const slice=d.save(envelope);if(slice!==undefined)envelope[d.id]=slice;}return envelope;},
        validate:envelope=>{for(const d of ordered())d.validate?.(envelope[d.id],envelope);return envelope;},
        load:envelope=>{for(const d of ordered()){if(!d.load)continue;const slice=Object.hasOwn(envelope,d.id)?envelope[d.id]:d.initialState?.();d.load(d.migrate?d.migrate(slice,envelope):slice,envelope);}},
        // Before a plan is written: a domain may add its own keyed rows from what the plan settled (thought rows from a
        // creature's window). Keyed, so a write that fails and is retried adds nothing twice. Never called on render.
        stage:plan=>{for(const d of ordered())d.stage?.(plan);},
        tick:minutes=>{for(const d of ordered())d.tick?.(minutes);},
        // Display only: native publications (ticks, commands, save ownership, restore end) redraw panels
        // through the existing simulation render batch. No timer and no second refresh path.
        refresh:()=>{for(const d of ordered())if(d.refresh&&!deferSimulationRender(d.refresh,d.refresh))d.refresh();},
        mountPanels:()=>{for(const d of ordered())for(const mount of d.panels??[])mount();},
        useItem:key=>{for(const d of ordered()){const command=d.commands?.useItem;if(!command?.accepts(key))continue;const quote=command.quote(key);if(!quote.eligible)throw Error(quote.reason);command.execute(quote);return true;}return false;},
        // The reason the owner's Use would refuse now, or '': the same quote the press itself reads.
        useBlocked:key=>{for(const d of ordered()){const command=d.commands?.useItem;if(command?.accepts(key)){const quote=command.quote(key);return quote.eligible?'':quote.reason;}}return '';},
        // A domain-owned native item key is restored verbatim; its owner resolves and validates it.
        // Owners decide from the key text alone; inventory checks ask per key many times
        // a tick, so answers are cached until the domain set changes (T3).
        ownsItemKey:key=>{const hit=ownsCache.get(key);if(hit!==undefined)return hit;const v=ordered().some(d=>d.ownsItemKey?.(key)===true);if(ownsCache.size>=5000)ownsCache.clear();ownsCache.set(key,v);return v;},
        commandGuardReasons:(state,command,context)=> (commandGuards.get(command.id)||[]).flatMap(guard=>{
            const reasons=guard(state,command,context)||[];
            if(!Array.isArray(reasons)||reasons.some(reason=>typeof reason!=='string'))throw Error('Invalid command guard result.');
            return reasons;
        }),
        // F3 seam (agent default 2026-12-09): the moves an observer's own view offers now, as quotes.
        // Opt-in: a domain lists rows {name,label,eligible,reason} from its own quote; a read, never a write.
        // Apply stays with the domain's command (AR7 re-quotes), reached through the player's own controls.
        quoteMoves:(observer='player')=>{if(observer!=='player')throw Error('Only the player observer lists moves.');
            return ordered().flatMap(d=>(d.moves?.(observer)??[]).map(row=>{
                if(!row||typeof row.name!=='string'||!row.name||typeof row.label!=='string'||typeof row.eligible!=='boolean'||typeof row.reason!=='string')throw Error(`Invalid move from ${d.id}.`);
                return Object.freeze({id:`${d.id}.${row.name}`,domain:d.id,name:row.name,label:row.label,eligible:row.eligible,reason:row.reason});}));},
        command:(id,name)=>domains.get(id)?.commands?.[name],
        project:(id,...args)=>domains.get(id)?.projection?.(...args)
    });
}
export const domainRegistry=createDomainRegistry();
export const registerDomain=domainRegistry.registerDomain;

// Envelopes without a game calendar (tests, partial saves) validate with no future-day bound.
const memoryDay = envelope => { try { return Math.floor(calendarMinutes(envelope?.['current time']) / 1440); } catch { return Number.MAX_SAFE_INTEGER; } };
const memoryDomain = createMemoryDomain({day: memoryDay});
// An empty memory writes no save key, so saves without memories keep their shape.
const memorySave = () => { const slice = memoryDomain.save(); return Object.keys(slice.holders).length ? slice : undefined; };
registerDomain({...memoryDomain, save: memorySave, commands:{...memoryDomain.commands, read:memoryDomain.read, publish:memoryDomain.load}});
