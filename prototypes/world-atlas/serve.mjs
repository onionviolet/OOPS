// Development-only, read-only projections of public world definitions.
import {powerConnections,surveyLanes} from './power-connections.mjs';
import {entityLibrary} from './entity-library.mjs';
import {ideaPaths,loadIdeaMaps,resolveIdea,ideaMarks,ideaList,ideasInGame} from './idea-map.mjs';
import {createGameServer,startSave,visitUrl,loreVisitUrl} from './idea-game.mjs';
import {playChoice} from './play-bar.mjs';
import {chaptersOnly, homeScope, limitsFor, scopedIdeas, scopeRecords} from './reading-scope.mjs';
import {trialChoices} from './trial-choices.mjs';
import {loanIdea,loreTrip,readLore} from './lore-reading.mjs';
import {execFile, execFileSync, spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {readFile, writeFile, mkdir, readdir} from 'node:fs/promises';
import {existsSync, readFileSync, openSync, statSync} from 'node:fs';
import {FLAGGED_PLACES} from '../../scripts/atlas/transfer_candidate.mjs';
import {dirname, join} from 'node:path';
import {promisify} from 'node:util';
import {implementation} from './implementation.mjs';
import {encodeSaveFile} from '../../src/save_files.js';
import {registeredBooks} from './library-reading.mjs';
import {readBatchOutputs} from './batch-output-index.mjs';
import {boundedCache} from './bounded-cache.mjs';
import {recordHandoffQuery,handoffsForRecord} from './record-handoffs.mjs';
import {readMeasuredReadiness,readReadinessFollowups} from './reading-readiness.mjs';
import {savedReadingSurvey} from './reading-survey.mjs';
import {loadWorldRules,queryWorldRules} from './world-rules.mjs';
import {loadCheatCatalogue,cheatPlayStatus} from './cheat-catalogue.mjs';
import {readFindSubjects,buildFindIndex,searchAtlas,findWorldChoices} from './atlas-find.mjs';
import {findSystems} from './systems.mjs';
import {loadNativePlayEvidence,loadNativePlayRecord,loadPaidInnEvidence,loadBreakfastEvidence,loadNativePlayHistory} from './atlas-native-evidence.mjs';
import {campaignSequencing} from './campaign-sequencing.mjs';
import {CAMPAIGN_TRACKS} from './campaign-sequencing-tracks.mjs';
import {SNAPSHOT as readinessSnapshot} from './build.mjs';
import {createHash as travelHash} from 'node:crypto';
import {selectRegisteredTravel} from './registered-travel.mjs';
const travelFile=dirname(readinessSnapshot)+'/registered-travel.json';
let travelLeaf=null;
try{if(existsSync(travelFile))travelLeaf=JSON.parse(readFileSync(travelFile,'utf8'));}catch{}
import {readIdeaOwners} from './idea-owners.mjs';
import {readOwnerIdeas} from './owner-ideas.mjs';
import {searchOwnerIdeas} from './owner-idea-search.mjs';
import {saveIdeaHandoff} from './idea-handoffs.mjs';
import {readingReferenceBundle} from './reading-reference-bundle.mjs';
import {prepareHandoff, saveHandoff, readHandoffs, attachImplementationReport, attachNativePlaytest, compareNativePlaytest, compareQueuePlaytests, attachProposalQualification} from './reading-handoffs.mjs';
import {readSnapshot, buildAndPublish, latestProgress, latestBatchCollection, snapshotReaders} from './build.mjs';
import {gameMaking as readGameMaking} from './game-making.mjs';
import {readBatches, batchCommands} from './batch-status.mjs';
import {buildCodex, summary as codexSummary, pageRows as codexPage, readLedger as codexLedger, ledgerNames as codexNames, moveSlots} from './codex.mjs';
import {readCheats, summarize as cheatsSummary, pageCheats} from './cheats.mjs';
import {changesSince} from './changelog.mjs';
import {buildDraft, saveDraft, listDrafts} from './workbench.mjs';
import {Worker} from 'node:worker_threads';
import {readIdeas, summarize as ideasSummary, pageIdeas, pageBoards, rowDetail as ideaRow, familiesOf as ideaFamilies, residueOf as ideaResidue} from './ideas.mjs';
import {LOTM_DISTRICTS, districtCommands, lotmWalkRoute, LOTM_PLACE_KEYS} from '../../src/book_world_lotm_districts.js';
import {brewCommands} from '../../src/book_world_lotm_brew.js';
import {defineActs} from '../../src/book_world_lotm_acts_host.js';
import {charmMaterialActs} from '../../src/lotm_charm_materials.js';
import {tingenSilverWorkshop} from '../../src/lotm_amulet_crafting.js';
import {projectOfficeMaterialActivities,projectHpLibraryActivities,handoffsForActivityReceipt} from './place-activities.mjs';
import {loadPlaceActivityEvidence} from './place-activity-evidence.mjs';
import {playStatus,registeredPlaceStatus,boundActionStatus} from './play-status.mjs';
import {HP_LIBRARY_COMMANDS} from '../../src/hp_library_work.js';
import {molCommands, molEncounters} from '../../src/book_world_mol_actions.js';
import {DEFAULT_DRAFT, DRAFT_FIELDS, compileDraft, exportAuthoredFile} from '../../src/authored_site.js';

import {householdAnimalView} from '../../src/absorb_p23/household/model.js';
import {assetPath,loadPlaces,roughPlaces,homeData,elsewhere,findRows,homeFind,saveReader,trailList} from './home-data.mjs';
import {readDossier, registryBook, recordHistory} from './reader-dossier.mjs';
import {saveFeedback, listFeedback, setStatus} from './reader-feedback.mjs';

const places = LOTM_DISTRICTS.flatMap(d => d.places.map(name => ({
    name, district:d.qlabel, team:d.q2team,
    actions:[...districtCommands,...brewCommands].filter(c => c.location === name && !c.id.startsWith('book.lotm.walk_'))
        .map(c => ({id:c.id, label:c.label, target:c.targetId, requires:c.requires})),
    routes:Object.keys(LOTM_PLACE_KEYS).filter(dest => dest !== name).map(dest => {
        const route = lotmWalkRoute(name,dest);
        return {dest, minutes:route.legs[0].minutes, id:'book.lotm.'+route.id};
    })
})));
const actors = new Map(LOTM_DISTRICTS.map(d => [d.officerId,d.officerLabel]));
const actionsBy = (commands, field) => Object.fromEntries([...Map.groupBy(commands.filter(c => c[field] &&
    !/(?:^|[._-])(?:walk|travel|move)(?:[._-]|$)/.test(c.id)), c => c[field])].map(([id, rows]) => [id,
    rows.map(c => ({id:c.id, label:c.label,...(field==='location'?boundActionStatus(c.label):{})}))]));
const commandsByWorld = {lotm:[...districtCommands,...brewCommands,...defineActs().commands], mol:molCommands,hp:HP_LIBRARY_COMMANDS};
const placeActions = Object.fromEntries(Object.entries(commandsByWorld).map(([world, rows]) => [world, actionsBy(rows, 'location')]));
const receiptRoot = fileURLToPath(new URL('../../', import.meta.url));
const placeActivities={lotm:projectOfficeMaterialActivities(commandsByWorld.lotm,charmMaterialActs(tingenSilverWorkshop).rows,{worldId:'book.lotm.tingen',receipt:loadPlaceActivityEvidence(receiptRoot,'lotm')}),
    hp:projectHpLibraryActivities(HP_LIBRARY_COMMANDS,{worldId:'book.hp.lead.world',receipt:loadPlaceActivityEvidence(receiptRoot,'hp')})};
const personActions = Object.fromEntries(Object.entries(commandsByWorld).map(([world, rows]) => [world, actionsBy(rows, 'targetId')]));
const encounters = molEncounters.flatMap(e => molCommands.filter(c => c.encounterId === e.id).map(c => ({
    name:e.label, place:c.location, target:c.targetId, requires:c.requires,
    actions:molCommands.filter(a => a.actorId === c.targetId && a.location === c.location).map(a=>a.label),
    turns:e.turns.map(t => t.responses.map(r => r.label))
})));
// Explicit comparison fixtures. The text and storage totals come from the home and animal readers.
const observer={animalKnown:true,atHome:true,homeOwned:true,alive:true,controlled:true,homeId:'cottage'};
const target=['first meeting','after play','smoky hearth'].map((stage,i)=>householdAnimalView({
    homeId:'cottage',hearth:{smoke:i===2?1:0,fuelMinutes:0},
    animal:{metAt:0,ageMinutes:i?60:0,mood:i===2?'sheltering':'curious',bond:i?10:0,playVisits:i?1:0,playObject:'yarn',adopted:false}
},observer));
// Read collected batch receipts on each Atlas load. One shared build brings newly collected shards into the views.
const cachedSnap=!process.env.ATLAS_REBUILD&&readSnapshot();
let snap = cachedSnap || buildAndPublish();
let refresh, refreshError, attemptedCollection = 0;
const run = promisify(execFile);
const root = fileURLToPath(new URL('../../', import.meta.url));
const previewBooks = process.env.ATLAS_LOTM_CAST
    ? JSON.parse(execFileSync(process.execPath, [fileURLToPath(new URL('./cast-places.mjs', import.meta.url))], {encoding:'utf8', maxBuffer:64e6}))
    : null;
const currentBooks = (snapshot = snap) => previewBooks ?? snapshot.books;
const registered=registeredBooks();
const outputByBook=boundedCache();
const currentGameMaking = readGameMaking;
const currentTravel = snapshot => selectRegisteredTravel(snapshot,travelLeaf,travelLeaf&&existsSync(readinessSnapshot)?travelHash('sha256').update(readFileSync(readinessSnapshot)).digest('hex'):null);

function refreshAtlas() {
    if (!refresh) refresh = run(process.execPath, [fileURLToPath(new URL('./build.mjs', import.meta.url))], {cwd: root})
        .then(() => {syncSnapshot(); refreshError = null; atlasFindIdeas = undefined;})
        .catch(error => {refreshError = 'Atlas refresh failed. The previous snapshot is still available.'; throw error;})
        .finally(() => {refresh = null;});
    return refresh;
}
function syncSnapshot(){
    const current=readSnapshot();
    if(current && (current.builtAt!==snap.builtAt || current.readerGeneration!==snap.readerGeneration)){
        snap=current;atlasFindIndex=undefined;
    }
}
// The library scanner reads every output line. Share a scan among concurrent
// requests without blocking a chapter change or a fresh throwaway life.
let scanning;
function scanLibrary() {
    return scanning ??= run(process.execPath, [fileURLToPath(new URL('./library-reading.mjs', import.meta.url))],
        {cwd:root, maxBuffer:32e6, timeout:60000}).then(({stdout}) => JSON.parse(stdout))
        .finally(() => { scanning = null; });
}
export async function atlasData() {
    const reading = await scanLibrary();
    const batches = readBatches(reading.keys.map(k => k.key));
    const latestCollectedAt = latestBatchCollection(batches);
    syncSnapshot();
    if (!refresh && latestCollectedAt > Math.max(snap.latestCollectedAt ?? Date.parse(snap.builtAt), attemptedCollection)) {
        attemptedCollection = latestCollectedAt;
        refreshAtlas().catch(() => {});
    }
    const snapshot = snap;
    const {builtAt, commit, dirty, failures, findings, recipes, sources, mechanics, frontier, others, readerGeneration} = snapshot;
    const registeredTravel = currentTravel(snapshot);
    const playEvidence=await loadNativePlayEvidence(root);
    return {registeredTravel, findings, recipes, gameMaking:currentGameMaking(), transfer, snapshot:{builtAt, commit, dirty, failures, readerGeneration:readerGeneration??'legacy'}, sources, mechanics,
        playEvidence:{entries:playEvidence.entries.map(({id,playStatus,playReceipt,playGap})=>({id,playStatus,playReceipt,playGap}))},
        progress: latestProgress(), batches, latestCollectedAt, refreshing:!!refresh, refreshError, reading, readingRequests: loadRequests(),
        frontier:frontier.map(row=>({...row,...registeredPlaceStatus()})), others:others.map(row=>({...row,...registeredPlaceStatus()})),
        books:Object.fromEntries(Object.entries(currentBooks(snapshot)).map(([id,book])=>[id,{...book,
            places:book.places.map(place=>({...place,...registeredPlaceStatus()}))}])),
        library:entityLibrary(places,actors), target, places, placeActions, placeActivities, personActions,
        actors:Object.fromEntries(actors), encounters, fields:DRAFT_FIELDS, draft:DEFAULT_DRAFT, implementation, mapMarksAvailable, creatureRecordAvailable};
}
// Reading requests: the atlas's writeback for the library. Gitignored; nothing runs from it.
const requestFile=process.env.ATLAS_REQUESTS||fileURLToPath(new URL('../../work/atlas-reading-requests.json',import.meta.url));
const loadRequests=()=>existsSync(requestFile)?JSON.parse(readFileSync(requestFile,'utf8')).requests:[];
function readingRoute(world,aspect,reading){
    const keys=reading.keys.filter(k=>k.world===world);
    if(!keys.length||!reading.aspects.includes(aspect))throw Error('Unknown world or mechanic.');
    const names=keys.map(k=>k.key).join(',');
    if(keys.some(k=>k.observedOutputFiles)&&!keys.some(k=>k.shards))return {route:'inspect',next:'Inspect the available batch outputs. Prepared chapter ranges and source availability remain separate; no new reading is inferred.'};
    if(!keys.some(k=>k.held))return {route:'acquire',next:'Check holdings, then the download wishlist (python3 -I scripts/wishlist_queue.py).'};
    if(!keys.every(k=>k.complete)){const open=keys.filter(k=>!k.complete).map(k=>k.key);return {route:'read',next:`Finish the five reading passes for ${open.join(',')}; paid runs need Weibao's yes.`,batch:batchCommands(open)};}
    return {route:'review',next:`node scripts/lead_run/reading_review.mjs --keys ${names} --topic ${aspect} --out work/reading-requests/${world}-${aspect}`};
}
// Placement picks: the atlas's writeback for places. Gitignored; transfer_candidate.mjs turns them into a candidate pack.
let worldRuleCatalogue;
let atlasFindIndex;
let atlasFindIdeas;
export function findIndex() {
    syncSnapshot();
    if(atlasFindIndex)return atlasFindIndex;
    const snapshot=snap;
    atlasFindIndex=(async()=>{
        worldRuleCatalogue??=loadWorldRules(root);
        const subjects=await readFindSubjects({readers:snapshotReaders(snapshot),library:entityLibrary(places,actors),books:currentBooks(snapshot)});
        // One bounded public evidence check per lazy Find index, not per query.
        let playEvidence;
        try{playEvidence=await loadNativePlayEvidence(root);}catch{}
        const cheats=await loadCheatCatalogue(root,playEvidence);
        const index=buildFindIndex({readings:subjects.readings,subjects:subjects.rows,rules:worldRuleCatalogue,cheats,playEvidence,systems:findSystems(snapshot.systems)});
        return {
            ...index,
            sourceScope:{readerFiles:subjects.files,unreadableReaderFiles:subjects.unreadable,playableRoutesUnavailable:!playEvidence},
        };
    })().catch(error=>{
        if(snap===snapshot)atlasFindIndex=null;
        throw error;
    });
    return atlasFindIndex;
}
export function findIdeaRows() {
    return atlasFindIdeas??=buildFindIndex({ideas:readIdeas().rows}).rows.filter(row=>row.type==='ideas');
}
export function qualifyCheatRows(rows,report) {
    return rows.map(row=>({...row,...(row.kind==='candidate'?playStatus():cheatPlayStatus(row.id,row.docStatus,report))}));
}
const handoffDirectory = process.env.ATLAS_HANDOFFS || root+'work/atlas-reading-handoffs';
async function outputPage(key, prefix, pass, kind, offset, explain = false, mentions = false, mentionOffset = 0, snapshot = snap) {
    const book = registered.find(row => row.key === key);
    if (!book) return null;
    const file = join(snapshotReaders(snapshot),book.world+'.json');
    const digest = existsSync(file) ? JSON.parse(await readFile(file,'utf8')) : null;
    const {readOutputRecords} = await import('./output-records.mjs');
    return readOutputRecords(book,{prefix,pass,kind,offset,explain,mentions,mentionOffset},{registry:registered,digest});
}
const picksFile=process.env.ATLAS_PICKS||root+'work/atlas-picks.json', transferDir=root+'work/atlas-transfer';
const loadPicks=()=>existsSync(picksFile)?JSON.parse(readFileSync(picksFile,'utf8')).picks:[];
const lotmPlaces = () => new Map((currentBooks().lotm?.places || []).map(p => [p.id, p]));
const transfer={districts:LOTM_DISTRICTS.map(d=>({id:d.id,label:d.label||d.qlabel||d.id})),flagged:FLAGGED_PLACES};
let running=null;
async function transferState(){
    const runs=[];
    if(existsSync(transferDir))for(const name of (await readdir(transferDir)).filter(n=>n.startsWith('atlas-')||n.startsWith('run-')).sort().reverse().slice(0,8)){
        const dir=transferDir+'/'+name,diffFile=dir+'/diff.json',exitFile=dir+'/exit.txt';
        const row={name,exit:existsSync(exitFile)?Number(readFileSync(exitFile,'utf8')):existsSync(diffFile)?0:null};
        if(existsSync(diffFile)){const d=JSON.parse(readFileSync(diffFile,'utf8')),pl=d.diff.places||{};
            row.diff={added:pl.added?.length||0,removed:pl.removed?.length||0,changed:pl.changed?.length||0,predicted:d.prediction?.predicted??null,lostKeys:d.lostKeys||[]};
            row.candidate='work/atlas-transfer/'+name+'/candidate-cast.json';
            row.adopt=`cp private_packs/lotm-cast/cast.json private_packs/lotm-cast/cast.json.bak-before-atlas-transfer\ncp ${row.candidate} private_packs/lotm-cast/cast.json`;}
        else if(existsSync(dir+'/run.log'))row.error=readFileSync(dir+'/run.log','utf8').trim().split('\n').slice(-3).join(' ');
        runs.push(row);
    }
    const byId = lotmPlaces();
    return {picks:loadPicks().map(p=>({...p,label:byId.get(p.place)?.name})),picksFile:picksFile.replace(root,''),running:!!running,runs};
}
// Author-only routes for source passages. A request under another host name is refused.
const ownHost = req => new RegExp('^(?:127\\.0\\.0\\.1|localhost):' + req.socket.localPort + '$').test(req.headers.host || '');
// The game that opens may be a finished build with no source beside it. Then the
// choices it holds are read from the build itself.
let bundledIdeas;
function builtIdeas() {
    const game = process.env.ATLAS_GAME_ROOT || root, bundle = join(game, 'dist/bundle.js');
    if (existsSync(join(game, 'src')) || !existsSync(bundle)) return ideasInGame(game);
    const {mtimeMs} = statSync(bundle);
    if (bundledIdeas?.mtimeMs !== mtimeMs) bundledIdeas = {mtimeMs,
        found:new Set([...readFileSync(bundle, 'utf8').matchAll(/\bidea:\s*["'`](idea-\d{4})["'`]/g)].map(m => m[1]))};
    return bundledIdeas.found;
}
let ideaGame;
function ideaGamePort() {
    return ideaGame ??= new Promise((done, fail) => {
        const starts = ideaPaths().starts;
        const game = createGameServer({root:process.env.ATLAS_GAME_ROOT || root, starts, fontFile:assetPath, about:(id, at)=>({choice:playChoice(homeFacts?.choices || [], id, at), idea:resolveIdea(loadIdeaMaps(ideaPaths()), id, ideaPaths().base)}), loreTrial:params=>{
            const scope = loreTrip(params);
            if (!scope) return null;
            const save = startSave(starts, loanIdea);
            if (!save) return null;
            return {scope, save, atlasOrigin:'http://127.0.0.1:' + server.address().port};
        }});
        server.on('close', () => game.close());
        game.once('error', fail).listen(0, '127.0.0.1', () => done(game.address().port));
    });
}
async function loreRoute(req, res, url) {
    if (!ownHost(req)) return res.writeHead(403).end();
    const headers = {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'};
    if (url.pathname === '/lore') {
        const page = await readFile(new URL('./lore.html', import.meta.url));
        return res.writeHead(200, {...headers, 'Content-Type':'text/html; charset=utf-8'}).end(page);
    }
    const reading = readLore(url.searchParams);
    if (!reading) return res.writeHead(400, headers).end(JSON.stringify({error:'Choose a chapter from 1 to 3.'}));
    if (url.pathname === '/lore-play') {
        const scope = loreTrip(url.searchParams, reading);
        if (!scope) return res.writeHead(404, headers).end(JSON.stringify({error:'There is no playable clue at this place and chapter.'}));
        if (!startSave(ideaPaths().starts, loanIdea) || !ideasInGame(root).has(loanIdea)) {
            return res.writeHead(404, headers).end(JSON.stringify({error:'Edda’s prepared test life is unavailable. Return to the reading and check the local Atlas idea start.'}));
        }
        return res.writeHead(303, {...headers, Location:loreVisitUrl(await ideaGamePort(), scope)}).end();
    }
    if (url.pathname === '/lore-export') headers['Content-Disposition'] = 'attachment; filename="empty-shelf-chapter-' + reading.through + '.json"';
    return res.writeHead(200, headers).end(JSON.stringify(reading, null, 2));
}
async function ideaRoute(req, res, url) {
    if (!ownHost(req)) return res.writeHead(403).end();
    const json = (code, body) => res.writeHead(code, {'Content-Type':'application/json', 'Cache-Control':'no-store'}).end(JSON.stringify(body));
    const limits = limitsFor(url.searchParams);
    if (!limits) return json(400, {error:'Invalid chapter limit.'});
    const paths = ideaPaths(), map = scopedIdeas(loadIdeaMaps(paths), limits, editionWorld);
    if (url.pathname === '/idea-list') return json(200, {ideas:ideaList(map, builtIdeas())});
    if (url.pathname === '/idea-marks') return json(200, {marks:ideaMarks(map, paths.base, builtIdeas())});
    const id = url.searchParams.get('idea') || '', found = resolveIdea(map, id, paths.base);
    if (!found) return json(404, {error:'No source is recorded for this key on this computer.'});
    const prepared = !!startSave(paths.starts, id), built = builtIdeas().has(id);
    if (url.pathname === '/idea-source') return json(200, {...found, prepared, built});
    if (!built) return json(404, {error:'This idea is not in the game yet.'});
    // The strip above the game needs to know whose choice this is. Without it the game still opens.
    if (!homeFacts) await homeReady().catch(() => null);
    return res.writeHead(302, {Location:visitUrl(await ideaGamePort(), req.socket.localPort, id, prepared, url.searchParams.get('at') || ''), 'Cache-Control':'no-store'}).end();
}
const hasAsset = file => existsSync(new URL(file, import.meta.url));
const mapMarksAvailable = hasAsset('../../src/ui/map_marks.js');
const creatureRecordAvailable = ['../../src/ui/creature_record.js', '../../src/ui/field_record.js', '../../styles/field_record.css'].every(hasAsset);
const assets = {
    '/lore.css':['./lore.css','text/css'],
    '/lore-view.mjs':['./lore-view.mjs','text/javascript'],
    '/creature-record.js':['../../src/ui/creature_record.js','text/javascript'],
    '/kit.js':['../../src/ui/kit.js','text/javascript'],
    '/known_number.js':['../../src/ui/known_number.js','text/javascript'],
    '/number_format.js':['../../src/number_format.js','text/javascript'],
    '/semantic_ink.js':['../../src/ui/semantic_ink.js','text/javascript'],
    '/map-marks.js':['../../src/ui/map_marks.js','text/javascript'],
    '/styles/ui_tokens.css':['../../styles/ui_tokens.css','text/css'],
    '/styles/material_icons.css':['../../styles/material_icons.css','text/css'],
    '/resources/fonts/material-icons/material-icons.woff2':['../../resources/fonts/material-icons/material-icons.woff2','font/woff2'],
    '/resources/fonts/private/msgothic.ttc':['../../resources/fonts/private/msgothic.ttc','font/collection'],
    '/field-record.js':['../../src/ui/field_record.js','text/javascript'],
    '/field-record.css':['../../styles/field_record.css','text/css'],
    '/canvas.css':['./canvas.css','text/css'],
    '/creator-canvas.mjs':['./creator-canvas.mjs','text/javascript'],
    '/canvas-play.mjs':['./canvas-play.mjs','text/javascript'],
    '/idea-view.mjs':['./idea-view.mjs','text/javascript'],
    '/canvas-board.mjs':['./canvas-board.mjs','text/javascript'],
    '/creator-canvas.css':['./creator-canvas.css','text/css'],
    '/atlas-preview.css':['./atlas-preview.css','text/css'],
    '/atlas-preview.mjs':['./atlas-preview.mjs','text/javascript'],
    '/atlas-type.css':['./atlas-type.css','text/css'],
    '/calm.css':['./calm.css','text/css'],
    '/reading-order.mjs':['./reading-order.mjs','text/javascript'],
    '/person-identity.mjs':['./person-identity.mjs','text/javascript'],
    '/home.css':['./home.css','text/css'],
    '/home-view.mjs':['./home-view.mjs','text/javascript'],
    '/home-map.mjs':['./home-map.mjs','text/javascript'],
    '/home-life.mjs':['./home-life.mjs','text/javascript'],
    '/systems-view.mjs':['./systems-view.mjs','text/javascript'],
    '/world-titles.mjs':['./world-titles.mjs','text/javascript'],
    '/system-play/ev2-ev3':['../../docs/representations/evidence/skill-evolution-ev2-ev3-2026-11-26/proof.json','application/json'],
    '/system-play/ev4-ev5':['../../docs/representations/evidence/skill-evolution-ev4-ev5-2026-11-26/proof.json','application/json'],
    '/system-play/ev6':['../../docs/representations/evidence/skill-evolution-armor-ev6-2026-11-26/proof-ev6.json','application/json'],
    '/system-play/sm1':['../../docs/representations/evidence/litrpg-sm1-sm5-2026-11-27/proof-sm1.json','application/json'],
    '/system-play/sm2':['../../docs/representations/evidence/sm2-sm3-rewards-2026-11-29/sm2/proof.json','application/json'],
    '/system-play/sm3':['../../docs/representations/evidence/sm2-sm3-rewards-2026-11-29/sm3/proof.json','application/json'],
    '/system-play/sm7':['../../docs/representations/evidence/sm7-patronage-2026-11-29/proof.json','application/json'],
    '/system-play/sm4':['../../docs/representations/evidence/sm4-role-stack-2026-11-27/proof.json','application/json'],
    '/system-play/sm5':['../../docs/representations/evidence/litrpg-sm1-sm5-2026-11-27/proof-sm5.json','application/json'],
    '/system-play/progression':['../../docs/PROGRESSION_GATE_RULES.md','text/plain; charset=utf-8'],
    '/system-play/census':['../../docs/audits/LITRPG_SYSTEM_CENSUS_2026-11-27.md','text/plain; charset=utf-8'],
    '/canvas.mjs':['./canvas.mjs','text/javascript'],
    '/village-layout.mjs':['./village-layout.mjs','text/javascript'],
    '/creature-layout.mjs':['./creature-layout.mjs','text/javascript'],
    '/book-worlds.mjs':['./book-worlds.mjs','text/javascript'],
    '/other-places.mjs':['./other-places.mjs','text/javascript'],
    '/library-views.mjs':['./library-views.mjs','text/javascript'],
    '/tracked-readings.mjs':['./tracked-readings.mjs','text/javascript'],
    '/reading-output-view.mjs':['./reading-output-view.mjs','text/javascript'],
    '/reading-reference-bundle.mjs':['./reading-reference-bundle.mjs','text/javascript'],
    '/reading-handoffs-view.mjs':['./reading-handoffs-view.mjs','text/javascript'],
    '/handoff-route-export.mjs':['./handoff-route-export.mjs','text/javascript'],
    '/record-handoffs-view.mjs':['./record-handoffs-view.mjs','text/javascript'],
    '/reading-readiness-view.mjs':['./reading-readiness-view.mjs','text/javascript'],
    '/reading-survey-view.mjs':['./reading-survey-view.mjs','text/javascript'],
    '/reader-dossier-view.mjs':['./reader-dossier-view.mjs','text/javascript'],
    '/reader-dossier-timeline.mjs':['./reader-dossier-timeline.mjs','text/javascript'],
    '/campaign-sequencing-view.mjs':['./campaign-sequencing-view.mjs','text/javascript'],
    '/world-rules-view.mjs':['./world-rules-view.mjs','text/javascript'],
    '/cheat-catalogue-view.mjs':['./cheat-catalogue-view.mjs','text/javascript'],
    '/cheat-catalogue.css':['./cheat-catalogue.css','text/css'],
    '/cheat-proof/CTC21':['../../docs/representations/evidence/cheat-starting-insight-normal-2026-11-25/proof.json','application/json'],
    '/cheat-proof/CTC64':['../../docs/representations/evidence/cheat-loaded-dice-normal-2026-11-25/proof.json','application/json'],
    '/power-world-comparison':['../../docs/representations/PROGRESSION_BY_WORLD.md','text/plain; charset=utf-8'],
    '/power-connections-view.mjs':['./power-connections-view.mjs','text/javascript'],
    '/atlas-find-view.mjs':['./atlas-find-view.mjs','text/javascript'],
    '/vision-coverage.mjs':['./vision-coverage.mjs','text/javascript'],
    '/play-status.mjs':['./play-status.mjs','text/javascript'],
    '/world-entry-inventory.mjs':['./world-entry-inventory.mjs','text/javascript'],
    '/atlas-native-evidence-view.mjs':['./atlas-native-evidence-view.mjs','text/javascript'],
    '/paid-inn-evidence-view.mjs':['./paid-inn-evidence-view.mjs','text/javascript'],
    '/breakfast-evidence-view.mjs':['./breakfast-evidence-view.mjs','text/javascript'],
    '/cheat-catalogue-source':['../../docs/CHEAT_CATALOGUE.md','text/plain; charset=utf-8'],
    '/registered-travel.mjs':['./registered-travel.mjs','text/javascript'],
    '/bounded-cache.mjs':['./bounded-cache.mjs','text/javascript'],
    '/idea-owners-view.mjs':['./idea-owners-view.mjs','text/javascript'],
    '/card-world-trial.mjs':['./card-world-trial.mjs','text/javascript'],
    '/idea-owner-references.mjs':['./idea-owner-references.mjs','text/javascript'],
    '/cited-reference-contract.mjs':['./cited-reference-contract.mjs','text/javascript'],
    '/place-activities.mjs':['./place-activities.mjs','text/javascript'],
    '/activity-evidence/lotm-materials':['../../docs/gm/dispatch/procedural-crafting-2026-11-11/LOTM_CHARM_MATERIAL_HANDOFF_2026-11-25.md','text/plain; charset=utf-8'],
    '/activity-evidence/hp-library':['../../docs/gm/dispatch/play-surface-2026-11-14/HARRY_LIBRARY_WORK_2026-11-25.md','text/plain; charset=utf-8'],
    '/tracked-reading-evidence/hp':['../../docs/worlds/harry-potter/SOURCE_LEDGER.md','text/plain; charset=utf-8'],
    '/tracked-reading-evidence/ri':['../../docs/gm/dispatch/cross-world-systems-2026-11-07/READ_AHEAD_USE_2026-11-08.md','text/plain; charset=utf-8'],
    '/tracked-reading-evidence/mol':['../../docs/worlds/mother-of-learning/LIGHT_FORMULA_CORRECTION_2026-11-25.md','text/plain; charset=utf-8'],
    '/atlas-views.mjs':['./atlas-views.mjs','text/javascript'],
    '/implementation-view.mjs':['./implementation-view.mjs','text/javascript'],
    '/transfer-view.mjs':['./transfer-view.mjs','text/javascript'],
    '/scene-choices.mjs':['./scene-choices.mjs','text/javascript'],
    '/scene-collection.mjs':['./scene-collection.mjs','text/javascript'],
    '/scene-variants-view.mjs':['./scene-variants-view.mjs','text/javascript'],
    '/things-views.mjs':['./things-views.mjs','text/javascript'],
    '/unlock-chain-view.mjs':['./unlock-chain-view.mjs','text/javascript'],
    '/people-detail-views.mjs':['./people-detail-views.mjs','text/javascript'],
    '/place-details-view.mjs':['./place-details-view.mjs','text/javascript'],
    '/texture-life.mjs':['./texture-life.mjs','text/javascript'],
    '/census-details-view.mjs':['./census-details-view.mjs','text/javascript'],
    '/codex-views.mjs':['./codex-views.mjs','text/javascript'],
    '/cheats-views.mjs':['./cheats-views.mjs','text/javascript'],
    '/ideas-views.mjs':['./ideas-views.mjs','text/javascript'],
    '/workbench-views.mjs':['./workbench-views.mjs','text/javascript'],
    '/codex-map.mjs':['./codex-map.mjs','text/javascript'],
};
for (let size=7;size<=22;size++) {
    const path='resources/fonts/private/gothic-bitmap-'+size+'.woff2';
    assets['/'+path]=['../../'+path,'font/woff2'];
}
// The map and shelf fetch their data after reading the local chapter limits.
let trail = null;
try { trail = (await import('./trail-routes.mjs')).trailRoute; }
catch (error) { if (error.code !== 'ERR_MODULE_NOT_FOUND') console.error('Turning points are off: ' + error.message); }
// The whole book and In their shoes share the lore files and the same own-computer check.
if (trail) { const {deepRoute} = await import('./deep-routes.mjs'), lore = trail; trail = (req, url) => deepRoute(req, url) ?? lore(req, url, playable); }
let homeFacts = null, homeRows = null;
const homeReady = () => loadPlaces().then(facts => homeFacts = facts);
if (import.meta.main) homeReady().catch(error => console.error('Place facts are not ready: ' + error.message));
const editionWorld = key => registered.find(book => book.key === key)?.world || registered.find(book => book.world === key)?.world || '';
function playable(lore, seen, pack) {
    const paths = ideaPaths();
    return trialChoices(lore, seen, {pack, choices:homeFacts?.choices || [], map:loadIdeaMaps(paths),
        base:paths.base, built:builtIdeas(), ready:id => !!startSave(paths.starts, id)});
}
async function readingStart(req, res, url) {
    const json = (status, body) => res.writeHead(status, {'Content-Type':'application/json', 'Cache-Control':'no-store'}).end(JSON.stringify(body));
    if (!ownHost(req) || !trail) return json(403, {});
    const q = url.searchParams;
    if (!['book','through','event','sign','idea'].every(k => q.getAll(k).length === 1) ||
        !/^[a-z0-9][a-z0-9_-]{0,39}$/i.test(q.get('book'))) return json(400, {});
    if (!homeFacts) await homeReady();
    const answer = trail(req, new URL('/data/lore/' + q.get('book') + '?through=' + encodeURIComponent(q.get('through')), 'http://localhost'));
    const link = answer?.status === 200 && JSON.parse(answer.body).trials?.find(t =>
        t.idea === q.get('idea') && t.event === q.get('event') && t.sign === q.get('sign'));
    if (!link) return json(404, {});
    const game = visitUrl(await ideaGamePort(), req.socket.localPort, link.idea, true, link.place);
    return json(200, {url:game + '&reading=' + req.headers.host.split(':')[0]});
}
function frontDoor(mine) {
    const paths = ideaPaths(), trails = mine && trail ? trailList() : [];
    let map = null;
    try { map = mine ? loadIdeaMaps(paths) : null; } catch { /* the map still opens without book names */ }
    return {trails, data:homeData({snapshot:snap, facts:homeFacts || roughPlaces(snap), map, worldOf:editionWorld, trails, trailOpen:!!trail,
        built:builtIdeas()})};
}
async function homeRoute(req, res, url) {
    const json = body => res.writeHead(200, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'}).end(JSON.stringify(body));
    syncSnapshot();
    if (url.pathname === '/home-save.js') return res.writeHead(200, {'Content-Type':'text/javascript', 'Cache-Control':'no-cache'}).end(await saveReader());
    if (url.pathname === '/home-elsewhere') return json(elsewhere(snap, homeFacts || await homeReady()));
    const limits = limitsFor(url.searchParams);
    if (!limits) return res.writeHead(400).end('Invalid chapter limit.');
    if (url.pathname === '/home-data') {
        if (!homeFacts) await homeReady().catch(() => null);
        return json(homeScope(frontDoor(ownHost(req)), limits).data);
    }
    if (url.pathname === '/home-find') {
        const mine = ownHost(req), stamp = [snap.builtAt, !!homeFacts, mine, JSON.stringify(limits), Math.floor(Date.now() / 30000)].join();
        if (homeRows?.stamp !== stamp) { const {data, trails} = homeScope(frontDoor(mine), limits);
            const books = Object.fromEntries(Object.entries(snap.books || {}).filter(([id]) => !Object.hasOwn(limits, id)));
            homeRows = {stamp, rows:findRows(data, {books}, trails)}; }
        return json({rows:homeFind(homeRows.rows, url.searchParams.get('q') || '')});
    }
    const page = await readFile(new URL('./home.html', import.meta.url), 'utf8');
    // Wait for this browser’s chapter limits before sending book counts and choices.
    return res.writeHead(200, {'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-cache'}).end(page);
}
export const server=createServer(async(req,res)=>{
    try{
        if (req.method === 'GET' && /^\/(?:worlds|home-(?:data|find|elsewhere|save\.js))?(?:\?|$)/.test(req.url)) {
            return await homeRoute(req, res, new URL(req.url, 'http://localhost'));
        }
        if (req.method === 'GET' && req.url.startsWith('/trail-play?')) return await readingStart(req, res, new URL(req.url, 'http://localhost'));
        if (trail) {
            if (!homeFacts && req.url.startsWith('/data/lore/')) await homeReady().catch(() => null);
            const answer = trail(req, new URL(req.url, 'http://localhost'));
            // Passages come from private files, so only this computer's own address may ask.
            if (answer) return ownHost(req) ? res.writeHead(answer.status, answer.headers).end(req.method === 'HEAD' ? undefined : answer.body) : res.writeHead(403).end();
        }
        if (req.method === 'GET' && /^\/lore(?:-(?:reading|export|play))?(?:\?|$)/.test(req.url)) {
            return await loreRoute(req, res, new URL(req.url, 'http://localhost'));
        }
        if(req.method==='GET' && Object.hasOwn(assets,req.url)){
            const [file,type]=assets[req.url];
            const own=new URL(file,import.meta.url), body=await readFile(file.startsWith('../../resources/')?assetPath(file.slice(6))||own:own);
            return res.writeHead(200,{'Content-Type':type}).end(body);
        }
        if (req.method === 'GET' && /^\/idea-(?:source|marks|play|list)(?:\?|$)/.test(req.url))
            return await ideaRoute(req, res, new URL(req.url, 'http://localhost'));
        if (req.method === 'GET' && req.url.split('?')[0] === '/canvas-readings') {
            const {canvasReadings} = await import('./canvas-readings.mjs');
            const result = await canvasReadings(registered, new URL(req.url, 'http://localhost').searchParams);
            return res.writeHead(result ? 200 : 404, {'Content-Type':'application/json','Cache-Control':'no-store'})
                .end(JSON.stringify(result));
        }
        if(req.method === 'GET' && req.url === '/housing-rules'){
            const {lotmRentDefs,LOTM_MOVED_FACT,LOTM_RENT}=await import('../../src/book_world_lotm_duties.js');
            const {LOTM_PENCE}=await import('../../src/book_world_lotm_ids.js');
            const [rent]=lotmRentDefs(LOTM_RENT,{actors:{player:{facts:{[LOTM_MOVED_FACT]:true}}}});
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
                .end(JSON.stringify({...LOTM_PENCE,weekly:rent.dues.amount}));
        }
        if(req.method === 'GET' && req.url === '/study-replay'){
            const {studyReplay}=await import('./hp-study-replay.mjs');
            const result={ordinary:studyReplay(false),prepared:studyReplay(true)};
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(result));
        }
        // The studio desk only needs the published scene index and its reader generation.
        if(req.method === 'GET' && req.url === '/studio-index'){
            syncSnapshot();
            const {builtAt, commit, dirty, failures, readerGeneration, findings, latestCollectedAt, progress} = snap;
            const worlds = (findings?.worlds || []).filter(w=>w.read && w.sceneIndex).map(w=>w.world);
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({
                worlds, snapshot:{builtAt,commit,dirty,failures,readerGeneration:readerGeneration ?? 'legacy'},
                latestCollectedAt, progress:{snapshot:progress?.snapshot}, refreshing:!!refresh, refreshError
            }));
        }
        if(req.method === 'GET' && (req.url === '/data' || req.url.startsWith('/data?'))) {
            const limits = limitsFor(new URL(req.url,'http://localhost').searchParams);
            if (!limits) return res.writeHead(400).end('Invalid chapter limit.');
            const data = scopeRecords(await atlasData(), limits);
            return res.writeHead(200, {'Content-Type':'application/json', 'Cache-Control':'no-store'}).end(JSON.stringify(data));
        }
        if(req.method === 'GET' && req.url === '/snapshot-status') {
            syncSnapshot();
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({
                builtAt:snap.builtAt, refreshing:!!refresh, refreshError,
            }));
        }
        if(req.method === 'POST' && req.url === '/refresh' && req.headers['content-type'] === 'application/json') {
            try {
                await refreshAtlas();
                return res.writeHead(204).end();
            } catch {
                return res.writeHead(500, {'Content-Type':'text/plain'}).end(refreshError);
            }
        }
        const workResource = /^\/implementation\/([a-z0-9-]+)\/(save|design|owner|proof)$/.exec(req.url);
        if(req.method === 'GET' && workResource) {
            const [, id, key] = workResource;
            const work = implementation.find(item => item.id === id);
            if (work && key === 'save') {
                const {scenarioSave} = await import('../../scripts/headless/scenarios.mjs');
                const save = await scenarioSave(work.id);
                return res.writeHead(200, {'Content-Type':'text/plain; charset=utf-8',
                    'Content-Disposition':'attachment; filename="' + id + '.txt"'}).end(encodeSaveFile(save));
            }
            if (work?.references[key]) {
                const text = await readFile(join(root, work.references[key].path));
                return res.writeHead(200, {'Content-Type':'text/plain; charset=utf-8'}).end(text);
            }
        }
        // Codex: /codex lists ledgers, /codex/<ledger> is its summary, /codex/<ledger>/rows pages its rows. Never in /data (C1).
        // WA24 (owned by scripts/check_passage.py): local-text check for one Gu row. JSON goes to the page only; match text is never written to tracked files.
        // WA23 (owned by scripts/gu_move_slots.py): recipe slots for one gu_moves row.
        if(req.method === 'GET' && /^\/codex\/gu_moves\/slots\?/.test(req.url)){
            const id = new URL(req.url,'http://x').searchParams.get('id') || '';
            const out = moveSlots(id);
            return res.writeHead(out ? 200 : 404,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(out || {error:'No slot evidence file.'}));
        }
        const passageUrl=/^\/codex\/(gu_kinds|gu_moves)\/check-passage\?/.exec(req.url);
        if(req.method === 'GET' && passageUrl){
            const id = new URL(req.url,'http://x').searchParams.get('id') || '';
            if(!/^[\w.:-]{1,160}$/.test(id))return res.writeHead(400,{'Content-Type':'application/json'}).end(JSON.stringify({error:'Bad row id.'}));
            execFile('python3',['-I','scripts/check_passage.py','--ledger',passageUrl[1],'--id',id,'--json'],{cwd:root,timeout:30000,maxBuffer:16e6},(err,stdout,stderr)=>{
                if(err)return res.writeHead(502,{'Content-Type':'application/json'}).end(JSON.stringify({error:(stderr||err.message).split('\n').filter(Boolean).pop()||'check_passage failed'}));
                res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(stdout);
            });
            return;
        }
        // Workbench drafts (G4, contract at the top of workbench.mjs): preview, save (never overwrite) and list. Text is built here from the ledger row.
        const rowOf = (ledger, id) => codexNames().includes(ledger) ? codexLedger(ledger).rows.find(r => String(r.id) === id) ?? null : null;
        const draftUrl=/^\/codex\/([a-z0-9_]+)\/draft\?/.exec(req.url);
        if(req.method === 'GET' && draftUrl){
            const id = new URL(req.url,'http://x').searchParams.get('id') || '', row = rowOf(draftUrl[1], id);
            if(!row)return res.writeHead(404,{'Content-Type':'application/json'}).end(JSON.stringify({error:'No such row.'}));
            const codex = snap.codex?.canonical ? snap.codex : (snap.codex = buildCodex());
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(buildDraft(draftUrl[1],row,{canonical:codex.canonical})));
        }
        if(req.method === 'POST' && req.url === '/drafts'){
            let body='';for await(const chunk of req){body+=chunk;if(body.length>2000)throw Error('Request is too large.');}
            const {ledger,id}=JSON.parse(body), row = typeof ledger === 'string' && typeof id === 'string' ? rowOf(ledger, id) : null;
            if(!row)return res.writeHead(404,{'Content-Type':'application/json'}).end(JSON.stringify({error:'No such row.'}));
            const codex = snap.codex?.canonical ? snap.codex : (snap.codex = buildCodex());
            const out = saveDraft(buildDraft(ledger,row,{canonical:codex.canonical}));
            return res.writeHead(out.conflict ? 409 : 201,{'Content-Type':'application/json'}).end(JSON.stringify(out));
        }
        if(req.method === 'GET' && req.url === '/drafts')return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({drafts:listDrafts(rowOf)}));
        const codexUrl=/^\/codex(?:\/([a-z0-9_]+)(\/rows)?)?(?:\?.*)?$/.exec(req.url);
        if(req.method === 'GET' && codexUrl){
            const [, ledger, rows] = codexUrl, json = body => res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(body));
            const codex = snap.codex?.canonical ? snap.codex : (snap.codex = buildCodex()); // a snapshot built before nextAction lacks the canonical list
            if(!ledger)return json({ledgers:codex.ledgers.map(l=>({ledger:l.ledger,rows:l.rows,things:l.things,counts:l.counts}))});
            if(!codexNames().includes(ledger))return res.writeHead(404,{'Content-Type':'text/plain'}).end('No such ledger.');
            if(!rows)return json(codexSummary(codex,ledger));
            const q = new URL(req.url,'http://x').searchParams, entry = codexLedger(ledger);
            return json({...codexPage(ledger,entry.rows,{offset:q.get('offset'),limit:q.get('limit'),state:q.get('state'),q:q.get('q')}),hash:entry.hash});
        }
        // Cheats: /cheats is the summary, /cheats/rows pages catalogue rows (or `status=candidate` sweep rows). Never in /data (C1).
        const cheatsUrl=/^\/cheats(\/rows)?(?:\?.*)?$/.exec(req.url);
        if(req.method === 'GET' && cheatsUrl){
            const data = readCheats(), json = body => res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(body));
            if(!cheatsUrl[1])return json(cheatsSummary(data,{hash:data.hash,files:data.files}));
            const q = new URL(req.url,'http://x').searchParams;
            const page=pageCheats(data,{offset:q.get('offset'),limit:q.get('limit'),q:q.get('q'),status:q.get('status'),world:q.get('world')});
            return json({...page,rows:qualifyCheatRows(page.rows,await loadNativePlayEvidence(root)),hash:data.hash});
        }
        // Ideas: /ideas summary, /ideas/rows, /ideas/row, /ideas/families, /ideas/boards, /ideas/residue (contract at the top of ideas.mjs). Never in /data (C1).
        const ideasUrl=/^\/ideas(?:\/(rows|row|families|boards|residue))?(?:\?.*)?$/.exec(req.url);
        if(req.method === 'GET' && ideasUrl){
            const data = readIdeas(), q = new URL(req.url,'http://x').searchParams, json = body => res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(body));
            const miss = what => res.writeHead(404,{'Content-Type':'text/plain'}).end('No such '+what+'.');
            if(!ideasUrl[1])return json(ideasSummary(data,{hash:data.hash,files:data.files}));
            if(ideasUrl[1] === 'rows')return json({...pageIdeas(data,{offset:q.get('offset'),limit:q.get('limit'),q:q.get('q'),board:q.get('board'),family:q.get('family'),status:q.get('status'),kind:q.get('kind') || 'idea',links:q.get('links'),local:q.get('local')}),hash:data.hash});
            if(ideasUrl[1] === 'row'){const out = ideaRow(data,q.get('id') || ''); return out ? json(out) : miss('idea');}
            if(ideasUrl[1] === 'families')return json(ideaFamilies(data));
            if(ideasUrl[1] === 'boards')return json({...pageBoards(data,{offset:q.get('offset'),limit:q.get('limit'),q:q.get('q'),tier:q.get('tier')}),hash:data.hash});
            const out = ideaResidue(data,q.get('board') || ''); return out ? json(out) : miss('board');
        }
        // Changes: what moved in the atlas's inputs since the previous snapshot (or a given date or commit).
        const changesUrl=/^\/changes(?:\?.*)?$/.exec(req.url);
        if(req.method === 'GET' && changesUrl){
            const since = new URL(req.url,'http://x').searchParams.get('since');
            const body = JSON.stringify(changesSince(snap.changes,since)); // built first: a bad `since` must reach the 400 handler before headers are sent
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(body);
        }
        if(req.method==='GET'&&req.url==='/cheat-catalogue')return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(await loadCheatCatalogue(root,await loadNativePlayEvidence(root))));
        if(req.method==='GET'&&['/native-play-record/taylor','/native-play-record/alden','/native-play-record/ryan','/native-play-record/fang','/native-play-record/fang/away-return','/native-play-record/fang/away-tradeoff'].includes(req.url)){
            const record=await loadNativePlayRecord(fileURLToPath(new URL('../..',import.meta.url)),req.url);
            return res.writeHead(record?200:404,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}).end(JSON.stringify(record));
        }
        if(req.method==='GET'&&req.url==='/native-breakfast-evidence'){
            return res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}).end(JSON.stringify(await loadBreakfastEvidence(root)));
        }
        if(req.method==='GET'&&req.url==='/native-paid-inn-evidence'){
            return res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}).end(JSON.stringify(await loadPaidInnEvidence(root)));
        }
        if(req.method==='GET'&&req.url==='/power-connections'){
            syncSnapshot();
            const books=await powerConnections(snap.systems?.articles||[],snap.findings?.worlds||[]);
            return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(books));
        }
        if(req.method==='GET'&&req.url.startsWith('/power-survey/')){
            const lane=req.url.slice('/power-survey/'.length);
            if(!surveyLanes.includes(lane))return res.writeHead(404).end();
            const notes=await readFile(join(root,'docs/research/power-systems',lane,'SOURCES.md'),'utf8');
            return res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'}).end(notes);
        }
        if(req.method==='GET'&&req.url==='/native-play-evidence'){
            const report=await loadNativePlayEvidence(root);
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(report));
        }
        const historyUrl=/^\/native-play-history\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?$/.exec(req.url);
        if(req.method==='GET'&&historyUrl){
            const [,card,frame]=historyUrl;
            const history=await loadNativePlayHistory(root,card,frame);
            if(!history)return res.writeHead(404,{'Cache-Control':'no-store'}).end();
            const type=frame?(history[0]===0xff?'image/jpeg':'image/png'):'application/json; charset=utf-8';
            return res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
                .end(frame?history:JSON.stringify(history));
        }
        if(req.method==='GET'&&(req.url==='/systems-data'||req.url.startsWith('/system-source/'))){
            syncSnapshot();
            const data=req.url==='/systems-data'?{articles:snap.systems?.articles??[]}:
                (/^\/system-source\/[A-Z]{2}[A-Za-z]*\d+$/.test(req.url)?snap.systems?.sources?.[req.url.slice('/system-source/'.length)]:null);
            return res.writeHead(data?200:404,{'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify(data??{error:'Source record unavailable'}));
        }
        if(req.method==='GET'&&(req.url==='/atlas-find'||req.url.startsWith('/atlas-find?'))){
            const p=new URL(req.url,'http://localhost').searchParams;
            try{const request={q:p.get('q')||'',type:p.get('type')||'all',world:p.get('world')||'',page:Number(p.get('page')||1),readTo:limitsFor(p)};
                // Validate before any corpus work, and keep an empty Find cheap.
                searchAtlas({rows:[],worlds:[]},request);
                let index;
                if(request.q.trim())index=await findIndex();
                else {
                    worldRuleCatalogue??=loadWorldRules(root);
                    const choices=new Map(worldRuleCatalogue.worlds.map(world=>[world.id,world]));
                    for(const world of snap.findings?.worlds||[])if(!choices.has(world.world))choices.set(world.world,{id:world.world,label:world.world});
                    for(const world of Object.keys(currentBooks()))if(!choices.has(world))choices.set(world,{id:world,label:world});
                    index={rows:[],worlds:findWorldChoices([...choices.values()]).sort((a,b)=>a.label.localeCompare(b.label))};
                }
                if(request.q.trim() && ['all','ideas'].includes(request.type) && (!request.world || request.world==='oops-ideas')){
                    index={...index,rows:[...index.rows,...findIdeaRows()],worlds:[...index.worlds,{id:'oops-ideas',label:'OOPS backlogs'}]};
                }
                const result = searchAtlas(index,request);
                // A count of hidden matches would confirm a guess about a later name.
                if (Object.keys(request.readTo).length) {delete result.ahead; result.limited = true;}
                return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({...result,sourceScope:index.sourceScope}));
            }catch{return res.writeHead(400,{'Content-Type':'application/json'}).end(JSON.stringify({error:'Invalid or unavailable Atlas Find query.'}));}
        }
        if(req.method==='GET'&&(req.url.startsWith('/world-rules?')||req.url==='/world-rules'||req.url.startsWith('/world-rule-evidence?'))){
            const query=new URL(req.url,'http://localhost').searchParams;
            worldRuleCatalogue??=loadWorldRules(root);
            try{const page=queryWorldRules(worldRuleCatalogue,{world:query.get('world')||'',q:query.get('q')||'',kind:query.get('kind')||'',record:query.get('record')||'',offset:Number(query.get('offset')||0),limit:Number(query.get('limit')||40)});
                if(req.url.startsWith('/world-rule-evidence?'))return res.writeHead(page.records.length===1?200:404,{'Content-Type':'application/json'}).end(JSON.stringify(page.records.length===1?page.records[0]:{error:'Unknown public rule.'},null,2));
                return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(page));
            }catch{return res.writeHead(400,{'Content-Type':'application/json'}).end(JSON.stringify({error:'Invalid rules query.'}));}
        }
        if(req.method === 'GET' && req.url === '/idea-owners'){
            const handoffs=await readHandoffs(handoffDirectory).catch(()=>({entries:[]}));
            return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(readIdeaOwners(root,handoffs.entries)));
        }
        if(req.method==='GET'&&(req.url==='/idea-owner-ideas'||req.url.startsWith('/idea-owner-ideas?'))){
            const url=new URL(req.url,'http://localhost');
            try{const page=readOwnerIdeas(root,url.searchParams.get('owner'),{idea:url.searchParams.get('idea')});return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(page));}
            catch(error){return res.writeHead(error.status||400,{'Content-Type':'text/plain'}).end(error.message);}
        }
        if(req.method==='GET'&&(req.url==='/idea-owner-search'||req.url.startsWith('/idea-owner-search?'))){
            const url=new URL(req.url,'http://localhost');
            try{const result=searchOwnerIdeas(root,url.searchParams.get('q'),{offset:Number(url.searchParams.get('offset')||0),limit:Number(url.searchParams.get('limit')||25),kind:url.searchParams.get('kind')??''});return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result));}
            catch(error){return res.writeHead(error.status||400,{'Content-Type':'text/plain'}).end(error.message);}
        }
        if(req.method==='POST'&&req.url==='/idea-handoffs'){
            let body='';for await(const chunk of req){body+=chunk;if(body.length>12000)throw Error('Request is too large.');}
            try{
                const result=await saveIdeaHandoff(handoffDirectory,root,JSON.parse(body));
                return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(result));
            }catch(error){return res.writeHead(error.status||400,{'Content-Type':'text/plain'}).end(error.message);}
        }
        if (req.method === 'GET' && req.url.startsWith('/record-handoffs?')) {
            const params=new URL(req.url,'http://localhost').searchParams;
            const target=recordHandoffQuery(Object.fromEntries(['world','view','focus','type'].map(key=>[key,params.get(key)])));
            if(!registered.some(book=>book.world===target.world))return res.writeHead(404).end('Unknown world.');
            const queue=await readHandoffs(handoffDirectory,{root});
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({
                entries:handoffsForRecord(queue.entries,target),unreadable:(queue.unreadable||0)+(queue.unreadableReports||0)+(queue.unreadablePlaytests||0)}));
        }
        if (req.method === 'GET' && req.url.startsWith('/activity-handoffs?')) {
            const query = new URL(req.url,'http://localhost').searchParams;
            const world = query.get('world');
            const activity = Object.hasOwn(placeActivities,world) &&
                placeActivities[world].find(row=>row.id===query.get('activity'));
            if (!activity) return res.writeHead(404).end('Unknown native activity.');
            const queue = await readHandoffs(handoffDirectory);
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({
                entries:handoffsForActivityReceipt(queue.entries,activity.verification.receipt),
                unreadable:(queue.unreadable||0)+(queue.unreadableReports||0),
            }));
        }
        if (req.method === 'GET' && req.url.startsWith('/reading-handoff-links/')) {
            const [book,prefix,pass,kind] = req.url.slice('/reading-handoff-links/'.length).split('/').map(decodeURIComponent);
            const queue = await readHandoffs(handoffDirectory);
            const entries = queue.entries.filter(entry => entry.source.book === book && entry.source.prefix === prefix &&
                entry.source.pass === pass && entry.source.kind === kind).map(entry => ({
                    id:entry.id, route:entry.record.route, fileLines:entry.source.fileLines, contentHash:entry.source.contentHash,
                    reported:Boolean(entry.implementationReports?.length),
                }));
            return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(entries));
        }
        if (req.url === '/reading-handoffs/build-check' && req.method === 'GET') {
            const comparison = await compareQueuePlaytests(handoffDirectory,root);
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(comparison));
        }
        if (req.url === '/reading-handoffs' && req.method === 'GET') {
            return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(await readHandoffs(handoffDirectory,{root})));
        }
        if (req.url === '/reading-survey' && req.method === 'GET') {
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(savedReadingSurvey(registered,readinessSnapshot)));
        }
        if (req.url?.startsWith('/reading-readiness-followups?') && req.method === 'GET') {
            const query=new URL(req.url,'http://localhost').searchParams,world=query.get('world');
            if(!registered.some(book=>book.world===world))return res.writeHead(404).end();
            try{const page=readReadinessFollowups({world,registry:registered,snapshot:readinessSnapshot,digestFile:snapshotReaders(snap)+'/'+world+'.json'},
                {reason:query.get('reason')??'unindexed',offset:Number(query.get('offset')??0),limit:Number(query.get('limit')??25)});
                return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(page));
            }catch{return res.writeHead(400,{'Content-Type':'application/json'}).end(JSON.stringify({error:'Invalid follow-up query.'}));}
        }
        if (req.url?.startsWith('/reading-readiness?') && req.method === 'GET') {
            const world=new URL(req.url,'http://localhost').searchParams.get('world');
            if(!registered.some(book=>book.world===world))return res.writeHead(404).end();
            const summary=readMeasuredReadiness({world,registry:registered,snapshot:readinessSnapshot,digestFile:snapshotReaders(snap)+'/'+world+'.json'});
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(summary));
        }
        if (req.url?.startsWith('/campaign-sequencing?') && req.method === 'GET') {
            const world=new URL(req.url,'http://localhost').searchParams.get('world'),track=CAMPAIGN_TRACKS.find(row=>row.world===world);
            if(!track)return res.writeHead(404).end();
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(campaignSequencing(track,{root,readers:snapshotReaders(snap),snapshot:snap})));
        }
        const qualificationRoute = /^\/reading-handoffs\/([a-f0-9]{64})\/qualifications$/.exec(req.url);
        if (qualificationRoute && req.method === 'POST') {
            if (req.headers['content-type']?.split(';')[0] !== 'application/json' ||
                (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)) return res.writeHead(403).end();
            req.setEncoding('utf8');let body='';
            for await (const chunk of req) {body+=chunk;if(body.length>4096)return res.writeHead(413).end();}
            const result=await attachProposalQualification(handoffDirectory,root,qualificationRoute[1],JSON.parse(body));
            return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result));
        }
        const playtestRoute = /^\/reading-handoffs\/([a-f0-9]{64})\/implementation-reports\/([a-f0-9]{64})\/playtests$/.exec(req.url);
        if (playtestRoute && req.method === 'POST') {
            if (req.headers['content-type']?.split(';')[0] !== 'application/json' ||
                (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)) return res.writeHead(403).end();
            req.setEncoding('utf8'); let body = '';
            for await (const chunk of req) {body += chunk; if (body.length > 4096) return res.writeHead(413).end();}
            const result = await attachNativePlaytest(handoffDirectory,root,playtestRoute[1],playtestRoute[2],JSON.parse(body));
            return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result));
        }
        const buildCheck = /^\/reading-handoffs\/([a-f0-9]{64})\/implementation-reports\/([a-f0-9]{64})\/playtests\/([a-f0-9]{64})\/build-check$/.exec(req.url);
        if (buildCheck && req.method === 'GET') {
            const result = await compareNativePlaytest(handoffDirectory,root,buildCheck[1],buildCheck[2],buildCheck[3]);
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(result));
        }
        const implementationRoute = /^\/reading-handoffs\/([a-f0-9]{64})\/implementation-reports$/.exec(req.url);
        if (implementationRoute && req.method === 'POST') {
            if (req.headers['content-type']?.split(';')[0] !== 'application/json' ||
                (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)) return res.writeHead(403).end();
            req.setEncoding('utf8');
            let body = '';
            for await (const chunk of req) {body += chunk; if (body.length > 10000) return res.writeHead(413).end();}
            const result = await attachImplementationReport(handoffDirectory,root,implementationRoute[1],JSON.parse(body));
            return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result));
        }
        if (req.url === '/reading-handoffs' && req.method === 'POST') {
            if (req.headers['content-type']?.split(';')[0] !== 'application/json' ||
                (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)) return res.writeHead(403).end();
            req.setEncoding('utf8');
            let body = '';
            for await (const chunk of req) {body += chunk; if (body.length > 10000) return res.writeHead(413).end();}
            const request = JSON.parse(body);
            const page = await outputPage(request.book,request.prefix,request.pass,request.kind,request.offset);
            const packet = prepareHandoff(request, page);
            const id = await saveHandoff(handoffDirectory,packet);
            return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({id}));
        }
        if(req.method === 'GET' && req.url.startsWith('/reading-output-records/')){
            const url = new URL(req.url, 'http://localhost');
            const [key,prefix,pass,kind] = url.pathname.slice('/reading-output-records/'.length).split('/').map(decodeURIComponent);
            const snapshot = snap;
            const page = await outputPage(key,prefix,pass,kind,Number(url.searchParams.get('offset')||0),url.searchParams.get('explain') === '1',
                url.searchParams.get('mentions') === '1',Number(url.searchParams.get('mentionOffset')||0),snapshot);
            if (!page) return res.writeHead(404).end('Unknown reading key');
            const result = url.searchParams.get('format') === 'references' ? readingReferenceBundle(page,snapshot) : page;
            return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result));
        }
        if(req.method === 'GET' && req.url.startsWith('/reading-chapter-coverage/')){
            const url = new URL(req.url, 'http://localhost');
            const [key,prefix] = url.pathname.slice('/reading-chapter-coverage/'.length).split('/').map(decodeURIComponent);
            const book = registered.find(row=>row.key===key);
            if(!book)return res.writeHead(404).end('Unknown reading key');
            const file = join(snapshotReaders(snap),book.world+'.json');
            const digest = existsSync(file) ? JSON.parse(await readFile(file,'utf8')) : null;
            const {readChapterCoverage} = await import('./chapter-coverage.mjs');
            const coverage = readChapterCoverage(book,prefix,{registry:registered,digest,complete:url.searchParams.get('complete')==='1'});
            if(!coverage)return res.writeHead(400).end('Invalid chapter range');
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(coverage));
        }
        if(req.method === 'GET' && req.url.startsWith('/reading-outputs/')){
            const url = new URL(req.url,'http://localhost');
            const book=registered.find(b=>encodeURIComponent(b.key)===url.pathname.slice('/reading-outputs/'.length));
            if(!book)return res.writeHead(404).end('Unknown reading key');
            let result = url.searchParams.get('refresh')==='1' ? undefined : outputByBook.get(book.key);
            if(result===undefined)result=outputByBook.set(book.key,JSON.stringify(readBatchOutputs(book,{registry:registered})));
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(result);
        }
        if(req.method === 'GET' && /^\/(?:creatures|studio|classic)(?:\?|$)/.test(req.url)){
            const body=await readFile(new URL(!req.url.startsWith('/creatures') ? './index.html' : '../creature-desk/index.html',import.meta.url));
            return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(body);
        }
        if(req.method === 'POST' && req.url === '/reading-request'){
            let body='';for await(const chunk of req){body+=chunk;if(body.length>2000)throw Error('Request is too large.');}
            const {world,aspect}=JSON.parse(body);
            const reading = await scanLibrary();
            const requests=loadRequests();
            for(const k of reading.keys.filter(k=>k.world===world).slice(0,20))try{saveFeedback({kind:'reread',key:k.key,body:`Atlas reading request: ${aspect}`,author:{type:'human',name:'Atlas reading request'}})}catch{}
            if(!requests.some(r=>r.world===world&&r.aspect===aspect))requests.push({world,aspect,keys:reading.keys.filter(k=>k.world===world).map(k=>k.key),...readingRoute(world,aspect,reading),requestedAt:new Date().toISOString()});
            await mkdir(dirname(requestFile),{recursive:true});
            await writeFile(requestFile,JSON.stringify({note:'Atlas reading requests. Proposals only; nothing runs from this file.',requests},null,1)+'\n');
            return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(requests));
        }
        // Reader dossier (stage 2 join over one book's rows) and the feedback inbox. `?format=agent` adds open feedback, for agents.
        const dossier=/^\/reader-dossier\/([a-z0-9]+)(\?.*)?$/.exec(req.url);
        if(req.method === 'GET' && dossier){
            const book=registryBook(dossier[1]);
            if(!book)return res.writeHead(404,{'Content-Type':'text/plain'}).end('No registry book with that key.');
            const limits = limitsFor(new URL(req.url,'http://localhost').searchParams);
            if (!limits) return res.writeHead(400).end('Invalid chapter limit.');
            if (Object.hasOwn(limits,book.world)) return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
                .end(JSON.stringify({limited:true}));
            const d=readDossier(book);
            d.changes=recordHistory(d);
            if(new URL(req.url,'http://localhost').searchParams.get('format')==='agent')d.feedback=listFeedback({key:book.key});
            else d.feedbackOpen=listFeedback({key:book.key,status:'open'}).length;
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(d));
        }
        if(req.method === 'GET' && /^\/reader-feedback(\?.*)?$/.test(req.url)){
            const q=new URL(req.url,'http://localhost').searchParams;
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(listFeedback({key:q.get('key'),status:q.get('status')})));
        }
        if(req.method === 'POST' && (req.url === '/reader-feedback' || req.url === '/reader-feedback/status')){
            let body='';for await(const chunk of req){body+=chunk;if(body.length>4000)throw Error('Request is too large.');}
            try{
                const input=JSON.parse(body);
                const out=req.url === '/reader-feedback' ? saveFeedback(input) : setStatus(input.id,input.status,{note:input.note,by:input.by});
                return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(out));
            }catch(error){return res.writeHead(400,{'Content-Type':'text/plain'}).end(error.message);}
        }
        // One reader digest per world, fetched when a Things or Making view opens (LOTM's is several MB).
        const reader=/^\/readers\/([a-z0-9-]+)(?:\?.*)?$/.exec(req.url);
        if(req.method === 'GET' && reader){
            syncSnapshot();
            const requested = new URL(req.url,'http://localhost').searchParams.get('generation');
            const current = snap.readerGeneration ?? 'legacy';
            // Only the current or previous published set can be read.
            const previous = snap.previousReaderGeneration ?? 'legacy';
            if (requested && requested !== current && requested !== previous)
                return res.writeHead(409,{'Content-Type':'text/plain'}).end('This Atlas data has expired. Reload the page.');
            const snapshot = requested ? {readerGeneration:requested === 'legacy' ? null : requested} : snap;
            const file=join(snapshotReaders(snapshot),reader[1]+'.json');
            if(!existsSync(file))return res.writeHead(404,{'Content-Type':'text/plain'}).end('No reader digest for this world. Run node prototypes/world-atlas/build.mjs.');
            const limits = limitsFor(new URL(req.url,'http://localhost').searchParams);
            if (!limits) return res.writeHead(400).end('Invalid chapter limit.');
            const raw = await readFile(file);
            const body = Object.hasOwn(limits, reader[1]) ? JSON.stringify(chaptersOnly(JSON.parse(raw), limits[reader[1]])) : raw;
            return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(body);
        }
        if(req.method === 'GET' && req.url === '/transfer')return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(await transferState()));
        if(req.method === 'POST' && req.url === '/pick'){
            let body='';for await(const chunk of req){body+=chunk;if(body.length>2000)throw Error('Request is too large.');}
            const {place,district}=JSON.parse(body);
            if(!lotmPlaces().has(place))throw Error('Unknown place.');
            if(FLAGGED_PLACES[place])throw Error('Not offered: '+FLAGGED_PLACES[place]);
            if(district!=null&&!transfer.districts.some(d=>d.id===district))throw Error('Unknown district.');
            const picks=loadPicks().filter(p=>p.place!==place);
            if(district)picks.push({place,district,pickedAt:new Date().toISOString()});
            await mkdir(dirname(picksFile),{recursive:true});
            await writeFile(picksFile,JSON.stringify({note:'Atlas placement picks. Proposals only; transfer_candidate.mjs builds a candidate from them, and the live pack changes only with Weibao\'s yes.',picks},null,1)+'\n');
            return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({picks}));
        }
        if(req.method === 'POST' && req.url === '/transfer'){
            if(running)throw Error('A candidate build is already running.');
            if(!existsSync(picksFile))throw Error('No picks yet.');
            const out=transferDir+'/atlas-'+new Date().toISOString().replace(/[:.]/g,'-');
            await mkdir(out,{recursive:true});
            const log=openSync(out+'/run.log','w');
            running=spawn(process.execPath,[root+'scripts/atlas/transfer_candidate.mjs','--world','lotm','--picks',picksFile,'--out',out],{cwd:root,stdio:['ignore',log,log]});
            running.on('exit',code=>{writeFile(out+'/exit.txt',String(code??1));running=null;});
            return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({out:out.replace(root,'')}));
        }
        if(req.method === 'POST' && req.url === '/export'){
            let body='';for await(const chunk of req){body+=chunk;if(body.length>16000)throw Error('Draft is too large.');}
            const draft=JSON.parse(body);compileDraft(draft);
            return res.writeHead(200,{'Content-Type':'application/json'}).end(exportAuthoredFile(draft));
        }
        res.writeHead(404).end();
    }catch(e){res.writeHead(e.code==='ENOENT'?404:400,{'Content-Type':'text/plain'}).end(e.code==='ENOENT'?'File unavailable.':e.message);}
});
if (import.meta.main) server.listen(Number(process.env.ATLAS_PORT || 4178),'127.0.0.1',()=>{
    console.log('Atlas listening on http://127.0.0.1:'+server.address().port);
    // The first search reads every world, which takes seconds. Do it before anyone asks, once the first page is out of the way.
    setTimeout(()=>{
        findIndex().catch(()=>{});
        new Worker(new URL('./find-ideas-worker.mjs',import.meta.url)).on('message',rows=>{atlasFindIdeas??=rows;}).on('error',()=>{});
    },4000).unref();
});
