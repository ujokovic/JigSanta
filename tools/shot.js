const pp=require('puppeteer-core');const out=process.argv[2];
(async()=>{const b=await pp.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--window-size=1280,720','--autoplay-policy=no-user-gesture-required','--mute-audio','--use-angle=vulkan','--enable-features=Vulkan','--ignore-gpu-blocklist'],defaultViewport:{width:1280,height:720}});
const g=await b.newPage();const errs=[];g.on('pageerror',e=>errs.push('ERR '+e.message+(e.stack||'').slice(0,400)));g.on('console',m=>{if(['error','warning','warn'].includes(m.type()))errs.push(m.type()+' '+m.text().slice(0,300))});
await g.goto('file://'+process.cwd()+'/dist/index.html#dev');await new Promise(r=>setTimeout(r,2500));
console.log('gpu',await g.evaluate(()=>{const x=document.createElement('canvas').getContext('webgl2');const e=x.getExtension('WEBGL_debug_renderer_info');return x.getParameter(e.UNMASKED_RENDERER_WEBGL)}));
await g.screenshot({path:out+'/menu.png'});
for(const [n,f] of [['bath',"G.p.yaw=-1.2;G.p.pitch=-.15"],['pit',"G.p.x=4;G.inv.light=true"],['maze',"G.inv.light=true"],['coop',"G.inv.light=true;G.inv.coat=1"],['chase',"G.inv.light=true;G.inv.coat=1"],['final',"G.inv.light=true"],['sleigh',""]]){
 await g.evaluate(n=>{G.stats={deaths:0,blood:0};G.ending='gift';G.flags={};G.p.hp=100;A=GAME.A;A.initAudio();GAME.play(n)},n);await new Promise(r=>setTimeout(r,n==='bath'?6500:2200));await g.evaluate(f=>{(0,eval)(f)},f);await new Promise(r=>setTimeout(r,2600));
 await g.screenshot({path:out+'/'+n+'.png'});console.log(n,await g.evaluate(()=>({fps:G.fps,calls:G.R.r.info.render.calls,tris:G.R.r.info.render.triangles,st:G.state})));}
console.log(errs.slice(0,12).join('\n')||'no errors');await b.close()})();
