import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const [target] = await (await fetch('http://127.0.0.1:9239/json')).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(resolve => ws.addEventListener('open',resolve,{once:true}));
let serial=0;
const pending=new Map(), errors=[];
ws.addEventListener('message',event=>{
  const message=JSON.parse(event.data);
  pending.get(message.id)?.(message.result);
  if (message.method==='Runtime.exceptionThrown') errors.push(message);
});
const cmd=(method,params={})=>new Promise(resolve=>{
  pending.set(++serial,resolve);
  ws.send(JSON.stringify({id:serial,method,params}));
});
const evaluate=async expression=>{
  const result=await cmd('Runtime.evaluate',{expression,returnByValue:true});
  assert.ok(!result.exceptionDetails,expression);
  return result.result.value;
};
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
await cmd('Page.enable'); await cmd('Runtime.enable');
for(const width of [390,768,1440]){
  await cmd('Emulation.setDeviceMetricsOverride',{width,height:960,deviceScaleFactor:1,mobile:false});
  for(const page of ['observatory/','substrate.html']){
    await cmd('Page.navigate',{url:'http://127.0.0.1:8778/'+page});
    await pause(350);
    assert.equal(await evaluate('document.querySelectorAll("h1").length'),1);
    assert.equal(await evaluate('new Set([...document.querySelectorAll("[id]")].map(e=>e.id)).size===document.querySelectorAll("[id]").length'),true);
    assert.equal(await evaluate('document.documentElement.scrollWidth===document.documentElement.clientWidth'),true,page+width);
    const {data}=await cmd('Page.captureScreenshot',{format:'png'});
    await writeFile('.tmp/marshal_scratch/workflow3/'+page.replace(/[/.]/g,'')+'-'+width+'.png',Buffer.from(data,'base64'));
    if(page==='observatory/'){
      for(const step of [1,2,3,4]){
        await evaluate(`document.querySelector('label[for=step${step}]').click()`);
        assert.equal(await evaluate('Array.from(document.querySelectorAll(".step-panel")).find(p=>getComputedStyle(p).display!=="none").id'),'panel'+step);
        assert.deepEqual(await evaluate('[...document.querySelectorAll(".workflow-image use")].slice(1).map(e=>getComputedStyle(e).display==="inline")'),[step===1,step>=2,step>=3,step===4]);
      }
    }
    if(page==='substrate.html' && width===390){
      await evaluate('document.querySelector(".poster-replay").click()');
      for(const [time, hash] of [[200,'#set-authority'],[510,'#act-within-scope'],[480,'#chapter-4'],[800,'#chapter-5']]){
        await pause(time);
        assert.equal(await evaluate('document.querySelector(".chapter-rail [aria-current]").hash'),hash);
      }
      assert.equal(await evaluate('document.querySelector(".poster-replay").textContent'),'Replay route animation');
      await cmd('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
      await pause(100);
      await evaluate('document.querySelector(".poster-replay").click()');
      assert.equal(await evaluate('document.querySelector(".poster-replay").textContent'),'Show route outcome');
      assert.equal(await evaluate('document.querySelector(".beat.is-active").id'),'chapter-5');
      await cmd('Emulation.setEmulatedMedia',{features:[]});
    }
  }
}
assert.deepEqual(errors,[]);
console.log('Responsive DOM, stage transitions, replay, reduced motion, and runtime checks passed at 390, 768 and 1440.');
ws.close();
