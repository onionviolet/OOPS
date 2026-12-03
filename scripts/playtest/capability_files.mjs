// Public Capability runs navigation and the game's own file-transfer controls.
import {openPanel} from '../fixture_browser.cjs';

export async function enterCapability(session, id) {
    const page = session.page;
    await page.waitForFunction(() => !!window.simulationTestHooks);
    await page.evaluate(() => simulationTestHooks.pause());
    const play = page.locator('#loading_screen_play_button');
    if (await play.isVisible()) await play.click({force:true});
    await openPanel(page,'capability-runs');
    await page.locator('[data-capability-run="'+id+'"]').click();
    await page.locator('#capability_runs_view').waitFor({state:'visible'});
}

export async function exportGameFile(session) {
    const download = session.page.waitForEvent('download');
    await session.page.locator('#save_to_file_button').click();
    const stream = await (await download).createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    return Buffer.concat(chunks);
}

export async function importCapabilityFile(session, buffer, id) {
    const loaded = session.page.waitForEvent('domcontentloaded');
    await session.page.locator('#saved_file_input').setInputFiles({name:'game-save.txt',mimeType:'text/plain',buffer});
    await loaded;
    await enterCapability(session,id);
}
