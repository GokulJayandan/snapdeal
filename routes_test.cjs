const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('fs')
;(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const p=await b.newPage({viewport:{width:1440,height:960}}),errors=[]
 p.setDefaultTimeout(16000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
 const root='http://localhost:3000',routes=require('./routes.json'),data=require('./catalog.json')
 await p.goto(root);await p.waitForSelector('#promo')
 await p.click('#promo');await p.waitForSelector('article')
 const listing=p.url()
 await p.locator('.photo').first().click()
 await p.waitForSelector('#full .product')
 const item=p.url()
 await p.reload();await p.waitForSelector('#full .product')
 assert.equal(p.url(),item);await p.goBack();await p.waitForSelector('#listing');assert.equal(p.url(),listing)
 await p.goForward();await p.waitForSelector('#full .product')
 await p.goto(root+data[0].route);await p.waitForSelector('#mainpic')
 await p.click('.thumbstrip button:nth-child(2)');assert.equal(new URL(await p.getAttribute('#mainpic','src'),root).pathname,data[0].gallery[1])
 await p.click('#tabs button:nth-child(2)');assert((await p.innerText('#tabbody')).includes('4.3'))
 await p.click('#buy');await p.waitForSelector('#message:not(:empty)')
 await p.locator('#sizes button').first().click();await p.click('#add');await p.click('#back')
 await p.click('#buy');await p.click('#confirm');await p.waitForSelector('#done');await p.click('#done')
 await p.click('#basket');assert.equal(await p.locator('.cartrow').count(),1);await p.click('#close')
 await p.goto(root+'/search?keyword=Headphones');await p.waitForSelector('article');assert.equal(await p.innerText('#heading'),'Headphones')
 const bad=await p.evaluate(async({routes,data})=>{
 const bad=[]
 for(const r of routes){
 const response=await fetch(r.path)
 if(!response.ok||!(await response.text()).includes('/app.js'))bad.push(r.path)
 history.pushState({},'',r.path)
 dispatchEvent(new PopStateEvent('popstate'))
 if(r.name==='product'){
 if(document.querySelector('#full').hidden||new URL(document.querySelector('#mainpic').src).pathname!==data[r.id].gallery[0])bad.push(r.path)
 }else if(r.term){
 if(document.querySelector('#heading').textContent!==r.term||!document.querySelector('article'))bad.push(r.path)
 }else if(r.name==='home'&&document.querySelector('#homepart').hidden)bad.push(r.path)
 }
 return bad
 },{routes,data})
 assert.deepEqual(bad,[]);assert.deepEqual(errors,[])
 console.log('PASS',routes.length,'HTTP and browser routes, history, refresh, gallery, ratings, direct checkout and cart preservation')
 }finally{await b.close()}
})()
