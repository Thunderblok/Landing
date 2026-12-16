import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const [page] = await (await fetch('http://127.0.0.1:9237/json/list')).json();
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(resolve => socket.addEventListener('open', resolve, {once: true}));
let command = 0;
const pending = new Map();
const errors = [];
socket.addEventListener('message', ({data}) => {
  const event = JSON.parse(data);
  if (event.method === 'Runtime.exceptionThrown') errors.push(event.params.exceptionDetails.text);
  pending.get(event.id)?.(event);
});
async function call(method, params = {}) {
  const id = ++command;
  const promise = new Promise(resolve => pending.set(id, resolve));
  socket.send(JSON.stringify({id,method,params}));
  const response = await promise;
  pending.delete(id);
  if (response.error) throw new Error(response.error.message);
  return response.result;
}
async function run(expression) {
  const {result, exceptionDetails} = await call('Runtime.evaluate', {expression, returnByValue:true});
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
  return result.value;
}
async function wait(expression) {
  for (let count = 0; count < 50; count++) {
    if (await run(expression)) return;
    await new Promise(resolve => setTimeout(resolve, 80));
  }
  throw new Error('Timed out: ' + expression);
}
const metrics = width => call('Emulation.setDeviceMetricsOverride', {width,height:844,deviceScaleFactor:1,mobile:false});
await call('Runtime.enable');
await call('Page.enable');
await metrics(390);
await call('Page.navigate',{url:'http://127.0.0.1:8983/substrate.html'});
await wait("document.querySelector('.scene-start:not([hidden])')");
assert.equal(await run('document.querySelectorAll(".track > .panel").length'),3);
assert.equal(await run('document.querySelectorAll(".beat img").length'),4);
assert.equal(await run('document.documentElement.scrollWidth <= document.documentElement.clientWidth'),true);
assert.equal(await run("performance.getEntriesByType('resource').some(({name}) => name.includes('three.module.js'))"),false);
await run("document.querySelector('.scene-start').click()");
await wait("document.body.classList.contains('scene-active')");
await run("document.querySelector('.scene-pause').click()");
assert.equal(await run("document.querySelector('.scene-pause').textContent"),'Resume scene');
await run("document.querySelector('.scene-stop').click()");
await wait("document.body.classList.contains('scene-static')");
await run("document.querySelector('.scene-start').click()");
await wait("document.body.classList.contains('scene-active')");
await run("window.scrollTo(0, document.documentElement.scrollHeight)");
await wait("document.body.classList.contains('scene-static')");
await run("window.scrollTo(0, 0)");
await run("document.querySelector('.scene-start').click()");
await wait("document.body.classList.contains('scene-active')");
await run("document.querySelector('#scene').dispatchEvent(new Event('webglcontextlost',{cancelable:true}))");
await wait("document.body.classList.contains('scene-static')");
assert.match(await run("document.querySelector('[role=status]').textContent"),/unavailable/);
assert.equal(await run("document.querySelector('.scene-start').hidden"),true);
await call('Emulation.setEmulatedMedia', {features:[{name:'prefers-reduced-motion',value:'reduce'}]});
await call('Page.reload');
await wait("document.querySelector('.scene-start') && document.readyState === 'complete'");
assert.equal(await run("document.querySelector('.scene-start').hidden"),true);
assert.equal(await run("document.querySelector('.journey-controls .chapter-rail').getClientRects().length"),1);
for (const width of [390,768,1440]) {
  await metrics(width);
  const {contentSize} = await call('Page.getLayoutMetrics');
  await run("document.querySelectorAll('.beat img').forEach(image => image.loading = 'eager')");
  await wait("[...document.images].every(image => image.complete && image.naturalWidth > 0)");
  assert.equal(await run("document.documentElement.scrollWidth <= document.documentElement.clientWidth"),true);
  const {data} = await call('Page.captureScreenshot',{captureBeyondViewport:true,clip:{x:0,y:0,width,height: contentSize.height,scale:1}});
  await fs.writeFile(`.private/shots/r4_substrate_${width}_full.png`,Buffer.from(data,'base64'));
}
assert.deepEqual(errors,[]);
console.log('Static 390/768/1440, no initial three.js, successful WebGL, pause, exit, context loss, reduced-motion fallback passed.');
socket.close();
