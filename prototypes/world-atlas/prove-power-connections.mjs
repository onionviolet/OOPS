import assert from 'node:assert/strict';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {launchChrome} from '../../scripts/perf/lib.mjs';

const server=spawn(process.execPath,['prototypes/world-atlas/serve.mjs'],{
    cwd:new URL('../../',import.meta.url),env:{...process.env,ATLAS_PORT:'0'},windowsHide:true,stdio:['ignore','pipe','inherit']
});
let browser;
try{
    const origin=await new Promise((resolve,reject)=>{
        server.once('error',reject);
        server.once('exit',code=>reject(Error('Atlas exited '+code)));
        server.stdout.on('data',chunk=>{const url=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(url)resolve(url[0]);});
    });
    browser=await launchChrome();
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto(origin);
    await page.getByRole('button',{name:'Library',exact:true}).click();
    await page.getByRole('button',{name:'Power connections',exact:true}).click();
    const tree=page.locator('.connection-layout > section'),detail=page.locator('.connection-layout aside');
    async function pick(label,kind){
        await tree.getByRole('link',{name:label,exact:true}).click();
        await detail.getByText(kind,{exact:true}).waitFor();
        await detail.getByRole('heading',{name:label,exact:true,level:2}).waitFor();
    }
    await pick('Life Instance Game','Similar mechanic');
    assert.match(await detail.innerText(),/As a Seer/);
    await pick('Foxtail’s Pen','Confirmed inspiration');
    await detail.getByRole('link',{name:'Explore Foxtail’s Pen'}).click();
    await pick('Shrouded Seascape','Authorship');
    const choose=page.locator('.power-connections select');
    await page.getByRole('searchbox',{name:'Find a title or mechanic'}).fill('Azarinth');
    await choose.selectOption({label:'Azarinth Healer'});
    await pick('Spendable growth-point pool','Atlas system');
    const receipt=detail.getByRole('link',{name:'Open play receipt'});
    assert.ok((await page.request.get(new URL(await receipt.getAttribute('href'),origin).href)).ok());
    await page.reload();await receipt.waitFor();
    await mkdir('.local/power-connections',{recursive:true});
    for(const width of [1366,1920]){
        await page.setViewportSize({width,height:width===1366?768:1080});
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
        await page.screenshot({path:'.local/power-connections/atlas-'+width+'.png'});
    }
    await choose.selectOption({label:'Chainsaw Man'});
    await pick('Contracts and oaths','Mechanic family');
    const peer=detail.locator('ul a').first();
    const name=await peer.innerText();await peer.click();
    await tree.getByRole('heading',{name,exact:true}).waitFor();
    await detail.getByText('Mechanic family',{exact:true}).waitFor();
    await choose.selectOption({label:'Harry Potter'});
    // World powers come from private reader rows, which a fresh checkout does not have.
    const powers=(await (await page.request.get(origin+'/power-connections')).json()).some(b=>b.connections.some(e=>e.kind==='World powers'));
    if(powers){
        await pick('Abilities in Harry Potter','World powers');
        await detail.getByRole('link',{name:'Browse abilities'}).click();
        assert.ok(page.url().endsWith('#world/hp/powers'));
    }else console.log('Skipped the World powers step: no private reader rows in this checkout.');
    assert.deepEqual(errors,[]);
    console.log('Power connections passed at 1366 and 1920 pixels.');
}finally{
    try{await browser?.close();}finally{
        if(server.exitCode===null&&server.signalCode===null){const exited=once(server,'exit');server.kill();await exited;}
    }
}
