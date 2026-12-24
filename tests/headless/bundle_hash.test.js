import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readdir,stat,utimes,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {hashTree, pruneBundles} from '../../scripts/headless/runner.mjs';

test('native bundle metadata hash preserves serial depth-first identity and invalidation',async t=>{
 const root=await mkdtemp(join(tmpdir(),'yairpg-hash-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 await mkdir(join(root,'a'));
 await Promise.all(Array.from({length:35},(_,i)=>writeFile(join(root,i%2?'a':'',`f${i}.js`),'sample')));
 await writeFile(join(root,'ignore.txt'),'ignored');
 const filter=p=>p.endsWith('.js');
 async function serial(dir,h){for(const e of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){const p=join(dir,e.name);if(e.isDirectory())await serial(p,h);else if(filter(p)){const s=await stat(p);h.update(`${p}:${s.size}:${s.mtimeMs}\n`);}}}
 const digest=async fn=>{const h=createHash('sha256');await fn(root,h,filter);return h.digest('hex');};
 const before=await digest(hashTree);
 assert.equal(before,await digest(serial));
 await writeFile(join(root,'ignore.txt'),'different ignored size');
 assert.equal(await digest(hashTree),before);
 await writeFile(join(root,'a','f1.js'),'changed source size');
 const after=await digest(hashTree);
 assert.notEqual(after,before);assert.equal(after,await digest(serial));
 const included=join(root,'a','f1.js'),metadata=await stat(included);
 await utimes(included,metadata.atime,new Date(metadata.mtimeMs+2000));
 assert.notEqual(await digest(hashTree),after,'mtime remains an invalidation input even at the same size');
 assert.equal(await digest(hashTree),await digest(serial));
 await assert.rejects(hashTree(join(root,'missing'),createHash('sha256'),filter),{code:'ENOENT'});
});

test('a folder clears only its own old copies of the game, and keeps the newest two and any a run may still use',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'yairpg-prune-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const put=async(name,minutes)=>{const at=new Date(Date.now()-minutes*60000);await writeFile(join(dir,name),'x');await utimes(join(dir,name),at,at);};
 await put('game-mine-1.mjs',1);await put('game-mine-2.mjs',10);await put('game-mine-3.mjs',20);await put('game-mine-4.mjs',90);await put('game-mine-5.mjs',200);
 await put('game-other-1.mjs',500);await put('game-0123456789abcdef.mjs',500);
 await pruneBundles(dir,join(dir,'game-mine-1.mjs'),'game-mine-');
 assert.deepEqual((await readdir(dir)).sort(),['game-0123456789abcdef.mjs','game-mine-1.mjs','game-mine-2.mjs','game-mine-3.mjs','game-other-1.mjs']);
});

test('copies left by other folders go after three unused hours, and nothing else does',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'yairpg-prune-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const put=async(name,minutes)=>{const at=new Date(Date.now()-minutes*60000);await writeFile(join(dir,name),'x');await utimes(join(dir,name),at,at);};
 const hash='0123456789abcdef',half='.11111111-2222-4333-8444-555555555555.tmp.mjs';
 await put(`game-aaaaaaaa-${hash}.mjs`,1);
 await put(`game-bbbbbbbb-${hash}.mjs`,170);await put(`game-cccccccc-${hash}.mjs`,190);await put(`game-dddddddd-${hash}.mjs${half}`,190);
 for(const name of ['notes.mjs','game-save.mjs',`game-${hash}.mjs`,`game-eeeeeeee-${hash}.mjs.bak`])await put(name,9999);
 await mkdir(join(dir,`game-ffffffff-${hash}.mjs`));await utimes(join(dir,`game-ffffffff-${hash}.mjs`),new Date(0),new Date(0));
 await pruneBundles(dir,join(dir,`game-aaaaaaaa-${hash}.mjs`),'game-aaaaaaaa-');
 assert.deepEqual((await readdir(dir)).sort(),['notes.mjs','game-save.mjs',`game-${hash}.mjs`,`game-eeeeeeee-${hash}.mjs.bak`,`game-ffffffff-${hash}.mjs`,`game-aaaaaaaa-${hash}.mjs`,`game-bbbbbbbb-${hash}.mjs`].sort());
});
