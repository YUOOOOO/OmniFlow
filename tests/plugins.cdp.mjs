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
  await send('Page.enable');await send('Page.navigate',{url:process.env.TEST_URL || 'http://localhost:5173'})
  let ready=false;for(let n=0;n<100;n++){if(await evaluate("!!document.querySelector('[data-surface-id=settings]')")){ready=true;break}await delay(100)}
  if(!ready)console.log(await evaluate("({body:document.body.innerText,overlay:document.querySelector('vite-error-overlay')?.shadowRoot?.textContent?.slice(0,2000)})"))
  check('plugin app mounted',ready)
  await evaluate("(async()=>{const {usePluginStore}=await import('/src/stores/plugins.ts');window.__p=usePluginStore();window.__s=document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s;window.__ui=window.__s.get('interaction');window.__panels=window.__s.get('panel')})()")
  check('Notes type registered',await evaluate("window.__p.cards.some(c=>c.pluginId==='local.notes'&&c.id==='note')"))
  await evaluate("window.__ui.openMenu({kind:'canvas',x:100,y:100})");await delay(100)
  const trigger='.context-menu .submenu-anchor > button';const pos=await point(trigger);await send('Input.dispatchMouseEvent',{type:'mouseMoved',...pos});await delay(100)
  check('hover opens create submenu',await evaluate("!!document.querySelector('.plugin-submenu')"))
  check('registered card appears automatically',await evaluate("document.querySelector('.plugin-submenu').textContent.includes('笔记')"))
  await evaluate("Array.from(document.querySelectorAll('.plugin-submenu button')).find(e=>e.textContent.includes('笔记')).click()");await delay(200)
  await evaluate("window.__first=window.__panels.panels.find(p=>p.data?.pluginId==='local.notes').id;window.__second=window.__p.create('local.notes','note',{x:600,y:100})");await delay(200)
  check('same type creates independent instances',await evaluate("window.__first!==window.__second&&window.__panels.panels.filter(p=>p.data?.pluginId==='local.notes').length===2"))
  check('Notes editors render',await evaluate("document.querySelectorAll('textarea[aria-label=笔记正文]').length===2"))
  await evaluate("(()=>{const el=document.querySelector('textarea[aria-label=笔记正文]');el.value='第一份笔记';el.dispatchEvent(new Event('input',{bubbles:true}))})()");await delay(100)
  check('editing one does not change another',await evaluate("window.__panels.getPanelById(window.__first).data.state.text==='第一份笔记'&&window.__panels.getPanelById(window.__second).data.state.text===''"))
  check('Agent reads actual note content',await evaluate("(async()=>{const {canvasReferenceSnapshot}=await import('/src/services/canvas-references.ts');return canvasReferenceSnapshot(window.__first).content==='第一份笔记'})()"))
  await evaluate("window.__s.get('settings').open('plugin:local.notes:preferences')");await delay(200)
  check('plugin adds a settings page',await evaluate("document.querySelector('[data-surface-id=settings]').textContent.includes('新笔记提示文字')"))
  await evaluate("window.__p.setEnabled('local.notes',false)");await delay(150)
  check('disabled plugin hides create type',await evaluate("!window.__p.cards.some(c=>c.pluginId==='local.notes')"))
  check('disabled cards preserve state and show placeholder',await evaluate("document.querySelector('.plugin-unavailable')&&window.__panels.getPanelById(window.__first).data.state.text==='第一份笔记'"))
  await evaluate("window.__p.setEnabled('local.notes',true)");await delay(150)
  check('reenable restores card content',await evaluate("document.querySelector('textarea[aria-label=笔记正文]').value==='第一份笔记'"))
  check('unapproved command cannot write',await evaluate("(()=>{try{window.__p.execute({workspaceId:window.__s.get('workspace').activeWorkspaceId,instanceId:window.__first,commandId:'append',expectedRevision:1,args:{text:'x'}});return false}catch{return true}})()"))
  await evaluate("window.__p.execute({workspaceId:window.__s.get('workspace').activeWorkspaceId,instanceId:window.__first,commandId:'append',expectedRevision:1,args:{text:'追加'}},true)")
  check('approved command performs actual write',await evaluate("window.__panels.getPanelById(window.__first).data.state.text==='第一份笔记追加'"))
  check('cross-project command denied',await evaluate("(()=>{try{window.__p.execute({workspaceId:'other',instanceId:window.__first,commandId:'append',expectedRevision:2,args:{text:'x'}},true);return false}catch{return true}})()"))
  await evaluate("window.__s.get('settings').saveProject()");await send('Page.reload');await delay(1000)
  check('plugin cards restored after reload',await evaluate("(()=>{const p=document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('panel');return p.panels.some(p=>p.data?.state?.text==='第一份笔记追加')&&p.panels.filter(p=>p.data?.pluginId==='local.notes').length===2})()"))
  console.log(JSON.stringify({passed:results.length,checks:results},null,2))
}finally{await send('Browser.close').catch(()=>{});ws.close()}
