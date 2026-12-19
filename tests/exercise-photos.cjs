/* Run: node tests/exercise-photos.cjs (requires Playwright and installed Chromium).
   Uses a temporary loopback HTTP server and a synthetic profile; no external requests. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html; charset=utf-8','.webp':'image/webp','.js':'application/javascript','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
(async()=>{
 const server=http.createServer(async(req,res)=>{
  try{const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+path.sep))throw Error();
   const bytes=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
  }catch{res.writeHead(404);res.end('Not found');}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser, count=0;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const base='http://127.0.0.1:'+server.address().port+'/index.html';
  await page.goto(base);
  await page.clock.install();
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  const plans={
   warm:['Gehen am Platz','Schulterkreisen','Hüftbeuge','Seitwärtsschritte','Fersenheben'],
   back:['Beckenheben','Dead Bug','Vierfüßler diagonal','Beckenkippen','Bauchcurl'],
   core:['Einbeinstand','Fersengleiten','Seitliches Beinheben','Vierfüßler Gewichtsverlagerung','Tandemstand'],
   legs:['Kniebeuge zum Stuhl','Wandliegestütz','Fersenheben','Seitliches Armheben','Rückwärtsschritt'],
   stretch:['Wade','Brust','Hüftbeuger','Oberschenkel hinten','Schulter']
  };
  async function checkPose(program,i,name){
   await page.waitForFunction(()=>['poseStart','poseEnd'].every(id=>{const img=document.getElementById(id);return img.complete&&img.naturalWidth===1000&&img.naturalHeight===1500;}));
   const observed=await page.evaluate(()=>['poseStart','poseEnd'].map(id=>{const img=document.getElementById(id);const win=img.parentElement.getBoundingClientRect();return {src:img.getAttribute('src'),alt:img.alt,top:img.style.top,left:img.style.left,width:win.width,height:win.height};}));
   observed.forEach((v,col)=>{
    assert.equal(v.src,'./assets/'+program+'.webp');assert.ok(v.alt.startsWith(name+' – '));assert.equal(v.top,(-100*i)+'%');assert.equal(v.left,(-100*col)+'%');assert.ok(v.width>290&&v.height>170);
   });
   assert.equal(await page.locator('#poseError').isVisible(),false); count++;
  }
  for(const [program,names] of Object.entries(plans)){
   await page.locator('#reset').click();await page.selectOption('#program',program);
   await checkPose(program,0,names[0]);
   await page.locator('#go').click();
   for(let i=1;i<5;i++){
    await page.clock.fastForward(40000);
    assert.equal(await page.locator('#exercise').textContent(),'Pause');
    assert.equal(await page.locator('#poseTitle').textContent(),'Als Nächstes: '+names[i]);
    await page.clock.fastForward(20000);
    assert.equal(await page.locator('#exercise').textContent(),names[i]);
    await checkPose(program,i,names[i]);
   }
   await page.locator('#pause').click();await page.locator('#reset').click();
  }
  console.log(count+'/25 exercise mappings with both decoded views at mobile width passed');
  // Force offline reload. Every program's first image must be available from SW.
  const cached=await page.evaluate(async()=>{const cache=await caches.open('training-app-shell-v2');return (await cache.keys()).map(x=>x.url);});
  assert.equal(cached.filter(x=>x.endsWith('.webp')).length,5);
  await context.setOffline(true);await page.reload();
  for(const [program,names] of Object.entries(plans)){await page.selectOption('#program',program);await checkPose(program,0,names[0]);}
  console.log('5/5 offline images decoded after reload');
  // Screenshot a representative exercise, with no user data in the profile.
  await page.selectOption('#program','back');await page.locator('#exerciseVisual').scrollIntoViewIfNeeded();
  await page.screenshot({path:process.env.SCREENSHOT_PATH||'/tmp/training-photos-mobile.png'});
  assert.equal(errors.length,0,errors.join('; '));
  console.log('No JS page errors.');
 }finally{if(browser)await browser.close();server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
