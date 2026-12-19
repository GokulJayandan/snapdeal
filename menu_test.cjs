const {launchBrowser}=require('./test_browser.cjs'),assert=require('node:assert/strict');
(async()=>{const b=await launchBrowser()
try{
const p=await b.newPage({viewport:{width:1264,height:587},deviceScaleFactor:1.5})
p.setDefaultTimeout(12000);const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.goto('http://localhost:3000/')
const menu=p.locator('#pop')
const triggers=p.locator('#departments button')
await triggers.first().hover()
await menu.waitFor({state:'visible'})
await p.waitForTimeout(300);await p.screenshot({path:'menu-preview.png'})
console.log(await menu.evaluate(n=>[n.clientHeight,n.scrollHeight,n.getBoundingClientRect().top]))
assert.equal(await menu.locator(':scope > div').count(),3)
assert.equal(await menu.locator('a').count(),52)
await menu.getByText('Wallets',{exact:true}).click();await p.waitForSelector('article');assert.equal(await p.innerText('#heading'),'Wallets')
await p.goBack();await p.waitForSelector('#hero')
await p.setViewportSize({width:1440,height:960})
const paths=new Set(require('./routes.json').map(r=>r.path))
let local=0,external=0
for(let i=0;i<12;i++){
 const t=triggers.nth(i);await t.focus();await t.press('ArrowDown')
 await menu.waitFor({state:'visible'})
 const links=await menu.locator('a').evaluateAll(rows=>rows.map(a=>a.getAttribute('href')))
 assert(links.length>1)
 for(const path of links){
 const destination=new URL(path,'http://localhost:3000')
 if(destination.origin!=='http://localhost:3000')external++
 else{assert(paths.has(destination.pathname),path);local++}
 }
 await p.keyboard.press('Escape');await menu.waitFor({state:'hidden'})
}
assert.deepEqual(errors,[]);assert.equal(local,407);assert.equal(external,0)
console.log('PASS 12 menus',local,'local destinations,',external,'external link labels')
}finally{await b.close()}})()
