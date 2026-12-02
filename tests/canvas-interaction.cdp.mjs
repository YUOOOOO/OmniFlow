import assert from 'node:assert/strict'

// Dependency-free browser regression check. Start Chrome with a dedicated profile
// and --remote-debugging-port=9333 before running this file.
const endpoint=process.env.CDP_ENDPOINT || 'http://127.0.0.1:9333'
const pages=await(await fetch(`${endpoint}/json/list`)).json()
const page=pages.find(p=>p.type==='page')
if(!page)throw new Error('No isolated browser page available')
const ws=new WebSocket(page.webSocketDebuggerUrl)
await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true})})
let id=0
const pending=new Map()
ws.addEventListener('message',event=>{const message=JSON.parse(event.data);const callback=pending.get(message.id);if(callback){pending.delete(message.id);message.error?callback.reject(new Error(message.error.message)):callback.resolve(message.result)}})
function send(method,params={}){return new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}))})}
async function evaluate(expression){const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(result.exceptionDetails)throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);return result.result.value}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function point(selector){return evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw new Error('Missing element');const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`)}
async function click(selector,button='left'){const p=await point(selector);await send('Input.dispatchMouseEvent',{type:'mouseMoved',...p});await send('Input.dispatchMouseEvent',{type:'mousePressed',...p,button,clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',...p,button,clickCount:1});await delay(80)}
const results=[]
function check(name,condition){assert.ok(condition,name);results.push(name)}
try{
  await send('Page.enable')
  await send('Page.navigate',{url:process.env.TEST_URL || 'http://localhost:5173'})
  let ready=false
  for(let n=0;n<100;n++){if(await evaluate(`!!document.querySelector('[data-surface-id=settings]')`)){ready=true;break}await delay(100)}
  check('application mounted',ready)
  await evaluate(`(()=>{const st=document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s,s=st.get('surfaces');window.__testStores=st;s.patch('agent',{mode:'canvas',visible:true,canvas:{x:750,y:80,width:460,height:500}});s.patch('settings',{mode:'canvas',visible:true,section:'models',canvas:{x:50,y:80,width:600,height:500}})})()`)
  await delay(200)
  const input='[data-surface-id=settings] input[required]'
  const beforeZoom=await evaluate(`window.__testStores.get('surfaces').viewport.zoom`)
  const p=await point(input)
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...p})
  await send('Input.dispatchMouseEvent',{type:'mouseWheel',...p,modifiers:2,deltaX:0,deltaY:-100})
  await delay(150)
  const afterZoom=await evaluate(`window.__testStores.get('surfaces').viewport.zoom`)
  check('Ctrl wheel over card input zooms canvas',afterZoom>beforeZoom)
  const beforePan=await evaluate(`({...window.__testStores.get('surfaces').viewport})`)
  const bodyPoint=await point('[data-surface-id=settings] .settings-content')
  await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:' ',code:'Space',windowsVirtualKeyCode:32})
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...bodyPoint})
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...bodyPoint,button:'left',buttons:1,clickCount:1})
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:bodyPoint.x+70,y:bodyPoint.y+35,buttons:1})
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:bodyPoint.x+70,y:bodyPoint.y+35,button:'left',clickCount:1})
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32})
  await delay(100)
  const afterPan=await evaluate(`({...window.__testStores.get('surfaces').viewport})`)
  check('Space drag over card pans canvas',Math.abs(afterPan.x-beforePan.x-70)<1&&Math.abs(afterPan.y-beforePan.y-35)<1)
  check('Space release restores content interaction',await evaluate(`!window.__testStores.get('surfaces').panning`))
  await click(input)
  check('card input receives focus after gesture',await evaluate(`document.activeElement===document.querySelector(${JSON.stringify(input)})`))
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',text:' ',windowsVirtualKeyCode:32})
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32})
  check('typing space does not activate canvas gesture',await evaluate(`!window.__testStores.get('surfaces').panning`))
  await click('[data-surface-id=settings] .surface-titlebar','right')
  check('card context menu opens',await evaluate(`!!document.querySelector('.context-menu')&&document.querySelector('.context-menu').textContent.includes('弹出为窗口')`))
  check('context menu stays in viewport',await evaluate(`(()=>{const r=document.querySelector('.context-menu').getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()`))
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
  await delay(80)
  check('Escape closes context menu',await evaluate(`!document.querySelector('.context-menu')`))
  await click('[data-surface-id=settings] .surface-actions button:last-child')
  check('closing a card asks for confirmation',await evaluate(`document.querySelector('.close-confirmation').open&&window.__testStores.get('surfaces').current.settings.visible`))
  await click('.close-confirmation button:first-child')
  check('cancel preserves card',await evaluate(`window.__testStores.get('surfaces').current.settings.visible&&!document.querySelector('.close-confirmation').open`))
  await click('[data-surface-id=settings] .surface-actions button:last-child')
  await click('.close-confirmation button.danger')
  check('confirm hides card',await evaluate(`!window.__testStores.get('surfaces').current.settings.visible`))
  await evaluate(`window.__testStores.get('settings').open()`)
  await delay(100)
  check('settings entry opens floating window',await evaluate(`window.__testStores.get('surfaces').current.settings.mode==='floating'`))
  const card='[data-surface-id=agent]'
  await click(card+' .surface-titlebar')
  check('selection does not change card border width',await evaluate(`getComputedStyle(document.querySelector(${JSON.stringify(card)})).borderTopWidth==='1px'`))
  check('selected decoration cannot intercept pointer',await evaluate(`getComputedStyle(document.querySelector(${JSON.stringify(card)})).outlineStyle==='solid'`))
  await evaluate(`(()=>{const s=window.__testStores.get('surfaces');s.patch('settings',{mode:'canvas',visible:true,canvas:{x:50,y:80,width:600,height:500}});s.patch('agent',{mode:'canvas',visible:true,canvas:{x:750,y:80,width:460,height:500}})})()`)
  await delay(200)
  const selectionBox=await evaluate(`(()=>{const c=document.querySelector('.infinite-canvas').getBoundingClientRect(),rs=['settings','agent'].map(id=>document.querySelector('[data-surface-id="'+id+'"]').getBoundingClientRect());return {left:Math.max(c.left+2,Math.min(...rs.map(r=>r.left))-8),top:Math.max(c.top+2,Math.min(...rs.map(r=>r.top))-8),right:Math.min(c.right-2,Math.max(...rs.map(r=>r.right))+8),bottom:Math.min(c.bottom-2,Math.max(...rs.map(r=>r.bottom))+8)}})()`)
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:selectionBox.left,y:selectionBox.top})
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:selectionBox.left,y:selectionBox.top,button:'left',buttons:1,clickCount:1})
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:selectionBox.right,y:selectionBox.bottom,button:'left',buttons:1})
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:selectionBox.right,y:selectionBox.bottom,button:'left',clickCount:1})
  await delay(120)
  check('marquee selects both canvas surfaces',await evaluate(`['agent','settings'].every(id=>window.__testStores.get('surfaces').selectedIds.includes(id))`))
  const groupBefore=await evaluate(`(()=>{const s=window.__testStores.get('surfaces');return {agent:{...s.current.agent.canvas},settings:{...s.current.settings.canvas},zoom:s.viewport.zoom}})()`)
  const titlebar=await point('[data-surface-id=settings] .settings-content')
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...titlebar})
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...titlebar,button:'left',buttons:1,clickCount:1})
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:titlebar.x+60,y:titlebar.y+35,button:'left',buttons:1})
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:titlebar.x+60,y:titlebar.y+35,button:'left',clickCount:1})
  await delay(120)
  const groupAfter=await evaluate(`(()=>{const s=window.__testStores.get('surfaces');return {agent:{...s.current.agent.canvas},settings:{...s.current.settings.canvas},selected:[...s.selectedIds]}})()`)
  check('dragging selected card content moves the whole group',Math.abs(groupAfter.agent.x-groupBefore.agent.x-60/groupBefore.zoom)<1&&Math.abs(groupAfter.settings.x-groupBefore.settings.x-60/groupBefore.zoom)<1&&Math.abs(groupAfter.agent.y-groupBefore.agent.y-35/groupBefore.zoom)<1&&Math.abs(groupAfter.settings.y-groupBefore.settings.y-35/groupBefore.zoom)<1)
  check('group drag preserves selected members',['agent','settings'].every(id=>groupAfter.selected.includes(id)))
  check('move-to-canvas icon is rendered',await evaluate(`!!document.querySelector('[data-surface-id=settings] .surface-button svg')`))
  // Use a known empty corner of the canvas for the blank-context menu.
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:20,y:700,button:'right',clickCount:1})
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:20,y:700,button:'right',clickCount:1})
  await delay(80)
  check('blank canvas context menu opens',await evaluate(`document.querySelector('.context-menu')?.textContent.includes('新建卡片')`))
  console.log(JSON.stringify({passed:results.length,checks:results},null,2))
}finally{
  await send('Browser.close').catch(()=>{})
  ws.close()
}
