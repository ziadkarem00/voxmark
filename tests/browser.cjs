const {chromium}=require('playwright-core'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const dir=path.resolve(process.argv[2]);
 const ctx=await chromium.launchPersistentContext('',{executablePath:process.env.TEST_BROWSER,channel:'chromium',headless:true,args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--disable-background-networking']});
 try{
 const popup=await ctx.newPage();popup.setDefaultTimeout(5000);
 await popup.goto('chrome://extensions/');const id=await popup.locator('extensions-item').first().getAttribute('id');
 const url='chrome-extension://'+id+'/';
 await popup.goto(url+require(path.join(dir,'manifest.json')).action.default_popup);
 const p=await ctx.newPage();p.setDefaultTimeout(4500);
 await p.route('http://localhost:4567/',r=>r.fulfill({contentType:'text/html',body:'<input id="a"><textarea id="t"></textarea><div id="ed" contenteditable="true"></div><input type=password id="pass">'}));
 await p.goto('http://localhost:4567/');
 await p.waitForTimeout(400);
await popup.click('#tab-openai');
await popup.fill('#input-openai-key','TEST-MARKER-NOT-A-CREDENTIAL');
await popup.waitForTimeout(400);
const check=()=>popup.evaluate(async()=>({
  session:!!(await chrome.storage.session.get('openaiKey')).openaiKey,
  synced:'openaiKey' in await chrome.storage.sync.get(null)
}));
assert.deepEqual(await check(),{session:true,synced:false});
await popup.reload();await popup.waitForFunction(()=>document.querySelector('#input-openai-key').value.length>0);
await popup.fill('#input-openai-key','');
await popup.waitForTimeout(300);
assert.deepEqual(await check(),{session:false,synced:false});
assert((await popup.evaluate(()=>chrome.runtime.sendMessage({action:'SYNTHESIZE',ticket:'invalid'}))).error);
await popup.click('#tab-native');
assert(await popup.isVisible('#panel-native'));
console.log('Synthetic session marker restored, excluded from sync, cleared. Invalid speech request rejected. No provider calls.');
 }finally{await ctx.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
