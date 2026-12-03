import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {launchChrome} from '../../scripts/perf/lib.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const output=resolve(root,process.argv[2]||'docs/representations/evidence/atlas-milestones-2026-12-03');
const scratchRoot=join(root,'.local');
await mkdir(scratchRoot,{recursive:true});
const scratch=await mkdtemp(join(scratchRoot,'atlas-milestones-'));
const env={...process.env,ATLAS_PORT:'0',ATLAS_SNAPSHOT:join(scratch,'snapshot.json'),ATLAS_READER_ROOT:join(scratch,'readers-input'),
 ATLAS_HANDOFFS:join(scratch,'handoffs'),ATLAS_PICKS:join(scratch,'picks.json'),ATLAS_REQUESTS:join(scratch,'requests.json')};
delete env.ATLAS_REBUILD;
delete env.ATLAS_LOTM_CAST;
const cases=[
 ['klein-away-return','blackthorn return','lotm','Klein Moretti · eight-hour Blackthorn return',/Klein collected 1 pound 10 soli once/],
 ['harry-away-return','household return','hp','Harry Potter · eight-hour household return',/48 Patience XP/],
 ['tingen-clerk-launch','inherit clerk','lotm','Tingen · inherit the clerk’s life',/30 minutes and earned one merit/],
 ['ri-gu-keeper-launch','local Gu keeper','ri','Reverend Insanity · local Gu keeper',/one primeval stone/]
];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
let server,browser;
try {
 await mkdir(env.ATLAS_READER_ROOT,{recursive:true});
 execFileSync(process.execPath,['prototypes/world-atlas/build.mjs'],{cwd:root,env,stdio:'inherit',windowsHide:true});
 server=spawn(process.execPath,['prototypes/world-atlas/serve.mjs'],{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','inherit']});
 const base=await new Promise((ok,fail)=>{
  server.once('error',fail);server.once('exit',code=>fail(Error('Atlas exited '+code)));
  server.stdout.setEncoding('utf8').on('data',value=>{const address=value.match(/http:\/\/127\.0\.0\.1:\d+/);if(address)ok(address[0]);});
 });
 browser=await launchChrome();
 const page=await browser.newPage({viewport:{width:1920,height:1080}});
 page.setDefaultTimeout(30000);
 const errors=[],routes=[];
 page.on('pageerror',e=>errors.push(e.message));
 const payload=await(await page.request.get(base+'/native-play-evidence')).json();
 const checkout=await readFile(join(root,'dist/bundle.js')).then(sha,()=>null);
 assert.equal(payload.currentBundleSha256,checkout);
 await mkdir(output,{recursive:true});
 for(const [id,q,world,title,outcome] of cases){
  const search='#find?'+new URLSearchParams({q,type:'routes',world});
  await page.goto(base+'/'+search);
  const link=page.getByRole('link',{name:title,exact:true});
  await link.waitFor();
  assert.equal(await link.count(),1);
  await link.click();
  const href='#workbench/play-evidence/'+id;
  assert.equal(new URL(page.url()).hash,href);
  const card=page.locator('[data-native-evidence="'+id+'"]');
  const heading=card.getByRole('heading',{name:title,exact:true});
  await heading.waitFor();
  await page.waitForFunction(id=>document.activeElement?.closest('[data-native-evidence]')?.dataset.nativeEvidence===id,id);
  assert.equal(await heading.count(),1);
  await card.getByText('Playable',{exact:true}).waitFor();
  assert.match(await card.innerText(),outcome);
  const entry=payload.entries.find(row=>row.id===id),receipt=entry.receipts[0];
  assert.equal(receipt.actualSha256,receipt.expectedSha256);
  assert.equal(entry.playReceipt.build,receipt.testedBundleSha256);
  const comparison=!checkout?'unavailable':receipt.testedBundleSha256===checkout?'exact':'different';
  assert.equal(receipt.buildComparison,comparison);
  const visibleComparison={exact:'Exact checkout build',different:'Tested on another build',unavailable:'Checkout comparison unavailable'}[comparison];
  const details=card.locator('summary').filter({hasText:visibleComparison});
  await details.click();
  await card.getByText('Tested native bundle SHA-256: '+receipt.testedBundleSha256,{exact:true}).waitFor();
  await card.screenshot({path:join(output,id+'.png')});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  routes.push({id,href,world,action:entry.playReceipt.action,pov:entry.pov,receiptSha256:receipt.actualSha256,
   playedBuild:entry.playReceipt.build,comparison,focused:true});
 }
 assert.deepEqual(errors,[]);
 assert.doesNotMatch(JSON.stringify(payload),/privateSave|\.json|\/private\/|\/Users\//);
 assert.equal(await readFile(join(root,'dist/bundle.js')).then(sha,()=>null),checkout);
 const result={scope:'Normal Find and Workbench routes over the isolated Atlas archive and tracked public gameplay receipts.',
  viewport:'1920x1080',checkoutWebBundleSha256:checkout,gameBundleUnchanged:true,routes,pageErrors:errors};
 await writeFile(join(output,'proof.json'),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result));
}finally{
 await browser?.close();
 if(server?.exitCode===null&&server.signalCode===null){const stopped=once(server,'exit');server.kill();await stopped;}
 await rm(scratch,{recursive:true,force:true});
}
