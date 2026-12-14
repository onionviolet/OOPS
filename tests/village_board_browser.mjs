// node tests/village_board_browser.mjs BUILD_DIRECTORY [DISPOSABLE_VILLAGE_SAVE]
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {serve,launchChrome} from '../scripts/perf/lib.mjs';

const [, , build, input]=process.argv;
assert.ok(build,'Pass the rebuilt game directory');
const host=await serve(build), browser=await launchChrome();
try {
    const page=await browser.newPage({viewport:{width:1920,height:1080}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    if(input) await page.addInitScript(save=>localStorage.setItem('save data',save),await readFile(input,'utf8'));
    await page.goto(host.url+'?test_hooks=1',{timeout:180000});
    await page.waitForFunction(()=>window.simulationTestHooks,null,{timeout:180000});
    const play=page.locator('#loading_screen_play_button');
    if(await play.isVisible()) await play.click();
    const confirm=page.locator('#hero_creation_panel_confirmation');
    if(await confirm.isVisible()) await confirm.click();
    const board=page.locator('[data-village-board=true]');
    await board.waitFor({state:'visible'});
    await page.evaluate(async()=>{simulationTestHooks.pause();await document.fonts.ready;});
    const routes=page.locator('#center_mode_content [data-nearby-group=exits]');
    const artwork=page.locator('.scene-place-head .village-sky'),review=page.locator('.village-work button');
    // Check before interacting. A Playwright click scrolls a hidden return into view.
    const reachable=async (element,label,selector='button')=>{
        await element.waitFor({state:'visible'});
        const hidden=await element.evaluate((node,selector)=>[...node.querySelectorAll(selector)].filter(b=>{
            if(!b.getClientRects().length)return false;
            const r=b.getBoundingClientRect();
            return [r.top+2,r.bottom-2].some(y=>!b.contains(document.elementFromPoint(r.left+r.width/2,y)));
        }).map(b=>b.textContent),selector);
        assert.deepEqual(hidden,[],label);
    };
    const group=async kind=>{
        if(kind==='exits') {await routes.waitFor({state:'visible',timeout:3000});return;}
        const tab=board.locator('[data-board-group="'+kind+'"]');
        if(await tab.isVisible()) await tab.click();
        await board.locator('[data-nearby-group="'+kind+'"]').waitFor({state:'visible'});
    };
    const showTravel=async busy=>{
        const show=page.getByRole('button',{name:/^Show me: Clear the (wolf rats in the Infested field|Nearby cave)/});
        if(!await show.isVisible())return;
        const name=(await show.getAttribute('aria-label')).includes('Infested field')?'Infested field':'Nearby cave';
        const go=page.locator('[data-nearby-verb="go:'+name+'"]');
        if(busy)assert.equal(await go.isVisible(),false,'Start with a different group open');
        const before=await page.evaluate(()=>simulationTestHooks.clock());
        await show.press('Enter');
        assert.equal(await page.evaluate(()=>simulationTestHooks.clock()),before);
        assert.ok(await go.evaluate(b=>b===document.activeElement),'Show me focuses the existing travel control');
        await reachable(go.locator('..'),'Suggested route');
        assert.equal(await page.locator('#gear_workshop').isVisible(),busy,'Keep the current work open');
        console.log('Show me',name,busy?'beside workshop':'in Actions');
    };
    const showElder=async()=>{
        // Reports hides the original banner. Press the button the player sees.
        const guide=page.getByRole('button',{name:/^Show me: (Talk to Old Hesk|The (field|cave) is clear|Ask the elder)/});
        if(!input)assert.ok(await guide.isVisible(),'A first visit points to the elder');
        if(!await guide.isVisible())return;
        await board.locator('[data-board-group=exits]').click();
        const talk=board.locator('[data-nearby-verb="talk:villageElder"]');
        const before=await page.evaluate(()=>simulationTestHooks.clock());
        await guide.press('Enter');
        assert.equal(await page.evaluate(()=>simulationTestHooks.clock()),before);
        assert.ok(await talk.evaluate(b=>b===document.activeElement&&!b.disabled),'Show me focuses Talk in People');
        assert.ok(await page.locator('#gear_workshop').isVisible(),'Keep the current task open');
        assert.equal(await board.locator('.nearby-context-detail').isVisible(),false,'Guidance leaves the directory open');
        await reachable(talk.locator('..'),'Talk to the elder');
        await talk.press('Enter');
        await page.locator('#talk_view_host button[data-topic-id]:enabled').first().waitFor({state:'visible'});
        await page.locator('#center_mode_back').press('Enter');
        await page.locator('#gear_workshop').waitFor({state:'visible'});
        await reachable(board.locator('.nearby-groups'),'Keep Ways out beside the original task');
        assert.ok(await board.locator('[data-board-group=exits]').isVisible());
        // An inspection the player requested should survive a hint.
        await board.locator('[data-inspect-nearby="villageElder"]').press('Enter');
        await guide.press('Enter');
        const inspected=board.locator('[data-focus-action="talk:villageElder"]');
        assert.ok(await inspected.evaluate(b=>b===document.activeElement),'Respect an open elder inspection');
        await board.locator('[data-nearby-back]').press('Enter');
        console.log('Elder guide beside workshop',await guide.getAttribute('aria-label'));
    };
    const checkReview=async width=>{
        const current=()=>page.evaluate(()=>{
            const h=simulationTestHooks;
            return JSON.stringify([h.clock(),h.snapshot().inventories.person.main_character]);
        });
        await reachable(page.locator('.village-work'),'Return to work');
        const before=await current();
        const section=await review.getAttribute('data-review-work');
        await review.press('Enter');
        const panel=page.locator('#gear_workshop');
        await panel.waitFor({state:'visible'});
        await page.waitForTimeout(400);
        assert.equal(await artwork.isVisible(),false);
        const heading=panel.locator('[data-workshop-section="'+section+'"] > :is(summary,h3)').first();
        assert.ok(await heading.evaluate(n=>{
            const r=n.getBoundingClientRect();
            return n===document.activeElement&&n.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
        }),'Workshop opens on the visible review heading');
        assert.ok(before===await current(),'Review must not spend time or change the pack');
        if(section!=='repairer') {
            assert.ok(await panel.locator('[data-workshop-section=binding]').evaluate(n=>n.open));
            if(section.startsWith('method-'))assert.ok(await heading.evaluate(n=>n.parentElement.open));
            const lot=panel.getByLabel('Raw hide for binding');
            if(width===1366&&await lot.isVisible()&&await lot.locator('option').count()>2) {
                // A live quote refresh replaces the disclosure, even with the same stock.
                await page.evaluate(()=>advanceTicks(1,{render:true}));
                assert.ok(await heading.evaluate(n=>n===document.activeElement),'Keep review focus across a tick');
                const initial=await lot.inputValue();
                const second=await lot.locator('option').nth(2).getAttribute('value');
                await lot.focus();
                await lot.selectOption({index:2});
                assert.ok(await lot.evaluate(n=>n===document.activeElement),'Keep keyboard focus on the chosen hide');
                assert.equal(await lot.inputValue(),second,'The exact second harvest remains selected');
                assert.ok(await lot.evaluate(n=>n.scrollHeight<=n.clientHeight),'The batch number must fit');
                const firstFold=panel.locator('[data-quoted-action="bind:fold"]');
                if(section==='binding'&&await firstFold.isVisible()&&!await panel.locator('[data-workshop-section^="method-"]').count()) {
                    // Choosing a lot adds several rows below the existing picker.
                    // The loss or blocker must be readable before pressing Fold.
                    assert.ok(await lot.evaluate(n=>{
                        const seen=el=>{
                            const r=el.getBoundingClientRect();
                            return [r.top+2,r.bottom-2].every(y=>el.contains(document.elementFromPoint(r.left+r.width/2,y)));
                        };
                        return seen(n)&&seen(document.getElementById('binding-fold'));
                    }),'See both the picker and the cost of the first fold above Back');
                }
                const repeat=panel.locator('[data-workshop-section="'+section+'"] [data-quoted-action^="repeat-"]');
                if(section.startsWith('method-')&&await repeat.isVisible()&&await repeat.isEnabled()) {
                    assert.ok(await repeat.evaluate(b=>{
                        advanceTicks(1,{render:true});
                        return b.isConnected;
                    }),'An unchanged repeat quote keeps its button across a tick');
                    assert.ok(await lot.evaluate(n=>n===document.activeElement),'A new minute keeps the hide picker active');
                }
                await lot.selectOption(initial);
            }
        }
        console.log(width,'review',section,await page.locator('#center_mode_content').evaluate(c=>({top:c.scrollTop,range:c.scrollHeight-c.clientHeight})));
        await page.locator('#center_mode_back').click();
        await routes.waitFor({state:'visible'});
        assert.ok(await review.evaluate(b=>b===document.activeElement),'Return to the review button');
        assert.equal(await page.locator('#center_mode_content').evaluate(c=>c.scrollTop),0);
    };
    const fit=async label=>{
        await page.waitForTimeout(250);
        const result=await board.evaluate(node=>{
            const shell=node.closest('.workspace-module-body'), box=shell.getBoundingClientRect();
            const buttons=[...node.querySelectorAll('button')].filter(b=>b.getClientRects().length);
            const clipped=buttons.filter(b=>{
                const r=b.getBoundingClientRect();
                return r.top<box.top-1||r.bottom>box.bottom+1||r.left<box.left-1||r.right>box.right+1||
                    [r.top+2,r.top+r.height/2,r.bottom-2].some(y=>!b.contains(document.elementFromPoint(r.left+r.width/2,y)));
            });
            const journal=document.querySelector('#journal_div')?.closest('.workspace-module');
            return {buttons:buttons.length,clipped:clipped.map(b=>b.innerText),
                scroll:[shell.scrollTop,shell.scrollHeight-shell.clientHeight,shell.scrollWidth-shell.clientWidth],
                journal:journal?.getBoundingClientRect().height||0};
        });
        console.log(label,result);
        assert.deepEqual(result.clipped,[]);
        assert.deepEqual(result.scroll,[0,0,0]);
        if(input) assert.ok(result.journal>70,'Keep the populated Journal visible');
    };
    const inspect=async (label,subject)=>{
        const detail=board.locator('.nearby-context-detail');
        await detail.waitFor({state:'visible'});
        const name=await subject.locator('strong').textContent();
        const introduction=new Map([
            ['villageElder',['Old Hesk','elder','Old Hesk, the village elder']],
            ['oldCraftsman',['Wend','craftsman','Wend, the old craftsman']],
            ['villageTrader',['Dunstan','trader','Dunstan, the village trader']]
        ]).get(await subject.getAttribute('data-inspect-nearby'));
        if(introduction&&await subject.getAttribute('data-village-introduction')){
            assert.equal(name,introduction[0]);
            assert.equal(await subject.locator('small').textContent(),introduction[1]);
            assert.equal(await subject.getAttribute('aria-label'),introduction[2]);
            assert.equal(await detail.locator('h3').innerText(),introduction[2]);
        }else assert.equal(await detail.locator('h3').innerText(),name);
        const result=await detail.evaluate(pane=>{
            const shell=pane.closest('.workspace-module-body');
            const hidden=[...pane.querySelectorAll('button,h3,p')].filter(el=>{
                if(!el.getClientRects().length)return false;
                const b=el.getBoundingClientRect();
                return [b.top+2,b.bottom-2].some(y=>!el.contains(document.elementFromPoint(b.left+b.width/2,y)));
            });
            return {hidden:hidden.map(el=>el.innerText),scroll:[shell.scrollTop,shell.scrollWidth-shell.clientWidth],
                journal:document.querySelector('#journal_div')?.closest('.workspace-module').clientHeight||0};
        });
        console.log(label,result);
        assert.deepEqual(result.hidden,[],label);
        assert.deepEqual(result.scroll,[0,0],label);
        if(input)assert.ok(result.journal>70,'Journal stays visible during inspection');
    };
    const checkProcessing=async()=>{
        const nav=page.locator('#workspace_navigation select').first();
        if(!await nav.locator('option[value="carcass-processing"]').count())return;
        await nav.selectOption('carcass-processing');
        const panel=page.locator('#harvest_panel');
        await panel.waitFor();
        if(!await panel.evaluate(n=>n.open))await panel.locator('summary').first().press('Enter');
        const auto=panel.locator('[data-harvest=auto]');
        const target=panel.locator('[data-harvest-target]');
        const before=await auto.elementHandle();
        const tick=async()=>{
            await page.evaluate(()=>advanceTicks(2,{render:true}));
            await page.waitForTimeout(650);
        };
        if(await target.isVisible()) {
            const initial=await target.inputValue();
            await target.fill('3');
            await tick();
            assert.equal(await target.inputValue(),'3','A forecast update must keep the typed stop count');
            assert.ok(await target.evaluate(n=>n===document.activeElement),'Keep typing into the same control');
            await target.fill(initial);
        }
        await auto.focus();
        await tick();
        assert.ok(await before.evaluate(n=>n.isConnected&&n===document.activeElement),'Keep the processing checkbox through live updates');
        await fit('Here beside processing');
        await page.locator('#center_mode_back').press('Enter');
        await routes.waitFor();
    };
    const checkCarriedTool=async()=>{
        // Wend gives the player a tool before they gather the first log.
        const axe=page.locator('#inventory_content_div > [data-character_item*="Old axe"]').first();
        if(!await axe.isVisible())return;
        await axe.focus();
        await axe.locator('.item_name').click();
        const detail=page.locator('#proto23_item_detail');
        const equip=detail.locator('[data-shell-item-action=equip]');
        await equip.waitFor();
        assert.ok(await board.isVisible(),'Inspecting a tool in Actions keeps Here above Journal');
        const describedBy=await axe.getAttribute('aria-describedby');
        assert.ok(describedBy&&await axe.evaluate((row,id)=>row.querySelector('.item_tooltip')?.id===id,describedBy),
            'Closing a preview restores the focused tool description');
        const button=await equip.elementHandle();
        await page.evaluate(()=>advanceTicks(2,{render:true}));
        await page.waitForTimeout(450);
        assert.equal(await axe.getAttribute('aria-describedby'),describedBy,'Keep the focused item description');
        assert.ok(await button.evaluate(n=>n.isConnected),'An unchanged item keeps its Equip button');
        await showTravel(false);
        if(!await page.locator('[data-nearby-group=exits]').isVisible())await board.locator('[data-board-group=exits]').click();
        await reachable(page.locator('[data-nearby-group=exits]'),'Ways out with a carried tool open');
        await fit('Here beside an item');
        // More actions stays folded. Only the primary commands are on screen.
        await reachable(equip.locator('..'),'Item controls beside Here',':scope > button');
        await detail.getByRole('button',{name:'Close item'}).press('Enter');
        await routes.waitFor({state:'visible'});
    };
    for(const [width,height] of [[1920,1080],[1536,864],[1280,800],[1366,768]]) {
        await page.setViewportSize({width,height});
        await page.waitForTimeout(450);
        await group('exits');
        await reachable(routes,width+' ways out');
        if(width===1920)await showTravel(false);
        assert.ok(await artwork.isVisible(),'Show the Village at rest');
        if(!input)assert.equal(await review.isVisible(),false,'A new life has no work to resume');
        if(await review.isVisible()&&(width===1366||width===1920))await checkReview(width);
        assert.equal(await page.locator('[data-nearby-group=exits]').count(),1);
        assert.match(await routes.innerText(),/min away · arrive/);
        if(await routes.locator('[data-nearby-verb="go:Infested field"]').count())assert.match(await routes.innerText(),/Not safe/);
        assert.equal(await board.locator('[data-nearby-group=exits]').count(),0);
        const firstExit=await routes.locator('[data-nearby-kind=exit]').first().elementHandle();
        for(const kind of ['people','services','exits']) {
            await group(kind);
            await fit(width+' '+kind);
            if(kind==='services') {
                const workshop=board.locator('[data-nearby-verb="gear-workshop"]');
                const bounds=await board.boundingBox();
                if(width===1920) {
                    const wrapped=await board.locator('[data-nearby-kind=person] strong').evaluateAll(names=>
                        names.filter(n=>n.offsetHeight>1.5*parseFloat(getComputedStyle(n).lineHeight)).map(n=>n.textContent));
                    assert.deepEqual(wrapped,[],'Village names fit beside Talk at desktop width');
                }
                await workshop.press('Enter');
                await page.locator('#gear_workshop').waitFor({state:'visible'});
                await board.locator('[data-nearby-group=exits]').waitFor({state:'attached'});
                assert.ok(await board.evaluate((b,e)=>b.contains(e),firstExit),'Keep the same exits while the center is in use');
                await fit(width+' workshop');
                const busy=await board.boundingBox();
                assert.equal(busy.x,bounds.x,'Here stays in place during workshop use');
                assert.equal(busy.width,bounds.width);
                if(width===1920) {
                    const elder=board.locator('[data-inspect-nearby="villageElder"]');
                    const origin=await elder.boundingBox();
                    await elder.press('Enter');
                    await inspect('Workshop and inspection',elder);
                    await fit('Directory beside the workshop');
                    assert.deepEqual(await elder.boundingBox(),origin,'Keep names in place when inspecting');
                    await reachable(workshop.locator('..'),'Gear workshop during inspection');
                    await board.locator('[data-nearby-back]').press('Enter');
                }
                if(width===1366) {
                    await showTravel(true);
                    await showElder();
                    await group('services');
                }
                await page.locator('#center_mode_back').click();
                await page.waitForTimeout(300);
                assert.ok(await workshop.evaluate(b=>b===document.activeElement),'Workshop origin regains focus');
            }
        }
        assert.ok(await routes.evaluate((n,e)=>n.contains(e),firstExit));
        const exit=routes.locator('[data-nearby-kind=exit]').first();
        await exit.press('Enter');
        await inspect(width+' inspected exit',exit);
        await board.locator('[data-nearby-back]').click();
        assert.ok(await exit.evaluate(b=>b===document.activeElement),'Exit regains focus');
        await exit.press('ArrowDown');
        await page.keyboard.press('Escape');
        assert.ok(await routes.locator('[data-nearby-kind=exit]').nth(1).evaluate(b=>b===document.activeElement),'Arrow navigation stays among routes');
        await group('people');
        const people=board.locator('[data-nearby-kind=person]');
        await people.first().press('Enter');
        await inspect(width+' inspected person',people.first());
        if(width===1920)await fit('Directory with details');
        await board.locator('[data-nearby-next]').press('Enter');
        await inspect(width+' next person',people.nth(1));
        await board.locator('[data-nearby-previous]').press('Enter');
        await board.locator('[data-nearby-back]').press('Enter');
        assert.ok(await people.first().evaluate(b=>b===document.activeElement),'Return to the previous person');
        await people.first().press('ArrowDown');
        await page.keyboard.press('Escape');
        await page.waitForTimeout(250);
        assert.ok(await people.nth(1).evaluate(b=>b===document.activeElement),'Return to the inspected person');
        if(width===1366) {
            await checkProcessing();
            await checkCarriedTool();
        }
    }
    const focusedExit=page.locator('[data-nearby-verb="go:Wild willow stand"]');
    await focusedExit.focus();
    await page.evaluate(()=>document.documentElement.style.zoom='1.25');
    await page.waitForTimeout(500);
    const narrowExits=board.locator('[data-board-group=exits]');
    if(await narrowExits.isVisible()) {
        assert.ok(await focusedExit.evaluate(b=>b===document.activeElement&&b.checkVisibility()),'A route moving to Here keeps focus');
    }
    await group('services');
    await fit('125%');
    const tabShown=await narrowExits.isVisible();
    if(tabShown) {
        await narrowExits.click();
        await fit('125% exits');
    }
    await reachable(page.locator('[data-nearby-group=exits]'),'125% ways out');
    await page.evaluate(()=>document.documentElement.style.zoom='');
    await routes.waitFor();
    if(tabShown)assert.ok(await routes.evaluate(n=>n.contains(document.activeElement)&&!!document.activeElement.dataset.inspectNearby),'A disappearing tab leaves focus on a route name');
    const toggle=page.locator('.village-board-toggle');
    await toggle.click();
    await page.locator('#current_focus [data-nearby-group=exits]').waitFor({state:'attached'});
    await artwork.waitFor({state:'hidden'});
    assert.equal(await review.isVisible(),false);
    await toggle.click();
    await group('exits');
    const walk=async (place,destination)=>{
        const row=page.locator('[data-inspect-nearby="go:'+destination+'"]').locator('..');
        await reachable(row,'Walk to '+destination);
        const quote=await row.innerText();
        const minutes=Number(quote.match(/(\d+) min away/)?.[1]);
        assert.ok(minutes>0,quote);
        const now=()=>page.evaluate(()=>simulationTestHooks.clock());
        const start=await now();
        await row.locator('[data-nearby-verb]').press('Enter');
        await page.locator('.nearby-context-view[data-place="'+destination+'"]').waitFor();
        assert.equal(await now()-start,minutes,place+' to '+destination);
        console.log(place,'→',destination,minutes);
    };
    const needsVillage=await page.getByRole('button',{name:/^Show me: (Talk to Old Hesk|The (field|cave) is clear|Ask the elder|Clear the)/}).isVisible();
    // Use the same trip with a method open on an earned save. Inspecting a
    // substitute and walking must leave the chosen batch unspent.
    const picker=page.locator('#gear_workshop').getByLabel('Raw hide for binding');
    const method=page.locator('#gear_workshop [data-workshop-section=method-fold]');
    let chosen;
    if(await review.isVisible()&&await review.getAttribute('data-review-work')==='method-fold') {
        await review.press('Enter');
        await method.waitFor();
        if(await picker.isVisible()) {
            const lot=picker.locator('option').filter({hasText:'damaged, 80%'}).first();
            chosen=await lot.count()?await lot.getAttribute('value'):await picker.locator('option').nth(1).getAttribute('value');
            await picker.selectOption(chosen);
        }
        await narrowExits.press('Enter');
    }
    await walk('Village','Wild willow stand');
    assert.ok(await page.locator('[data-inspect-nearby="go:Village"]').evaluate(n=>n===document.activeElement),'Land on the way back');
    await page.keyboard.press('Tab');
    assert.ok(await page.locator('[data-nearby-verb="go:Village"]').evaluate(n=>n===document.activeElement),'One Tab to go home');
    assert.equal(await routes.count(),0);
    assert.equal(await artwork.isVisible(),false);
    assert.equal(await review.isVisible(),false);
    if(needsVillage) {
        const home=page.getByRole('button',{name:'Show me: Return to the Village.'});
        await home.waitFor({state:'visible',timeout:5000});
        const before=await page.evaluate(()=>simulationTestHooks.clock());
        await home.press('Enter');
        assert.ok(await page.locator('[data-nearby-verb="go:Village"]').evaluate(b=>b===document.activeElement),'Point to the available return trip');
        assert.equal(await page.evaluate(()=>simulationTestHooks.clock()),before);
    }
    await walk('Wild willow stand','Village');
    if(needsVillage)await page.getByRole('button',{name:'Show me: Return to the Village.'}).waitFor({state:'hidden'});
    if(chosen) {
        assert.equal(await picker.inputValue(),chosen);
        assert.ok(await method.locator(':scope > summary').evaluate(n=>n===document.activeElement),'Return to the open method');
        const repeat=method.locator('[data-quoted-action=repeat-fold]');
        if(await repeat.isVisible()&&await repeat.isEnabled()) {
            await page.keyboard.press('Tab');
            assert.ok(await repeat.evaluate(n=>n===document.activeElement),'One Tab from the named method to Repeat');
        }
    }
    if(await page.locator('#gear_workshop').isVisible())await page.locator('#center_mode_back').press('Enter');
    await group('exits');
    assert.match(await routes.innerText(),/min away · arrive/);
    await group('people');
    const speaker=await board.locator('[data-nearby-verb="talk:oldCraftsman"]').isVisible()?'oldCraftsman':'villageElder';
    const talk=board.locator('[data-nearby-verb="talk:'+speaker+'"]');
    await talk.click();
    // The native [data-textline] copies keep their boxes even when clipped behind the conversation.
    const topic=page.locator('#talk_view_host button[data-topic-id]:enabled').first();
    await topic.waitFor({state:'visible'});
    assert.ok(await topic.evaluate(b=>{
        const r=b.getBoundingClientRect();
        return b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    }),'Talk opens on a reachable conversation choice');
    const detail=board.locator('.nearby-context-detail');
    await detail.waitFor({state:'hidden'});
    const note=board.locator('.nearby-context-summary');
    await note.waitFor({state:'visible'});
    assert.match(await note.innerText(),/Talk.*Open/);
    assert.equal(await talk.isDisabled(),true);
    await group('services');
    assert.equal((await board.innerText()).split(await talk.getAttribute('title')).length-1,1,'Shared restriction appears once');
    await board.locator('[data-board-group=exits]').click();
    await fit('Ways out during conversation');
    await page.locator('#center_mode_back').click();
    await talk.waitFor({state:'visible'});
    assert.ok(await talk.evaluate(b=>b===document.activeElement&&!b.disabled),'Restore the original Talk button');
    assert.equal(await note.isVisible(),false);
    await board.locator('[data-inspect-nearby="'+speaker+'"]').press('Enter');
    const inspectedTalk=detail.locator('[data-focus-action="talk:'+speaker+'"]');
    await inspectedTalk.press('Enter');
    await topic.waitFor({state:'visible'});
    await page.keyboard.press('Escape');
    await inspectedTalk.waitFor({state:'visible'});
    assert.ok(await inspectedTalk.evaluate(b=>b===document.activeElement&&!b.disabled),'Return to Talk inside inspection');
    console.log('Talk and return',speaker,'direct and inspected');
    await board.locator('[data-nearby-back]').press('Enter');
    // A 77px Journal can have a visible title and tabs but no visible quest.
    // Use the actual text presets on the disposable origin, after the ordinary walk.
    const step=page.locator('#journal_div .quest_div_expanded .quest_task_div:not(.task_finished):visible').first();
    const growth=page.locator('[data-skill-growth-queue] > summary').first();
    const questOpen=await step.isVisible(),growthOpen=await growth.isVisible();
    const fullyVisible=element=>element.evaluate(n=>{
        const r=n.getBoundingClientRect();
        return r.height>0&&[r.top+2,r.bottom-2].every(y=>n.contains(document.elementFromPoint(r.left+r.width/2,y)));
    });
    const checkTravel=async label=>{
        if(await narrowExits.isVisible())await narrowExits.click();
        await fit(label+' Ways out');
        await reachable(page.locator('[data-nearby-group=exits]'),label+' travel');
        if(questOpen)assert.ok(await fullyVisible(step),'Keep the open quest step in view at '+label);
        if(growthOpen)assert.ok(await fullyVisible(growth),'Keep Growth reachable at '+label);
        console.log(label,{questOpen,growthOpen});
    };
    for(const size of [17,21]) {
        await page.locator('#workspace_navigation select').first().selectOption('customization');
        await page.locator('[data-text-size-preset="'+size+'"]').click();
        await page.waitForFunction(px=>parseFloat(getComputedStyle(document.querySelector('#current_focus')).fontSize)===px,size);
        const back=page.locator('#center_mode_back');
        if(await back.isVisible())await back.click();
        await page.waitForTimeout(550);
        await group('services');
        await fit(size+'px Things');
        await checkTravel(size+'px');
    }
    // A shorter list can stay in Actions while a longer one moves to Here.
    // At 900px the taller Village header used to clip the final crossing.
    for(const [width,height] of [[1280,800],[1440,900]]) {
        await page.setViewportSize({width,height});
        await page.waitForTimeout(550);
        await checkTravel(width+' at 21px');
    }
    assert.deepEqual(errors,[]);
} finally { await browser.close();await host.close(); }
