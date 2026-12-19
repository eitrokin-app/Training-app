/* node tests/exercise-photos-logic.cjs (requires sharp for real WebP decoding).
   Actual app scripts run with simulated DOM, clock and Cache API. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const sharp=require('sharp');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const program=scripts.find(s=>s.includes('const plans='));
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
const expected={
 warm:['Gehen am Platz','Schulterkreisen','Hüftbeuge','Seitwärtsschritte','Fersenheben'],
 back:['Beckenheben','Dead Bug','Vierfüßler diagonal','Beckenkippen','Bauchcurl'],
 core:['Einbeinstand','Fersengleiten','Seitliches Beinheben','Vierfüßler Gewichtsverlagerung','Tandemstand'],
 legs:['Kniebeuge zum Stuhl','Wandliegestütz','Fersenheben','Seitliches Armheben','Rückwärtsschritt'],
 stretch:['Wade','Brust','Hüftbeuger','Oberschenkel hinten','Schulter']
};
(async()=>{
 let now=0,tick=null,imageChecks=0,mappingChecks=0,pauseChecks=0,decodeChecks=0;
 const els=Object.fromEntries(ids.map(id=>[id,{id,style:{},hidden:false,complete:true,naturalWidth:1000,events:{},getAttribute(n){return this[n]||null},addEventListener(n,f){this.events[n]=f}}]));
 els.program.value='warm';
 const context=vm.createContext({document:{getElementById:id=>{assert.ok(els[id],'missing element '+id);return els[id];}},performance:{now:()=>now},setInterval:f=>{tick=f;return 1},clearInterval:()=>{tick=null;}});
 new vm.Script(program).runInContext(context);
 for(const [key,names] of Object.entries(expected)){
  const file=path.join(root,'assets',key+'.webp');
  const meta=await sharp(file).metadata();assert.deepEqual([meta.width,meta.height,meta.format],[1000,1500,'webp']);
  for(let i=0;i<5;i++){
   const hashes=[];
   for(let c=0;c<2;c++){
    const buf=await sharp(file).extract({left:c*500,top:i*300,width:500,height:300}).raw().toBuffer();
    assert.equal(buf.length,500*300*3);hashes.push(crypto.createHash('sha256').update(buf).digest('hex'));decodeChecks++;
   }
   assert.notEqual(hashes[0],hashes[1],'identical start and end pixels '+key+i);
  }
  els.reset.onclick();els.program.value=key;els.program.onchange();els.go.onclick();
  for(let i=0;i<5;i++){
   assert.equal(els.exercise.textContent,names[i]);assert.equal(els.exerciseVisual.hidden,false);
   for(const [id,col] of [['poseStart',0],['poseEnd',1]]){
    const e=els[id];assert.equal(e.src,'./assets/'+key+'.webp');assert.equal(e.style.top,(-100*i)+'%');assert.equal(e.style.left,(-100*col)+'%');assert.ok(e.alt.startsWith(names[i]+' – '));mappingChecks++;
   }
   imageChecks++;
   if(i<4){now+=40000;tick();assert.equal(els.exercise.textContent,'Pause');assert.equal(els.poseTitle.textContent,'Als Nächstes: '+names[i+1]);pauseChecks++;now+=20000;tick();}
  }
  els.reset.onclick();
 }
 // Test coherent final pause/no next exercise and final hide.
 els.program.value='warm';els.program.onchange();els.go.onclick();
 now+=280000;tick();assert.equal(els.exercise.textContent,'Pause');assert.equal(els.exerciseVisual.hidden,true);
 now+=20000;tick();assert.equal(els.exercise.textContent,'Einheit beendet');assert.equal(els.exerciseVisual.hidden,true);
 // Test the actual SW install handler using Cache API mock. Every file must exist.
 const handlers={};let installPromise,added;
 const ctx=vm.createContext({self:{addEventListener:(event,fn)=>handlers[event]=fn},caches:{open:async()=>({addAll:async paths=>{for(const p of paths)assert.ok(fs.existsSync(path.join(root,p)),p);added=paths;}})}});
 new vm.Script(fs.readFileSync(path.join(root,'sw.js'),'utf8')).runInContext(ctx);
 handlers.install({waitUntil:p=>{installPromise=p}});await installPromise;
 assert.equal(added.filter(x=>x.endsWith('.webp')).length,5);
 console.log('REAL WEBP tile decodes:',decodeChecks+'/50');
 console.log('SIMULATED DOM exercise image pair checks:',imageChecks+'/25');
 console.log('SIMULATED DOM individual mappings:',mappingChecks+'/50');
 console.log('SIMULATED timer pause previews:',pauseChecks+'/20');
 console.log('SIMULATED final-pause and end hiding: passed');
 console.log('SIMULATED Service Worker install: all',added.length,'local files exist, including 5/5 photo sheets');
})().catch(err=>{console.error(err);process.exitCode=1;});
