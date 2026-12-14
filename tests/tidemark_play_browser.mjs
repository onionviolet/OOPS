// node scripts/slot_run.mjs --kind browser -- node tests/tidemark_play_browser.mjs BUILD OUT
// A real clock and untouched local storage catch first-reveal races that an earned life cannot.
import {serve,launchChrome} from '../scripts/perf/lib.mjs';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
const [build,out]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex');
const root=resolve(build),host=await serve(root),browser=await launchChrome();
const expected=Object.fromEntries(await Promise.all(['/dist/bundle.js','/style.css','/styles/action_legibility.css','/styles/nearby_context_view.css'].map(async f=>[f,sha(await readFile(join(root,f)))])));
const errors=[],frames=[],loads=[];
const ctx=await browser.newContext({viewport:{width:1366,height:768}});
const page=await ctx.newPage();page.setDefaultTimeout(40000);
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{
  const f=new URL(r.url()).pathname;
  if(Object.hasOwn(expected,f)&&r.status()===200)loads.push(r.body().then(b=>[f,sha(b)]));
});
const q=css=>page.locator(css),action=id=>q('[data-harbor-action="'+id+'"]');
const way=id=>q('[data-nearby-verb="way:tidemark-'+id+'"]');
const start=Date.now();
const take=async(name,locators=[])=>{
 await page.waitForTimeout(360);
 const hits=[];
 for(const b of locators){
  await b.waitFor({state:'visible',timeout:7000});
  const hit=await b.evaluate(n=>{const r=n.getBoundingClientRect();return {label:n.innerText,y:r.y,ok:r.height>0&&[r.top+2,r.bottom-2].every(y=>n.contains(document.elementFromPoint(r.left+r.width/2,y)))}})
  hits.push(hit);assert.ok(hit.ok,JSON.stringify(hit))
 }
 const d=await page.evaluate(()=>({time:document.querySelector('#game_time')?.textContent,
   here:document.querySelector('.nearby-context-view')?.innerText,desk:document.querySelector('[data-harbor-desk]')?.innerText,
   quest:document.querySelector('#quests_box_div')?.innerText,
   place:document.querySelector('#location_name_span')?.innerText,focus:document.activeElement?.tagName}));
 frames.push({name,elapsed:(Date.now()-start)/1000,hits,...d});
 await page.screenshot({path:join(out,name+'.png')});console.log(name,frames.at(-1).elapsed,hits.length,d.desk?.slice(0,36));
};
const press=async b=>{await b.waitFor({state:'visible',timeout:35000});assert.ok(await b.isEnabled());await b.press('Enter')};
let passed=false;
try{
 await page.goto(host.url);
 assert.ok(await page.evaluate(()=>!window.simulationTestHooks));
 const play=q('#loading_screen_play_button');
 await play.waitFor({state:'visible'});await play.click();
 if(await q('#hero_creation_panel_confirmation').isVisible())await q('#hero_creation_panel_confirmation').click();
 const talk=q('[data-nearby-verb="talk:villageElder"]');
 await talk.waitFor({state:'visible'});
 await take('new',[talk]);
 assert.equal(await way('visit').count(),0);
 await press(talk);
 await page.getByText('Hello?',{exact:true}).locator('visible=true').first().click();
 await q('#center_mode_back').click();
 const exits=q('[data-village-board=true] [data-board-group=exits]');
 if(await exits.isVisible())await press(exits);
 await way('visit').waitFor({state:'visible',timeout:12000});
 await take('chart-in-ways',[way('visit')]);
 await press(way('visit'));
 await take('chart',[action('chart')]);
 await press(action('chart'));
 await take('cost',[action('open')]);
 await press(action('open'));
 await take('visit',[action('enter')]);
 await press(action('enter'));
 await take('arrival',[way('home'),action('return'),action('meet')]);
 await press(action('meet'));
 await press(action('borrow_kit'));
 await take('borrowed',[way('home'),action('return_kit'),action('inspect_floats')]);
 await press(action('inspect_floats'));
 await page.waitForFunction(()=>document.querySelector('[data-harbor-action=return_kit]')?.checkVisibility(),null,{timeout:40000});
 await take('inspected',[way('home'),action('return_kit')]);
 assert.equal(await q('#quests_box_div .journal-earlier').count(),0);
 assert.match(await q('#quests_box_div').innerText(),/Lost memory/);
 assert.match(await q('[data-harbor-desk]').innerText(),/floats share a line/);
 await press(action('return_kit'));
 await press(action('lesson'));
 await page.waitForFunction(()=>document.querySelector('[data-harbor-action=return]')?.checkVisibility(),null,{timeout:40000});
 await take('studied',[action('return')]);
 await press(action('return'));
 await take('home',[action('enter')]);
 assert.match(await q('[data-harbor-desk]').innerText(),/meet the Village craftsman/);
 assert.equal(await q('[data-visit-shelf]').isVisible(),false);
 assert.deepEqual(errors,[]);
 assert.deepEqual(Object.fromEntries(await Promise.all(loads)),expected);
 passed=true;
 console.log('PASS',frames.length,frames.at(-1).elapsed);
}catch(e){
 await page.screenshot({path:join(out,'failed.png')});throw e;
}finally{
 await writeFile(join(out,'receipt.json'),JSON.stringify({passed,origin:host.url,prior:null,expected,loaded:Object.fromEntries(await Promise.all(loads)),frames,errors},null,2));
 await browser.close();await host.close();
}
