// Run with node tests/profile-browser.cjs; requires Playwright and Chromium.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
(async()=>{
 const server=http.createServer(async(req,res)=>{
  try{
   const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
   if(!p.startsWith(root+path.sep))throw Error();
   const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.webp':'image/webp','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
   const bytes=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream'});res.end(bytes);
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const url='http://127.0.0.1:'+server.address().port+'/index.html';
  await page.goto(url);
  const fields={start:'2026-12-20',weight:'80.5',waist:'90',chest:'100',hip:'95',goal:'75',end:'2027-06-20'};
  for(const [k,v] of Object.entries(fields))await page.locator('[name="'+k+'"]').fill(v);
  const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1200;c.height=600;const x=c.getContext('2d');x.fillStyle='blue';x.fillRect(0,0,1200,600);return c.toDataURL().split(',')[1]});
  await page.locator('#photo').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await page.waitForFunction(()=>document.querySelector('#preview').naturalWidth===1000);
  await page.locator('#profile button[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent==='Profil lokal gespeichert.');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('training.profile.v1')));
  for(const [k,v] of Object.entries(fields))assert.equal(saved[k],v);
  assert.match(saved.picture,/^data:image\/jpeg;base64,/);
  await page.reload();
  for(const [k,v] of Object.entries(fields))assert.equal(await page.locator('[name="'+k+'"]').inputValue(),v);
  await page.waitForFunction(()=>document.querySelector('#preview').naturalWidth===1000);
  const downloadPromise=page.waitForEvent('download');await page.locator('#backup').click();
  const download=await downloadPromise;const backup=JSON.parse(await fs.readFile(await download.path(),'utf8'));
  assert.deepEqual(backup,{version:1,profile:saved});
  await page.locator('#removePhoto').click();await page.locator('#profile button[type=submit]').click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('training.profile.v1')).picture),'');
  page.once('dialog',d=>d.accept());
  await page.locator('#restore').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
  await page.waitForFunction(()=>document.querySelector('#status').textContent==='Sicherung wiederhergestellt.');
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('training.profile.v1'))),saved);
  const invalid={version:1,profile:{...saved,end:'2026-02-30'}};
  await page.locator('#restore').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(invalid))});
  await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Wiederherstellung fehlgeschlagen:'));
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('training.profile.v1'))),saved);
  assert.deepEqual(errors,[]);
  console.log('PASS: synthetic photo resize, profile save/reload, backup download, removal, restore, invalid date rejection');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
