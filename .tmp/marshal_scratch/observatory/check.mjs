import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import { spawn } from 'node:child_process';
const chrome = spawn('google-chrome',[
  '--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking',
  '--disable-component-update','--disable-sync','--disable-gpu','--no-first-run',
  '--hide-scrollbars','--remote-debugging-pipe','--user-data-dir='+process.cwd()+'/.tmp/marshal_scratch/obs-pipe'
],{stdio:['ignore','ignore','ignore','pipe','pipe']});
let next = 0;
let sessionId;
const waiting = new Map();
const requests = new Set();
const failures = [];
let buffer = '';
chrome.stdio[4].setEncoding('utf8').on('data', chunk => {
  buffer += chunk;
  const messages = buffer.split('\0');
  buffer = messages.pop();
  for (const data of messages) {
  const reply = JSON.parse(data);
  if (reply.id) waiting.get(reply.id)?.(reply.result);
  if (reply.method === 'Network.requestWillBeSent') requests.add(reply.params.request.url);
  if (reply.method === 'Network.responseReceived' && reply.params.response.status >= 400) failures.push(reply.params.response.url);
  if (reply.method === 'Runtime.exceptionThrown') failures.push(reply.params.exceptionDetails.text);
  }
});
function send(method, params = {}) {
  const id = ++next;
  return new Promise(resolve => {
    waiting.set(id, resolve);
    chrome.stdio[3].write(JSON.stringify({id, method, params, sessionId})+'\0');
  });
}
const exec = async expression => (await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result.value;
const {targetId} = await send('Target.createTarget',{url:'about:blank'});
({sessionId} = await send('Target.attachToTarget',{targetId,flatten:true}));
await send('Network.enable');
await send('Runtime.enable');
await send('Page.enable');
for (const width of [390, 768, 1440]) {
  await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await send('Page.navigate',{url:'http://127.0.0.1:8774/observatory/'});
  await new Promise(resolve => setTimeout(resolve,500));
  await exec('document.fonts.ready.then(() => true)');
  const layout = await exec(`(() => {
    const proof = document.querySelector('.proof');
    const notice = proof.querySelector('.proof-notice');
    return {
      overflow: document.documentElement.scrollWidth > innerWidth,
      notice: getComputedStyle(notice).color,
      background: getComputedStyle(proof).backgroundColor,
      labels: [...document.querySelectorAll('.steps-labels label')].map(label => {
        const {left,right,height,top} = label.getBoundingClientRect();
        return {left,right,height,top};
      })
    };
  })()`);
  assert.equal(layout.overflow,false);
  assert.equal(layout.notice,'rgb(51, 70, 75)');
  assert.equal(layout.background,'rgb(230, 227, 216)');
  assert(layout.labels.every(({left,right,height}) => left >= 0 && right <= width && height >= 44));
  if (width === 390) assert.equal(new Set(layout.labels.map(x => x.top)).size,2);
  for (const [index,mark] of ['plan','gate','outcome','record'].entries()) {
    const visible = await exec(`(() => {
      document.querySelector('label[for=step${index+1}]').click();
      return {
        panels: [...document.querySelectorAll('.step-panel')].filter(el => getComputedStyle(el).display !== 'none').map(el => el.id),
        opacity: getComputedStyle(document.querySelector('.flow-${mark}')).opacity,
        animation: getComputedStyle(document.querySelector('.stage-flow .flow-${mark}')).transitionDuration
      };
    })()`);
    assert.deepEqual(visible.panels,[`panel${index+1}`]);
    assert.equal(visible.opacity,'1');
    assert.equal(visible.animation,'0s');
  }
  await exec(`document.querySelector('#step4').focus(); true`);
  for (const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key:'ArrowLeft',code:'ArrowLeft',windowsVirtualKeyCode:37});
  assert.equal(await exec("document.querySelector('input[name=stage]:checked').id"),'step3');
  await exec("document.querySelector('label[for=step1]').click(); window.scrollTo(0,0); true");
  const fold = await send('Page.captureScreenshot');
  await writeFile(`.private/shots/observatory_r4_${width}.png`,Buffer.from(fold.data,'base64'));
  const {cssContentSize} = await send('Page.getLayoutMetrics');
  const {data} = await send('Page.captureScreenshot',{captureBeyondViewport:true,clip:{x:0,y:0,width,height:cssContentSize.height,scale:1}});
  await writeFile(`.private/shots/observatory_r4_${width}_full.png`,Buffer.from(data,'base64'));
  console.log(`${width}px: four visible 44px controls, all stage layers and keyboard selection work, dark notice on cream`);
}
assert.deepEqual(failures,[]);
assert([...requests].every(url => url.startsWith('http://127.0.0.1:8774/')));
console.log([...requests]);
chrome.kill();
