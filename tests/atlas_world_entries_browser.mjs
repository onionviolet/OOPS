import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';
import {NATIVE_WORLD_ENTRIES} from '../prototypes/world-atlas/world-entry-inventory.mjs';

const out=resolve(process.argv[3]||'.local/atlas-entry/proof'),build=resolve(process.argv[4]||'.local/atlas-entry/game');
await mkdir(out,{recursive:true});
const atlas=process.argv[2]||'http://127.0.0.1:4203',game=await serve(build);
const test=new Session({url:game.url+'?test_hooks=1',wall:new Date(2026,11,3,9).getTime(),seed:31,opTimeout:30000});
const snapshots=[],errors=[];
try {
    await test.start();await test.open();
    const p=test.page, view=await test.context.newPage();
    view.on('pageerror',e=>errors.push(e.message));
    p.on('pageerror',e=>errors.push(e.message));
    await p.evaluate(()=>simulationTestHooks.pause());
    const manifest=await p.request.get(game.url+'/private_packs/manifest.json');
    assert.equal(manifest.status(),404);
    await openPanel(p,'beginning');
    const options=await p.getByRole('combobox',{name:'Optional world and life'}).locator('option').evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>[n.value,n.textContent])));
    await openPanel(p,'capability-runs');
    const capabilities=p.locator('#capability_runs_view');
    const capabilityLabels=await capabilities.locator('[data-capability-run]').evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>[n.dataset.capabilityRun,n.textContent])));
    for(const entry of NATIVE_WORLD_ENTRIES){
        if(entry.kind==='typed-beginning')assert.equal(options[entry.packId],entry.choice);
        if(entry.kind==='capability-run')assert.ok(capabilityLabels[entry.runId]?.includes(entry.choice),entry.id);
    }
    console.log('Beginning and Capability menus matched');
    const clean=await test.browser.newContext();
    const independent=await clean.newPage();
    await independent.goto(game.url);
    await independent.getByText('Choose a different life',{exact:true}).click();
    const clerk=NATIVE_WORLD_ENTRIES.find(e=>e.id==='lotm');
    assert.equal(await independent.getByRole('option',{name:clerk.choice,exact:true}).count(),1);
    await clean.close();
    await p.keyboard.press('Escape');
    console.log('Title chooser matched');
    const local=p.locator('#location_actions_div');
    await p.locator('[data-nearby-verb="talk:villageElder"]').click();
    for(const key of ['hello','what happened','ask to leave 1','need to'])await local.locator(`.talk-view [data-topic-id="${key}"]`).click();
    await p.locator('#center_mode_back').click();
    await test.step(3);
    await p.locator('#workspace_navigation select').selectOption('notebook');
    await p.locator('[data-notebook-view="here"]').click();
    const host=p.locator('#feature_expansion_panel');
    if(!await host.evaluate(n=>n.open))await host.locator(':scope > summary').click();
    const mol=host.locator(':scope > div > details').filter({has:p.locator('summary').filter({hasText:/Mother of Learning/})}).first();
    if(!await mol.evaluate(n=>n.open))await mol.locator(':scope > summary').click();
    await p.locator('[data-action-legibility-key="action:book.mol.chart"] button.action-legibility__button').click();
    const practice=p.locator('[data-action-legibility-key="action:book.mol.begin_late_practice"] button.action-legibility__button');
    assert.match(await practice.innerText(),/Begin Cyoria’s later practice as Zorian/);

    console.log('Cyoria Notebook matched');
    await view.goto(atlas+'/#worlds');
    await view.locator('main').getByText(/worlds with native routes listed/).waitFor();
    const summary=await view.locator('main').getByText(/worlds with native routes listed/).innerText();
    assert.match(summary,new RegExp('^'+NATIVE_WORLD_ENTRIES.length+' worlds'));
    await view.screenshot({path:join(out,'worlds-1920.png')});
    const report=await (await view.request.get(atlas+'/native-play-evidence')).json();
    for(const entry of NATIVE_WORLD_ENTRIES){
        console.log('Atlas',entry.id);
        const id=entry.evidenceHref.split('/').at(-1), receipt=report.entries.find(row=>row.id===id);
        assert.equal(receipt.playStatus,'Playable',entry.id);
        await view.goto(atlas+'/#world/'+entry.id+'/entry');
        const main=view.locator('main');
        await main.getByRole('heading',{name:entry.label,exact:true}).waitFor();
        assert.ok(await main.getByText('Distributable game entry',{exact:true}).isVisible());
        assert.ok(await main.getByText('Playable',{exact:true}).isVisible());
        assert.ok(await main.getByText(entry.route,{exact:true}).isVisible());
        assert.equal(await main.locator('a').getAttribute('href'),entry.evidenceHref);
        snapshots.push({world:entry.id,kind:entry.kind,choice:entry.choice,card:id,build:receipt.playReceipt.build});
        if(entry.id==='lotm'){
            assert.match(await main.innerText(),/developer campaign and canon cast beginning require local private assets/);
            await view.screenshot({path:join(out,'tingen-private-scope-1920.png')});
        }
        if(entry.id==='twi'){
            await view.setViewportSize({width:1536,height:864});
            await view.screenshot({path:join(out,'inn-entry-1536.png')});
            await main.locator('a').click();
            await view.waitForURL('**/#workbench/play-evidence/'+id);
            await main.getByText(receipt.title,{exact:true}).first().waitFor();
            await view.screenshot({path:join(out,'inn-proof-1536.png')});
        }
    }
    assert.deepEqual(errors,[]);
    const bundleSha256=createHash('sha256').update(await readFile(join(build,'dist/bundle.js'))).digest('hex');
    await writeFile(join(out,'proof.json'),JSON.stringify({bundleSha256,summary,manifestStatus:manifest.status(),
        gameChoices:{typed:Object.fromEntries(NATIVE_WORLD_ENTRIES.filter(e=>e.packId).map(e=>[e.packId,options[e.packId]])),
            capability:Object.fromEntries(NATIVE_WORLD_ENTRIES.filter(e=>e.runId).map(e=>[e.runId,e.choice])),clerk:clerk.choice,cyoria:await practice.innerText()},
        atlas:snapshots,errors},null,2)+'\n');
} finally {await test.close();await game.close();}
