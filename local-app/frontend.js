async function api(path,method='GET',body){
 const options={method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive:method!=='GET'}
 let response
 try{
 switch(path){
 case 'products':response=await fetch('/api/products');break
 case 'state':response=await fetch('/api/state',options);break
 case 'orders':response=await fetch('/api/orders',options);break
 default:throw Error('Unknown storefront resource')
 }
 }catch(e){if(e instanceof TypeError){const err=Error('Could not reach the store.');err.status=0;throw err}throw e}
 const value=await response.json().catch(()=>({}))
 if(!response.ok){const err=Error(value.error||'Store unavailable.');err.status=response.status;throw err}
 clearWarning()
 return value
}
function warn(err,sticky=false){
 const banner=document.getElementById('warning')
 banner.hidden=false;banner.dataset.sticky=sticky?'1':''
 banner.textContent=err.message+(/reload/i.test(err.message)?'':sticky?' Reload before continuing.':' Please try again.')
}
function clearWarning(){
 const banner=document.getElementById('warning')
 if(banner&&!banner.dataset.sticky){banner.hidden=true;banner.textContent=''}
}
async function boot(){
 const [data,state]=await Promise.all([api('products'),api('state')])
 let version=state.version,pending=Promise.resolve(),failure=null
 function persist(){
 const snapshot={cart:{...bag},saved:[...saved]}
 pending=pending.then(async()=>{
 if(failure)return
 const next=await api('state','PUT',{...snapshot,version})
 version=next.version
 }).catch(e=>{
 if(e.status===409||e.status===422){failure=e;warn(e,true)}
 else warn(e)
 })
 }
 const el=id=>document.getElementById(id), money=v=>'₹'+v.toLocaleString('en-IN')
let selected=0,days=30
function price([m,p]){return '<s>'+money(m)+'</s> &nbsp;<strong>'+money(p)+'</strong> &nbsp;<em>'+Math.round(100-100*p/m)+'% off</em>'}
function priceHistory(i){
 // Simulated demo history: today's point is the real listing price; earlier points are generated
 // deterministically, with a per-product level so some listings are a good deal and others are not.
 const p=data[i].prices[1],level=1.03+.07*Math.sin(i*2.399)
 return Array.from({length:90},(_,j)=>j===89?p:Math.round(p*(level+.09*Math.sin(Math.floor(j/5)*1.3+i)+.04*Math.cos(Math.floor(j/3)+i))))
}
function verdict(i){
 const all=priceHistory(i),p=all[89],avg=Math.round(all.reduce((a,b)=>a+b,0)/all.length),low=Math.min(...all)
 const ago=89-all.lastIndexOf(low),below=Math.round(100*(avg-p)/avg)
 if(p<=low*1.03)return{kind:'buy',title:'Great time to buy',text:'Within 3% of the 90-day low of '+money(low)+'.'}
 if(below>=3)return{kind:'buy',title:'Good time to buy',text:money(p)+' is '+below+'% below the 90-day average of '+money(avg)+'.'}
 return{kind:'wait',title:'Consider waiting',text:'It was '+money(low)+' '+ago+' days ago. Set a price-drop alert below.'}
}
function priceAlert(){
 const p=data[selected].prices[1],alert=remembered('alerts').find(a=>a&&a.id===selected)
 const note=el('alertnote')
 if(!alert){note.textContent='Get a notice in this browser if the price drops to your target. Demo only: no emails or notifications are sent.';return}
 note.innerHTML=(p<=alert.target?'<b>Price alert:</b> now '+money(p)+', at or below your target of '+money(alert.target)+'.':'Alert set for '+money(alert.target)+' or less. Saved in this browser only (demo).')+' <button type=button id=dropalert>Remove</button>'
 el('dropalert').onclick=()=>{remember('alerts',remembered('alerts').filter(a=>a&&a.id!==selected));el('target').value='';priceAlert()}
}
function trend(){
 const item=data[selected],p=item.prices[1]
 const values=priceHistory(selected).slice(-days)
 const low=Math.min(...values),high=Math.max(...values),x=i=>72+510*i/(days-1),y=v=>10+100*(high-v)/(high-low)
 el('name').textContent=item.name
 el('price').innerHTML=price(item.prices)
 el('stats').textContent=days+'-day low '+money(low)+'  •  High '+money(high)
 for(const b of el('period').children){b.setAttribute('aria-pressed',parseInt(b.textContent)===days);b.onclick=()=>{days=parseInt(b.textContent);trend()}}
 const line='M72 '+y(values[0])+values.slice(1).map((v,i)=>' H'+x(i+1)+' V'+y(v)).join('')
 const chart=el('chart')
 chart.setAttribute('aria-label',days+' days of simulated prices. '+el('stats').textContent)
 chart.innerHTML='<defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#e40046" stop-opacity=".18"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>'+[high,Math.round((high+low)/2),low].map(v=>'<text x="2" y="'+(y(v)+5)+'">'+money(v)+'</text><path stroke="#eee" d="M72 '+y(v)+'H582"/>').join('')+'<path d="'+line+'V120H72Z" fill="url(#fade)"/><path d="'+line+'" fill="none" stroke="#e40046" stroke-width="3"/><circle id="dot" r="6" fill="#e40046" stroke="white" stroke-width="2"/><text x="72" y="141">'+(days-1)+' days ago</text><text x="582" text-anchor="end" y="141">Listing</text>'
 function point(i){el('dot').setAttribute('cx',x(i));el('dot').setAttribute('cy',y(values[i]));el('read').textContent=(i===days-1?'Listing price':(days-1-i)+' days ago (sample)')+' · '+money(values[i])}
 chart.onpointermove=e=>point(Math.max(0,Math.min(days-1,Math.round(((e.clientX-chart.getScreenCTM().e)/chart.getScreenCTM().a-72)*(days-1)/510))))
 chart.onpointerleave=()=>point(days-1);point(days-1)
 const v=verdict(selected),box=el('verdict')
 box.className=v.kind;box.innerHTML='<b>'+v.title+'</b>'+v.text+'<small>Based on simulated 90-day price history (demo).</small>'
 el('alertform').onsubmit=e=>{
 e.preventDefault()
 const target=Math.round(Number(el('target').value))
 if(!Number.isFinite(target)||target<1){el('alertnote').textContent='Enter a target price in rupees.';return}
 if(target>=p){el('alertnote').textContent='The listing price '+money(p)+' is already at or below '+money(target)+'.';return}
 remember('alerts',[...remembered('alerts').filter(a=>a&&a.id!==selected),{id:selected,target}].slice(-50))
 priceAlert()
 }
 priceAlert()
}
const side=document.querySelector('details')
if(innerWidth<=700)side.open=false
const discount=a=>1-a.prices[1]/a.prices[0]
const stars=a=>'<span class=stars style="--r:'+a.rating+'%" aria-label="'+(a.rating/20).toFixed(1)+' out of 5">★★★★★</span> <small>'+a.count+'</small>'
function setupFilters(){
 const add=(title,key,levels,caption,test)=>{
  const rows=levels.map(n=>{
   const count=results(scope).filter(a=>test(a,n)).length
   return '<label><input type="checkbox" name="'+key+'" value="'+n+'"'+(count?'':' disabled')+'> '+caption(n)+' <small style="float:right">'+count+'</small></label>'
  })
  el('filters').insertAdjacentHTML('beforeend','<hr><b>'+title+'</b>'+rows.join(''))
 }
 add('Customer Rating','ratingMin',[4,3,2,1],n=>'<span aria-label="'+n+' stars" style="color:#ffb900">'+'★'.repeat(n)+'</span><span aria-hidden="true" style="color:#ddd">'+'★'.repeat(5-n)+'</span> &amp; Up',(a,n)=>a.rating>=20*n)
 add('Discount %','discountBand',[0,10,20,30,40,50,60,70,80,90],n=>n+' - '+(n+10),(a,n)=>discountBand(a)===n)
}
function discountBand(a){
 return Math.min(90,Math.floor(Math.round(discount(a)*100)/10)*10)
}
function filterExtra(items){
 const checked=name=>Array.from(el('filters').querySelectorAll('input[name="'+name+'"]:checked'),n=>Number(n.value))
 const stars=checked('ratingMin'),bands=checked('discountBand')
 return items.filter(a=>(!stars.length||a.rating>=20*Math.min(...stars))&&(!bands.length||bands.includes(discountBand(a))))
}

const departments=["Men's Fashion", "Women's Fashion", "Home & Kitchen", "Kid's Fashion", "Beauty & Health", "Automotives", "Mobile Accessories", "Electronics", "Sports & Fitness", "Computers & Gaming", "Books", "Hobbies"]
const categories=[...new Set(data.map(a=>a.category))]
const buttons=(names)=>names.map(n=>'<button data-shop="'+n+'">'+n+'</button>').join('')
el('departments').innerHTML=departments.map((n,i)=>'<button data-shop="'+n+'"><img alt="" src="/assets/img'+i+'">'+n+'</button>').join('')
el('shift').onclick=()=>{const r=el('departments');const forward=r.scrollLeft<r.scrollWidth-r.clientWidth-2;r.scrollTo({left:forward?r.scrollWidth:0,behavior:'smooth'});el('shift').textContent=forward?'‹':'›';el('pop').hidden=true}
el('departments').onwheel=e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();el('departments').scrollLeft+=e.deltaY}}
const menuContent=[[[[{"label": "Clothing", "term": "Men's Fashion"}, {"label": "T-Shirts & Polos", "term": "T Shirts for Men"}, {"label": "Shirts", "term": "Shirts for Men"}, {"label": "Jeans", "term": "Jeans for Men"}, {"label": "Trousers & Chinos", "term": "Trousers & Chinos"}, {"label": "Innerwear & Sleepwear", "url": "https://www.snapdeal.com/search?keyword=Innerwear%20%26%20Sleepwear"}, {"label": "View All >", "term": "Men's Fashion"}], [{"label": "Winter Wear", "term": "Men's Fashion"}, {"label": "Jackets", "term": "Jacket for Men"}, {"label": "Sweatshirts", "term": "Sweatshirts"}, {"label": "Sweaters", "term": "Sweater for Men"}, {"label": "Thermals", "url": "https://www.snapdeal.com/search?keyword=Thermals"}], [{"label": "Sportswear", "term": "Men's Fashion"}, {"label": "T-Shirts & Polos", "term": "T Shirts for Men"}, {"label": "Trackpants & Tracksuits", "term": "Tracksuit for Men"}, {"label": "View All >", "term": "Men's Fashion"}], [{"label": "Men's Grooming", "url": "https://www.snapdeal.com/products/perfumes-beauty-mens-grooming"}, {"label": "Shaving Creams & Gels", "url": "https://www.snapdeal.com/products/shaving-foams-creams-gels"}]], [[{"label": "Footwear", "term": "Men's Fashion"}, {"label": "Sports Shoes", "term": "Sports Shoes"}, {"label": "Casual Shoes", "term": "Casual Shoes for Men"}, {"label": "Slippers & Flip Flops", "term": "Slippers for Men"}, {"label": "Sandals & Floaters", "term": "Sandals for Men"}, {"label": "Formal Shoes", "term": "Formal Shoes for Men"}, {"label": "Loafers", "term": "Loafers for Men"}, {"label": "Sneakers", "url": "https://www.snapdeal.com/search?keyword=Sneakers"}, {"label": "Ethnic Footwear", "url": "https://www.snapdeal.com/search?keyword=Ethnic%20Footwear"}, {"label": "Shoe Accessories", "url": "https://www.snapdeal.com/search?keyword=Shoe%20Accessories"}, {"label": "View All >", "term": "Men's Fashion"}], [{"label": "Bags & Luggage", "term": "Men's Fashion"}, {"label": "Backpacks", "term": "Backpacks"}, {"label": "Laptop Bags", "term": "Laptop Bags"}, {"label": "Hiking Bags", "url": "https://www.snapdeal.com/products/bags-hiking-rucksacks"}, {"label": "Luggage & Suitcases", "url": "https://www.snapdeal.com/search?keyword=Luggage%20%26%20Suitcases"}, {"label": "Travel Accessories", "url": "https://www.snapdeal.com/search?keyword=Travel%20Accessories"}, {"label": "Office Bags", "url": "https://www.snapdeal.com/search?keyword=Office%20Bags"}, {"label": "View All >", "term": "Men's Fashion"}]], [[{"label": "Eyewear", "term": "Eyewear"}, {"label": "Sunglasses", "term": "Eyewear"}, {"label": "View All >", "term": "Eyewear"}], [{"label": "Watches", "term": "Watch For Men"}], [{"label": "Jewellery", "term": "Jewellery"}], [{"label": "Accessories", "term": "Men's Fashion"}, {"label": "Wallets", "term": "Wallets"}, {"label": "Belts", "term": "Belts"}, {"label": "Hats & Caps", "url": "https://www.snapdeal.com/products/fashion-caps-hats"}, {"label": "Gift Sets", "url": "https://www.snapdeal.com/search?keyword=Gift%20Sets"}, {"label": "Neckties & Cravats", "url": "https://www.snapdeal.com/search?keyword=Neckties%20%26%20Cravats"}, {"label": "Card Holders", "url": "https://www.snapdeal.com/search?keyword=Card%20Holders"}, {"label": "Keychains", "url": "https://www.snapdeal.com/search?keyword=Keychains"}, {"label": "Suspenders", "url": "https://www.snapdeal.com/search?keyword=Suspenders"}, {"label": "View All >", "term": "Men's Fashion"}]]], [[[{"label": "Ethnic Wear", "term": "Women's Fashion"}, {"label": "Sarees", "term": "Sarees"}, {"label": "Kurtas & Kurtis", "term": "Kurti"}, {"label": "Lehengas", "url": "https://www.snapdeal.com/search?keyword=Lehengas"}, {"label": "Salwar Suits", "term": "Salwar Suits"}, {"label": "Ethnic Bottomwear", "url": "https://www.snapdeal.com/products/women-apparel-ethnic-bottomwear?sort=plrty"}, {"label": "Saree Blouses", "url": "https://www.snapdeal.com/search?keyword=Saree%20Blouses"}, {"label": "View All >", "term": "Women's Fashion"}], [{"label": "Footwear", "term": "Women's Fashion"}, {"label": "Heels", "term": "Heels for Women"}, {"label": "Flats & Sandals", "url": "https://www.snapdeal.com/search?keyword=Flats%20%26%20Sandals"}, {"label": "Slippers & Flip Flops", "term": "Footwear for Women"}, {"label": "Ballerinas", "url": "https://www.snapdeal.com/search?keyword=Ballerinas"}, {"label": "Casual Shoes", "term": "Footwear for Women"}, {"label": "Sports Shoes", "term": "Footwear for Women"}, {"label": "Ethnic Footwear", "url": "https://www.snapdeal.com/search?keyword=Ethnic%20Footwear"}, {"label": "Floater Sandal", "url": "https://www.snapdeal.com/search?keyword=Floater%20Sandal"}, {"label": "View All >", "term": "Women's Fashion"}], [{"label": "Perfumes & Fragrances", "url": "https://www.snapdeal.com/products/fragrances-women"}, {"label": "Perfumes", "url": "https://www.snapdeal.com/search?keyword=Perfumes"}, {"label": "Deodorants", "url": "https://www.snapdeal.com/search?keyword=Deodorants"}]], [[{"label": "Women's Clothing", "term": "Women's Fashion"}, {"label": "Dresses & Gowns", "term": "Dresses for Women"}, {"label": "Tops", "term": "Tops"}, {"label": "T-Shirts", "term": "T Shirt for Women"}, {"label": "Shirts", "term": "Shirts for Women"}, {"label": "Jeans", "term": "Jeans for Women"}, {"label": "Trousers", "url": "https://www.snapdeal.com/search?keyword=Trousers"}, {"label": "Innerwear", "url": "https://www.snapdeal.com/search?keyword=Innerwear"}, {"label": "Nightwear", "url": "https://www.snapdeal.com/search?keyword=Nightwear"}, {"label": "Sportswear & Gymwear", "url": "https://www.snapdeal.com/search?keyword=Sportswear%20%26%20Gymwear"}, {"label": "Tunics", "url": "https://www.snapdeal.com/search?keyword=Tunics"}, {"label": "View All >", "term": "Women's Fashion"}], [{"label": "Winter Wear", "term": "Women's Fashion"}, {"label": "Jacket", "url": "https://www.snapdeal.com/search?keyword=Jacket"}, {"label": "Sweatshirts", "term": "Sweatshirt for Women"}, {"label": "Sweater", "url": "https://www.snapdeal.com/search?keyword=Sweater"}, {"label": "Shrugs", "url": "https://www.snapdeal.com/search?keyword=Shrugs"}, {"label": "View All >", "term": "Women's Fashion"}], [{"label": "Handbags & Clutches", "term": "Handbags & Clutches"}, {"label": "Handbags", "url": "https://www.snapdeal.com/search?keyword=Handbags"}, {"label": "Wallets", "term": "Wallets"}, {"label": "Clutches", "url": "https://www.snapdeal.com/search?keyword=Clutches"}]], [[{"label": "Eyewear", "term": "Eyewear"}, {"label": "Sunglasses", "term": "Eyewear"}, {"label": "Spectacle Frames", "url": "https://www.snapdeal.com/search?keyword=Spectacle%20Frames"}, {"label": "View All >", "term": "Eyewear"}], [{"label": "Watches", "term": "Womens Watches"}], [{"label": "Fashion Jewellery", "term": "Jewellery"}, {"label": "Necklaces & Sets", "term": "Necklace Sets"}, {"label": "Earrings", "url": "https://www.snapdeal.com/search?keyword=Earrings"}, {"label": "Bangles & Bracelets", "url": "https://www.snapdeal.com/search?keyword=Bangles%20%26%20Bracelets"}, {"label": "Pendants & Sets", "url": "https://www.snapdeal.com/search?keyword=Pendants%20%26%20Sets"}, {"label": "View All >", "term": "Jewellery"}], [{"label": "Fashion Accessories", "url": "https://www.snapdeal.com/search?keyword=Fashion%20Accessories"}, {"label": "Hair Accessories", "url": "https://www.snapdeal.com/search?keyword=Hair%20Accessories"}, {"label": "Stoles & Scarves", "url": "https://www.snapdeal.com/products/women-stoles-scarves?sort=plrty"}, {"label": "Socks & Stockings", "url": "https://www.snapdeal.com/products/women-socks-stockings?sort=plrty"}, {"label": "View All >", "url": "https://www.snapdeal.com/search?keyword=Fashion%20Accessories"}]]], [[[{"label": "Kitchenware", "term": "Home & Kitchen"}, {"label": "Cookware & Bakeware", "url": "https://www.snapdeal.com/search?keyword=Cookware%20%26%20Bakeware"}, {"label": "Kitchen Storage", "term": "Organizers"}, {"label": "Dining & Serving", "url": "https://www.snapdeal.com/search?keyword=Dining%20%26%20Serving"}, {"label": "Kitchen Tools", "url": "https://www.snapdeal.com/search?keyword=Kitchen%20Tools"}, {"label": "Pressure Cookers", "url": "https://www.snapdeal.com/search?keyword=Pressure%20Cookers"}, {"label": "Water Bottles", "url": "https://www.snapdeal.com/search?keyword=Water%20Bottles"}, {"label": "Tea & Coffeeware", "url": "https://www.snapdeal.com/search?keyword=Tea%20%26%20Coffeeware"}, {"label": "View All >", "term": "Home & Kitchen"}], [{"label": "Kitchen Appliances", "term": "Home & Kitchen"}, {"label": "Juicer Mixer Grinders", "term": "Mixer Grinder"}, {"label": "Water Purifiers", "term": "Water Purifier"}, {"label": "Gas Stoves & Hobs", "term": "Gas Stove"}, {"label": "Induction Cooktops", "url": "https://www.snapdeal.com/search?keyword=Induction%20Cooktops"}, {"label": "Kettles & Coffee Makers", "term": "Electric Kettle"}, {"label": "Choppers & Blenders", "url": "https://www.snapdeal.com/search?keyword=Choppers%20%26%20Blenders"}, {"label": "Sandwich Makers", "url": "https://www.snapdeal.com/search?keyword=Sandwich%20Makers"}, {"label": "Roti Makers", "url": "https://www.snapdeal.com/search?keyword=Roti%20Makers"}, {"label": "Electric Cookers", "url": "https://www.snapdeal.com/search?keyword=Electric%20Cookers"}, {"label": "View All >", "term": "Home & Kitchen"}]], [[{"label": "Home Furnishing", "term": "Home & Kitchen"}, {"label": "Bed Linen", "term": "Bed Sheet"}, {"label": "Bath Linen", "url": "https://www.snapdeal.com/search?keyword=Bath%20Linen"}, {"label": "Blankets & Quilts", "url": "https://www.snapdeal.com/search?keyword=Blankets%20%26%20Quilts"}, {"label": "Curtains & Accessories", "term": "Curtains"}, {"label": "Mattresses", "url": "https://www.snapdeal.com/search?keyword=Mattresses"}, {"label": "View All >", "term": "Home & Kitchen"}], [{"label": "Home Décor", "term": "Home & Kitchen"}, {"label": "Lighting Fixtures", "term": "Table Lamp"}, {"label": "Wall Decor", "url": "https://www.snapdeal.com/search?keyword=Wall%20Decor"}, {"label": "Lifestyle Decor", "url": "https://www.snapdeal.com/search?keyword=Lifestyle%20Decor"}, {"label": "Religion & Spirituality", "url": "https://www.snapdeal.com/search?keyword=Religion%20%26%20Spirituality"}, {"label": "LED Bulbs", "url": "https://www.snapdeal.com/products/led-bulbs?sort=plrty"}, {"label": "View All >", "term": "Home & Kitchen"}]], [[{"label": "Home Improvement", "url": "https://www.snapdeal.com/products/home-improvement"}, {"label": "Home Utility", "url": "https://www.snapdeal.com/search?keyword=Home%20Utility"}, {"label": "Cleaning Mops", "url": "https://www.snapdeal.com/search?keyword=Cleaning%20Mops"}, {"label": "Plants & Gardening", "url": "https://www.snapdeal.com/search?keyword=Plants%20%26%20Gardening"}, {"label": "Ironing Boards", "url": "https://www.snapdeal.com/search?keyword=Ironing%20Boards"}, {"label": "Home Cleaning", "url": "https://www.snapdeal.com/search?keyword=Home%20Cleaning"}, {"label": "Laundry Accessories", "url": "https://www.snapdeal.com/search?keyword=Laundry%20Accessories"}, {"label": "View All >", "url": "https://www.snapdeal.com/products/home-improvement"}], [{"label": "Tools & Hardware", "url": "https://www.snapdeal.com/products/kitchen-bathroom-fittings"}, {"label": "Power & Hand Tools", "url": "https://www.snapdeal.com/search?keyword=Power%20%26%20Hand%20Tools"}, {"label": "Bathroom Accessories", "url": "https://www.snapdeal.com/search?keyword=Bathroom%20Accessories"}, {"label": "Electrical", "url": "https://www.snapdeal.com/search?keyword=Electrical"}, {"label": "Taps & Showers", "url": "https://www.snapdeal.com/search?keyword=Taps%20%26%20Showers"}, {"label": "Safes Lock & Door Fitting", "url": "https://www.snapdeal.com/search?keyword=Safes%20Lock%20%26%20Door%20Fitting"}, {"label": "Sanitaryware", "url": "https://www.snapdeal.com/search?keyword=Sanitaryware"}, {"label": "View All >", "url": "https://www.snapdeal.com/products/kitchen-bathroom-fittings"}], [{"label": "Pet Supplies", "url": "https://www.snapdeal.com/products/home-kitchen-pet-supplies"}, {"label": "Dog Supplies", "url": "https://www.snapdeal.com/search?keyword=Dog%20Supplies"}, {"label": "Cat Supplies", "url": "https://www.snapdeal.com/search?keyword=Cat%20Supplies"}, {"label": "Fish & Aquatic Supplies", "url": "https://www.snapdeal.com/search?keyword=Fish%20%26%20Aquatic%20Supplies"}, {"label": "Bird Supplies", "url": "https://www.snapdeal.com/search?keyword=Bird%20Supplies"}, {"label": "View All >", "url": "https://www.snapdeal.com/products/home-kitchen-pet-supplies"}]]], [[[{"label": "Kids' Fashion", "term": "Kid's Fashion"}], [{"label": "Girls' Clothing", "term": "Kid's Clothing"}, {"label": "Girls Clothing Sets", "url": "https://www.snapdeal.com/search?keyword=Girls%20Clothing%20Sets"}, {"label": "Frocks & Dresses", "url": "https://www.snapdeal.com/search?keyword=Frocks%20%26%20Dresses"}, {"label": "T-Shirts, Tops & Shirts", "url": "https://www.snapdeal.com/search?keyword=T-Shirts%2C%20Tops%20%26%20Shirts"}, {"label": "Jumpsuits & Dungarees", "url": "https://www.snapdeal.com/search?keyword=Jumpsuits%20%26%20Dungarees"}, {"label": "Girls Sweatshirts", "url": "https://www.snapdeal.com/search?keyword=Girls%20Sweatshirts"}, {"label": "Girls Jackets", "url": "https://www.snapdeal.com/search?keyword=Girls%20Jackets"}, {"label": "Girls Jeans", "url": "https://www.snapdeal.com/search?keyword=Girls%20Jeans"}], [{"label": "Boys' Clothing", "term": "Kid's Clothing"}, {"label": "Boys Clothing Sets", "url": "https://www.snapdeal.com/search?keyword=Boys%20Clothing%20Sets"}, {"label": "Boys Tshirt & Polos", "url": "https://www.snapdeal.com/search?keyword=Boys%20Tshirt%20%26%20Polos"}, {"label": "Boys Shirt", "url": "https://www.snapdeal.com/search?keyword=Boys%20Shirt"}, {"label": "Boys Trackpant", "url": "https://www.snapdeal.com/search?keyword=Boys%20Trackpant"}, {"label": "Boys Jeans", "url": "https://www.snapdeal.com/search?keyword=Boys%20Jeans"}, {"label": "Boys Sweatshirts", "url": "https://www.snapdeal.com/search?keyword=Boys%20Sweatshirts"}], [{"label": "Baby Clothing", "term": "Kid's Clothing"}, {"label": "Baby Boys & Girls Sets", "url": "https://www.snapdeal.com/search?keyword=Baby%20Boys%20%26%20Girls%20Sets"}, {"label": "Baby T-Shirt, Tops&Shirts", "url": "https://www.snapdeal.com/search?keyword=Baby%20T-Shirt%2C%20Tops%26Shirts"}, {"label": "Baby Girl Frock, &Dresses", "url": "https://www.snapdeal.com/search?keyword=Baby%20Girl%20Frock%2C%20%26Dresses"}], [{"label": "Kids Accessories", "url": "https://www.snapdeal.com/search?keyword=Kids%20Accessories"}]], [[{"label": "Kids' Footwear", "url": "https://www.snapdeal.com/search?keyword=Kids%27%20Footwear"}, {"label": "Boys Footwear", "url": "https://www.snapdeal.com/search?keyword=Boys%20Footwear"}, {"label": "Girls Footwear", "url": "https://www.snapdeal.com/search?keyword=Girls%20Footwear"}, {"label": "Baby Footwear", "url": "https://www.snapdeal.com/search?keyword=Baby%20Footwear"}], [{"label": "Kids Eyewear", "url": "https://www.snapdeal.com/search?keyword=Kids%20Eyewear"}], [{"label": "Kids' Watches", "url": "https://www.snapdeal.com/search?keyword=Kids%27%20Watches"}]], [[{"label": "Baby Care", "url": "https://www.snapdeal.com/products/baby-care"}, {"label": "Baby Mosquito Nets", "url": "https://www.snapdeal.com/search?keyword=Baby%20Mosquito%20Nets"}, {"label": "Baby Blankets", "url": "https://www.snapdeal.com/search?keyword=Baby%20Blankets"}, {"label": "Baby Carriers", "url": "https://www.snapdeal.com/search?keyword=Baby%20Carriers"}, {"label": "Baby Strollers", "url": "https://www.snapdeal.com/search?keyword=Baby%20Strollers"}, {"label": "Walkers", "url": "https://www.snapdeal.com/search?keyword=Walkers"}, {"label": "Feeding & Nursing", "url": "https://www.snapdeal.com/search?keyword=Feeding%20%26%20Nursing"}], [{"label": "Lab Equipment", "url": "https://www.snapdeal.com/search?keyword=Lab%20Equipment"}], [{"label": "Stationery", "term": "Stationery"}, {"label": "Pens & Markers", "url": "https://www.snapdeal.com/products/stationery-pens-marker"}, {"label": "Pencil Boxes", "url": "https://www.snapdeal.com/search?keyword=Pencil%20Boxes"}, {"label": "Files & Folders", "url": "https://www.snapdeal.com/search?keyword=Files%20%26%20Folders"}, {"label": "Calculators", "url": "https://www.snapdeal.com/products/stationery-calculators"}, {"label": "Diaries & Planners", "url": "https://www.snapdeal.com/search?keyword=Diaries%20%26%20Planners"}, {"label": "Printing Papers", "url": "https://www.snapdeal.com/search?keyword=Printing%20Papers"}, {"label": "Notebooks", "url": "https://www.snapdeal.com/search?keyword=Notebooks"}, {"label": "Writing Pads", "url": "https://www.snapdeal.com/search?keyword=Writing%20Pads"}, {"label": "Photo Papers", "url": "https://www.snapdeal.com/search?keyword=Photo%20Papers"}, {"label": "Art & Craft Supplies", "url": "https://www.snapdeal.com/products/stationery-art-craft-supplies"}, {"label": "Card Holders", "url": "https://www.snapdeal.com/search?keyword=Card%20Holders"}, {"label": "Staplers", "url": "https://www.snapdeal.com/search?keyword=Staplers"}]]], [[[{"label": "Beauty", "term": "Makeup"}, {"label": "Face", "url": "https://www.snapdeal.com/search?keyword=Face"}, {"label": "Eyes", "url": "https://www.snapdeal.com/search?keyword=Eyes"}, {"label": "Lips", "url": "https://www.snapdeal.com/search?keyword=Lips"}, {"label": "Nails", "url": "https://www.snapdeal.com/search?keyword=Nails"}, {"label": "Makeup Palettes", "url": "https://www.snapdeal.com/search?keyword=Makeup%20Palettes"}, {"label": "Brushes & Applicators", "url": "https://www.snapdeal.com/search?keyword=Brushes%20%26%20Applicators"}], [{"label": "Personal Care & Grooming", "term": "Beauty & Health"}, {"label": "Skin Care", "url": "https://www.snapdeal.com/search?keyword=Skin%20Care"}, {"label": "Hair Care", "url": "https://www.snapdeal.com/products/perfumes-beauty-hair-care"}, {"label": "Bath & Shower", "url": "https://www.snapdeal.com/search?keyword=Bath%20%26%20Shower"}, {"label": "Oral Care", "url": "https://www.snapdeal.com/search?keyword=Oral%20Care"}, {"label": "Men's Grooming", "url": "https://www.snapdeal.com/products/perfumes-beauty-mens-grooming"}, {"label": "Feminine Hygiene", "url": "https://www.snapdeal.com/search?keyword=Feminine%20Hygiene"}, {"label": "Waxing & Hair Removal", "url": "https://www.snapdeal.com/search?keyword=Waxing%20%26%20Hair%20Removal"}, {"label": "Fragrances", "url": "https://www.snapdeal.com/products/fragrances-men"}]], [[{"label": "Food and Gourmet", "url": "https://www.snapdeal.com/search?keyword=Food%20and%20Gourmet"}, {"label": "Tea, Coffee & Beverages", "url": "https://www.snapdeal.com/products/food-tea-coffee-beverages"}, {"label": "Noodles, Soups & Pastas", "url": "https://www.snapdeal.com/products/food-noodles-soups-pasta"}, {"label": "Biscuits", "url": "https://www.snapdeal.com/search?keyword=Biscuits"}, {"label": "Breakfast Foods", "url": "https://www.snapdeal.com/search?keyword=Breakfast%20Foods"}, {"label": "Ready To Cook & Eat", "url": "https://www.snapdeal.com/search?keyword=Ready%20To%20Cook%20%26%20Eat"}, {"label": "Sauces & Dressings", "url": "https://www.snapdeal.com/search?keyword=Sauces%20%26%20Dressings"}, {"label": "Baking Essentials", "url": "https://www.snapdeal.com/search?keyword=Baking%20Essentials"}, {"label": "Chocolates & Candies", "url": "https://www.snapdeal.com/search?keyword=Chocolates%20%26%20Candies"}, {"label": "Staples, Oils & Spices", "url": "https://www.snapdeal.com/search?keyword=Staples%2C%20Oils%20%26%20Spices"}, {"label": "Dry Fruits & Gifts Boxes", "url": "https://www.snapdeal.com/search?keyword=Dry%20Fruits%20%26%20Gifts%20Boxes"}], [{"label": "Nutrition & Supplements", "url": "https://www.snapdeal.com/products/dietary-supplements"}, {"label": "Proteins", "url": "https://www.snapdeal.com/search?keyword=Proteins"}, {"label": "Vitamins & Minerals", "url": "https://www.snapdeal.com/products/health-supplements"}, {"label": "Health Drinks", "url": "https://www.snapdeal.com/search?keyword=Health%20Drinks"}, {"label": "Meal Replacements", "url": "https://www.snapdeal.com/search?keyword=Meal%20Replacements"}, {"label": "Weight Gainers", "url": "https://www.snapdeal.com/search?keyword=Weight%20Gainers"}, {"label": "Workout Supplements", "url": "https://www.snapdeal.com/search?keyword=Workout%20Supplements"}, {"label": "Muscle Support", "url": "https://www.snapdeal.com/search?keyword=Muscle%20Support"}]], [[{"label": "Health Monitoring Devices", "url": "https://www.snapdeal.com/search?keyword=Health%20Monitoring%20Devices"}, {"label": "BP Monitors", "url": "https://www.snapdeal.com/search?keyword=BP%20Monitors"}, {"label": "Diabetic Care", "url": "https://www.snapdeal.com/search?keyword=Diabetic%20Care"}, {"label": "Weighing Scales", "url": "https://www.snapdeal.com/search?keyword=Weighing%20Scales"}, {"label": "Body Fat Analysers", "url": "https://www.snapdeal.com/search?keyword=Body%20Fat%20Analysers"}, {"label": "Respiratory & Heart Care", "url": "https://www.snapdeal.com/search?keyword=Respiratory%20%26%20Heart%20Care"}, {"label": "Thermometers", "url": "https://www.snapdeal.com/search?keyword=Thermometers"}], [{"label": "General Wellness", "url": "https://www.snapdeal.com/search?keyword=General%20Wellness"}, {"label": "Massagers & Pain Relief", "url": "https://www.snapdeal.com/products/health-massagers-pain-relief"}, {"label": "Mobility Rehabilitation", "url": "https://www.snapdeal.com/search?keyword=Mobility%20Rehabilitation"}, {"label": "First Aid", "url": "https://www.snapdeal.com/search?keyword=First%20Aid"}], [{"label": "Baby Care", "url": "https://www.snapdeal.com/products/baby-care"}, {"label": "Diapers & Potty Training", "term": "Diapers & Potty Training"}, {"label": "Bath, Skin & Health Care", "url": "https://www.snapdeal.com/search?keyword=Bath%2C%20Skin%20%26%20Health%20Care"}, {"label": "Baby Food", "url": "https://www.snapdeal.com/search?keyword=Baby%20Food"}], [{"label": "Household Essentials", "url": "https://www.snapdeal.com/products/household-essentials"}, {"label": "Detergents & Fabric Care", "url": "https://www.snapdeal.com/products/household-essentials-detergents-fabric-care"}, {"label": "House & Kitchen Cleaners", "term": "House & Kitchen Cleaners"}, {"label": "Repellents", "url": "https://www.snapdeal.com/products/household-essentials-repellents"}, {"label": "Air Fresheners", "url": "https://www.snapdeal.com/search?keyword=Air%20Fresheners"}]]], [[[{"label": "Automotive Accessories", "term": "Automotives"}], [{"label": "Car & Vehicle Electronics", "url": "https://www.snapdeal.com/search?keyword=Car%20%26%20Vehicle%20Electronics"}, {"label": "Bluetooth Devices", "url": "https://www.snapdeal.com/products/mobiles-bluetooth"}, {"label": "Car GPS Navigation", "url": "https://www.snapdeal.com/search?keyword=Car%20GPS%20Navigation"}, {"label": "View All >", "url": "https://www.snapdeal.com/search?keyword=Car%20%26%20Vehicle%20Electronics"}], [{"label": "Car Accessories", "term": "Car Accessories"}, {"label": "Car Body Covers", "url": "https://www.snapdeal.com/products/automotive-car-interior/filters/Type_s~Car%20Body%20Covers"}, {"label": "Car Mobile Chargers", "url": "https://www.snapdeal.com/products/automotive-car-interior/filters/Type_s~Car%20Chargers?sort=plrty"}, {"label": "Car Mobile Holders", "term": "Car Mobile Holders"}]], [[{"label": "Car Fresheners", "term": "Car Freshners"}], [{"label": "Air Purifiers & Ionizers", "url": "https://www.snapdeal.com/search?keyword=Air%20Purifiers%20%26%20Ionizers"}], [{"label": "Biker Gear & Accessories", "url": "https://www.snapdeal.com/products/automotive-bike-accessories"}, {"label": "Bike Body Covers", "url": "https://www.snapdeal.com/search?keyword=Bike%20Body%20Covers"}, {"label": "Biker Protective Gear", "url": "https://www.snapdeal.com/products/biker-protective-gear"}], [{"label": "Biker Raincoats", "url": "https://www.snapdeal.com/search?keyword=Biker%20Raincoats"}]], [[{"label": "Helmets & Accessories", "url": "https://www.snapdeal.com/products/automotive-helmets"}, {"label": "Helmet Accessories", "url": "https://www.snapdeal.com/search?keyword=Helmet%20Accessories"}], [{"label": "Parts & Spares", "url": "https://www.snapdeal.com/products/automotive-car-parts"}, {"label": "Filters", "url": "https://www.snapdeal.com/search?keyword=Filters"}, {"label": "Lighting", "url": "https://www.snapdeal.com/search?keyword=Lighting"}, {"label": "External Parts", "url": "https://www.snapdeal.com/search?keyword=External%20Parts"}]]], [[[{"label": "Mobile Cases & Covers", "term": "Mobile Covers"}, {"label": "Printed Back Covers", "url": "https://www.snapdeal.com/products/mobiles-printed-back-covers"}, {"label": "Plain Back Covers", "url": "https://www.snapdeal.com/search?keyword=Plain%20Back%20Covers"}, {"label": "Flip Covers", "url": "https://www.snapdeal.com/search?keyword=Flip%20Covers"}, {"label": "Screen Guards", "url": "https://www.snapdeal.com/products/mobiles-screen-guards"}, {"label": "View All >", "term": "Mobile Covers"}]], [[{"label": "Mobile Accessories", "term": "Mobile Accessories"}, {"label": "Cables & Chargers", "url": "https://www.snapdeal.com/products/mobiles-cables-chargers"}, {"label": "Power Banks", "url": "https://www.snapdeal.com/search?keyword=Power%20Banks"}, {"label": "Selfie Sticks", "url": "https://www.snapdeal.com/search?keyword=Selfie%20Sticks"}, {"label": "Mobile Enhancements", "url": "https://www.snapdeal.com/search?keyword=Mobile%20Enhancements"}, {"label": "Memory Cards", "url": "https://www.snapdeal.com/search?keyword=Memory%20Cards"}, {"label": "View All >", "term": "Mobile Accessories"}]]], [[[{"label": "Speakers", "term": "Bluetooth Speakers"}, {"label": "Home Audio Systems", "url": "https://www.snapdeal.com/search?keyword=Home%20Audio%20Systems"}, {"label": "Bluetooth Speakers", "term": "Bluetooth Speakers"}, {"label": "2.0 Speakers", "url": "https://www.snapdeal.com/search?keyword=2.0%20Speakers"}], [{"label": "Headphone & Earphones", "term": "Headphones"}, {"label": "Bluetooth Headphone", "term": "Headphones"}, {"label": "Earphones", "term": "Earphone"}, {"label": "True Wireless Earbuds", "url": "https://www.snapdeal.com/search?keyword=True%20Wireless%20Earbuds"}], [{"label": "Audio & Video", "url": "https://www.snapdeal.com/search?keyword=Audio%20%26%20Video"}, {"label": "Projectors", "url": "https://www.snapdeal.com/search?keyword=Projectors"}, {"label": "Audio & Video Accessories", "url": "https://www.snapdeal.com/search?keyword=Audio%20%26%20Video%20Accessories"}]], [[{"label": "All Large Appliances", "url": "https://www.snapdeal.com/search?keyword=All%20Large%20Appliances"}, {"label": "Geysers", "url": "https://www.snapdeal.com/search?keyword=Geysers"}, {"label": "Immersion Rods", "url": "https://www.snapdeal.com/search?keyword=Immersion%20Rods"}, {"label": "Room Heaters", "url": "https://www.snapdeal.com/search?keyword=Room%20Heaters"}], [{"label": "Fans", "url": "https://www.snapdeal.com/search?keyword=Fans"}, {"label": "Ceiling Fans", "url": "https://www.snapdeal.com/search?keyword=Ceiling%20Fans"}, {"label": "Table Fans", "url": "https://www.snapdeal.com/search?keyword=Table%20Fans"}, {"label": "Exhaust Fans", "url": "https://www.snapdeal.com/search?keyword=Exhaust%20Fans"}]], [[{"label": "Home Appliances", "url": "https://www.snapdeal.com/products/appliances-home"}, {"label": "Microwaves & OTG", "url": "https://www.snapdeal.com/search?keyword=Microwaves%20%26%20OTG"}, {"label": "Air Purifiers", "url": "https://www.snapdeal.com/search?keyword=Air%20Purifiers"}, {"label": "Vacuum Cleaners", "url": "https://www.snapdeal.com/search?keyword=Vacuum%20Cleaners"}, {"label": "Irons", "url": "https://www.snapdeal.com/search?keyword=Irons"}, {"label": "Landline Phones", "url": "https://www.snapdeal.com/search?keyword=Landline%20Phones"}, {"label": "Home Security Systems", "url": "https://www.snapdeal.com/search?keyword=Home%20Security%20Systems"}, {"label": "Sewing Machines", "url": "https://www.snapdeal.com/search?keyword=Sewing%20Machines"}], [{"label": "Grooming Appliances", "url": "https://www.snapdeal.com/search?keyword=Grooming%20Appliances"}, {"label": "Trimmers", "term": "Trimmer"}, {"label": "Shavers", "url": "https://www.snapdeal.com/search?keyword=Shavers"}, {"label": "Hair Dryers", "term": "Hair Dryer"}, {"label": "Hair Straighteners", "term": "Hair Straightner"}, {"label": "Hair Curlers & More", "url": "https://www.snapdeal.com/search?keyword=Hair%20Curlers%20%26%20More"}]]], [[[{"label": "Sports & Fitness", "term": "Sports & Fitness"}], [{"label": "Get Fit At Home", "url": "https://www.snapdeal.com/search?keyword=Get%20Fit%20At%20Home"}, {"label": "Home Gym", "url": "https://www.snapdeal.com/search?keyword=Home%20Gym"}, {"label": "Dumbbells", "url": "https://www.snapdeal.com/search?keyword=Dumbbells"}, {"label": "Abdominal Exercisers", "url": "https://www.snapdeal.com/search?keyword=Abdominal%20Exercisers"}, {"label": "Exercise Bikes", "url": "https://www.snapdeal.com/search?keyword=Exercise%20Bikes"}, {"label": "Yoga Mats", "url": "https://www.snapdeal.com/search?keyword=Yoga%20Mats"}, {"label": "Exercise Benches", "url": "https://www.snapdeal.com/search?keyword=Exercise%20Benches"}, {"label": "Weighing Scales", "url": "https://www.snapdeal.com/search?keyword=Weighing%20Scales"}, {"label": "View All >", "url": "https://www.snapdeal.com/search?keyword=Get%20Fit%20At%20Home"}], [{"label": "Get Ready For Gym", "url": "https://www.snapdeal.com/search?keyword=Get%20Ready%20For%20Gym"}, {"label": "Sports Footwear", "term": "Sports Shoes"}, {"label": "Sippers", "url": "https://www.snapdeal.com/search?keyword=Sippers"}, {"label": "Gym Gloves", "url": "https://www.snapdeal.com/search?keyword=Gym%20Gloves"}, {"label": "Sports Nutrition", "url": "https://www.snapdeal.com/search?keyword=Sports%20Nutrition"}, {"label": "Gym Bags", "url": "https://www.snapdeal.com/products/bags-gym"}]], [[{"label": "Sports", "term": "Sports & Fitness"}, {"label": "Running", "url": "https://www.snapdeal.com/search?keyword=Running"}, {"label": "Cricket", "term": "Cricket"}, {"label": "Bicycle Accessories", "url": "https://www.snapdeal.com/search?keyword=Bicycle%20Accessories"}, {"label": "Badminton", "term": "Badminton"}, {"label": "Football", "url": "https://www.snapdeal.com/search?keyword=Football"}, {"label": "Basketball", "url": "https://www.snapdeal.com/search?keyword=Basketball"}, {"label": "Skating", "url": "https://www.snapdeal.com/search?keyword=Skating"}, {"label": "View All >", "term": "Sports & Fitness"}]], [[{"label": "Hiking & Outdoor", "url": "https://www.snapdeal.com/search?keyword=Hiking%20%26%20Outdoor"}, {"label": "Backpacks", "term": "Backpacks"}, {"label": "Hiking Bags", "url": "https://www.snapdeal.com/products/bags-hiking-rucksacks"}, {"label": "Luggage & Suitcases", "url": "https://www.snapdeal.com/search?keyword=Luggage%20%26%20Suitcases"}, {"label": "Travel Accessories", "url": "https://www.snapdeal.com/search?keyword=Travel%20Accessories"}, {"label": "View All >", "url": "https://www.snapdeal.com/search?keyword=Hiking%20%26%20Outdoor"}]]], [[[{"label": "Printer Inks & Toners", "url": "https://www.snapdeal.com/search?keyword=Printer%20Inks%20%26%20Toners"}], [{"label": "Storage", "url": "https://www.snapdeal.com/search?keyword=Storage"}, {"label": "Pen Drives", "url": "https://www.snapdeal.com/search?keyword=Pen%20Drives"}], [{"label": "Networking Devices", "url": "https://www.snapdeal.com/search?keyword=Networking%20Devices"}]], [[{"label": "Computer Accessories", "term": "Computers & Gaming"}, {"label": "Keyboards", "term": "Computer Keyboard"}, {"label": "Mouse", "term": "Computer Mouse"}, {"label": "Laptop Skins", "url": "https://www.snapdeal.com/search?keyword=Laptop%20Skins"}, {"label": "Cooling Pads", "url": "https://www.snapdeal.com/search?keyword=Cooling%20Pads"}, {"label": "Extension Cords", "url": "https://www.snapdeal.com/search?keyword=Extension%20Cords"}, {"label": "View All >", "term": "Computers & Gaming"}]], [[{"label": "Software", "url": "https://www.snapdeal.com/search?keyword=Software"}, {"label": "Antivirus", "url": "https://www.snapdeal.com/search?keyword=Antivirus"}, {"label": "View All >", "url": "https://www.snapdeal.com/search?keyword=Software"}]]], [[[{"label": "View All Books", "term": "Books"}], [{"label": "Top Exams", "term": "Competitive Exams"}, {"label": "GATE", "url": "https://www.snapdeal.com/search?keyword=GATE"}, {"label": "IIT JEE", "url": "https://www.snapdeal.com/search?keyword=IIT%20JEE"}, {"label": "NEET", "url": "https://www.snapdeal.com/search?keyword=NEET"}, {"label": "BANK PO", "url": "https://www.snapdeal.com/search?keyword=BANK%20PO"}, {"label": "UGC Net", "url": "https://www.snapdeal.com/search?keyword=UGC%20Net"}, {"label": "UPSC", "url": "https://www.snapdeal.com/search?keyword=UPSC"}]], [[{"label": "Browse by genre", "term": "Books"}, {"label": "School Texts", "url": "https://www.snapdeal.com/search?keyword=School%20Texts"}, {"label": "Competitive Exams", "term": "Competitive Exams"}, {"label": "Children & Young Adults", "term": "Children & Young Adults"}, {"label": "Non-Fiction", "url": "https://www.snapdeal.com/search?keyword=Non-Fiction"}, {"label": "Academic & Professional", "url": "https://www.snapdeal.com/search?keyword=Academic%20%26%20Professional"}, {"label": "Literature & Fiction", "term": "Literature & Fiction"}, {"label": "Self Help", "url": "https://www.snapdeal.com/search?keyword=Self%20Help"}, {"label": "Reference", "term": "Reference"}]], [[{"label": "Online Education", "url": "https://www.snapdeal.com/search?keyword=Online%20Education"}, {"label": "School Learning Online", "url": "https://www.snapdeal.com/search?keyword=School%20Learning%20Online"}, {"label": "Online Test Preparation", "url": "https://www.snapdeal.com/search?keyword=Online%20Test%20Preparation"}]]], [[[{"label": "Arts & Crafts", "term": "Hobbies"}, {"label": "Arts & Crafts", "term": "Hobbies"}]], [[{"label": "Collectible", "url": "https://www.snapdeal.com/search?keyword=Collectible"}, {"label": "Postcards & Stamps", "url": "https://www.snapdeal.com/search?keyword=Postcards%20%26%20Stamps"}, {"label": "Coin Album", "url": "https://www.snapdeal.com/search?keyword=Coin%20Album"}]]]]
const categoryCollections={
 "Men's Clothing":['T Shirts for Men','Shirts for Men','Jeans for Men','Trousers & Chinos','Sweatshirts','Jacket for Men','Sweater for Men','Tracksuit for Men','Kurta for Men'],
 "Men's Footwear":['Casual Shoes for Men','Sports Shoes','Formal Shoes for Men','Sandals for Men','Slippers for Men','Loafers for Men']
}
const menuGroupAliases={"Men's Fashion":{"Clothing":"Men's Clothing","Footwear":"Men's Footwear"}}
const pop=el('pop'),departmentBar=el('departments')
const menuTriggers=Array.from(departmentBar.children)
function hideMenu(){
 pop.hidden=true
 menuTriggers.forEach(b=>b.setAttribute('aria-expanded','false'))
}
function showMenu(trigger){
 const index=menuTriggers.indexOf(trigger)
 const columns=menuContent[index]
 hideMenu()
 trigger.setAttribute('aria-expanded','true')
 pop.className='departmentMenu'
 pop.replaceChildren()
 pop.style.setProperty('--columns',columns.length)
 for(const groups of columns){
 const col=document.createElement('div')
 for(const group of groups){
 const section=document.createElement('div')
 for(const [i,entry] of group.entries()){
 const a=document.createElement('a')
 a.textContent=entry.label
 a.className=i===0?'groupTitle':entry.label==='View All >'?'allLink':'itemLink'
 const alias=menuGroupAliases[departments[index]]?.[group[0]?.label]
 const menuTerm=alias&&(i===0||entry.label==='View All >')?alias:entry.term||new URL(entry.url,location.origin).searchParams.get('keyword')||entry.label
 a.href=listingURL(menuTerm)
 if(!entry.term)a.title='Search local products for '+menuTerm
 section.append(a)
 }
 col.append(section)
 }
 pop.append(col)
 }
 pop.hidden=false;pop.scrollTop=0
 const box=trigger.getBoundingClientRect()
 pop.style.left=Math.max(0,Math.min(box.left-departmentBar.parentElement.getBoundingClientRect().left,departmentBar.offsetLeft+departmentBar.clientWidth-pop.offsetWidth))+'px'
}
menuTriggers.forEach((b,index)=>{
 b.setAttribute('aria-controls','pop')
 b.setAttribute('aria-expanded','false')
 b.onmouseenter=()=>showMenu(b)
 b.onkeydown=e=>{
 if(e.key==='ArrowDown'){e.preventDefault();showMenu(b);pop.querySelector('a')?.focus()}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
 e.preventDefault();const next=menuTriggers[(index+(e.key==='ArrowRight'?1:-1)+menuTriggers.length)%menuTriggers.length]
 next.focus();showMenu(next)
 }
 }
})
document.querySelector('header').onmouseleave=hideMenu
el('topnav').onmouseenter=hideMenu
departmentBar.addEventListener('scroll',hideMenu)
window.addEventListener('resize',hideMenu)
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!pop.hidden){
 const active=menuTriggers.find(b=>b.getAttribute('aria-expanded')==='true')
 hideMenu();active?.focus()
 }
})
pop.addEventListener('focusout',e=>{if(e.relatedTarget&&!pop.contains(e.relatedTarget))hideMenu()})
pop.addEventListener('click',e=>{if(e.target.closest('a'))hideMenu()})

el('account').onclick=()=>el('userbox').hidden=!el('userbox').hidden
document.addEventListener('click',e=>{
 if(!e.target.closest('#account'))el('userbox').hidden=true
 if(!e.target.closest('#finder'))el('suggest').hidden=true
 const b=e.target.closest('[data-shop]')
 if(b){el('pop').hidden=el('suggest').hidden=true;go(b.dataset.shop)}
})
const slides=['Organizers','Salwar Suits','Sports Shoes','Sweatshirts','Tops','Shirts for Men','Necklace Sets']
let slide=0
function change(i){
 slide=(i+slides.length)%slides.length
 el('campaign').src='/assets/ad'+(12+slide)
 el('campaign').alt=slides[slide]
 el('promo').dataset.shop=slides[slide]
 el('dots').innerHTML=slides.map((n,j)=>'<button aria-label="'+n+'" class="'+(j===slide?'active':'')+'"></button>').join('')
 Array.from(el('dots').children).forEach((b,j)=>b.onclick=()=>change(j))
}
change(6)
setInterval(()=>{if(!el('homepart').hidden&&!el('hero').matches(':hover,:focus-within'))change(slide+1)},6000)
document.querySelector('#hero .prev').onclick=()=>change(slide-1)
document.querySelector('#hero .next').onclick=()=>change(slide+1)
el('deals').innerHTML=[['Shirts for Men',22],['House & Kitchen Cleaners',23],['Kurta for Men',24],['Makeup',25],['Eyewear',26],['Kurti',27],['Table Lamp',28],['Salwar Suits',29],['Sweatshirts',33],['Bed Sheet',35]].map(([n,i])=>'<button data-shop="'+n+'"><img src="/assets/ad'+i+'" alt="'+n+'"></button>').join('')
for(const b of document.querySelectorAll('.rail button.arrow'))b.onclick=()=>{
 const row=el('deals'),forward=b.classList.contains('next'),end=row.scrollWidth-row.clientWidth
 row.scrollTo({left:forward?(row.scrollLeft>=end-2?0:end):(row.scrollLeft<=2?end:0),behavior:'smooth'})
}
let limit=0
const mixed=Array.from({length:Math.max(...categories.map(c=>data.filter(a=>a.category===c).length))},(_,j)=>categories.map(c=>data.filter(a=>a.category===c)[j])).flat().filter(Boolean)
function more(){
 el('explore').insertAdjacentHTML('beforeend',mixed.slice(limit,limit+18).map(a=>'<button data-product="'+a.id+'"><img loading=lazy src="'+a.src+'" alt=""><span>'+a.name+'</span>'+price(a.prices)+'</button>').join(''))
 limit+=18;el('more').hidden=limit>=mixed.length
}
el('more').onclick=more;more()
el('explore').onclick=e=>{const b=e.target.closest('[data-product]');if(b)productLink(b.dataset.product)}
el('download').onclick=()=>{visit('/');setTimeout(()=>el('appbanner').scrollIntoView(),100)}
let last='',scope='',groups={}
function results(term){
 if(categoryCollections[term])return data.filter(a=>categoryCollections[term].includes(a.category))
 if(categories.includes(term)&&!departments.includes(term))return data.filter(a=>a.category===term)
 if(departments.includes(term))return data.filter(a=>a.dept===term)
 const words=term.toLowerCase().replace(/men['’]s/g,'men').split(/\s+/).filter(t=>t!=='for'&&t).map(w=>w.length>3?w.replace(/s$/,''):w)
 return data.filter(a=>words.every(w=>{const text=(a.name+' '+a.category+' '+a.dept).toLowerCase();return w==='men'?/\bmen\b/.test(text):text.includes(w)}))
}
function filters(term){
 const choices=results(term)
 const d=choices[0]?.dept
 el('categorylinks').innerHTML=d?'<a href="'+listingURL(d)+'"><b>'+d+'</b></a>'+categories.filter(c=>data.some(a=>a.dept===d&&a.category===c)).map(c=>'<a href="'+data.find(a=>a.category===c).categoryPath+'">'+c+'<small>'+data.filter(a=>a.category===c).length+'</small></a>').join(''):''
 groups={Category:[...new Set(choices.map(a=>a.category))],Brand:[...new Set(choices.map(a=>a.name.split(' ')[0]))].sort(),Color:['Black','Blue','Brown','Grey','White','Red','Green','Pink','Yellow','Silver','Gold','Navy'].filter(c=>choices.some(a=>a.name.includes(c))),Size:[...new Set(choices.flatMap(a=>a.sizes))].filter(s=>s!=='Standard')}
 el('filters').innerHTML=Object.entries(groups).filter(([k,vals])=>vals.length&&(k!=='Category'||vals.length>1)).map(([k,vals])=>'<hr><b>'+k+'</b><div>'+vals.map(v=>'<label><input type=checkbox name="'+k+'" value="'+v+'"> '+v+'</label>').join('')+'</div>').join('')
 setupFilters()
}
let cursor=-1
function suggest(){
 const q=el('q').value.toLowerCase().trim()
 const choices=q?[...new Set([...categories,...departments,...data.map(a=>a.name.split(' ')[0])])].filter(n=>n.toLowerCase().includes(q)).slice(0,7):['Electric Kettle','Casual Shoes for Men','Kurti','Sports Shoes','Sarees','T Shirts for Men','Wall Clock','Headphones','Jeans for Men','Tops','Shirts for Men']
 const recent=remembered('queries').filter(t=>typeof t==='string')
 const products=q?results(q).slice(0,4):[]
 cursor=-1
 el('suggest').innerHTML=(!q&&recent.length?'<button id=forget>Clear</button><small>Recent Searches</small>'+recent.map(v=>'<button data-shop="'+escapeText(v)+'">'+escapeText(v)+'</button>').join(''):'')+
 (choices.length?'<small>'+(q?'Suggestions':'Trending Searches')+'</small>'+buttons(choices):'')+
 (products.length?'<small>Products</small>'+products.map(a=>'<button data-open="'+a.id+'">'+a.name+'</button>').join(''):'')
 if(el('forget'))el('forget').onclick=()=>{remember('queries',[]);suggest();el('q').focus()}
 el('suggest').hidden=!el('suggest').childElementCount
}
el('q').onfocus=el('q').oninput=suggest
el('search').onclick=()=>{el('suggest').hidden=true;rememberSearch(el('q').value);go(el('q').value)}
el('q').onkeydown=e=>{
 const rows=Array.from(el('suggest').querySelectorAll('[data-shop],[data-open]'))
 if(e.key==='Enter'){
 if(!el('suggest').hidden&&rows[cursor])rows[cursor].click()
 else el('search').click()
 }else if(e.key==='Escape')el('suggest').hidden=true
 else if(rows.length&&['ArrowDown','ArrowUp'].includes(e.key)){
 e.preventDefault();el('suggest').hidden=false
 cursor=cursor<0?(e.key==='ArrowDown'?0:rows.length-1):(cursor+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length
 rows.forEach((r,j)=>r.toggleAttribute('data-current',j===cursor))
 rows[cursor].scrollIntoView({block:'nearest'})
 }
}
function tags(){
 const box=el('filtertags')
 box.replaceChildren()
 for(const n of [...side.querySelectorAll('input:checked'),el('lo'),el('hi'),el('within')]){
 if(!n.value)continue
 const b=document.createElement('button')
 const prefix=n.id==='lo'?'From ₹':n.id==='hi'?'Up to ₹':n.id==='within'?'Contains ':n.name==='ratingMin'?'Rating ':n.name==='discountBand'?'Discount ':n.name+' '
 b.textContent=prefix+n.value+(n.name==='discountBand'?'–'+(+n.value+10)+'%':n.name==='ratingMin'?'★ & up':'')+' ×'
 b.onclick=()=>{if(n.type==='checkbox')n.checked=false;else n.value='';render()}
 box.appendChild(b)
 }
}

let saved=new Set(),compare=new Set()
saved=new Set(state.saved)
function sync(){
 el('saved').textContent='♡ Shortlist'+(saved.size?' ('+saved.size+')':'')
 el('tray').hidden=!compare.size||el('listing').hidden
 el('review').disabled=compare.size<2
 el('review').textContent=compare.size<2?'Select one more':'Compare ('+compare.size+')'
 el('picks').innerHTML=[...compare].map(i=>'<button data-drop="'+i+'" aria-label="Remove '+data[i].name+'"><img src="'+data[i].src+'" alt=""> ×</button>').join('')
 document.querySelectorAll('[data-save]').forEach(b=>{const on=saved.has(+b.dataset.save);b.textContent=on?'♥':'♡';b.setAttribute('aria-pressed',on);b.title=on?'Remove from shortlist':'Add to shortlist'})
 document.querySelectorAll('[data-compare]').forEach(b=>{b.checked=compare.has(+b.dataset.compare);b.disabled=!b.checked&&compare.size>=3})
}
function heart(i){return '<button class="heart" aria-label="Shortlist '+data[i].name+'" data-save="'+i+'"></button>'}
function shortlist(){
 el('cart').innerHTML='<h2>My Shortlist</h2>'+([...saved].map(i=>'<div class=cartrow><img alt="" src="'+data[i].src+'"><span>'+data[i].name+'<br>'+money(data[i].prices[1])+'</span><button data-open="'+i+'">View</button><button data-unsave="'+i+'">Remove</button></div>').join('')||'<p>Your shortlist is empty.</p>')
 show(true)
}
el('saved').onclick=shortlist
el('review').onclick=()=>{
 const row=(label,cell)=>'<tr><th>'+label+'</th>'+[...compare].map(i=>'<td>'+cell(data[i],i)+'</td>').join('')+'</tr>'
 el('cart').innerHTML='<h2>Compare Products</h2><div style="overflow:auto"><table>'+row('Product',(a,i)=>'<button data-open="'+i+'"><img src="'+a.src+'" alt=""><br>'+a.name+'</button>')+row('Price',a=>money(a.prices[1]))+row('Discount',a=>Math.round(discount(a)*100)+'%')+row('Rating',a=>(a.rating/20).toFixed(1)+' / 5 '+a.count)+row('Sizes',a=>a.sizes.slice().sort((x,y)=>x-y).join(', '))+'</table></div>'
 show(true)
}
document.addEventListener('click',e=>{
 const target=e.target.closest('button,input')
 if(!target)return
 const d=target.dataset
 if('save' in d||'unsave' in d){
 const i=Number(d.save??d.unsave)
 if(saved.has(i))saved.delete(i);else saved.add(i)
 persist()
 sync();if('unsave' in d)shortlist()
 }else if('compare' in d||'drop' in d){
 const i=Number(d.compare??d.drop)
 if(target.checked)compare.add(i);else compare.delete(i)
 sync()
 }else if('open' in d){
 el('modal').close();el('suggest').hidden=true;productLink(d.open)
 }
})

function render(){
 tags()
 let items=results(scope).filter(a=>a.name.toLowerCase().includes(el('within').value.trim().toLowerCase())&&a.prices[1]>=Number(el('lo').value)&&a.prices[1]<=Number(el('hi').value||Infinity))
 for(let k in groups){
 const vals=[...document.getElementsByName(k)].filter(n=>n.checked).map(n=>n.value)
 if(vals.length)items=items.filter(a=>vals.some(v=>k==='Size'?a.sizes.includes(v):k==='Category'?a.category===v:k==='Brand'?a.name.split(' ')[0]===v:a.name.includes(v)))
 }
 items=filterExtra(items);const order=el('sort').selectedIndex
 if(order)items.sort((a,b)=>order===3?discount(b)-discount(a):(a.prices[1]-b.prices[1])*(order===1?1:-1))
 el('count').textContent='('+items.length+' Items)'
 el('grid').innerHTML=items.map(a=>'<article data-id="'+a.id+'"><button class=photo aria-label="'+a.name+'"><img alt="" src="'+a.src+'"></button><button class=quick>Quick View</button><p>'+a.name+'</p>'+price(a.prices)+'<br>'+stars(a)+heart(a.id)+'<label class=compare><input type=checkbox data-compare="'+a.id+'"> Compare</label></article>').join('')||'<p>No matching products. Clear filters or change your search.</p>'
 sync()
}
let bag={}
bag=state.cart
function save(write=true){el('qty').textContent=Object.values(bag).reduce((n,q)=>n+q,0)||'';if(write)persist()}
function show(cart){
 if(el('modal').contains(el('detail')))el('detail').hidden=cart;el('cart').hidden=!cart
 if(!el('modal').open)el('modal').showModal()
 el('modal').scrollTop=0
}
function checkout(total,direct=null){
 const rows=Object.entries(direct?{[direct]:1}:bag).map(([key,n])=>{
 const [id,size]=key.split('-'),a=data[id]
 return '<div class=cartrow><img src="'+a.src+'" alt=""><span>'+a.name+'<br>'+size+' · Qty '+n+'</span><strong>'+money(a.prices[1]*n)+'</strong></div>'
 }).join('')
 el('cart').innerHTML='<h2>Review your order</h2><div class=shipping><b>Delivery address</b><p>Sample address · New Delhi 110001</p><small>Demo only. No payment or delivery will be made.</small></div>'+rows+'<p class=row>Delivery <span>Free</span></p><h2 class=row>Total <span>'+money(total)+'</span></h2><div class=row><button id=edit>Back to cart</button><button id=confirm class=primary>Place demo order</button></div>'
 if(direct){el('edit').textContent='Cancel';el('edit').onclick=()=>el('modal').close()}else el('edit').onclick=basket
 el('confirm').onclick=async()=>{
 el('confirm').disabled=true
 el('edit').disabled=true
 el('close').disabled=true
 let placed
 try{
 await pending
 if(failure)throw failure
 placed=await api('orders','POST',{version,direct})
 version=placed.version
 }catch(e){warn(e);el('modal').close();return}
 finally{el('close').disabled=false}
 bag=placed.cart;save(false)
 el('cart').innerHTML='<h2>Demo order confirmed · #'+placed.id+'</h2><p>No real order was submitted. No payment was taken.</p>'+rows+'<h2>Total　'+money(total)+'</h2><button id=done class=primary>Continue shopping</button>'
 el('done').onclick=()=>{el('modal').close();visit(last||'/')}
 el('modal').scrollTop=0
 }
 el('modal').scrollTop=0
}

function basket(){
 let total=0
 el('cart').innerHTML='<h2>Shopping Cart</h2>'+Object.entries(bag).map(([key,n])=>{
 const [id,size]=key.split('-'),a=data[id];total+=a.prices[1]*n
 return '<div class=cartrow><img src="'+a.src+'" alt=""><span>'+a.name+'<br>Size '+size+'<br><button data-later="'+key+'">Move to shortlist</button></span><button data-key="'+key+'" data-d="-1" aria-label="Decrease quantity">−</button>'+n+'<button data-key="'+key+'" data-d="1" aria-label="Increase quantity">+</button>'+money(a.prices[1]*n)+' <button data-key="'+key+'" data-d="0">Remove</button></div>'
 }).join('')+(total?'<h2>Subtotal　'+money(total)+'</h2>':'<p>Your shopping cart is empty.</p>')+'<div class=row><button id=back>Continue shopping</button>'+(total?'<button class=primary id=checkout>Proceed to checkout</button>':'')+'</div>'
 if(total)el('checkout').onclick=()=>checkout(total)
 el('back').onclick=()=>el('modal').close();show(true)
}
el('cart').onclick=e=>{
 const {key,d,later,again}=e.target.dataset
 if(later){saved.add(Number(later.split('-')[0]));delete bag[later];save();sync();basket();return}
 if(again){bag[again]=Math.min(99,(bag[again]||0)+1);save();basket();return}
 if(key){if(+d===1&&bag[key]>=99)return;if(!+d||!(bag[key]+=+d))delete bag[key];save();basket()}}
el('basket').onclick=basket
el('close').onclick=()=>el('modal').close()
el('grid').onclick=e=>{
 if(e.target.closest('.heart,.compare'))return;let card=e.target.closest('article');if(!card)return
 if(e.target.closest('.quick'))openProduct(+card.dataset.id,false)
 else productLink(card.dataset.id)
}
const pinForm='<form class=pin><input inputmode=numeric maxlength=6 aria-label="Delivery pincode" placeholder="Enter your pincode"><button>Check</button><output></output></form>'
el('listingPin').innerHTML=pinForm
document.addEventListener('submit',e=>{
 if(!e.target.matches('.pin'))return
 e.preventDefault()
 const input=e.target.querySelector('input'),valid=/^[1-9]\d{5}$/.test(input.value)
 e.target.querySelector('output').textContent=valid?'Valid format · Live delivery estimates unavailable':'Enter a valid six-digit pincode.'
})
el('trending').innerHTML='↗ Trending searches: '+buttons(['Electric Kettle','Casual Shoes for Men','Kurti','Sports Shoes','Sarees','T Shirts for Men','Wall Clock','Headphones'])
el('hamburger').onclick=()=>{
 el('pop').className='';el('pop').style.left=''
 el('pop').innerHTML=buttons(departments)
 el('pop').hidden=!el('pop').hidden
}
const escapeText=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function remembered(key){
 try{const value=JSON.parse(localStorage.getItem('demo.'+key)||'[]');return Array.isArray(value)?value:[]}catch{return []}
}
function remember(key,value){
 try{localStorage.setItem('demo.'+key,JSON.stringify(value))}catch{}
}
function rememberSearch(value){
 if(!value.trim())return
 remember('queries',[value.trim(),...remembered('queries').filter(t=>t!==value.trim())].slice(0,5))
}
function detailsPanels(a,facts){
 const productFacts=facts.map(f=>'<li>'+escapeText(f)+'</li>').join('')
 const block=(title,content)=>'<details open class=bodyblock><summary>'+title+'</summary>'+content+'</details>'
 const specRows=(a.specs||[]).map(([k,v])=>'<tr><th>'+escapeText(k)+'</th><td>'+escapeText(v)+'</td></tr>').join('')
 const info=block('Highlights','<ul>'+productFacts+'</ul>')+(specRows?block('Other Specifications','<table>'+specRows+'</table>'):'')+
 (a.description?block('Description','<p>'+escapeText(a.description)+'</p>'):'')+
 (a.seller?block('Seller Details','<p>'+escapeText(a.seller)+'</p>'):'')
 const feedback='<h3>Ratings & Reviews</h3>'+stars(a)+(a.rating?'　'+(a.rating/20).toFixed(1)+' out of 5':'　No ratings available')+
 '<div class="row reviewcontrols"><b>Customer Reviews</b><select aria-label="Sort reviews" id=reviewsort><option>Most Helpful</option><option>Most Recent</option></select><select id=reviewstars aria-label="Filter by stars"><option value=0>All Stars</option>'+[5,4,3,2,1].map(n=>'<option value="'+n+'">'+n+' stars</option>').join('')+'</select><button id=write>Review</button></div><div id=editor></div><div id=comments></div>'
 const questions='<h3>Questions & Answers</h3><p>Have a question?</p><button id=ask>Ask a question</button><div id=editor></div><div id=comments></div>'
 const tabs=Array.from(el('tabs').children)
 const mine='reviews.'+a.id,qa='questions.'+a.id
 const localEntries=(key)=>remembered(key).map(v=>({...v,local:true}))
 function draw(){
 const isRating=!!el('reviewstars')
 const entries=isRating?[...localEntries(mine),...(a.reviews||[])]:localEntries(qa)
 let rows=entries
 if(isRating){
 const min=Number(el('reviewstars').value)
 rows=entries.filter(v=>!min||v.stars===min)
 if(el('reviewsort').selectedIndex)rows.sort((x,y)=>(Date.parse(y.date)||0)-(Date.parse(x.date)||0))
 }
 el('comments').innerHTML=rows.map(v=>'<div class=feedback>'+(isRating?'<span class=stars style="--r:'+Number(v.stars)*20+'%">★★★★★</span>　':'')+'<b>'+escapeText(v.title)+'</b>　<small>'+escapeText(v.date)+(v.local?' · Only on this browser':'')+'</small><p>'+escapeText(v.text)+'</p>'+(v.local?'<button data-remove="'+Number(v.id)+'">Delete</button>':'')+'</div>').join('')||'<p>'+(isRating?'No matching reviews in this sample.':'No questions saved on this browser.')+'</p>'
 el('comments').onclick=e=>{
 if(!e.target.hasAttribute('data-remove'))return
 const key=isRating?mine:qa
 remember(key,remembered(key).filter(v=>v.id!==Number(e.target.dataset.remove)));draw()
 }
 }
 function editor(isRating){
 el('editor').innerHTML='<form id=feedbackForm><p>Saved on this browser only. Leave out personal details.</p>'+(isRating?'<label>Rating <select name=stars>'+[5,4,3,2,1].map(n=>'<option>'+n+'</option>').join('')+'</select></label> <input name=title aria-label="Review title" placeholder="Review title" maxlength=70 required>':'')+'<textarea name=body aria-label="Message" required maxlength=600 rows=3 placeholder="'+(isRating?'Write a review':'Ask about this product')+'"></textarea><button class=primary>Save locally</button> <button type=button id=dismiss>Cancel</button></form>'
 el('dismiss').onclick=()=>el('editor').replaceChildren()
 el('feedbackForm').onsubmit=e=>{
 e.preventDefault()
 const values=new FormData(e.currentTarget),text=values.get('body').trim()
 if(!text)return
 const key=isRating?mine:qa
 remember(key,[{id:Date.now(),stars:Number(values.get('stars')),title:values.get('title')||'Question',date:new Date().toISOString().slice(0,10),text},...remembered(key)].slice(0,30))
 if(isRating)el('reviewstars').value='0'
 el('editor').replaceChildren();draw()
 }
 }
 tabs.forEach((t,j)=>t.onclick=()=>{
 tabs.forEach(b=>b.setAttribute('aria-pressed',t===b));el('tabbody').innerHTML=[info,feedback,questions][j]
 if(j===1){el('reviewsort').onchange=el('reviewstars').onchange=draw;el('write').onclick=()=>editor(true)}
 if(j===2)el('ask').onclick=()=>editor(false)
 if(j)draw()
 })
 tabs[0].click()
 const showTab=i=>{tabs[i].click();tabs[i].scrollIntoView({block:'center'})}
 const infoBox=document.querySelector('#product .info .altprice')
 infoBox.insertAdjacentHTML('beforebegin','<button class=textlink id=reviewslink>Ratings & Reviews</button><button class=textlink id=qnalink>Have a question?</button>')
 el('reviewslink').onclick=()=>showTab(1);el('qnalink').onclick=()=>showTab(2)
 const related=data.filter(b=>b.category===a.category&&b.id!==a.id).slice(0,6)
 const recent=remembered('recent').filter(i=>Number.isInteger(i)&&i!==a.id&&data[i]).slice(0,6)
 remember('recent',[a.id,...recent])
 function shelf(title,items){
 return items.length?'<div class=shelf><h2>'+title+'</h2><div>'+items.map(b=>'<a href="'+b.route+'"><img loading=lazy src="'+b.src+'" alt=""><span>'+b.name+'</span><b>'+money(b.prices[1])+'</b></a>').join('')+'</div></div>':''
 }
 el('moreProducts').innerHTML=shelf('Explore more in '+a.category,related)+shelf('Recently viewed',recent.map(id=>data[id]))
}

function showProductDetails(a){
 const [mrp,priceNow]=a.prices
 const photo=el('product').querySelector('.product>img'),info=photo.nextElementSibling
 info.className='info'
 photo.outerHTML='<div class=gallery><div class=thumbstrip>'+a.gallery.map((src,j)=>'<button aria-label="Image '+(j+1)+'" aria-pressed="'+(j===0)+'"><img src="'+src+'" alt=""></button>').join('')+'</div><div style="flex:1;text-align:center"><div class=zoom><img id=mainpic alt="" src="'+a.gallery[0]+'"></div><small>⌕　Hover to zoom</small></div></div>'
 el('mainpic').alt=a.name
 const zoom=el('mainpic').parentElement
 zoom.onmousemove=e=>{const box=zoom.getBoundingClientRect();el('mainpic').style.transformOrigin=(e.clientX-box.left)/box.width*100+'% '+(e.clientY-box.top)/box.height*100+'%'}
 const thumbs=el('product').querySelectorAll('.thumbstrip button')
 thumbs.forEach(b=>b.onclick=b.onmouseenter=()=>{el('mainpic').src=b.firstChild.src;thumbs.forEach(t=>t.setAttribute('aria-pressed',t===b))})
 info.querySelector('h2').insertAdjacentElement('beforebegin',info.querySelector('.heart'))
 info.querySelector('.heart').style.float='right'
 info.querySelector('p').outerHTML='<div class=altprice><small>MRP　<s>Rs. '+mrp.toLocaleString('en-IN')+'</s>　(Inclusive of all taxes)</small><br><span class=sale>Rs. '+priceNow+'</span>　<em>'+Math.round(discount(a)*100)+'% OFF</em></div>'
 const label=el('picklabel'),opt=document.createElement('div')
 opt.className='option';label.before(opt);opt.append(label,el('sizes'))
 if(a.sizes[0]==='Standard')opt.hidden=true
 if(a.name.includes('Campus FLYNN')){
 opt.insertAdjacentHTML('beforebegin','<div class=option><span>Color</span>'+data.filter(t=>t.name.includes('Campus FLYNN')).map(t=>'<button class=colour data-open="'+t.id+'" aria-pressed="'+(t.id===a.id)+'"><img src="'+t.src+'" alt="'+t.name+'"></button>').join('')+'</div>')
 }
 info.insertAdjacentHTML('beforeend',pinForm)
 const facts=a.facts?.length?a.facts:[a.dept,a.category,a.name,'Options: '+a.sizes.join(', ')]
 el('product').insertAdjacentHTML('beforeend','<div class=specs><div id=tabs><button>Item Details</button><button>Ratings & Reviews</button><button>Questions & Answers</button></div><div id=tabbody></div></div>')
 detailsPanels(a,facts)
 el('fullcrumb').innerHTML='<a href="/">Home</a>　/　<a href="'+listingURL(a.dept)+'">'+a.dept+'</a>　/　<a href="'+a.categoryPath+'">'+a.category+'</a>　/　'+a.name
}

function openProduct(i,full){
 selected=i;let a=data[selected],size
 el('product').innerHTML='<div class=product><img src="'+a.src+'" alt=""><div><h2>'+a.name+'</h2>'+stars(a)+'<p>'+price(a.prices)+'</p><span id=picklabel>Select size</span><p id=sizes>'+a.sizes.slice().sort((a,b)=>a-b).map(s=>'<button aria-pressed=false>'+s+'</button>').join('')+'</p><button class=primary id=add>ADD TO CART</button> '+heart(i)+'<p id=message role=status></p></div></div>'
 if(a.sizes[0]==='Standard'){size='Standard';el('sizes').hidden=true;el('picklabel').textContent='One size'}
 el('sizes').onclick=e=>{if(e.target.tagName==='BUTTON'){size=e.target.textContent;for(let b of el('sizes').children)b.setAttribute('aria-pressed',b===e.target);el('message').textContent=''}}
 el('add').onclick=()=>{if(!size){el('message').textContent='Please select a size.';return}
 let key=selected+'-'+size;bag[key]=Math.min(99,(bag[key]||0)+1);save();basket()}
 el('add').insertAdjacentHTML('afterend',' <button class=primary id=buy>BUY NOW</button>')
 el('buy').onclick=()=>{
 if(!size){el('message').textContent='Please select a size.';return}
 show(true);checkout(a.prices[1],selected+'-'+size)
 }
 if(full)showProductDetails(a)
 if(full)el('full').insertBefore(el('detail'),el('moreProducts'));else{el('modal').append(el('detail'));show(false)}
 el('detail').hidden=false;trend();sync()
}

function reset(){el('within').value='';side.querySelectorAll('input').forEach(n=>{if(n.type==='checkbox')n.checked=false;else n.value='' });render()}
el('clear').onclick=reset
function createBrowserRouter(routes){
 const table=new Map(routes.map(r=>[r.path,r]))
 const listings=routes.filter(r=>r.term)
 return {
   resolve:path=>table.get(path),
   byTerm:new Map(listings.map(r=>[r.term,r.path])),
   listings:new Map(listings.map(r=>[r.path,r.term])),
   byProduct:new Map(routes.filter(r=>r.name==='product').map(r=>[r.id,r.path]))
 }
}
const routes=[
 {
  "path": "/",
  "name": "home"
 },
 {
  "path": "/search",
  "name": "search"
 },
 {
  "path": "/department/Men's%20Fashion",
  "name": "department",
  "term": "Men's Fashion"
 },
 {
  "path": "/department/Women's%20Fashion",
  "name": "department",
  "term": "Women's Fashion"
 },
 {
  "path": "/department/Home%20%26%20Kitchen",
  "name": "department",
  "term": "Home & Kitchen"
 },
 {
  "path": "/department/Kid's%20Fashion",
  "name": "department",
  "term": "Kid's Fashion"
 },
 {
  "path": "/department/Beauty%20%26%20Health",
  "name": "department",
  "term": "Beauty & Health"
 },
 {
  "path": "/department/Automotives",
  "name": "department",
  "term": "Automotives"
 },
 {
  "path": "/department/Mobile%20Accessories",
  "name": "department",
  "term": "Mobile Accessories"
 },
 {
  "path": "/department/Electronics",
  "name": "department",
  "term": "Electronics"
 },
 {
  "path": "/department/Sports%20%26%20Fitness",
  "name": "department",
  "term": "Sports & Fitness"
 },
 {
  "path": "/department/Computers%20%26%20Gaming",
  "name": "department",
  "term": "Computers & Gaming"
 },
 {
  "path": "/department/Books",
  "name": "department",
  "term": "Books"
 },
 {
  "path": "/department/Hobbies",
  "name": "department",
  "term": "Hobbies"
 },
 {
  "path": "/products/mens-footwear-casual-shoes",
  "name": "category",
  "term": "Casual Shoes for Men"
 },
 {
  "path": "/products/men-apparel-shirts",
  "name": "category",
  "term": "Shirts for Men"
 },
 {
  "path": "/products/women-apparel-sarees",
  "name": "category",
  "term": "Sarees"
 },
 {
  "path": "/products/wall-clocks",
  "name": "category",
  "term": "Wall Clock"
 },
 {
  "path": "/products/kids-clothing",
  "name": "category",
  "term": "Kid's Clothing"
 },
 {
  "path": "/products/hair-dryers",
  "name": "category",
  "term": "Hair Dryer"
 },
 {
  "path": "/products/mobiles-cases-covers",
  "name": "category",
  "term": "Mobile Covers"
 },
 {
  "path": "/products/electronics-headphones",
  "name": "category",
  "term": "Headphones"
 },
 {
  "path": "/products/computers-mouse",
  "name": "category",
  "term": "Computer Mouse"
 },
 {
  "path": "/products/bed-sheets",
  "name": "category",
  "term": "Bed Sheet"
 },
 {
  "path": "/products/watches-men",
  "name": "category",
  "term": "Watch For Men"
 },
 {
  "path": "/products/electric-kettle",
  "name": "category",
  "term": "Electric Kettle"
 },
 {
  "path": "/products/dresses-gowns-jumpsuits",
  "name": "category",
  "term": "Dresses for Women"
 },
 {
  "path": "/products/electronics-bluetooth-speakers",
  "name": "category",
  "term": "Bluetooth Speakers"
 },
 {
  "path": "/products/men-apparel-tshirts",
  "name": "category",
  "term": "T Shirts for Men"
 },
 {
  "path": "/products/table-lamps",
  "name": "category",
  "term": "Table Lamp"
 },
 {
  "path": "/products/men-apparel-jeans",
  "name": "category",
  "term": "Jeans for Men"
 },
 {
  "path": "/products/trimmers",
  "name": "category",
  "term": "Trimmer"
 },
 {
  "path": "/products/womens-footwear",
  "name": "category",
  "term": "Footwear for Women"
 },
 {
  "path": "/products/women-apparel-stiched-kurtis",
  "name": "category",
  "term": "Kurti"
 },
 {
  "path": "/products/computers-keyboard",
  "name": "category",
  "term": "Computer Keyboard"
 },
 {
  "path": "/products/watches-women",
  "name": "category",
  "term": "Womens Watches"
 },
 {
  "path": "/products/home-utility-organising-storage",
  "name": "category",
  "term": "Organizers"
 },
 {
  "path": "/products/women-apparel-salwar-suits",
  "name": "category",
  "term": "Salwar Suits"
 },
 {
  "path": "/products/mens-footwear-sports-shoes",
  "name": "category",
  "term": "Sports Shoes"
 },
 {
  "path": "/products/men-apparel-sweatshirts",
  "name": "category",
  "term": "Sweatshirts"
 },
 {
  "path": "/products/women-apparel-tops-tunics",
  "name": "category",
  "term": "Tops"
 },
 {
  "path": "/products/jewelry-necklaces-sets",
  "name": "category",
  "term": "Necklace Sets"
 },
 {
  "path": "/products/perfumes-beauty-cosmetics",
  "name": "category",
  "term": "Makeup"
 },
 {
  "path": "/products/automotive-car-interior",
  "name": "category",
  "term": "Car Accessories"
 },
 {
  "path": "/products/automotive-car-interior/filters/Type_s~Car%20Mobile%20Holders",
  "name": "category",
  "term": "Car Mobile Holders"
 },
 {
  "path": "/products/sports-hobbies-badminton",
  "name": "category",
  "term": "Badminton"
 },
 {
  "path": "/products/sports-hobbies-cricket",
  "name": "category",
  "term": "Cricket"
 },
 {
  "path": "/products/books-fiction-literature",
  "name": "category",
  "term": "Literature & Fiction"
 },
 {
  "path": "/products/paintings",
  "name": "category",
  "term": "Wall Painting"
 },
 {
  "path": "/products/stationery",
  "name": "category",
  "term": "Stationery"
 },
 {
  "path": "/products/household-essentials-house-kitchen-cleaners",
  "name": "category",
  "term": "House & Kitchen Cleaners"
 },
 {
  "path": "/products/sports-hobbies-fitness-accessories",
  "name": "category",
  "term": "Fitness Accessories"
 },
 {
  "path": "/products/lifestyle-backpacks",
  "name": "category",
  "term": "Backpacks"
 },
 {
  "path": "/products/mobiles-wearables-smartwatches",
  "name": "category",
  "term": "Smart Watches"
 },
 {
  "path": "/products/mobiles-accessories",
  "name": "category",
  "term": "Mobile Accessories"
 },
 {
  "path": "/products/car-freshners",
  "name": "category",
  "term": "Car Freshners"
 },
 {
  "path": "/products/books-children-teen",
  "name": "category",
  "term": "Children & Young Adults"
 },
 {
  "path": "/products/books-competitive-exams",
  "name": "category",
  "term": "Competitive Exams"
 },
 {
  "path": "/products/books-reference",
  "name": "category",
  "term": "Reference"
 },
 {
  "path": "/products/men-ethnic-wear-kurtas",
  "name": "category",
  "term": "Kurta for Men"
 },
 {
  "path": "/products/eyewear",
  "name": "category",
  "term": "Eyewear"
 },
 {
  "path": "/product/campus-flynn-white-mens-slipon/8070451169486298727",
  "name": "product",
  "id": 0
 },
 {
  "path": "/product/asian-wonderwalk11-navy-mens-slipon/5188147397030210640",
  "name": "product",
  "id": 1
 },
 {
  "path": "/product/ajanta-grey-mens-slipon-shoes/5764608192205943173",
  "name": "product",
  "id": 2
 },
 {
  "path": "/product/campus-asend-navy-mens-lifestyle/5764608145566416192",
  "name": "product",
  "id": 3
 },
 {
  "path": "/product/asian-wonderwalk-pro14-navy-mens/5188147427900115898",
  "name": "product",
  "id": 4
 },
 {
  "path": "/product/neemans-sole-max-slipons-black/653256058241",
  "name": "product",
  "id": 5
 },
 {
  "path": "/product/campus-flynn-white-mens-slipon/6917529664879451751",
  "name": "product",
  "id": 6
 },
 {
  "path": "/product/asian-m2025-red-mens-slipon/6052838552174492019",
  "name": "product",
  "id": 7
 },
 {
  "path": "/product/kzaara-lifestyle-blue-casual-shoes/651653814877",
  "name": "product",
  "id": 8
 },
 {
  "path": "/product/neemans-grey-mens-slipon-shoes/645069937030",
  "name": "product",
  "id": 9
 },
 {
  "path": "/product/campus-camp-zylon-black-mens/7493990427841038141",
  "name": "product",
  "id": 10
 },
 {
  "path": "/product/asian-wonderwalk-pro14-navy-mens/8070451189417233338",
  "name": "product",
  "id": 11
 },
 {
  "path": "/product/clyver-poly-cotton-regular-fit/634421021674",
  "name": "product",
  "id": 12
 },
 {
  "path": "/product/vdlooks-cotton-blend-regular-fit/8070451210415092815",
  "name": "product",
  "id": 13
 },
 {
  "path": "/product/tougtees-cotton-blend-regular-fit/658854182807",
  "name": "product",
  "id": 14
 },
 {
  "path": "/product/mewler-fashion-cotton-blend-regular/4899917035132492929",
  "name": "product",
  "id": 15
 },
 {
  "path": "/product/rekag-100-cotton-regular-fit/8070451216019236448",
  "name": "product",
  "id": 16
 },
 {
  "path": "/product/boninos-100-cotton-regular-fit/632504592097",
  "name": "product",
  "id": 17
 },
 {
  "path": "/product/elvric-lycra-regular-fit-printed/682027954377",
  "name": "product",
  "id": 18
 },
 {
  "path": "/product/laxbon-100-cotton-regular-fit/6341068906225107195",
  "name": "product",
  "id": 19
 },
 {
  "path": "/product/vibhagyaa-georgette-embroidered-saree-with/622473314028",
  "name": "product",
  "id": 20
 },
 {
  "path": "/product/gazal-fashions-cotton-blend-printed/623133711622",
  "name": "product",
  "id": 21
 },
 {
  "path": "/product/vibhagyaa-georgette-printed-saree-with/640507584273",
  "name": "product",
  "id": 22
 },
 {
  "path": "/product/lisaaj-silk-embroidered-banarasi-saree/8070451204250325670",
  "name": "product",
  "id": 23
 },
 {
  "path": "/product/kanjivaram-cotton-blend-checked-chanderi/675804393484",
  "name": "product",
  "id": 24
 },
 {
  "path": "/product/devansh-net-embroidered-regular-saree/682240743943",
  "name": "product",
  "id": 25
 },
 {
  "path": "/product/gazal-fashions-linen-printed-regular/657064768128",
  "name": "product",
  "id": 26
 },
 {
  "path": "/product/hm-fashion01-georgette-self-design/650667571895",
  "name": "product",
  "id": 27
 },
 {
  "path": "/product/grab-kart-assymetric-analog-wall/620598636434",
  "name": "product",
  "id": 28
 },
 {
  "path": "/product/skyvilla-rectangular-analog-wall-clock/633085306603",
  "name": "product",
  "id": 29
 },
 {
  "path": "/product/grab-kart-circular-analog-wall/656083386811",
  "name": "product",
  "id": 30
 },
 {
  "path": "/product/trendy-homes-circular-digital-wall/648241577909",
  "name": "product",
  "id": 31
 },
 {
  "path": "/product/grab-kart-assymetric-analog-wall/636954536657",
  "name": "product",
  "id": 32
 },
 {
  "path": "/product/grabbasket-assymetric-analog-wall-clock/653636566757",
  "name": "product",
  "id": 33
 },
 {
  "path": "/product/grab-kart-circular-analog-wall/636821205898",
  "name": "product",
  "id": 34
 },
 {
  "path": "/product/trendy-homes-circular-analog-wall/670949312041",
  "name": "product",
  "id": 35
 },
 {
  "path": "/product/divybhav-rayon-lehenga-choli-set/643388578690",
  "name": "product",
  "id": 36
 },
 {
  "path": "/product/musnah-garments-white-cotton-baby/622599324522",
  "name": "product",
  "id": 37
 },
 {
  "path": "/product/banou-pack-of-1-baby/681013481225",
  "name": "product",
  "id": 38
 },
 {
  "path": "/product/villata-fashion-boys-cotton-blend/643146594065",
  "name": "product",
  "id": 39
 },
 {
  "path": "/product/janix-jacquard-lehenga-choli-set/629600922000",
  "name": "product",
  "id": 40
 },
 {
  "path": "/product/aakriti-pack-of-1-unisex/629474322220",
  "name": "product",
  "id": 41
 },
 {
  "path": "/product/me-n-my-100-cotton/671778435285",
  "name": "product",
  "id": 42
 },
 {
  "path": "/product/rk-dresses-boys-cotton-blend/682183848930",
  "name": "product",
  "id": 43
 },
 {
  "path": "/product/wagari-straightner-trimmer-multicolor-1000w/661668177873",
  "name": "product",
  "id": 44
 },
 {
  "path": "/product/wagari-vintage-trimmer-multicolor-1000w/679152191157",
  "name": "product",
  "id": 45
 },
 {
  "path": "/product/wagari-straightner-trimmer-multicolor-1000w/623070866528",
  "name": "product",
  "id": 46
 },
 {
  "path": "/product/wagari-hair-dryer-trimmer-multicolor/618995497484",
  "name": "product",
  "id": 47
 },
 {
  "path": "/product/sakimo-chaoba-hair-dryer-black/632128232232",
  "name": "product",
  "id": 48
 },
 {
  "path": "/product/tool-point-tp1290-pink-below/640270071027",
  "name": "product",
  "id": 49
 },
 {
  "path": "/product/generic-best-1290-dryer-t9/686552487289",
  "name": "product",
  "id": 50
 },
 {
  "path": "/product/wagari-straightner-trimmer-multicolor-1000w/681419153518",
  "name": "product",
  "id": 51
 },
 {
  "path": "/product/multi-deal-multicolor-flip-cover/630086293799",
  "name": "product",
  "id": 52
 },
 {
  "path": "/product/noise-hybrid-back-cover-for/638495447503",
  "name": "product",
  "id": 53
 },
 {
  "path": "/product/dng-bumper-case-composite-hard/642017654909",
  "name": "product",
  "id": 54
 },
 {
  "path": "/product/mobcure-bumper-cases-compatible-for/643470357856",
  "name": "product",
  "id": 55
 },
 {
  "path": "/product/nbox-multi-printed-cover-compatible/631670908593",
  "name": "product",
  "id": 56
 },
 {
  "path": "/product/nillkin-super-frosted-hard-back/628671464156",
  "name": "product",
  "id": 57
 },
 {
  "path": "/product/konarrk-black-synthetic-mobile-phone/664297541555",
  "name": "product",
  "id": 58
 },
 {
  "path": "/product/moto-g4-plus-cover-by/677220138217",
  "name": "product",
  "id": 59
 },
 {
  "path": "/product/neo-hedu-sh12-bluetooth-bluetooth/628071201910",
  "name": "product",
  "id": 60
 },
 {
  "path": "/product/uddo-sh12-neckband-wireless-with/622121593015",
  "name": "product",
  "id": 61
 },
 {
  "path": "/product/neo-p9-bluetooth-bluetooth-headphone/664789200763",
  "name": "product",
  "id": 62
 },
 {
  "path": "/product/ubon-bt5100-on-ear-bluetooth/660627462499",
  "name": "product",
  "id": 63
 },
 {
  "path": "/product/neo-p9-bluetooth-bluetooth-headphone/628462315382",
  "name": "product",
  "id": 64
 },
 {
  "path": "/product/ubon-cl95-bluetooth-neckband-wireless/669759279619",
  "name": "product",
  "id": 65
 },
 {
  "path": "/product/neo-hedu-sh12-bluetooth-bluetooth/642861166862",
  "name": "product",
  "id": 66
 },
 {
  "path": "/product/mecrolink-sh-12-bluetooth-headphone/624944002005",
  "name": "product",
  "id": 67
 },
 {
  "path": "/product/quantum-qhm-222-usb-mouse/679318978033",
  "name": "product",
  "id": 68
 },
 {
  "path": "/product/targus-armor-mini-blue-trace/686450013218",
  "name": "product",
  "id": 69
 },
 {
  "path": "/product/dell-ms111-usb-mouse-black/673774281375",
  "name": "product",
  "id": 70
 },
 {
  "path": "/product/dell-ms116white-white-usb-wired/650451153780",
  "name": "product",
  "id": 71
 },
 {
  "path": "/product/dell-ms116-white-usb-wired/665864284188",
  "name": "product",
  "id": 72
 },
 {
  "path": "/product/dell-x9dcg-black-usb-wired/681218363658",
  "name": "product",
  "id": 73
 },
 {
  "path": "/product/dell-ms116w-white-usb-wired/670392258086",
  "name": "product",
  "id": 74
 },
 {
  "path": "/product/dell-ms116-white-usb-wired/654320145260",
  "name": "product",
  "id": 75
 },
 {
  "path": "/product/bromwick-blue-cotton-1-double/644667146361",
  "name": "product",
  "id": 76
 },
 {
  "path": "/product/wonderland-multicolor-woollen-1-double/651639893519",
  "name": "product",
  "id": 77
 },
 {
  "path": "/product/cg-homes-poly-cotton-floral/674364020176",
  "name": "product",
  "id": 78
 },
 {
  "path": "/product/uniqchoice-multicolour-cotton-double-bedsheet/640008317721",
  "name": "product",
  "id": 79
 },
 {
  "path": "/product/optenzer-home-beauty-cotton-1/681038736722",
  "name": "product",
  "id": 80
 },
 {
  "path": "/product/aaramya-cotton-1-double-bedsheet/639896681269",
  "name": "product",
  "id": 81
 },
 {
  "path": "/product/trandy-golden-cotton-blend-1/638121215333",
  "name": "product",
  "id": 82
 },
 {
  "path": "/product/sunaina-cotton-blend-1-double/630351261801",
  "name": "product",
  "id": 83
 },
 {
  "path": "/product/abrexo-gold-stainless-steel-analog/650689154841",
  "name": "product",
  "id": 84
 },
 {
  "path": "/product/vellora-black-silicon-analog-mens/647994873759",
  "name": "product",
  "id": 85
 },
 {
  "path": "/product/limestone-silver-stainless-steel-analog/627552499951",
  "name": "product",
  "id": 86
 },
 {
  "path": "/product/piraso-black-stainless-steel-analog/623808372688",
  "name": "product",
  "id": 87
 },
 {
  "path": "/product/renaissance-traders-multicolor-metal-analog/629878230725",
  "name": "product",
  "id": 88
 },
 {
  "path": "/product/americanviber-silver-stainless-steel-analog/665863824467",
  "name": "product",
  "id": 89
 },
 {
  "path": "/product/blue-pearl-dark-grey-silicon/660606127075",
  "name": "product",
  "id": 90
 },
 {
  "path": "/product/kriss-collection-silver-stainless-steel/657209768253",
  "name": "product",
  "id": 91
 },
 {
  "path": "/product/vizio-multicolor-below-1-liter/627916162527",
  "name": "product",
  "id": 92
 },
 {
  "path": "/product/scarlett-silver-2-litres-stainless/633362038851",
  "name": "product",
  "id": 93
 },
 {
  "path": "/product/shambhu-ventures-silver-2-litres/620790778345",
  "name": "product",
  "id": 94
 },
 {
  "path": "/product/scarlet-18-liter-1500-watt/657577067388",
  "name": "product",
  "id": 95
 },
 {
  "path": "/product/tocks-silver-18-litres-stainless/619050248876",
  "name": "product",
  "id": 96
 },
 {
  "path": "/product/scarlett-silver-2-litres-stainless/626923161405",
  "name": "product",
  "id": 97
 },
 {
  "path": "/product/shambhu-ventures-silver-2-litres/621518922375",
  "name": "product",
  "id": 98
 },
 {
  "path": "/product/scarlett-automatic-cordless-2-liters/665981630354",
  "name": "product",
  "id": 99
 },
 {
  "path": "/product/wanquila-women-lycra-fit-flare/676745224962",
  "name": "product",
  "id": 100
 },
 {
  "path": "/product/sheetal-associates-crepe-printed-midi/5764608153657387427",
  "name": "product",
  "id": 101
 },
 {
  "path": "/product/femvy-women-georgette-printed-fit/633006213274",
  "name": "product",
  "id": 102
 },
 {
  "path": "/product/elvon-women-viscose-rayon-solid/670782679095",
  "name": "product",
  "id": 103
 },
 {
  "path": "/product/riseon-women-georgette-solid-aline/645148679263",
  "name": "product",
  "id": 104
 },
 {
  "path": "/product/sheetal-associates-women-crepe-printed/660659444299",
  "name": "product",
  "id": 105
 },
 {
  "path": "/product/traquila-lycra-solid-ankle-length/638351929882",
  "name": "product",
  "id": 106
 },
 {
  "path": "/product/sheetal-associates-women-polyester-printed/6917529674052345125",
  "name": "product",
  "id": 107
 },
 {
  "path": "/product/neuton-pro-kohinoor-10-w/8070451158305162799",
  "name": "product",
  "id": 108
 },
 {
  "path": "/product/jhn-jhn168-10-w-bluetooth/7493990424738817723",
  "name": "product",
  "id": 109
 },
 {
  "path": "/product/neuton-pro-kohinoor-10-w/5764608149091468847",
  "name": "product",
  "id": 110
 },
 {
  "path": "/product/selten-sel887-10-w-bluetooth/7493990459886863119",
  "name": "product",
  "id": 111
 },
 {
  "path": "/product/jhn-jhn-847-10-w/676630491528",
  "name": "product",
  "id": 112
 },
 {
  "path": "/product/neuton-pro-kohinoor-10-w/5188147396788045359",
  "name": "product",
  "id": 113
 },
 {
  "path": "/product/jhn-jhn786-10-w-bluetooth/5188147446728058489",
  "name": "product",
  "id": 114
 },
 {
  "path": "/product/neo-mini-s1-cristel-5/645809305075",
  "name": "product",
  "id": 115
 },
 {
  "path": "/product/thawe-paridhan-men-cotton-blend/662977886342",
  "name": "product",
  "id": 116
 },
 {
  "path": "/product/attitude-start-of-fashion-men/8070451214996045110",
  "name": "product",
  "id": 117
 },
 {
  "path": "/product/alagh-brothers-men-cotton-blend/624398044025",
  "name": "product",
  "id": 118
 },
 {
  "path": "/product/attitude-start-of-fashion-men/6917529710389198134",
  "name": "product",
  "id": 119
 },
 {
  "path": "/product/ftx-polyester-regular-fit-solid/6341068944122278566",
  "name": "product",
  "id": 120
 },
 {
  "path": "/product/ausk-men-cotton-blend-oversized/6917529713598498455",
  "name": "product",
  "id": 121
 },
 {
  "path": "/product/alagh-brothers-men-cotton-blend/633120248567",
  "name": "product",
  "id": 122
 },
 {
  "path": "/product/manly-tees-men-cotton-blend/5188147421855553385",
  "name": "product",
  "id": 123
 },
 {
  "path": "/product/afast-pink-decorative-table-lamp/679456336832",
  "name": "product",
  "id": 124
 },
 {
  "path": "/product/atrik-gold-decorative-table-lamp/625790044627",
  "name": "product",
  "id": 125
 },
 {
  "path": "/product/atrik-gold-decorative-table-lamp/672794239884",
  "name": "product",
  "id": 126
 },
 {
  "path": "/product/afast-white-decorative-table-lamp/679164722381",
  "name": "product",
  "id": 127
 },
 {
  "path": "/product/1st-time-multicolor-decorative-table/628561457878",
  "name": "product",
  "id": 128
 },
 {
  "path": "/product/atrik-gold-decorative-table-lamp/667000962208",
  "name": "product",
  "id": 129
 },
 {
  "path": "/product/afast-multicolor-decorative-table-lamp/628494019687",
  "name": "product",
  "id": 130
 },
 {
  "path": "/product/afast-white-decorative-table-lamp/672644741240",
  "name": "product",
  "id": 131
 },
 {
  "path": "/product/arbia-funki-baggy-fit-self/643516448933",
  "name": "product",
  "id": 132
 },
 {
  "path": "/product/zaysh-relaxed-washed-mens-jeans/648080272063",
  "name": "product",
  "id": 133
 },
 {
  "path": "/product/styzon-regular-fit-jogger-mens/675974936150",
  "name": "product",
  "id": 134
 },
 {
  "path": "/product/gazal-fashions-baggy-fit-clean/661288659231",
  "name": "product",
  "id": 135
 },
 {
  "path": "/product/zaysh-dark-blue-regular-fit/618847644437",
  "name": "product",
  "id": 136
 },
 {
  "path": "/product/gazal-fashions-mom-fit-clean/636509566144",
  "name": "product",
  "id": 137
 },
 {
  "path": "/product/oxford-street-regular-fit-solid/6917529659764563645",
  "name": "product",
  "id": 138
 },
 {
  "path": "/product/styzon-jogger-mens-jeans-black/627708552758",
  "name": "product",
  "id": 139
 },
 {
  "path": "/product/ubon-t9-gold-cordlesscorded-beard/669398576024",
  "name": "product",
  "id": 140
 },
 {
  "path": "/product/intimify-hairbeard-trimmer-gold-cordedcordless/638570927195",
  "name": "product",
  "id": 141
 },
 {
  "path": "/product/bentag-538-grooming-kit-multicolor/623352599322",
  "name": "product",
  "id": 142
 },
 {
  "path": "/product/geemy-led-with-transparent-multicolor/686625521331",
  "name": "product",
  "id": 143
 },
 {
  "path": "/product/printdesires-trimmer-for-women-multicolor/641005239192",
  "name": "product",
  "id": 144
 },
 {
  "path": "/product/shopper52-trimmer-for-men-multicolor/687121298692",
  "name": "product",
  "id": 145
 },
 {
  "path": "/product/wagari-vintage-v9-trimmer-gold/672929009979",
  "name": "product",
  "id": 146
 },
 {
  "path": "/product/skyflying-2-in-1-women/657634162773",
  "name": "product",
  "id": 147
 },
 {
  "path": "/product/dipyo-gold-womens-sandal-heels/630375518136",
  "name": "product",
  "id": 148
 },
 {
  "path": "/product/asian-tan-flats/677605605986",
  "name": "product",
  "id": 149
 },
 {
  "path": "/product/gg360-brown-womens-sandal-heels/657797882859",
  "name": "product",
  "id": 150
 },
 {
  "path": "/product/campus-blue-womens-slip-on/5188147447574759391",
  "name": "product",
  "id": 151
 },
 {
  "path": "/product/maisonvelora-3pattiblack-black-womens-vstrap/674649741800",
  "name": "product",
  "id": 152
 },
 {
  "path": "/product/stepwalk-collection-green-heels-sandal/676746480195",
  "name": "product",
  "id": 153
 },
 {
  "path": "/product/tomsy-choice-multicolor-womens-loafers/622392432804",
  "name": "product",
  "id": 154
 },
 {
  "path": "/product/fuseowl-black-womens-flip-flop/8070451151589161309",
  "name": "product",
  "id": 155
 },
 {
  "path": "/product/ak-fashion-mall-pack-of/634469424261",
  "name": "product",
  "id": 156
 },
 {
  "path": "/product/fillwork-women-net-solid-aline/626850274517",
  "name": "product",
  "id": 157
 },
 {
  "path": "/product/ethnic-basket-crepe-printed-straight/662526158821",
  "name": "product",
  "id": 158
 },
 {
  "path": "/product/ketaki-fashion-pack-of-1/628284593696",
  "name": "product",
  "id": 159
 },
 {
  "path": "/product/ethnic-basket-pack-of-1/626092996628",
  "name": "product",
  "id": 160
 },
 {
  "path": "/product/dunkaston-women-rayon-printed-aline/635650812142",
  "name": "product",
  "id": 161
 },
 {
  "path": "/product/ketaki-fashion-pack-of-1/663906068403",
  "name": "product",
  "id": 162
 },
 {
  "path": "/product/kapadia-rayon-embroidered-straight-womens/658110111768",
  "name": "product",
  "id": 163
 },
 {
  "path": "/product/rega-it-acer-aspire-e157153216g75mnks/1136164471",
  "name": "product",
  "id": 164
 },
 {
  "path": "/product/rega-it-acer-aspire-5745dg/179379193",
  "name": "product",
  "id": 165
 },
 {
  "path": "/product/rega-it-acer-aspire-5739g/735898411",
  "name": "product",
  "id": 166
 },
 {
  "path": "/product/arctic-fox-orange-usb-wired/8070451192050640671",
  "name": "product",
  "id": 167
 },
 {
  "path": "/product/quantron-black-usb-wired-desktop/638342972479",
  "name": "product",
  "id": 168
 },
 {
  "path": "/product/arctic-fox-orange-usb-wired/6917529687443793695",
  "name": "product",
  "id": 169
 },
 {
  "path": "/product/voco-black-wireless-desktop-keyboard/628496998415",
  "name": "product",
  "id": 170
 },
 {
  "path": "/product/ekraj-black-wireless-numeric-keypad/670847189572",
  "name": "product",
  "id": 171
 },
 {
  "path": "/product/americanviber-gold-stainless-steel-analog/653866399952",
  "name": "product",
  "id": 172
 },
 {
  "path": "/product/vellora-black-leather-analog-womens/622347592854",
  "name": "product",
  "id": 173
 },
 {
  "path": "/product/americanviber-gold-stainless-steel-analog/637995073063",
  "name": "product",
  "id": 174
 },
 {
  "path": "/product/dezine-black-silicon-analog-womens/674847349444",
  "name": "product",
  "id": 175
 },
 {
  "path": "/product/americanviber-gold-stainless-steel-analog/636501946761",
  "name": "product",
  "id": 176
 },
 {
  "path": "/product/vellora-rose-gold-metal-analogdigital/669947525390",
  "name": "product",
  "id": 177
 },
 {
  "path": "/product/zetwal-green-leather-analog-womens/626089827940",
  "name": "product",
  "id": 178
 },
 {
  "path": "/product/declasse-gold-metal-analog-womens/671152796229",
  "name": "product",
  "id": 179
 },
 {
  "path": "/product/everyday-storage-cabinet/671881632031",
  "name": "product",
  "id": 180
 },
 {
  "path": "/product/shreeji-creation-pack-of-36/657531726520",
  "name": "product",
  "id": 181
 },
 {
  "path": "/product/kitchenease-multicolor-drawer-rack/658267276365",
  "name": "product",
  "id": 182
 },
 {
  "path": "/product/mops-with-bucket-mop-set/668545042844",
  "name": "product",
  "id": 183
 },
 {
  "path": "/product/spacemax-5-layer-plastic-drawer/635386455294",
  "name": "product",
  "id": 184
 },
 {
  "path": "/product/pack-of-12-printed-non/635845068487",
  "name": "product",
  "id": 185
 },
 {
  "path": "/product/multicolor-plastic-organizer-cabinet/642325654935",
  "name": "product",
  "id": 186
 },
 {
  "path": "/product/pack-of-12-nonwoven-saree/635424104499",
  "name": "product",
  "id": 187
 },
 {
  "path": "/product/leaf-handlooms-women-cotton-printed/654879721026",
  "name": "product",
  "id": 188
 },
 {
  "path": "/product/andheriyas-women-cotton-printed-straight/623583521144",
  "name": "product",
  "id": 189
 },
 {
  "path": "/product/vroeger-women-cotton-printed-straight/6917529649011658727",
  "name": "product",
  "id": 190
 },
 {
  "path": "/product/oshmyra-women-cotton-printed-aline/674457091765",
  "name": "product",
  "id": 191
 },
 {
  "path": "/product/mauka-rayon-kurti-with-palazzo/639187323654",
  "name": "product",
  "id": 192
 },
 {
  "path": "/product/spear-women-cotton-blend-printed/8646911959493642471",
  "name": "product",
  "id": 193
 },
 {
  "path": "/product/jivandhara-women-cotton-printed-aline/638957834651",
  "name": "product",
  "id": 194
 },
 {
  "path": "/product/sabarahman-women-cotton-embroidered-aline/625965778525",
  "name": "product",
  "id": 195
 },
 {
  "path": "/product/campus-evaro-off-white-mens/5764608153707390989",
  "name": "product",
  "id": 196
 },
 {
  "path": "/product/asian-aerofoam01-black-mens-sports/5188147413523899432",
  "name": "product",
  "id": 197
 },
 {
  "path": "/product/hotspot-white-mens-sports-running/668229817196",
  "name": "product",
  "id": 198
 },
 {
  "path": "/product/campus-king-pro-navy-running/5764608207432475442",
  "name": "product",
  "id": 199
 },
 {
  "path": "/product/asian-cosco21-light-grey-mens/5764608144469489522",
  "name": "product",
  "id": 200
 },
 {
  "path": "/product/birde-sports-walking-gym-white/8070451163177962514",
  "name": "product",
  "id": 201
 },
 {
  "path": "/product/campus-krivo-white-mens-sports/5764608143783632432",
  "name": "product",
  "id": 202
 },
 {
  "path": "/product/asian-airweave11-light-grey-mens/6917529652922675862",
  "name": "product",
  "id": 203
 },
 {
  "path": "/product/vcanee-fleece-round-neck-mens/638951709470",
  "name": "product",
  "id": 204
 },
 {
  "path": "/product/xpecto-style-fleece-henley-neck/5188147454952573688",
  "name": "product",
  "id": 205
 },
 {
  "path": "/product/triptee-cotton-blend-round-neck/673048503145",
  "name": "product",
  "id": 206
 },
 {
  "path": "/product/eyebogler-polyester-hooded-mens-sweatshirt/5764608151295342040",
  "name": "product",
  "id": 207
 },
 {
  "path": "/product/nikline-woollen-hooded-mens-sweatshirt/5764608195594686881",
  "name": "product",
  "id": 208
 },
 {
  "path": "/product/being-wanted-cotton-hooded-mens/6341068903894859997",
  "name": "product",
  "id": 209
 },
 {
  "path": "/product/imsa-moda-fleece-hooded-mens/5764608189393973425",
  "name": "product",
  "id": 210
 },
 {
  "path": "/product/christy-world-fleece-high-neck/635688969723",
  "name": "product",
  "id": 211
 },
 {
  "path": "/product/tromko-womens-polyester-cape-top/5188147399996054717",
  "name": "product",
  "id": 212
 },
 {
  "path": "/product/rubifashions-womens-cotton-regular-top/627365422008",
  "name": "product",
  "id": 213
 },
 {
  "path": "/product/xolani-womens-cotton-crop-top/9079257531879634738",
  "name": "product",
  "id": 214
 },
 {
  "path": "/product/istyle-can-womens-polyester-asymmetrical/643161135380",
  "name": "product",
  "id": 215
 },
 {
  "path": "/product/zerogravity-womens-cotton-blend-crop/638963568225",
  "name": "product",
  "id": 216
 },
 {
  "path": "/product/mixfit-womens-cotton-blend-tube/7926335987521481975",
  "name": "product",
  "id": 217
 },
 {
  "path": "/product/dream-beauty-fashion-polyester-crop/652921519054",
  "name": "product",
  "id": 218
 },
 {
  "path": "/product/preeo-womens-cotton-blend-tank/622539363582",
  "name": "product",
  "id": 219
 },
 {
  "path": "/product/vani-enterprise-gold-brass-necklace/667608732947",
  "name": "product",
  "id": 220
 },
 {
  "path": "/product/yash-sales-gold-brass-necklace/627257781284",
  "name": "product",
  "id": 221
 },
 {
  "path": "/product/jokerwal-brothers-multi-color-alloy/668843566193",
  "name": "product",
  "id": 222
 },
 {
  "path": "/product/yash-sales-gold-brass-necklace/621837551751",
  "name": "product",
  "id": 223
 },
 {
  "path": "/product/jokerwal-brothers-multi-color-alloy/655812680170",
  "name": "product",
  "id": 224
 },
 {
  "path": "/product/sukkhi-white-alloy-necklace-set/5764608202943699401",
  "name": "product",
  "id": 225
 },
 {
  "path": "/product/zxriz-gold-religious-pendant-with/620286784773",
  "name": "product",
  "id": 226
 },
 {
  "path": "/product/laforword-gold-religious-pendant-with/681951647495",
  "name": "product",
  "id": 227
 },
 {
  "path": "/product/d2-lips-multi-matte-long/639987180664",
  "name": "product",
  "id": 228
 },
 {
  "path": "/product/renee-black-matte-kajal-15/679554900609",
  "name": "product",
  "id": 229
 },
 {
  "path": "/product/hilary-rhoda-brown-matte-lipstick/680788030717",
  "name": "product",
  "id": 230
 },
 {
  "path": "/product/ronzille-liquid-eyeliner-black-5/626784657612",
  "name": "product",
  "id": 231
 },
 {
  "path": "/product/hilary-rhoda-white-matte-kajal/624308420305",
  "name": "product",
  "id": 232
 },
 {
  "path": "/product/renee-brown-matte-hydrating-liquid/628236311565",
  "name": "product",
  "id": 233
 },
 {
  "path": "/product/nandiayan-natural-cream-for-all/623305282156",
  "name": "product",
  "id": 234
 },
 {
  "path": "/product/vagnor-rednude-matte-long-lasting/665553391324",
  "name": "product",
  "id": 235
 },
 {
  "path": "/product/tantra-cup-can-holder-for/640557233964",
  "name": "product",
  "id": 236
 },
 {
  "path": "/product/qitmirmkt-new-keychain-lighter-with/658039144835",
  "name": "product",
  "id": 237
 },
 {
  "path": "/product/amr-dashboard-windshield-stand-car/679215349376",
  "name": "product",
  "id": 238
 },
 {
  "path": "/product/selifaur-cup-can-holder-for/633242581871",
  "name": "product",
  "id": 239
 },
 {
  "path": "/product/amr-white-car-cigarette-lighters/676805179999",
  "name": "product",
  "id": 240
 },
 {
  "path": "/product/lapster-dashboard-windshield-suction-cup/645104734703",
  "name": "product",
  "id": 241
 },
 {
  "path": "/product/tantra-cup-can-holder-for/643147727188",
  "name": "product",
  "id": 242
 },
 {
  "path": "/product/autoretail-grey-color-car-cover/683901778738",
  "name": "product",
  "id": 243
 },
 {
  "path": "/product/deodap-car-mobile-holder-single/640766998848",
  "name": "product",
  "id": 244
 },
 {
  "path": "/product/skyvilla-dashboard-windshield-double-clamp/667617200761",
  "name": "product",
  "id": 245
 },
 {
  "path": "/product/dealseven-fashion-windshield-only-single/656180064147",
  "name": "product",
  "id": 246
 },
 {
  "path": "/product/abhira-dashboard-windshield-magnetic-car/621614624916",
  "name": "product",
  "id": 247
 },
 {
  "path": "/product/macloom-dashboard-windshield-magnetic-car/685066542174",
  "name": "product",
  "id": 248
 },
 {
  "path": "/product/natation-car-mobile-holder-single/655085034103",
  "name": "product",
  "id": 249
 },
 {
  "path": "/product/fratelli-multicolor-badminton-racquet-pack/660715777230",
  "name": "product",
  "id": 250
 },
 {
  "path": "/product/hundred-multicolor-badminton-racquet-pack/638822813505",
  "name": "product",
  "id": 251
 },
 {
  "path": "/product/fratelli-multicolor-badminton-racquet-pack/680425443135",
  "name": "product",
  "id": 252
 },
 {
  "path": "/product/aivin-multicolor-badminton-racquet-pack/638409012035",
  "name": "product",
  "id": 253
 },
 {
  "path": "/product/hundred-multicolor-badminton-racquet-pack/632513042695",
  "name": "product",
  "id": 254
 },
 {
  "path": "/product/hundred-multicolor-badminton-racquet-pack/642575856474",
  "name": "product",
  "id": 255
 },
 {
  "path": "/product/hundred-multicolor-badminton-racquet-pack/664607751290",
  "name": "product",
  "id": 256
 },
 {
  "path": "/product/hundred-multicolor-badminton-racquet-pack/647617782816",
  "name": "product",
  "id": 257
 },
 {
  "path": "/product/rskon-plastic-cricket-bat-size/633782062337",
  "name": "product",
  "id": 258
 },
 {
  "path": "/product/spartan-classic-gold-pvc-cricket/685667330523",
  "name": "product",
  "id": 259
 },
 {
  "path": "/product/gjshop-plastic-cricket-bat-for/656818830977",
  "name": "product",
  "id": 260
 },
 {
  "path": "/product/shopeleven-plastic-cricket-bat-for/641671255528",
  "name": "product",
  "id": 261
 },
 {
  "path": "/product/mars-chak-de-india-yellow/676012935018",
  "name": "product",
  "id": 262
 },
 {
  "path": "/product/cricket-set-with-full-size/661731738505",
  "name": "product",
  "id": 263
 },
 {
  "path": "/product/rskon-plastic-cricket-bat-size/668132796619",
  "name": "product",
  "id": 264
 },
 {
  "path": "/product/gjshop-allinone-cricket-play-set/645345016604",
  "name": "product",
  "id": 265
 },
 {
  "path": "/product/norwegian-wood-paperback-english/650920505932",
  "name": "product",
  "id": 266
 },
 {
  "path": "/product/the-silent-patient-english-paperback/622137236032",
  "name": "product",
  "id": 267
 },
 {
  "path": "/product/deewar-mein-ek-khidki-rahti/623109510646",
  "name": "product",
  "id": 268
 },
 {
  "path": "/product/mindset-deep-work-paperback-by/658431141005",
  "name": "product",
  "id": 269
 },
 {
  "path": "/product/ego-is-the-enemy/662417153597",
  "name": "product",
  "id": 270
 },
 {
  "path": "/product/the-alchemist/643201361063",
  "name": "product",
  "id": 271
 },
 {
  "path": "/product/the-forest-of-enchantments-by/655062546499",
  "name": "product",
  "id": 272
 },
 {
  "path": "/product/the-blue-umbrella/625100707622",
  "name": "product",
  "id": 273
 },
 {
  "path": "/product/hometales-religious-painting-with-frame/663977084916",
  "name": "product",
  "id": 274
 },
 {
  "path": "/product/shiv-pariwar-painting-size-14x10/671197225347",
  "name": "product",
  "id": 275
 },
 {
  "path": "/product/janki-enterprise-seven-horse-painting/670990834689",
  "name": "product",
  "id": 276
 },
 {
  "path": "/product/saf-islamic-calligraphy-wall-art/638778454201",
  "name": "product",
  "id": 277
 },
 {
  "path": "/product/sndart-set-of-3-islamic/677689486827",
  "name": "product",
  "id": 278
 },
 {
  "path": "/product/apj-abdul-kalam-motivational-quote/678039064725",
  "name": "product",
  "id": 279
 },
 {
  "path": "/product/sndart-surya-narayan-seven-horses/669355351456",
  "name": "product",
  "id": 280
 },
 {
  "path": "/product/livinluxe-lord-shiva-face-wall/668811508357",
  "name": "product",
  "id": 281
 },
 {
  "path": "/product/hayman-picasso-parri-24-ct/621688314405",
  "name": "product",
  "id": 282
 },
 {
  "path": "/product/ujji-2in1-advocate-logo-engraved/628843796137",
  "name": "product",
  "id": 283
 },
 {
  "path": "/product/pransunita-complete-rangoli-kit-for/676639409644",
  "name": "product",
  "id": 284
 },
 {
  "path": "/product/eclet-brown-zip-folder-pack/659442495306",
  "name": "product",
  "id": 285
 },
 {
  "path": "/product/auteur-801-gold-roller-ball/619808648358",
  "name": "product",
  "id": 286
 },
 {
  "path": "/product/ujji-sleek-design-black-pen/667060154575",
  "name": "product",
  "id": 287
 },
 {
  "path": "/product/green-laser-light-multi-pointer/651941410996",
  "name": "product",
  "id": 288
 },
 {
  "path": "/product/shb-green-laser-presentation-pointer/667966300143",
  "name": "product",
  "id": 289
 },
 {
  "path": "/product/goribull-goribull-toilet-cleaner-ready/642271570596",
  "name": "product",
  "id": 290
 },
 {
  "path": "/product/caster-drain-cleaner-powder-300/675731117004",
  "name": "product",
  "id": 291
 },
 {
  "path": "/product/lootwagon-brush-with-wiper-all/647426072706",
  "name": "product",
  "id": 292
 },
 {
  "path": "/product/dhsmart-toilet-cleaner-fast-active/624697041407",
  "name": "product",
  "id": 293
 },
 {
  "path": "/product/goribull-goribull-bathroom-cleaner-ready/654454971629",
  "name": "product",
  "id": 294
 },
 {
  "path": "/product/imeco-imeco-floor-cleaner-lemongrass/653328077436",
  "name": "product",
  "id": 295
 },
 {
  "path": "/product/caster-50-g-per-pack/674586695674",
  "name": "product",
  "id": 296
 },
 {
  "path": "/product/goribull-goribull-toilet-cleaner-ready/629401888036",
  "name": "product",
  "id": 297
 },
 {
  "path": "/product/resistance-hip-loop-bands-for/662574961079",
  "name": "product",
  "id": 298
 },
 {
  "path": "/product/gadget-dealswaterproof-kinesiology-tape-for/637864229480",
  "name": "product",
  "id": 299
 },
 {
  "path": "/product/double-toning-resistance-tube-pull/668454142190",
  "name": "product",
  "id": 300
 },
 {
  "path": "/product/shopeleven-hand-grip-pack-of/638660566290",
  "name": "product",
  "id": 301
 },
 {
  "path": "/product/adjustable-hand-grip-strengthener-hand/647125153564",
  "name": "product",
  "id": 302
 },
 {
  "path": "/product/double-toning-tube-exercise-resistance/627008309096",
  "name": "product",
  "id": 303
 },
 {
  "path": "/product/style-smith-premium-foam-hand/641937040606",
  "name": "product",
  "id": 304
 },
 {
  "path": "/product/counter-hand-gripper-for-gym/678103597339",
  "name": "product",
  "id": 305
 },
 {
  "path": "/product/stretly-35-ltrs-polyester-backpack/635057597767",
  "name": "product",
  "id": 306
 },
 {
  "path": "/product/axen-bags-60-ltrs-polyester/623600416725",
  "name": "product",
  "id": 307
 },
 {
  "path": "/product/velzo-30-ltrs-canvas-backpack/665630723457",
  "name": "product",
  "id": 308
 },
 {
  "path": "/product/stretly-35-ltrs-polyester-backpack/642539556313",
  "name": "product",
  "id": 309
 },
 {
  "path": "/product/adaazel-30-ltrs-polyester-backpack/673259263940",
  "name": "product",
  "id": 310
 },
 {
  "path": "/product/fipple-35-ltrs-polyester-backpack/668798514300",
  "name": "product",
  "id": 311
 },
 {
  "path": "/product/stretly-48-ltrs-polyester-backpack/650946503567",
  "name": "product",
  "id": 312
 },
 {
  "path": "/product/adaazel-45-ltrs-polyester-backpack/664977840515",
  "name": "product",
  "id": 313
 },
 {
  "path": "/product/life-like-ultra-max-smart/635219384597",
  "name": "product",
  "id": 314
 },
 {
  "path": "/product/u7-t800-ultra-bluetooth-calling/672412648556",
  "name": "product",
  "id": 315
 },
 {
  "path": "/product/skyrise-sports-edition-smartwatch-heart/633674820029",
  "name": "product",
  "id": 316
 },
 {
  "path": "/product/u7-t800-ultra-smart-watch/646563335906",
  "name": "product",
  "id": 317
 },
 {
  "path": "/product/pulsebit-tft-bt-calling-smart/649046121906",
  "name": "product",
  "id": 318
 },
 {
  "path": "/product/best-selling-bluetooth-calling-touchscreen/624743419826",
  "name": "product",
  "id": 319
 },
 {
  "path": "/product/skyrise-sports-edition-smartwatch-heart/648738743352",
  "name": "product",
  "id": 320
 },
 {
  "path": "/product/olive-ops-sports-edition-smartwatch/655462266845",
  "name": "product",
  "id": 321
 },
 {
  "path": "/product/eller-sante-10000-mah-5v2a/8070451190368979632",
  "name": "product",
  "id": 322
 },
 {
  "path": "/product/nbox-multi-printed-cover-compatible/677099071569",
  "name": "product",
  "id": 323
 },
 {
  "path": "/product/vamesco-premium-fragrances-car-perfume/670007264134",
  "name": "product",
  "id": 324
 },
 {
  "path": "/product/gyanshu-car-perfume-for-dashboard/634700487603",
  "name": "product",
  "id": 325
 },
 {
  "path": "/product/dhairya-creations-car-perfume-for/666795306962",
  "name": "product",
  "id": 326
 },
 {
  "path": "/product/global-aroma-car-perfume-for/634446326009",
  "name": "product",
  "id": 327
 },
 {
  "path": "/product/areon-car-perfume-for-usage/673180024959",
  "name": "product",
  "id": 328
 },
 {
  "path": "/product/flenzy-car-perfume-for-air/674427764695",
  "name": "product",
  "id": 329
 },
 {
  "path": "/product/mikanix-car-perfume-for-dashboard/648139340084",
  "name": "product",
  "id": 330
 },
 {
  "path": "/product/dhairya-creations-car-perfume-for/626364192594",
  "name": "product",
  "id": 331
 },
 {
  "path": "/product/robo-world-rusty-the-fighter/680759039698",
  "name": "product",
  "id": 332
 },
 {
  "path": "/product/50-sheet-a5-sketchbook-set/664624228777",
  "name": "product",
  "id": 333
 },
 {
  "path": "/product/colouring-books-set-of-12/653769735331",
  "name": "product",
  "id": 334
 },
 {
  "path": "/product/kids-magic-water-colouring-books/649403662407",
  "name": "product",
  "id": 335
 },
 {
  "path": "/product/intelligence-book-sound-book-for/664777180990",
  "name": "product",
  "id": 336
 },
 {
  "path": "/product/bharat-ka-savidhan-hindi-edition/663199598611",
  "name": "product",
  "id": 337
 },
 {
  "path": "/product/kids-learning-chart/653900179741",
  "name": "product",
  "id": 338
 },
 {
  "path": "/product/inikao-lkg-activity-combo-64page/682521610844",
  "name": "product",
  "id": 339
 },
 {
  "path": "/product/up-police-constable-upsi-samanya/618616767360",
  "name": "product",
  "id": 340
 },
 {
  "path": "/product/chakshu-jawahar-navodaya-vidyalaya-jnv/624073542715",
  "name": "product",
  "id": 341
 },
 {
  "path": "/product/nmms-previous-years-paper-solved/640525947006",
  "name": "product",
  "id": 342
 },
 {
  "path": "/product/chakshu-up-police-constable-bharti/676642160138",
  "name": "product",
  "id": 343
 },
 {
  "path": "/product/ssc-english-7600-tcs-mcq/658857324725",
  "name": "product",
  "id": 344
 },
 {
  "path": "/product/chakshu-bihar-police-constable-driver/679682070464",
  "name": "product",
  "id": 345
 },
 {
  "path": "/product/ssc-chsl-2024-4000-tcs/649589378480",
  "name": "product",
  "id": 346
 },
 {
  "path": "/product/railway-reasoning-book-2026-6300/667631242681",
  "name": "product",
  "id": 347
 },
 {
  "path": "/product/udemy-udemy-ethical-hacking-online/652736268530",
  "name": "product",
  "id": 348
 },
 {
  "path": "/product/udemy-udemy-c-beginner-to/634718936807",
  "name": "product",
  "id": 349
 },
 {
  "path": "/product/ease-to-learn-fci-mt/683868429884",
  "name": "product",
  "id": 350
 },
 {
  "path": "/product/ease-to-learn-iocl-trade/633584486592",
  "name": "product",
  "id": 351
 },
 {
  "path": "/product/ease-to-learn-sbi-clerk/672639889328",
  "name": "product",
  "id": 352
 },
 {
  "path": "/product/ease-to-learn-cat-exam/622956753692",
  "name": "product",
  "id": 353
 },
 {
  "path": "/product/ease-to-learn-lic-hfl/620481411848",
  "name": "product",
  "id": 354
 },
 {
  "path": "/product/ease-to-learn-ssc-cgl/623919276038",
  "name": "product",
  "id": 355
 },
 {
  "path": "/product/maharaja-white-cotton-mens-regular/661326525250",
  "name": "product",
  "id": 356
 },
 {
  "path": "/product/morsad-yellow-cotton-blend-mens/640175786139",
  "name": "product",
  "id": 357
 },
 {
  "path": "/product/maharaja-white-cotton-mens-regular/651120087063",
  "name": "product",
  "id": 358
 },
 {
  "path": "/product/fashion-founder-cotton-blend-regular/630381453108",
  "name": "product",
  "id": 359
 },
 {
  "path": "/product/maharaja-white-cotton-mens-regular/652622238137",
  "name": "product",
  "id": 360
 },
 {
  "path": "/product/webric-black-polyester-mens-shirt/6341068954610208833",
  "name": "product",
  "id": 361
 },
 {
  "path": "/product/maharaja-tan-cotton-blend-mens/673514540986",
  "name": "product",
  "id": 362
 },
 {
  "path": "/product/color-bucket-white-cotton-blend/5188147416553642429",
  "name": "product",
  "id": 363
 },
 {
  "path": "/product/elligator-black-rectangular-sunglasses-pack/679783504423",
  "name": "product",
  "id": 364
 },
 {
  "path": "/product/piraso-silver-square-sunglasses-pack/677716871039",
  "name": "product",
  "id": 365
 },
 {
  "path": "/product/elligator-gold-rectangular-sunglasses-pack/644049523977",
  "name": "product",
  "id": 366
 },
 {
  "path": "/product/amazea-silver-oval-sunglasses-pack/684043409365",
  "name": "product",
  "id": 367
 },
 {
  "path": "/product/elligator-white-rectangular-sunglasses-pack/670599775772",
  "name": "product",
  "id": 368
 },
 {
  "path": "/product/dyana-core-black-square-sunglasses/669457996181",
  "name": "product",
  "id": 369
 },
 {
  "path": "/product/elligator-black-rectangular-sunglasses-pack/662488042108",
  "name": "product",
  "id": 370
 },
 {
  "path": "/product/uzak-red-wrap-around-sunglasses/647820133127",
  "name": "product",
  "id": 371
 },
 {
  "path": "/product/yugnik-cotton-blend-slim-fit/6629299284579294474",
  "name": "product",
  "id": 372
 },
 {
  "path": "/product/fabplanet-100-cotton-regular-fit/6917529698933914692",
  "name": "product",
  "id": 373
 },
 {
  "path": "/product/nakshiv-fashion-silk-slim-fit/629575535728",
  "name": "product",
  "id": 374
 },
 {
  "path": "/product/bluecorp-enterprise-cotton-blend-regular/5188147400753403432",
  "name": "product",
  "id": 375
 },
 {
  "path": "/product/yazole-cotton-blend-regular-fit/680354913114",
  "name": "product",
  "id": 376
 },
 {
  "path": "/product/toughtees-cotton-blend-regular-fit/673953935376",
  "name": "product",
  "id": 377
 },
 {
  "path": "/product/eyebogler-cotton-blend-regular-fit/7493990402353284421",
  "name": "product",
  "id": 378
 },
 {
  "path": "/product/harpita-rayon-flex-regular-fit/661301647987",
  "name": "product",
  "id": 379
 },
 {
  "path": "/product/elvric-lycra-regular-fit-printed/8070451168358228525",
  "name": "product",
  "id": 380
 },
 {
  "path": "/product/deshbandhu-khadi-100-percent-cotton/643579459611",
  "name": "product",
  "id": 381
 },
 {
  "path": "/product/toughtees-cotton-blend-regular-fit/675286904077",
  "name": "product",
  "id": 382
 },
 {
  "path": "/product/vdlooks-cotton-blend-regular-fit/5764608201201398863",
  "name": "product",
  "id": 383
 },
 {
  "path": "/product/gazal-fashions-art-silk-woven/647163164835",
  "name": "product",
  "id": 384
 },
 {
  "path": "/product/saree-star-cotton-solid-regular/659856740263",
  "name": "product",
  "id": 385
 },
 {
  "path": "/product/gullak-georgette-embellished-regular-saree/680061392676",
  "name": "product",
  "id": 386
 },
 {
  "path": "/product/gazal-fashions-banarasi-silk-woven/6341068898754007480",
  "name": "product",
  "id": 387
 },
 {
  "path": "/product/j-v-l-p-saree/634546033924",
  "name": "product",
  "id": 388
 },
 {
  "path": "/product/gariya-banarasi-silk-woven-saree/6917529696062690524",
  "name": "product",
  "id": 389
 },
 {
  "path": "/product/vibhagyaa-georgette-embroidered-saree-with/632410272799",
  "name": "product",
  "id": 390
 },
 {
  "path": "/product/sareeya16-cotton-blend-printed-regular/650009915314",
  "name": "product",
  "id": 391
 },
 {
  "path": "/product/saadhvi-georgette-printed-regular-saree/658254508341",
  "name": "product",
  "id": 392
 },
 {
  "path": "/product/varutex-lycra-solid-regular-saree/644354128804",
  "name": "product",
  "id": 393
 },
 {
  "path": "/product/sadhvi-art-silk-embroidered-saree/667321066765",
  "name": "product",
  "id": 394
 },
 {
  "path": "/product/gullak-georgette-embellished-regular-saree/680289848232",
  "name": "product",
  "id": 395
 },
 {
  "path": "/product/grab-kart-assymetric-analog-wall/683540782570",
  "name": "product",
  "id": 396
 },
 {
  "path": "/product/trendy-homes-circular-analog-wall/651440722284",
  "name": "product",
  "id": 397
 },
 {
  "path": "/product/grabbasket-assymetric-analog-wall-clock/625103446258",
  "name": "product",
  "id": 398
 },
 {
  "path": "/product/grab-kart-assymetric-analog-wall/641105406572",
  "name": "product",
  "id": 399
 },
 {
  "path": "/product/grabbasket-assymetric-analog-wall-clock/624291550245",
  "name": "product",
  "id": 400
 },
 {
  "path": "/product/grab-kart-assymetric-analog-wall/627496110097",
  "name": "product",
  "id": 401
 },
 {
  "path": "/product/trendy-homes-circular-analog-wall/673174309080",
  "name": "product",
  "id": 402
 },
 {
  "path": "/product/grab-kart-assymetric-analog-wall/649112731892",
  "name": "product",
  "id": 403
 },
 {
  "path": "/product/grabbasket-assymetric-analog-wall-clock/631573416136",
  "name": "product",
  "id": 404
 },
 {
  "path": "/product/grab-kart-circular-analog-wall/636293310487",
  "name": "product",
  "id": 405
 },
 {
  "path": "/product/trendy-homes-circular-analog-wall/624335607676",
  "name": "product",
  "id": 406
 },
 {
  "path": "/product/grab-kart-assymetric-analog-wall/632818918438",
  "name": "product",
  "id": 407
 },
 {
  "path": "/product/gudpig-pack-of-1-boys/654452885078",
  "name": "product",
  "id": 408
 },
 {
  "path": "/product/ethnicset-silk-lehenga-choli-set/6917529692613993691",
  "name": "product",
  "id": 409
 },
 {
  "path": "/product/faboza-boys-cotton-blend-tshirt/5188147390478445581",
  "name": "product",
  "id": 410
 },
 {
  "path": "/product/banou-pack-of-1-unisex/6917529647995109635",
  "name": "product",
  "id": 411
 },
 {
  "path": "/product/banou-pack-of-1-baby/627878593127",
  "name": "product",
  "id": 412
 },
 {
  "path": "/product/m-alam-dresses-boys-cotton/667712348472",
  "name": "product",
  "id": 413
 },
 {
  "path": "/product/piludi-organza-lehenga-choli-set/637700770913",
  "name": "product",
  "id": 414
 },
 {
  "path": "/product/cube-ice-pack-of-5/677613916863",
  "name": "product",
  "id": 415
 },
 {
  "path": "/product/paras-garments-pack-of-1/6917529688211350995",
  "name": "product",
  "id": 416
 },
 {
  "path": "/product/imon-basid-pack-of-1/6917529695979645416",
  "name": "product",
  "id": 417
 },
 {
  "path": "/product/babeezworld-baby-cotton-front-open/679506874638",
  "name": "product",
  "id": 418
 },
 {
  "path": "/product/keyura-net-lehenga-choli-set/661583142396",
  "name": "product",
  "id": 419
 },
 {
  "path": "/product/wagari-trimmer-manicure-kit-multicolor/671265068998",
  "name": "product",
  "id": 420
 },
 {
  "path": "/product/wagari-hair-dryer-trimmer-multicolor/643662080186",
  "name": "product",
  "id": 421
 },
 {
  "path": "/product/generic-best-1290-dryer-t9/632228010927",
  "name": "product",
  "id": 422
 },
 {
  "path": "/product/audeom-audeom-hair-dryer-pink/660850758163",
  "name": "product",
  "id": 423
 },
 {
  "path": "/product/wagari-vintage-trimmer-multicolor-1000w/665462552784",
  "name": "product",
  "id": 424
 },
 {
  "path": "/product/right-traders-nova-multicolor-1000w/639298966347",
  "name": "product",
  "id": 425
 },
 {
  "path": "/product/meghaprints-white-printed-back-cover/669820852819",
  "name": "product",
  "id": 426
 },
 {
  "path": "/product/case-need-plain-cases-compatible/668154858760",
  "name": "product",
  "id": 427
 },
 {
  "path": "/product/nillkin-super-frosted-shield-hard/682003882743",
  "name": "product",
  "id": 428
 },
 {
  "path": "/product/zoook-back-cover-for-samsung/636538212369",
  "name": "product",
  "id": 429
 },
 {
  "path": "/product/nbox-multi-printed-cover-compatible/632351777531",
  "name": "product",
  "id": 430
 },
 {
  "path": "/product/balker-merka-men-polyester-regular/633103508094",
  "name": "product",
  "id": 431
 },
 {
  "path": "/product/tantra-headset-adapter-blue-tooth/655597123111",
  "name": "product",
  "id": 432
 },
 {
  "path": "/product/anvi-pyramid-mobile-stand-with/654393397938",
  "name": "product",
  "id": 433
 },
 {
  "path": "/product/ipphone-12-case/677582498732",
  "name": "product",
  "id": 434
 },
 {
  "path": "/product/zoook-back-cover-for-xiaomi/646915713723",
  "name": "product",
  "id": 435
 },
 {
  "path": "/product/touchtrove-bumper-cases-compatible-for/623622873552",
  "name": "product",
  "id": 436
 },
 {
  "path": "/product/nillkin-back-cover-for-xiaomi/668476305480",
  "name": "product",
  "id": 437
 },
 {
  "path": "/product/neo-areal-mee-bluetooth-bluetooth/665031149926",
  "name": "product",
  "id": 438
 },
 {
  "path": "/product/ubon-j2-400h-standby-bluetooth/640654213827",
  "name": "product",
  "id": 439
 },
 {
  "path": "/product/mecrolink-sh12-wireless-headphones-with/664412645364",
  "name": "product",
  "id": 440
 },
 {
  "path": "/product/neo-a1-plus-bluetooth-bluetooth/680387186526",
  "name": "product",
  "id": 441
 },
 {
  "path": "/product/ubon-cl25-bluetooth-neckband-wireless/686711142563",
  "name": "product",
  "id": 442
 },
 {
  "path": "/product/neo-p9-bluetooth-bluetooth-headphone/623983380932",
  "name": "product",
  "id": 443
 },
 {
  "path": "/product/ubon-bass-army-bluetooth-neckband/628956506740",
  "name": "product",
  "id": 444
 },
 {
  "path": "/product/neo-hedu-sh12-bluetooth-bluetooth/622944953934",
  "name": "product",
  "id": 445
 },
 {
  "path": "/product/retailstore-3d-sound-overtheear-bluetooth/631211265839",
  "name": "product",
  "id": 446
 },
 {
  "path": "/product/neo-sh-12-on-ear/664245837706",
  "name": "product",
  "id": 447
 },
 {
  "path": "/product/ubon-bt90-earbuds-bluetooth-true/647405663714",
  "name": "product",
  "id": 448
 },
 {
  "path": "/product/neo-p9-bluetooth-bluetooth-headphone/666260243434",
  "name": "product",
  "id": 449
 },
 {
  "path": "/product/dell-x9dcg-usb-mouse-black/666570096248",
  "name": "product",
  "id": 450
 },
 {
  "path": "/product/quantron-clicker-qmu535-wired-mouse/656939689990",
  "name": "product",
  "id": 451
 },
 {
  "path": "/product/arctic-fox-3600-dpi-usb/7493990420057835277",
  "name": "product",
  "id": 452
 },
 {
  "path": "/product/quantron-jerry-qmu540-wired-mouse/644123372138",
  "name": "product",
  "id": 453
 },
 {
  "path": "/product/selten-basic-usb-mouse-wired/647600582943",
  "name": "product",
  "id": 454
 },
 {
  "path": "/product/arctic-fox-3600-dpi-usb/5188147410844141325",
  "name": "product",
  "id": 455
 },
 {
  "path": "/product/quantron-qmu527-wireless-mouse/686457813648",
  "name": "product",
  "id": 456
 },
 {
  "path": "/product/arctic-fox-3600-dpi-usb/8070451172361258765",
  "name": "product",
  "id": 457
 },
 {
  "path": "/product/zebronics-zebwing-pack-of-2/656181194193",
  "name": "product",
  "id": 458
 },
 {
  "path": "/product/arctic-fox-3600-dpi-usb/5764608163147564813",
  "name": "product",
  "id": 459
 },
 {
  "path": "/product/selten-basic-usb-mouse-wired/627394577471",
  "name": "product",
  "id": 460
 },
 {
  "path": "/product/zebronics-scorpio-pro-wired-mouse/681135526378",
  "name": "product",
  "id": 461
 },
 {
  "path": "/product/cg-homes-cotton-floral-1/685440185800",
  "name": "product",
  "id": 462
 },
 {
  "path": "/product/bromwick-cotton-1-single-bedsheet/621974967840",
  "name": "product",
  "id": 463
 },
 {
  "path": "/product/valtellina-multicolor-fleece-1-double/622354588163",
  "name": "product",
  "id": 464
 },
 {
  "path": "/product/febxo-cotton-1-double-king/636674781003",
  "name": "product",
  "id": 465
 },
 {
  "path": "/product/abhaclotho-cotton-ethnic-1-double/654903304258",
  "name": "product",
  "id": 466
 },
 {
  "path": "/product/bombay-spreads-cotton-1-double/645028563128",
  "name": "product",
  "id": 467
 },
 {
  "path": "/product/cairo-bedsheets-glace-cotton-1/642261487007",
  "name": "product",
  "id": 468
 },
 {
  "path": "/product/hometales-brown-cotton-single-bedsheet/667438230807",
  "name": "product",
  "id": 469
 },
 {
  "path": "/product/iliv-plus-multicolor-cotton-1/661032728962",
  "name": "product",
  "id": 470
 },
 {
  "path": "/product/cozyko-cotton-1-double-bedsheet/643197444294",
  "name": "product",
  "id": 471
 },
 {
  "path": "/product/febxo-cotton-1-double-king/678170978652",
  "name": "product",
  "id": 472
 },
 {
  "path": "/product/cg-homes-microfiber-1-double/673489991270",
  "name": "product",
  "id": 473
 },
 {
  "path": "/product/mister-empire-black-stainless-steel/653108303445",
  "name": "product",
  "id": 474
 },
 {
  "path": "/product/eewhi-silver-stainless-steel-analog/651841246870",
  "name": "product",
  "id": 475
 },
 {
  "path": "/product/boggumber-black-stainless-steel-analog/684106205464",
  "name": "product",
  "id": 476
 },
 {
  "path": "/product/chronara-gold-stainless-steel-analog/669013741551",
  "name": "product",
  "id": 477
 },
 {
  "path": "/product/zuperia-red-leather-digital-mens/682519419588",
  "name": "product",
  "id": 478
 },
 {
  "path": "/product/kriss-collection-silver-stainless-steel/666960413010",
  "name": "product",
  "id": 479
 },
 {
  "path": "/product/lorenz-brown-pu-analog-mens/623359539362",
  "name": "product",
  "id": 480
 },
 {
  "path": "/product/shivark-black-silicon-analog-mens/676339723106",
  "name": "product",
  "id": 481
 },
 {
  "path": "/product/piraso-silver-stainless-steel-analog/632644121297",
  "name": "product",
  "id": 482
 },
 {
  "path": "/product/lucifer-black-silicon-analog-mens/652137995011",
  "name": "product",
  "id": 483
 },
 {
  "path": "/product/boggumber-white-rubber-analog-mens/638934335009",
  "name": "product",
  "id": 484
 },
 {
  "path": "/product/renaissance-traders-silver-metal-digital/686197233039",
  "name": "product",
  "id": 485
 },
 {
  "path": "/product/dreamskart-hot-water-kettle-2/642663881359",
  "name": "product",
  "id": 486
 },
 {
  "path": "/product/scarlett-silver-2-litres-stainless/646805432461",
  "name": "product",
  "id": 487
 },
 {
  "path": "/product/jmall-multicolor-below-1-liter/626984251831",
  "name": "product",
  "id": 488
 },
 {
  "path": "/product/vizio-silver-1-litre-stainless/669462211469",
  "name": "product",
  "id": 489
 },
 {
  "path": "/product/scarlett-sc20-electric-kettle/661474721018",
  "name": "product",
  "id": 490
 },
 {
  "path": "/product/shopper52-silicon-kettle-750-ml/653267525368",
  "name": "product",
  "id": 491
 },
 {
  "path": "/product/scarlett-silver-2-litres-stainless/667912339972",
  "name": "product",
  "id": 492
 },
 {
  "path": "/product/vizio-silver-1-litre-stainless/618693511510",
  "name": "product",
  "id": 493
 },
 {
  "path": "/product/scarlett-silver-2-litres-stainless/630175160427",
  "name": "product",
  "id": 494
 },
 {
  "path": "/product/revernest-multicolor-1-litre-plastic/642908105806",
  "name": "product",
  "id": 495
 },
 {
  "path": "/product/scarlett-silver-2-litres-stainless/686716890761",
  "name": "product",
  "id": 496
 },
 {
  "path": "/product/aumaro-silver-2-litres-stainless/683954764591",
  "name": "product",
  "id": 497
 },
 {
  "path": "/product/raabta-fashiion-fleece-black-varsity/6917529648036441187",
  "name": "product",
  "id": 498
 },
 {
  "path": "/product/s-creation-women-rayon-fit/657464230215",
  "name": "product",
  "id": 499
 },
 {
  "path": "/product/jyoti-traders-women-net-embroidered/623445998907",
  "name": "product",
  "id": 500
 },
 {
  "path": "/product/zwerlon-women-polyester-aline-dress/633515377385",
  "name": "product",
  "id": 501
 },
 {
  "path": "/product/vihaan-women-rayon-fit-flare/667486266612",
  "name": "product",
  "id": 502
 },
 {
  "path": "/product/wanquila-women-lycra-bodycon-dress/670784059338",
  "name": "product",
  "id": 503
 },
 {
  "path": "/product/jc-jummy-couture-women-satin/8070451209252599593",
  "name": "product",
  "id": 504
 },
 {
  "path": "/product/sheetal-associates-women-polyester-printed/683838093586",
  "name": "product",
  "id": 505
 },
 {
  "path": "/product/fillwork-women-net-embroidered-fit/636554902713",
  "name": "product",
  "id": 506
 },
 {
  "path": "/product/riseon-women-crepe-printed-aline/660605498377",
  "name": "product",
  "id": 507
 },
 {
  "path": "/product/shitdhey-women-crepe-solid-shirt/662290535548",
  "name": "product",
  "id": 508
 },
 {
  "path": "/product/purvaja-women-nylon-solid-fit/5188147448610992573",
  "name": "product",
  "id": 509
 },
 {
  "path": "/product/jhn-jhn-212-5-w/621497693489",
  "name": "product",
  "id": 510
 },
 {
  "path": "/product/charkee-bluetooth-speaker-5-w/622587327690",
  "name": "product",
  "id": 511
 },
 {
  "path": "/product/life-like-10w-with-rgb/642703314953",
  "name": "product",
  "id": 512
 },
 {
  "path": "/product/jhn-jhn-847-10-w/643957142204",
  "name": "product",
  "id": 513
 },
 {
  "path": "/product/u7-minispk-3-w-bluetooth/646771516982",
  "name": "product",
  "id": 514
 },
 {
  "path": "/product/jhn-jhn-212-5-w/678263983972",
  "name": "product",
  "id": 515
 },
 {
  "path": "/product/zebronics-zeb-igloo-1-8/674380667888",
  "name": "product",
  "id": 516
 },
 {
  "path": "/product/musify-wireless-soundbar-15-w/656729616818",
  "name": "product",
  "id": 517
 },
 {
  "path": "/product/neo-tg113-pro-5-w/660409116779",
  "name": "product",
  "id": 518
 },
 {
  "path": "/product/musify-tyre-speaker-10-w/673831034256",
  "name": "product",
  "id": 519
 },
 {
  "path": "/product/neo-107-5-w-bluetooth/5764608160313398705",
  "name": "product",
  "id": 520
 },
 {
  "path": "/product/jhn-jhn168-10-w-bluetooth/6917529672435394235",
  "name": "product",
  "id": 521
 },
 {
  "path": "/product/balraj-enterprises-02-men-cotton/627858601073",
  "name": "product",
  "id": 522
 },
 {
  "path": "/product/tripr-men-cotton-blend-regular/4899917063007053030",
  "name": "product",
  "id": 523
 },
 {
  "path": "/product/tt-men-cotton-blend-regular/632886872281",
  "name": "product",
  "id": 524
 },
 {
  "path": "/product/hadar-men-cotton-blend-oversized/686515139944",
  "name": "product",
  "id": 525
 },
 {
  "path": "/product/lewel-cotton-blend-oversized-fit/674506139460",
  "name": "product",
  "id": 526
 },
 {
  "path": "/product/fabripple-polyester-regular-fit-printed/633091436240",
  "name": "product",
  "id": 527
 },
 {
  "path": "/product/krstitch-men-polyester-regular-fit/651933754110",
  "name": "product",
  "id": 528
 },
 {
  "path": "/product/paul-street-white-cotton-blend/673905479568",
  "name": "product",
  "id": 529
 },
 {
  "path": "/product/the-style-hub-men-cotton/639107893462",
  "name": "product",
  "id": 530
 },
 {
  "path": "/product/alagh-brothers-men-cotton-blend/685233822507",
  "name": "product",
  "id": 531
 },
 {
  "path": "/product/roxx-men-cotton-blend-oversized/622391625986",
  "name": "product",
  "id": 532
 },
 {
  "path": "/product/scuba-men-cotton-blend-regular/6917529677770485200",
  "name": "product",
  "id": 533
 },
 {
  "path": "/product/atrik-gold-decorative-table-lamp/639526003130",
  "name": "product",
  "id": 534
 },
 {
  "path": "/product/1st-time-multicolor-decorative-table/635290952615",
  "name": "product",
  "id": 535
 },
 {
  "path": "/product/afast-white-decorative-table-lamp/657079433945",
  "name": "product",
  "id": 536
 },
 {
  "path": "/product/atrik-gold-decorative-table-lamp/631983517822",
  "name": "product",
  "id": 537
 },
 {
  "path": "/product/afast-white-decorative-table-lamp/668406441906",
  "name": "product",
  "id": 538
 },
 {
  "path": "/product/1st-time-multicolor-decorative-table/670630657499",
  "name": "product",
  "id": 539
 },
 {
  "path": "/product/1st-time-multicolor-decorative-table/632921802413",
  "name": "product",
  "id": 540
 },
 {
  "path": "/product/1st-time-multicolor-decorative-table/621307566244",
  "name": "product",
  "id": 541
 },
 {
  "path": "/product/afast-blue-decorative-table-lamp/641976175446",
  "name": "product",
  "id": 542
 },
 {
  "path": "/product/atrik-gold-decorative-table-lamp/625149435965",
  "name": "product",
  "id": 543
 },
 {
  "path": "/product/1st-time-multicolor-decorative-table/620180879183",
  "name": "product",
  "id": 544
 },
 {
  "path": "/product/the-lafandar-gold-table-lamp/624474518112",
  "name": "product",
  "id": 545
 },
 {
  "path": "/product/gazal-fashions-cargo-clean-look/684123314262",
  "name": "product",
  "id": 546
 },
 {
  "path": "/product/kotty-regular-fit-solid-mens/5764608157398685013",
  "name": "product",
  "id": 547
 },
 {
  "path": "/product/clubrocks-white-slim-jeans/643677189934",
  "name": "product",
  "id": 548
 },
 {
  "path": "/product/moudlin-regular-fit-washed-mens/621101967283",
  "name": "product",
  "id": 549
 },
 {
  "path": "/product/gazal-fashions-mom-fit-clean/663065618946",
  "name": "product",
  "id": 550
 },
 {
  "path": "/product/clubrocks-dark-blue-slim-jeans/664807302865",
  "name": "product",
  "id": 551
 },
 {
  "path": "/product/zaysh-navy-blue-cotton-blend/633569197857",
  "name": "product",
  "id": 552
 },
 {
  "path": "/product/gazal-fashions-baggy-fit-clean/647768176194",
  "name": "product",
  "id": 553
 },
 {
  "path": "/product/zaysh-regular-fit-solid-mens/633604854978",
  "name": "product",
  "id": 554
 },
 {
  "path": "/product/fude-pride-solid-mens-jeans/629941252981",
  "name": "product",
  "id": 555
 },
 {
  "path": "/product/gazal-fashions-straight-clean-look/664480916777",
  "name": "product",
  "id": 556
 },
 {
  "path": "/product/highlander-straight-basic-mens-jeans/651492088740",
  "name": "product",
  "id": 557
 },
 {
  "path": "/product/wagari-trimmer-gold-cordless-beard/648435233517",
  "name": "product",
  "id": 558
 },
 {
  "path": "/product/charkee-light-weight-trimmer-gold/643018080577",
  "name": "product",
  "id": 559
 },
 {
  "path": "/product/qitmirmkt-super-trimmer-538-m098748/628239541533",
  "name": "product",
  "id": 560
 },
 {
  "path": "/product/bentag-at1210-blue-cordless-clipper/640739868290",
  "name": "product",
  "id": 561
 },
 {
  "path": "/product/geemy-rechargeable-trimmer-pink-cordless/623548600769",
  "name": "product",
  "id": 562
 },
 {
  "path": "/product/wagari-eyebrows-trimmer-multicolor-cordless/665675939482",
  "name": "product",
  "id": 563
 },
 {
  "path": "/product/dhs-hair-trimmer-gold-corded/636050428063",
  "name": "product",
  "id": 564
 },
 {
  "path": "/product/tisyaa-na-white-cordless-eyebrow/620426284295",
  "name": "product",
  "id": 565
 },
 {
  "path": "/product/charkee-light-weight-trimmer-gold/669535558488",
  "name": "product",
  "id": 566
 },
 {
  "path": "/product/tisyaa-na-white-cordless-eyebrow/653142535076",
  "name": "product",
  "id": 567
 },
 {
  "path": "/product/handa-na-white-corded-eyebrow/674227109567",
  "name": "product",
  "id": 568
 },
 {
  "path": "/product/qitmirmkt-2in1-eyebrow-trimmer-for/672757636247",
  "name": "product",
  "id": 569
 },
 {
  "path": "/product/mahroj-newmk5005-black-womens-sandal/652366590904",
  "name": "product",
  "id": 570
 },
 {
  "path": "/product/ajanta-blue-womens-one-toe/646876444122",
  "name": "product",
  "id": 571
 },
 {
  "path": "/product/bootmark-353brownladies7-brown-womens-slipper/674920920653",
  "name": "product",
  "id": 572
 },
 {
  "path": "/product/dream-makers-black-womens-sandal/623648296427",
  "name": "product",
  "id": 573
 },
 {
  "path": "/product/maisonvelora-3pattibrown-brown-womens-vstrap/681384757236",
  "name": "product",
  "id": 574
 },
 {
  "path": "/product/fabbmate-black-womens-sneakers/6917529674264149336",
  "name": "product",
  "id": 575
 },
 {
  "path": "/product/mahroj-newmk6009-black-womens-sandal/666403203839",
  "name": "product",
  "id": 576
 },
 {
  "path": "/product/campus-black-running-shoes/6917529678464401560",
  "name": "product",
  "id": 577
 },
 {
  "path": "/product/stylestry-tan-womens-flats/631470107767",
  "name": "product",
  "id": 578
 },
 {
  "path": "/product/dream-makers-black-womens-sandal/619352068677",
  "name": "product",
  "id": 579
 },
 {
  "path": "/product/pennen-brown-womens-slipper/5764608172637800944",
  "name": "product",
  "id": 580
 },
 {
  "path": "/product/campus-black-running-shoes/5764608185638216286",
  "name": "product",
  "id": 581
 },
 {
  "path": "/product/ak-fashion-mall-pack-of/646934604723",
  "name": "product",
  "id": 582
 },
 {
  "path": "/product/ariseher-women-cotton-printed-straight/633773527859",
  "name": "product",
  "id": 583
 },
 {
  "path": "/product/femvy-blue-georgette-womens-straight/640325457906",
  "name": "product",
  "id": 584
 },
 {
  "path": "/product/andheriyas-women-cotton-printed-straight/667412868853",
  "name": "product",
  "id": 585
 },
 {
  "path": "/product/ethnic-basket-pack-of-1/673291806689",
  "name": "product",
  "id": 586
 },
 {
  "path": "/product/ak-fashion-mall-pack-of/681128818483",
  "name": "product",
  "id": 587
 },
 {
  "path": "/product/kapadia-rayon-embroidered-straight-womens/657570320276",
  "name": "product",
  "id": 588
 },
 {
  "path": "/product/vroeger-women-cotton-blend-printed/667712985467",
  "name": "product",
  "id": 589
 },
 {
  "path": "/product/ethnic-basket-pack-of-1/657795451335",
  "name": "product",
  "id": 590
 },
 {
  "path": "/product/amthi-cotton-blend-printed-straight/647519305967",
  "name": "product",
  "id": 591
 },
 {
  "path": "/product/riaana-pack-of-1-cotton/620722645532",
  "name": "product",
  "id": 592
 },
 {
  "path": "/product/hetsa-blue-rayon-womens-aline/7493990447737112199",
  "name": "product",
  "id": 593
 },
 {
  "path": "/product/ekraj-black-usb-wired-numeric/637068382987",
  "name": "product",
  "id": 594
 },
 {
  "path": "/product/bhavyta-black-usb-wired-desktop/680866293089",
  "name": "product",
  "id": 595
 },
 {
  "path": "/product/archer-tech-lab-orange-usb/662274961099",
  "name": "product",
  "id": 596
 },
 {
  "path": "/product/archer-tech-lab-green-usb/626796547824",
  "name": "product",
  "id": 597
 },
 {
  "path": "/product/archer-tech-lab-green-usb/643602292319",
  "name": "product",
  "id": 598
 },
 {
  "path": "/product/americanviber-gold-stainless-steel-analog/630252001075",
  "name": "product",
  "id": 599
 },
 {
  "path": "/product/kiarvi-gallery-green-leather-analog/639840121553",
  "name": "product",
  "id": 600
 },
 {
  "path": "/product/shivark-multicolor-leather-analog-womens/619679048630",
  "name": "product",
  "id": 601
 },
 {
  "path": "/product/eewhi-silver-metal-analog-womens/661895878465",
  "name": "product",
  "id": 602
 },
 {
  "path": "/product/americanviber-gold-stainless-steel-analog/626414462500",
  "name": "product",
  "id": 603
 },
 {
  "path": "/product/aks-silver-stainless-steel-analog/655806887628",
  "name": "product",
  "id": 604
 },
 {
  "path": "/product/americanviber-gold-stainless-steel-analog/647314167289",
  "name": "product",
  "id": 605
 },
 {
  "path": "/product/crestello-brown-silicon-analog-womens/662412861700",
  "name": "product",
  "id": 606
 },
 {
  "path": "/product/americanviber-gold-stainless-steel-analog/640243610086",
  "name": "product",
  "id": 607
 },
 {
  "path": "/product/lucifer-rose-gold-stainless-steel/630176508162",
  "name": "product",
  "id": 608
 },
 {
  "path": "/product/hmte-gold-metal-analog-womens/635070133050",
  "name": "product",
  "id": 609
 },
 {
  "path": "/product/renaissance-traders-black-metal-analog/647407854996",
  "name": "product",
  "id": 610
 },
 {
  "path": "/product/bright-home-organizer-cabinet/629023654477",
  "name": "product",
  "id": 611
 },
 {
  "path": "/product/sh-nasima-closet-organizers-pack/657012731382",
  "name": "product",
  "id": 612
 },
 {
  "path": "/product/wallmounted-mobile-phone-holder-with/638878559651",
  "name": "product",
  "id": 613
 },
 {
  "path": "/product/vividstore-plastic-bin-organizer/632457080968",
  "name": "product",
  "id": 614
 },
 {
  "path": "/product/digway-set-top-box-dth/645862541408",
  "name": "product",
  "id": 615
 },
 {
  "path": "/product/color-organizer-cabinet/663463865316",
  "name": "product",
  "id": 616
 },
 {
  "path": "/product/mops-with-bucket-mop-set/643184133841",
  "name": "product",
  "id": 617
 },
 {
  "path": "/product/smartstack-utility-drawer-tower/619274659538",
  "name": "product",
  "id": 618
 },
 {
  "path": "/product/pankhuri-pack-of-24-fancy/627531951573",
  "name": "product",
  "id": 619
 },
 {
  "path": "/product/rainbow-kids-storage-tower/635117604804",
  "name": "product",
  "id": 620
 },
 {
  "path": "/product/pack-of-3-non-woven/646869051733",
  "name": "product",
  "id": 621
 },
 {
  "path": "/product/sh-nasima-closet-organizers-pack/662231382858",
  "name": "product",
  "id": 622
 },
 {
  "path": "/product/indoglam-women-cotton-blend-applique/8070451156991843363",
  "name": "product",
  "id": 623
 },
 {
  "path": "/product/andheriyas-collection-women-cotton-printed/625957043049",
  "name": "product",
  "id": 624
 },
 {
  "path": "/product/oshmyra-women-cotton-printed-straight/671785635542",
  "name": "product",
  "id": 625
 },
 {
  "path": "/product/vroeger-women-cotton-blend-printed/5764608209420763211",
  "name": "product",
  "id": 626
 },
 {
  "path": "/product/zeeshan-textiles-women-cotton-printed/680833998275",
  "name": "product",
  "id": 627
 },
 {
  "path": "/product/ak-fashion-mall-women-cotton/686056479187",
  "name": "product",
  "id": 628
 },
 {
  "path": "/product/brandclick-women-cotton-solid-shirt/7493990466760331903",
  "name": "product",
  "id": 629
 },
 {
  "path": "/product/jivandhara-women-cotton-blend-applique/622239438450",
  "name": "product",
  "id": 630
 },
 {
  "path": "/product/brandclick-women-cotton-solid-shirt/5188147457546637951",
  "name": "product",
  "id": 631
 },
 {
  "path": "/product/leaf-handlooms-women-cotton-printed/653700050523",
  "name": "product",
  "id": 632
 },
 {
  "path": "/product/brandclick-women-cotton-solid-shirt/8070451219063755391",
  "name": "product",
  "id": 633
 },
 {
  "path": "/product/vroeger-women-cotton-printed-straight/5764608144404811751",
  "name": "product",
  "id": 634
 },
 {
  "path": "/product/hotstyle-gray-mens-sports-running/623981372905",
  "name": "product",
  "id": 635
 },
 {
  "path": "/product/campus-amino-navy-mens-sports/5764608203683577235",
  "name": "product",
  "id": 636
 },
 {
  "path": "/product/duckins-black-mens-sports-running/661415068977",
  "name": "product",
  "id": 637
 },
 {
  "path": "/product/campus-drivo-gray-mens-sports/6917529701315085358",
  "name": "product",
  "id": 638
 },
 {
  "path": "/product/jqr-rumba-white-blue-training/636137769213",
  "name": "product",
  "id": 639
 },
 {
  "path": "/product/asian-superstar01-black-mens-sports/6917529679296138180",
  "name": "product",
  "id": 640
 },
 {
  "path": "/product/bersache-running-shoe-gray-mens/5764608209697390918",
  "name": "product",
  "id": 641
 },
 {
  "path": "/product/campus-noril-white-mens-sports/634316774419",
  "name": "product",
  "id": 642
 },
 {
  "path": "/product/asian-future04-blue-running-shoes/624827663442",
  "name": "product",
  "id": 643
 },
 {
  "path": "/product/richerson-whitegreen-mens-sports-running/673810929512",
  "name": "product",
  "id": 644
 },
 {
  "path": "/product/campus-navy-blue-mens-sports/5764608178794094953",
  "name": "product",
  "id": 645
 },
 {
  "path": "/product/asian-superfit-blue-running-shoes/673170361588",
  "name": "product",
  "id": 646
 },
 {
  "path": "/product/kcon-fleece-hooded-mens-sweatshirt/6917529652269125008",
  "name": "product",
  "id": 647
 },
 {
  "path": "/product/azizan-cotton-blend-high-neck/653715393262",
  "name": "product",
  "id": 648
 },
 {
  "path": "/product/imsa-moda-fleece-hooded-mens/8070451198607667377",
  "name": "product",
  "id": 649
 },
 {
  "path": "/product/xpecto-style-fleece-henley-neck/5764608207255997176",
  "name": "product",
  "id": 650
 },
 {
  "path": "/product/christy-world-fleece-polo-collar/8070451172860754015",
  "name": "product",
  "id": 651
 },
 {
  "path": "/product/vcanee-fleece-round-neck-mens/637940495595",
  "name": "product",
  "id": 652
 },
 {
  "path": "/product/christy-world-fleece-high-neck/674144622184",
  "name": "product",
  "id": 653
 },
 {
  "path": "/product/eddicted-fleece-hooded-mens-sweatshirt/8070451212074494910",
  "name": "product",
  "id": 654
 },
 {
  "path": "/product/triptee-cotton-hooded-mens-sweatshirt/621430678771",
  "name": "product",
  "id": 655
 },
 {
  "path": "/product/trendstalk-fleece-round-neck-mens/647814488192",
  "name": "product",
  "id": 656
 },
 {
  "path": "/product/christy-world-fleece-polo-collar/5188147411343636575",
  "name": "product",
  "id": 657
 },
 {
  "path": "/product/preeo-fleece-hooded-mens-sweatshirt/686404213371",
  "name": "product",
  "id": 658
 },
 {
  "path": "/product/anytime-womens-cotton-peplum-top/626889924188",
  "name": "product",
  "id": 659
 },
 {
  "path": "/product/tzelynn-womens-viscose-rayon-regular/672790363692",
  "name": "product",
  "id": 660
 },
 {
  "path": "/product/niloberry-womens-rayon-peplum-top/5188147438200227383",
  "name": "product",
  "id": 661
 },
 {
  "path": "/product/dream-beauty-fashion-white-polyester/7349875249350839002",
  "name": "product",
  "id": 662
 },
 {
  "path": "/product/london-belly-multicolor-polyester-womens/628855231034",
  "name": "product",
  "id": 663
 },
 {
  "path": "/product/clafoutis-womens-polyester-crop-top/8070451211374848854",
  "name": "product",
  "id": 664
 },
 {
  "path": "/product/kapadia-green-rayon-womens-regular/644795021513",
  "name": "product",
  "id": 665
 },
 {
  "path": "/product/istyle-can-maroon-cotton-blend/665618253495",
  "name": "product",
  "id": 666
 },
 {
  "path": "/product/london-belly-white-cotton-blend/653969442078",
  "name": "product",
  "id": 667
 },
 {
  "path": "/product/istyle-can-white-cotton-blend/685971150498",
  "name": "product",
  "id": 668
 },
 {
  "path": "/product/kapadia-blue-rayon-womens-regular/650528018271",
  "name": "product",
  "id": 669
 },
 {
  "path": "/product/anshlakshmi-womens-rayon-aline-top/670028151945",
  "name": "product",
  "id": 670
 },
 {
  "path": "/product/zestylo-white-pearls-necklace-set/674190795431",
  "name": "product",
  "id": 671
 },
 {
  "path": "/product/taransha-white-pearls-necklace-set/655036578284",
  "name": "product",
  "id": 672
 },
 {
  "path": "/product/jokerwal-brothers-multi-color-alloy/658702543648",
  "name": "product",
  "id": 673
 },
 {
  "path": "/product/sr-creation-golden-alloy-necklace/660751100842",
  "name": "product",
  "id": 674
 },
 {
  "path": "/product/zestylo-off-white-glass-necklace/660544320579",
  "name": "product",
  "id": 675
 },
 {
  "path": "/product/jokerwal-brothers-red-alloy-necklace/681139070236",
  "name": "product",
  "id": 676
 },
 {
  "path": "/product/zestylo-green-pearls-necklace-set/672309563600",
  "name": "product",
  "id": 677
 },
 {
  "path": "/product/ochori-golden-brass-necklace-set/670238348826",
  "name": "product",
  "id": 678
 },
 {
  "path": "/product/sukkhi-multi-color-alloy-necklace/675741050527",
  "name": "product",
  "id": 679
 },
 {
  "path": "/product/dunkaston-multicolor-alloy-necklace-pack/666990126709",
  "name": "product",
  "id": 680
 },
 {
  "path": "/product/shankhraj-mall-alloy-golden-long/5764608170126810771",
  "name": "product",
  "id": 681
 },
 {
  "path": "/product/sr-creation-golden-alloy-necklace/637643611229",
  "name": "product",
  "id": 682
 },
 {
  "path": "/product/renee-brown-matte-kajal-10/653597439137",
  "name": "product",
  "id": 683
 },
 {
  "path": "/product/color-sky-multi-glitter-eye/681889284117",
  "name": "product",
  "id": 684
 },
 {
  "path": "/product/vagons-multi-matte-waterproof-liquid/650921576075",
  "name": "product",
  "id": 685
 },
 {
  "path": "/product/vagons-multi-powder-eye-shadow/657930068987",
  "name": "product",
  "id": 686
 },
 {
  "path": "/product/nandiayan-maroon-matte-long-lasting/633061287280",
  "name": "product",
  "id": 687
 },
 {
  "path": "/product/hilary-rhoda-black-matte-kajal/674374614738",
  "name": "product",
  "id": 688
 },
 {
  "path": "/product/pinner-black-natural-eye-liner/642120538595",
  "name": "product",
  "id": 689
 },
 {
  "path": "/product/hilary-rhoda-pink-velvet-lipstick/676207298773",
  "name": "product",
  "id": 690
 },
 {
  "path": "/product/renee-brown-matte-kajal-21/5764608169376366877",
  "name": "product",
  "id": 691
 },
 {
  "path": "/product/d2-lips-multi-matte-long/685407284684",
  "name": "product",
  "id": 692
 },
 {
  "path": "/product/blue-heaven-natural-liquid-for/627767749085",
  "name": "product",
  "id": 693
 },
 {
  "path": "/product/hilary-rhoda-mauve-glossy-lip/6917529655023239370",
  "name": "product",
  "id": 694
 },
 {
  "path": "/product/hms-car-body-cover-silver/665201930615",
  "name": "product",
  "id": 695
 },
 {
  "path": "/product/selifaur-food-tray-for-steering/647325821234",
  "name": "product",
  "id": 696
 },
 {
  "path": "/product/gopalvilla-car-mobile-charger-cra031/659780532248",
  "name": "product",
  "id": 697
 },
 {
  "path": "/product/hometales-sunglasses-holder-for-front/659573539963",
  "name": "product",
  "id": 698
 },
 {
  "path": "/product/carnest-car-body-cover-for/623884209770",
  "name": "product",
  "id": 699
 },
 {
  "path": "/product/vertical9-car-mobile-charger-3in1/651242231455",
  "name": "product",
  "id": 700
 },
 {
  "path": "/product/selifaur-cup-can-holder-for/654069965945",
  "name": "product",
  "id": 701
 },
 {
  "path": "/product/gopalvilla-car-mobile-charger-cra032/625286488137",
  "name": "product",
  "id": 702
 },
 {
  "path": "/product/deodap-car-mobile-holder-single/662988503767",
  "name": "product",
  "id": 703
 },
 {
  "path": "/product/primiyara-dashboard-windshield-sticky-pad/624210272347",
  "name": "product",
  "id": 704
 },
 {
  "path": "/product/khubee-dashboard-windshield-sticky-pad/646194438908",
  "name": "product",
  "id": 705
 },
 {
  "path": "/product/tizum-universal-car-mobile-holder/655141411496",
  "name": "product",
  "id": 706
 },
 {
  "path": "/product/geeo-dashboard-windshield-magnetic-car/658915858582",
  "name": "product",
  "id": 707
 },
 {
  "path": "/product/icases-car-mobile-holder-single/639486081408",
  "name": "product",
  "id": 708
 },
 {
  "path": "/product/bentag-other-surfaces-horizontal-clip/627104004858",
  "name": "product",
  "id": 709
 },
 {
  "path": "/product/icases-car-mobile-holder-single/629946919461",
  "name": "product",
  "id": 710
 },
 {
  "path": "/product/tantra-car-mobile-holder-horizontal/679819898146",
  "name": "product",
  "id": 711
 },
 {
  "path": "/product/hingol-headrest-stand-car-mobile/671946433733",
  "name": "product",
  "id": 712
 },
 {
  "path": "/product/routine-dashboard-windshield-sticky-pad/629539037382",
  "name": "product",
  "id": 713
 },
 {
  "path": "/product/dust-n-shine-dashboard-windshield/630969873400",
  "name": "product",
  "id": 714
 },
 {
  "path": "/product/hundred-multicolor-badminton-racquet-pack/678330489494",
  "name": "product",
  "id": 715
 },
 {
  "path": "/product/vinex-multicolor-badminton-racquet-pack/620684908669",
  "name": "product",
  "id": 716
 },
 {
  "path": "/product/hundred-multicolor-badminton-racquet-pack/648272435161",
  "name": "product",
  "id": 717
 },
 {
  "path": "/product/hundred-multicolor-badminton-racquet-pack/645749796945",
  "name": "product",
  "id": 718
 },
 {
  "path": "/product/hundred-multicolor-badminton-racquet-pack/630081902336",
  "name": "product",
  "id": 719
 },
 {
  "path": "/product/hundred-multicolor-badminton-racquet-pack/681232980165",
  "name": "product",
  "id": 720
 },
 {
  "path": "/product/hundred-multicolor-badminton-racquet-pack/685941639389",
  "name": "product",
  "id": 721
 },
 {
  "path": "/product/hundred-multicolor-badminton-racquet-pack/647038311944",
  "name": "product",
  "id": 722
 },
 {
  "path": "/product/hundred-multicolor-badminton-racquet-pack/650991643428",
  "name": "product",
  "id": 723
 },
 {
  "path": "/product/hundred-multicolor-badminton-racquet-pack/646909170746",
  "name": "product",
  "id": 724
 },
 {
  "path": "/product/hundred-multicolor-badminton-racquet-pack/650816781010",
  "name": "product",
  "id": 725
 },
 {
  "path": "/product/hundred-multicolor-badminton-racquet-pack/671932460545",
  "name": "product",
  "id": 726
 },
 {
  "path": "/product/heavy-duty-cricket-bat-full/684745229238",
  "name": "product",
  "id": 727
 },
 {
  "path": "/product/gjshop-plastic-cricket-bat-standard/683284498479",
  "name": "product",
  "id": 728
 },
 {
  "path": "/product/shopeleven-outdoor-cricket-combo-plastic/654467721190",
  "name": "product",
  "id": 729
 },
 {
  "path": "/product/plastic-bat-heavy-duty-bat/628231186826",
  "name": "product",
  "id": 730
 },
 {
  "path": "/product/shopeleven-plastic-cricket-bat-standard/641067097487",
  "name": "product",
  "id": 731
 },
 {
  "path": "/product/black-bat-blue-grip-blue/686645148859",
  "name": "product",
  "id": 732
 },
 {
  "path": "/product/plastic-bat-heavy-duty-bat/652476437605",
  "name": "product",
  "id": 733
 },
 {
  "path": "/product/prospo-tennis-ball-cricket-bat/781414287",
  "name": "product",
  "id": 734
 },
 {
  "path": "/product/omtex-red-leather-cricket-ball/669961660630",
  "name": "product",
  "id": 735
 },
 {
  "path": "/product/mars-red-grip-genius-grand/682755062967",
  "name": "product",
  "id": 736
 },
 {
  "path": "/product/cricket-bat-made-of-plastic/671757865491",
  "name": "product",
  "id": 737
 },
 {
  "path": "/product/shopeleven-plastic-cricket-bat-lightweight/670870606601",
  "name": "product",
  "id": 738
 },
 {
  "path": "/product/how-to-make-money-in/633123242222",
  "name": "product",
  "id": 739
 },
 {
  "path": "/product/the-palace-of-illusions-10th/653905162342",
  "name": "product",
  "id": 740
 },
 {
  "path": "/product/the-subtle-art-of-not/621215006043",
  "name": "product",
  "id": 741
 },
 {
  "path": "/product/gone-girl-english-paperback-gillian/637963585743",
  "name": "product",
  "id": 742
 },
 {
  "path": "/product/stop-overthinking-by-nick-trenton/682442615764",
  "name": "product",
  "id": 743
 },
 {
  "path": "/product/hum-honge-kamyab/618913998059",
  "name": "product",
  "id": 744
 },
 {
  "path": "/product/jail-diary-of-bhagat-singh/687119692740",
  "name": "product",
  "id": 745
 },
 {
  "path": "/product/best-of-premchand-set-of/625530793306",
  "name": "product",
  "id": 746
 },
 {
  "path": "/product/the-worldss-favourite-and-then/638513868851",
  "name": "product",
  "id": 747
 },
 {
  "path": "/product/rich-dad-poor-dad-25th/624716776612",
  "name": "product",
  "id": 748
 },
 {
  "path": "/product/main-nastik-kyon-hoon-by/630842729765",
  "name": "product",
  "id": 749
 },
 {
  "path": "/product/why-i-am-an-atheist/648545673527",
  "name": "product",
  "id": 750
 },
 {
  "path": "/product/sndart-animal-painting-with-frame/640651833314",
  "name": "product",
  "id": 751
 },
 {
  "path": "/product/hometales-religious-painting-with-frame/658565722119",
  "name": "product",
  "id": 752
 },
 {
  "path": "/product/sndart-set-of-3-islamic/651009093043",
  "name": "product",
  "id": 753
 },
 {
  "path": "/product/jesus-christ-photo-frame-size/625332234310",
  "name": "product",
  "id": 754
 },
 {
  "path": "/product/sndart-animal-painting-with-frame/650924995329",
  "name": "product",
  "id": 755
 },
 {
  "path": "/product/annapurna-mata-golden-photo-frame/649709855678",
  "name": "product",
  "id": 756
 },
 {
  "path": "/product/ayatul-kursi-islamic-calligraphy-wall/644613333831",
  "name": "product",
  "id": 757
 },
 {
  "path": "/product/waterfall-photo-frame-for-wall/663225230678",
  "name": "product",
  "id": 758
 },
 {
  "path": "/product/saf-floral-painting-without-frame/628760966389",
  "name": "product",
  "id": 759
 },
 {
  "path": "/product/annapurna-mata-shiva-mahadev-golden/634296969148",
  "name": "product",
  "id": 760
 },
 {
  "path": "/product/saf-black-gold-islamic-calligraphy/663056395578",
  "name": "product",
  "id": 761
 },
 {
  "path": "/product/indianara-religious-painting-with-frame/647208589276",
  "name": "product",
  "id": 762
 },
 {
  "path": "/product/krink-blue-roller-ball-pen/627188080144",
  "name": "product",
  "id": 763
 },
 {
  "path": "/product/kalra-magic-pack-1-chocolate/670514194518",
  "name": "product",
  "id": 764
 },
 {
  "path": "/product/little-birdie-other-resin-and/677130435449",
  "name": "product",
  "id": 765
 },
 {
  "path": "/product/kopila-pu-leather-20-leaf/680120555768",
  "name": "product",
  "id": 766
 },
 {
  "path": "/product/eclet-blue-ball-pen-pack/620048133209",
  "name": "product",
  "id": 767
 },
 {
  "path": "/product/combo-of-dikawen-821-gold/631295565502",
  "name": "product",
  "id": 768
 },
 {
  "path": "/product/green-laser-light/679830550217",
  "name": "product",
  "id": 769
 },
 {
  "path": "/product/ujji-multicolor-extra-fine-line/642626385717",
  "name": "product",
  "id": 770
 },
 {
  "path": "/product/kalra-magic-cartoon-theme-small/637752548869",
  "name": "product",
  "id": 771
 },
 {
  "path": "/product/reynolds-blue-roller-ball-pen/649451970854",
  "name": "product",
  "id": 772
 },
 {
  "path": "/product/glare-collection-diplomate-acrylic-fountain/682802287100",
  "name": "product",
  "id": 773
 },
 {
  "path": "/product/leather-world-8-slots-unisex/681323585449",
  "name": "product",
  "id": 774
 },
 {
  "path": "/product/tisti-kitchen-cleaner-oil-grease/670228705082",
  "name": "product",
  "id": 775
 },
 {
  "path": "/product/vamu-disinfectant-toilet-cleaner-toilet/685909646282",
  "name": "product",
  "id": 776
 },
 {
  "path": "/product/kramox-10-pcs-toilet-cleaner/687069253083",
  "name": "product",
  "id": 777
 },
 {
  "path": "/product/kramox-all-purpose-cleaner-199/675386781935",
  "name": "product",
  "id": 778
 },
 {
  "path": "/product/caster-50-g-per-pack/623209807283",
  "name": "product",
  "id": 779
 },
 {
  "path": "/product/indopower-all-purpose-cleaner-rose/635915856787",
  "name": "product",
  "id": 780
 },
 {
  "path": "/product/goribull-goribull-bathroom-cleaner-ready/672395928541",
  "name": "product",
  "id": 781
 },
 {
  "path": "/product/cleansar-bathroom-cleaner-ready-to/651269663653",
  "name": "product",
  "id": 782
 },
 {
  "path": "/product/ifb-descaling-powder-all-purpose/632193099369",
  "name": "product",
  "id": 783
 },
 {
  "path": "/product/kramox-toilet-cleaner-tablets-199/628705967038",
  "name": "product",
  "id": 784
 },
 {
  "path": "/product/goribull-goribull-toilet-cleaner-ready/653706797972",
  "name": "product",
  "id": 785
 },
 {
  "path": "/product/lootwagon-floor-cleaning-brush-all/662066917433",
  "name": "product",
  "id": 786
 },
 {
  "path": "/product/resistance-bands-11-pcs-set/685119406823",
  "name": "product",
  "id": 787
 },
 {
  "path": "/product/fitness-scout-push-up-bar/641027239721",
  "name": "product",
  "id": 788
 },
 {
  "path": "/product/plastic-push-up-bar-stand/665290812547",
  "name": "product",
  "id": 789
 },
 {
  "path": "/product/plastic-back-support-3-levels/638135910265",
  "name": "product",
  "id": 790
 },
 {
  "path": "/product/r-shape-adjustable-forearm-exerciser/635450494076",
  "name": "product",
  "id": 791
 },
 {
  "path": "/product/shopeleven-back-pain-relief-product/641117223345",
  "name": "product",
  "id": 792
 },
 {
  "path": "/product/adjustable-hand-grip-strengthener-hand/669397087428",
  "name": "product",
  "id": 793
 },
 {
  "path": "/product/jawline-exerciser-jaw-face-and/646247236222",
  "name": "product",
  "id": 794
 },
 {
  "path": "/product/shopeleven-situp-bar-pack-of/626475546506",
  "name": "product",
  "id": 795
 },
 {
  "path": "/product/foam-skipping-rope-for-workoutexercise/630784645914",
  "name": "product",
  "id": 796
 },
 {
  "path": "/product/oddish-tummy-trimmer-double-spring/651341101176",
  "name": "product",
  "id": 797
 },
 {
  "path": "/product/fitmonkey-hand-grip-pack-of/631575706524",
  "name": "product",
  "id": 798
 },
 {
  "path": "/product/velzo-26-ltrs-fabric-backpack/618794195939",
  "name": "product",
  "id": 799
 },
 {
  "path": "/product/see-craft-35-ltrs-leatherite/657162370622",
  "name": "product",
  "id": 800
 },
 {
  "path": "/product/reprox-30-ltrs-polyester-backpack/663550081596",
  "name": "product",
  "id": 801
 },
 {
  "path": "/product/fipple-45-ltrs-pvc-backpack/657237501754",
  "name": "product",
  "id": 802
 },
 {
  "path": "/product/adaazel-45-ltrs-polyester-backpack/683085873992",
  "name": "product",
  "id": 803
 },
 {
  "path": "/product/see-craft-35-ltrs-leather/684398834363",
  "name": "product",
  "id": 804
 },
 {
  "path": "/product/fipple-35-ltrs-canvas-backpack/622677320970",
  "name": "product",
  "id": 805
 },
 {
  "path": "/product/reprox-40-ltrs-polyester-backpack/683165978112",
  "name": "product",
  "id": 806
 },
 {
  "path": "/product/adaazel-35-ltrs-polyester-backpack/639710386635",
  "name": "product",
  "id": 807
 },
 {
  "path": "/product/stretly-35-ltrs-polyester-backpack/641018281853",
  "name": "product",
  "id": 808
 },
 {
  "path": "/product/fipple-35-ltrs-polyester-backpack/628985064529",
  "name": "product",
  "id": 809
 },
 {
  "path": "/product/adaazel-22-ltrs-polyester-backpack/660708452559",
  "name": "product",
  "id": 810
 },
 {
  "path": "/product/hedu-ultra-calling-smart-watch/674808929267",
  "name": "product",
  "id": 811
 },
 {
  "path": "/product/t800-smart-watch-49mm-with/652869612597",
  "name": "product",
  "id": 812
 },
 {
  "path": "/product/hedu-alomed-ultra-max-smart/652707564958",
  "name": "product",
  "id": 813
 },
 {
  "path": "/product/venkat-zone-amoled-bt-calling/675018515465",
  "name": "product",
  "id": 814
 },
 {
  "path": "/product/hedu-amoled-bt-calling-smart/645501035985",
  "name": "product",
  "id": 815
 },
 {
  "path": "/product/top-selling-bluetooth-calling-touchscreen/667217718294",
  "name": "product",
  "id": 816
 },
 {
  "path": "/product/9-in-1-set-7/657848861309",
  "name": "product",
  "id": 817
 },
 {
  "path": "/product/venkat-zone-ips-bt-calling/8070451166729064983",
  "name": "product",
  "id": 818
 },
 {
  "path": "/product/skyrise-limited-edition-smartwatch-heart/639011737744",
  "name": "product",
  "id": 819
 },
 {
  "path": "/product/hedu-amoled-bt-calling-smart/683573762348",
  "name": "product",
  "id": 820
 },
 {
  "path": "/product/skyrise-ultra-max-golden-edition/634499926526",
  "name": "product",
  "id": 821
 },
 {
  "path": "/product/top-selling-gold-bluetooth-calling/636456900439",
  "name": "product",
  "id": 822
 },
 {
  "path": "/product/uniboss-original-fast-usb-type/678582712915",
  "name": "product",
  "id": 823
 },
 {
  "path": "/product/olive-ops-black-5-a/635159997048",
  "name": "product",
  "id": 824
 },
 {
  "path": "/product/uniboss-original-fast-usb-type/637444476243",
  "name": "product",
  "id": 825
 },
 {
  "path": "/product/avista-usb-54a-wall-charger/650721089424",
  "name": "product",
  "id": 826
 },
 {
  "path": "/product/se13-black-24-a-type/653920279672",
  "name": "product",
  "id": 827
 },
 {
  "path": "/product/120w-3-in-1-usb/622541508051",
  "name": "product",
  "id": 828
 },
 {
  "path": "/product/selifaur-car-perfume-for-dashboard/621392694611",
  "name": "product",
  "id": 829
 },
 {
  "path": "/product/dhairya-creations-car-perfume-for/642495991035",
  "name": "product",
  "id": 830
 },
 {
  "path": "/product/areon-car-perfume-for-usage/677305792986",
  "name": "product",
  "id": 831
 },
 {
  "path": "/product/deodap-car-perfume-for-dashboard/623466215122",
  "name": "product",
  "id": 832
 },
 {
  "path": "/product/dhairya-creations-car-perfume-for/640947100969",
  "name": "product",
  "id": 833
 },
 {
  "path": "/product/areon-car-perfume-for-dashboard/647409760357",
  "name": "product",
  "id": 834
 },
 {
  "path": "/product/areon-car-perfume-for-usage/620088201281",
  "name": "product",
  "id": 835
 },
 {
  "path": "/product/dhairya-creations-car-perfume-for/658695628721",
  "name": "product",
  "id": 836
 },
 {
  "path": "/product/mikanix-car-perfume-for-dashboard/622807129441",
  "name": "product",
  "id": 837
 },
 {
  "path": "/product/selifaur-car-perfume-for-dashboard/652740889886",
  "name": "product",
  "id": 838
 },
 {
  "path": "/product/vamesco-premium-fragrances-car-perfume/681018547080",
  "name": "product",
  "id": 839
 },
 {
  "path": "/product/dhairya-creations-car-perfume-for/633694989170",
  "name": "product",
  "id": 840
 },
 {
  "path": "/product/diary-of-a-wimpy-kid/671666984045",
  "name": "product",
  "id": 841
 },
 {
  "path": "/product/super-word-search-part-10/660450101744",
  "name": "product",
  "id": 842
 },
 {
  "path": "/product/story-books-set-of-10/669313159471",
  "name": "product",
  "id": 843
 },
 {
  "path": "/product/all-in-one-writing-practice/651738840223",
  "name": "product",
  "id": 844
 },
 {
  "path": "/product/all-in-one-for-prenursery/682205598710",
  "name": "product",
  "id": 845
 },
 {
  "path": "/product/mandala-colouring-books-for-adults/639760625202",
  "name": "product",
  "id": 846
 },
 {
  "path": "/product/bookford-365-super-coloring-book/627843609633",
  "name": "product",
  "id": 847
 },
 {
  "path": "/product/junior-genius-amazing-animals-a/669685392461",
  "name": "product",
  "id": 848
 },
 {
  "path": "/product/set-of-8-colouring-and/679104892893",
  "name": "product",
  "id": 849
 },
 {
  "path": "/product/rd-sharma-class-10-maths/644423136360",
  "name": "product",
  "id": 850
 },
 {
  "path": "/product/cant-hurt-me-hardcover-david/619061453429",
  "name": "product",
  "id": 851
 },
 {
  "path": "/product/set-of-8-colouring-activity/634585245153",
  "name": "product",
  "id": 852
 },
 {
  "path": "/product/chakshu-up-cnet-complete-study/621651257273",
  "name": "product",
  "id": 853
 },
 {
  "path": "/product/ssc-reasoning-7200-mcqs-book/653623953835",
  "name": "product",
  "id": 854
 },
 {
  "path": "/product/introduction-to-the-constitution-of/684681673719",
  "name": "product",
  "id": 855
 },
 {
  "path": "/product/ssc-english-7600-tcs-mcq/663733661921",
  "name": "product",
  "id": 856
 },
 {
  "path": "/product/ssc-maths-6800-tcs-mcq/622786395861",
  "name": "product",
  "id": 857
 },
 {
  "path": "/product/chakshu-bihar-vidhansabha-sachivalaya-suraksha/638083130457",
  "name": "product",
  "id": 858
 },
 {
  "path": "/product/english-for-general-competitions-revised/676790134900",
  "name": "product",
  "id": 859
 },
 {
  "path": "/product/ncertbased-indian-polity-for-upsc/684367259067",
  "name": "product",
  "id": 860
 },
 {
  "path": "/product/railway-group-d-book-for/637584371646",
  "name": "product",
  "id": 861
 },
 {
  "path": "/product/jawhar-navodaya-vidyalaya-classix-entrance/651111091645",
  "name": "product",
  "id": 862
 },
 {
  "path": "/product/bharat-ka-prachin-itihas-ramsharan/685424066502",
  "name": "product",
  "id": 863
 },
 {
  "path": "/product/ssc-chsl-2025-36-sets/638732710279",
  "name": "product",
  "id": 864
 },
 {
  "path": "/product/ease-to-learn-keam-online/663942742483",
  "name": "product",
  "id": 865
 },
 {
  "path": "/product/ease-to-learn-nabard-development/647001553105",
  "name": "product",
  "id": 866
 },
 {
  "path": "/product/ease-to-learn-du-llb/618975415215",
  "name": "product",
  "id": 867
 },
 {
  "path": "/product/ease-to-learn-wbjee-online/641904334527",
  "name": "product",
  "id": 868
 },
 {
  "path": "/product/ease-to-learn-ibps-clerk/648083257274",
  "name": "product",
  "id": 869
 },
 {
  "path": "/product/ease-to-learn-clat-online/666678858988",
  "name": "product",
  "id": 870
 },
 {
  "path": "/product/ease-to-learn-agniveer-ssr/638475455661",
  "name": "product",
  "id": 871
 },
 {
  "path": "/product/ease-to-learn-ssc-mts/655423559318",
  "name": "product",
  "id": 872
 },
 {
  "path": "/product/ease-to-learn-fci-assistant/622064547234",
  "name": "product",
  "id": 873
 },
 {
  "path": "/product/ease-to-learn-agniveer-mr/632189309652",
  "name": "product",
  "id": 874
 },
 {
  "path": "/product/ease-to-learn-cuet-ug/637942554199",
  "name": "product",
  "id": 875
 },
 {
  "path": "/product/ease-to-learn-sbi-po/655116955891",
  "name": "product",
  "id": 876
 },
 {
  "path": "/product/webric-white-cotton-blend-mens/7493990439819345804",
  "name": "product",
  "id": 877
 },
 {
  "path": "/product/krijet-poly-rayon-printed-regular/671063019246",
  "name": "product",
  "id": 878
 },
 {
  "path": "/product/color-bucket-white-cotton-blend/5476377792705354173",
  "name": "product",
  "id": 879
 },
 {
  "path": "/product/aapska-black-cotton-blend-mens/678074900697",
  "name": "product",
  "id": 880
 },
 {
  "path": "/product/indian-poshakh-teal-viscose-mens/633527296423",
  "name": "product",
  "id": 881
 },
 {
  "path": "/product/varidashi-multicolor-1-cotton-blend/632698145309",
  "name": "product",
  "id": 882
 },
 {
  "path": "/product/adwyn-peter-cotton-plain-regular/6917529703036478633",
  "name": "product",
  "id": 883
 },
 {
  "path": "/product/gazal-fashions-peach-cotton-mens/5764608202620189875",
  "name": "product",
  "id": 884
 },
 {
  "path": "/product/vashuqi-grey-blended-mens-regular/7782220804821149609",
  "name": "product",
  "id": 885
 },
 {
  "path": "/product/varidashi-multicolor-1-cotton-mens/6052838547308246892",
  "name": "product",
  "id": 886
 },
 {
  "path": "/product/deshbandhu-khadi-white-khadi-kurta/644063092251",
  "name": "product",
  "id": 887
 },
 {
  "path": "/product/kakido-maroon-cotton-blend-mens/640754743221",
  "name": "product",
  "id": 888
 },
 {
  "path": "/product/elligator-white-oval-sunglasses-pack/667561712516",
  "name": "product",
  "id": 889
 },
 {
  "path": "/product/upsellspark-gold-oval-sunglasses-pack/659169717437",
  "name": "product",
  "id": 890
 },
 {
  "path": "/product/amazea-white-square-sunglasses-pack/633609399922",
  "name": "product",
  "id": 891
 },
 {
  "path": "/product/uzak-black-pilot-sunglasses-pack/620394952805",
  "name": "product",
  "id": 892
 },
 {
  "path": "/product/elligator-black-rectangular-sunglasses-pack/633379326604",
  "name": "product",
  "id": 893
 },
 {
  "path": "/product/uzak-black-pilot-sunglasses-pack/618809368966",
  "name": "product",
  "id": 894
 },
 {
  "path": "/product/elligator-black-rectangular-sunglasses-pack/681569558127",
  "name": "product",
  "id": 895
 },
 {
  "path": "/product/mishae-black-wrap-around-sunglasses/674795963487",
  "name": "product",
  "id": 896
 },
 {
  "path": "/product/elligator-black-rectangular-sunglasses-pack/623191127644",
  "name": "product",
  "id": 897
 },
 {
  "path": "/product/piraso-black-oversized-sunglasses-pack/664741537845",
  "name": "product",
  "id": 898
 },
 {
  "path": "/product/elligator-black-rectangular-sunglasses-pack/656615252932",
  "name": "product",
  "id": 899
 },
 {
  "path": "/product/uzak-black-wrap-around-sunglasses/684005705091",
  "name": "product",
  "id": 900
 },
 {
  "path": "/product/pennen-white-mens-lifestyle-shoes/643775422518",
  "name": "product",
  "id": 901
 },
 {
  "path": "/product/campus-cipher-black-mens-lifestyle/5764608141651618856",
  "name": "product",
  "id": 902
 },
 {
  "path": "/product/asian-lifestyle-navy-casual-shoes/5764608179271097473",
  "name": "product",
  "id": 903
 },
 {
  "path": "/product/ajanta-grey-mens-slipon-shoes/6917529696812790149",
  "name": "product",
  "id": 904
 },
 {
  "path": "/product/campus-black-mens-slipon-shoes/647687179386",
  "name": "product",
  "id": 905
 },
 {
  "path": "/product/asian-superwalk08n-blue-mens-slipon/5764608206638189460",
  "name": "product",
  "id": 906
 },
 {
  "path": "/product/bersache-navy-mens-trekking-shoes/8070451189278359353",
  "name": "product",
  "id": 907
 },
 {
  "path": "/product/bolinzer-grey-mens-lifestyle-shoes/679576634756",
  "name": "product",
  "id": 908
 },
 {
  "path": "/products/men-apparel-trousers",
  "name": "category",
  "term": "Trousers & Chinos"
 },
 {
  "path": "/product/micotti-slim-flat-mens-trouser/656308993403",
  "name": "product",
  "id": 909
 },
 {
  "path": "/product/ftx-loose-mens-formal-trouser/5188147457789013889",
  "name": "product",
  "id": 910
 },
 {
  "path": "/product/civira-style-regular-mens-formal/638372026280",
  "name": "product",
  "id": 911
 },
 {
  "path": "/product/ftx-loose-pleated-mens-formal/5188147406077157032",
  "name": "product",
  "id": 912
 },
 {
  "path": "/product/zaara-fashion-regular-mens-formal/668534515881",
  "name": "product",
  "id": 913
 },
 {
  "path": "/product/civira-style-slim-mens-formal/632033647339",
  "name": "product",
  "id": 914
 },
 {
  "path": "/products/men-apparel-outerwear-jackets",
  "name": "category",
  "term": "Jacket for Men"
 },
 {
  "path": "/product/cat-bunny-polyester-mens-quilted/8070451197169135435",
  "name": "product",
  "id": 915
 },
 {
  "path": "/product/christy-world-polyester-mens-casual/5188147416818464222",
  "name": "product",
  "id": 916
 },
 {
  "path": "/product/azf-nylon-mens-windcheater-jacket/618770867849",
  "name": "product",
  "id": 917
 },
 {
  "path": "/product/yellow-tree-polyester-mens-casual/671241254259",
  "name": "product",
  "id": 918
 },
 {
  "path": "/product/christy-world-nylon-mens-casual/8646911930633632900",
  "name": "product",
  "id": 919
 },
 {
  "path": "/product/hemlock-polyester-mens-puffer-jacket/6341068961053581195",
  "name": "product",
  "id": 920
 },
 {
  "path": "/products/men-apparel-sweaters",
  "name": "category",
  "term": "Sweater for Men"
 },
 {
  "path": "/product/kilvested-woollen-blend-vneck-mens/6917529706807563803",
  "name": "product",
  "id": 921
 },
 {
  "path": "/product/azizan-cotton-blend-high-neck/675877593840",
  "name": "product",
  "id": 922
 },
 {
  "path": "/product/kilvested-woollen-blend-vneck-mens/5188147449897293339",
  "name": "product",
  "id": 923
 },
 {
  "path": "/product/hell-bound-woollen-blend-vneck/6917529671531550917",
  "name": "product",
  "id": 924
 },
 {
  "path": "/product/olene-woollen-blend-high-neck/6917529693400213795",
  "name": "product",
  "id": 925
 },
 {
  "path": "/product/hell-bound-woollen-blend-vneck/5764608166924703941",
  "name": "product",
  "id": 926
 },
 {
  "path": "/products/men-apparel-tracksuits",
  "name": "category",
  "term": "Tracksuit for Men"
 },
 {
  "path": "/product/forbro-black-cotton-blend-regular/663527128880",
  "name": "product",
  "id": 927
 },
 {
  "path": "/product/vcanee-black-cotton-blend-regular/653488760730",
  "name": "product",
  "id": 928
 },
 {
  "path": "/product/yuvraah-white-cotton-blend-regular/5764608161934014306",
  "name": "product",
  "id": 929
 },
 {
  "path": "/product/vcanee-black-cotton-blend-regular/659170283865",
  "name": "product",
  "id": 930
 },
 {
  "path": "/product/nb-nicky-boy-multicolor-6/7205760043307498454",
  "name": "product",
  "id": 931
 },
 {
  "path": "/product/yuuki-mens-nsl-stripe-ts/629809993358",
  "name": "product",
  "id": 932
 },
 {
  "path": "/products/mens-footwear-loafers",
  "name": "category",
  "term": "Loafers for Men"
 },
 {
  "path": "/product/zxyzo-black-loafers/658106420480",
  "name": "product",
  "id": 933
 },
 {
  "path": "/product/prolific-black-loafers/668339596195",
  "name": "product",
  "id": 934
 },
 {
  "path": "/product/sir-corbett-tan-mens-horsebit/683043754792",
  "name": "product",
  "id": 935
 },
 {
  "path": "/product/ryko-grey-mens-outdoor-shoes/684411713175",
  "name": "product",
  "id": 936
 },
 {
  "path": "/product/john-karsun-blue-mens-slip/639636145942",
  "name": "product",
  "id": 937
 },
 {
  "path": "/product/hotspot-beige-mens-slip-on/674083394941",
  "name": "product",
  "id": 938
 },
 {
  "path": "/products/mens-footwear-slippers-floaters",
  "name": "category",
  "term": "Slippers for Men"
 },
 {
  "path": "/product/lyvi-lwsod-multi-color-mens/657240215929",
  "name": "product",
  "id": 939
 },
 {
  "path": "/product/campus-navy-mens-daily-slipper/5764608148588195915",
  "name": "product",
  "id": 940
 },
 {
  "path": "/product/calibrel-zxt333-brown-mens-slide/636252295442",
  "name": "product",
  "id": 941
 },
 {
  "path": "/product/campus-light-grey-mens-slide/8070451164066736401",
  "name": "product",
  "id": 942
 },
 {
  "path": "/product/asian-safari14cmousbeig-brown-mens-thong/6917529706559363334",
  "name": "product",
  "id": 943
 },
 {
  "path": "/product/lyvi-multi-color-thong-flip/627458686857",
  "name": "product",
  "id": 944
 },
 {
  "path": "/products/mens-footwear-sandals",
  "name": "category",
  "term": "Sandals for Men"
 },
 {
  "path": "/product/campus-black-mens-sandals/6917529680089791652",
  "name": "product",
  "id": 945
 },
 {
  "path": "/product/clymb-blue-mens-floater-sandals/641129191733",
  "name": "product",
  "id": 946
 },
 {
  "path": "/product/campus-navy-synthetic-floater-sandals/8070451167968356392",
  "name": "product",
  "id": 947
 },
 {
  "path": "/product/ajanta-brown-mens-floater-sandals/671509532366",
  "name": "product",
  "id": 948
 },
 {
  "path": "/product/fashion-victim-leather-sandals-beige/638758546885",
  "name": "product",
  "id": 949
 },
 {
  "path": "/product/karrashoe-brown-mens/657798187601",
  "name": "product",
  "id": 950
 },
 {
  "path": "/products/mens-footwear-formal-shoes",
  "name": "category",
  "term": "Formal Shoes for Men"
 },
 {
  "path": "/product/tr-brown-mens-derby-formal/662624401433",
  "name": "product",
  "id": 951
 },
 {
  "path": "/product/lofgreen-black-mens-derby-formal/644622635423",
  "name": "product",
  "id": 952
 },
 {
  "path": "/product/tr-black-mens-derby-formal/620249930289",
  "name": "product",
  "id": 953
 },
 {
  "path": "/product/rising-wolf-green-mens-slip/6917529652062196351",
  "name": "product",
  "id": 954
 },
 {
  "path": "/product/bata-black-mens-derby-formal/650380084545",
  "name": "product",
  "id": 955
 },
 {
  "path": "/product/bee-u-nik-black-mens/663821850414",
  "name": "product",
  "id": 956
 },
 {
  "path": "/products/lifestyle-wallets",
  "name": "category",
  "term": "Wallets"
 },
 {
  "path": "/product/sun-fashion-and-lifestyle-women/675861068081",
  "name": "product",
  "id": 957
 },
 {
  "path": "/product/viya-lifestyle-women-silk-blend/639022560193",
  "name": "product",
  "id": 958
 },
 {
  "path": "/product/sun-fashion-and-lifestyle-women/668060602908",
  "name": "product",
  "id": 959
 },
 {
  "path": "/product/viya-lifestyle-women-silk-blend/625219056052",
  "name": "product",
  "id": 960
 },
 {
  "path": "/product/viya-lifestyle-women-viscose-embroidered/668567445088",
  "name": "product",
  "id": 961
 },
 {
  "path": "/product/sun-fashion-and-lifestyle-women/8070451204303613187",
  "name": "product",
  "id": 962
 },
 {
  "path": "/products/lifestyle-belts",
  "name": "category",
  "term": "Belts"
 },
 {
  "path": "/product/mandev-black-nylon-mens-belts/639059077605",
  "name": "product",
  "id": 963
 },
 {
  "path": "/product/loopa-black-leather-mens-formal/634014569693",
  "name": "product",
  "id": 964
 },
 {
  "path": "/product/lyvi-black-faux-leather-mens/684251613174",
  "name": "product",
  "id": 965
 },
 {
  "path": "/product/kgf-black-leather-mens-casual/652467818117",
  "name": "product",
  "id": 966
 },
 {
  "path": "/product/lyvi-black-100-leather-mens/658297982508",
  "name": "product",
  "id": 967
 },
 {
  "path": "/product/zacharias-brown-canvas-mens-casual/645346615693",
  "name": "product",
  "id": 968
 },
 {
  "path": "/products/lifestyle-laptop-bags",
  "name": "category",
  "term": "Laptop Bags"
 },
 {
  "path": "/product/leather-world-laptop-messenger-bag/652765851020",
  "name": "product",
  "id": 969
 },
 {
  "path": "/product/lorem-grey-faux-leather-folio/633563389543",
  "name": "product",
  "id": 970
 },
 {
  "path": "/product/fipple-35-ltrs-bronze-laptop/646855815230",
  "name": "product",
  "id": 971
 },
 {
  "path": "/product/leather-world-up-to-17/683474123090",
  "name": "product",
  "id": 972
 },
 {
  "path": "/product/raylan-brown-leather-office-bag/660599537065",
  "name": "product",
  "id": 973
 },
 {
  "path": "/product/omron-bags-25-ltrs-black/622878547959",
  "name": "product",
  "id": 974
 },
 {
  "path": "/products/womens-footwear-heeled-slipon-pump",
  "name": "category",
  "term": "Heels for Women"
 },
 {
  "path": "/product/gg360-black-womens-sandal-heels/684189397725",
  "name": "product",
  "id": 975
 },
 {
  "path": "/product/stylestry-black-womens-sandal-heels/6917529659369363922",
  "name": "product",
  "id": 976
 },
 {
  "path": "/product/shoetopia-gold-womens-mules-heels/6917529703569663671",
  "name": "product",
  "id": 977
 },
 {
  "path": "/product/gg360-maroon-womens-sandal-heels/658111634837",
  "name": "product",
  "id": 978
 },
 {
  "path": "/products/curtains",
  "name": "category",
  "term": "Curtains"
 },
 {
  "path": "/product/tanishka-pink-plain-polyester-door/623683232580",
  "name": "product",
  "id": 979
 },
 {
  "path": "/product/sai-arpan-solid-transparent-eyelet/659272479079",
  "name": "product",
  "id": 980
 },
 {
  "path": "/product/phyto-home-set-of-2/622629661497",
  "name": "product",
  "id": 981
 },
 {
  "path": "/product/sai-arpan-abstract-blackout-eyelet/631277046054",
  "name": "product",
  "id": 982
 },
 {
  "path": "/product/tramb-abstract-room-darkening-eyelet/648474087058",
  "name": "product",
  "id": 983
 },
 {
  "path": "/product/phyto-home-set-of-2/664825385769",
  "name": "product",
  "id": 984
 },
 {
  "path": "/products/appliances-gas-stoves-hobs",
  "name": "category",
  "term": "Gas Stove"
 },
 {
  "path": "/product/multifunctional-kitchen-appliance-cleaner-spray/646906754082",
  "name": "product",
  "id": 985
 },
 {
  "path": "/product/kitchen-cleaner-spray-oil-grease/639705884086",
  "name": "product",
  "id": 986
 },
 {
  "path": "/product/multifunctional-kitchen-appliance-cleaner-spray/622196805916",
  "name": "product",
  "id": 987
 },
 {
  "path": "/product/multipurpose-cleaning-powder-for-kitchen/629746488987",
  "name": "product",
  "id": 988
 },
 {
  "path": "/product/multifunctional-kitchen-appliance-cleaner-spray/633168726307",
  "name": "product",
  "id": 989
 },
 {
  "path": "/product/pack-1-kitchen-cleaner-spray/644871030568",
  "name": "product",
  "id": 990
 },
 {
  "path": "/products/appliances-mixer-grinders",
  "name": "category",
  "term": "Mixer Grinder"
 },
 {
  "path": "/product/namo-bharat-ent-nbe555-350w/641602024803",
  "name": "product",
  "id": 991
 },
 {
  "path": "/product/padmavathi-enterprises-mixer-grinder-250/673030466582",
  "name": "product",
  "id": 992
 },
 {
  "path": "/product/ziva-sales-meat-grinder-100w/645748474927",
  "name": "product",
  "id": 993
 },
 {
  "path": "/product/deodap-electric-grinder-150w-1/641010495376",
  "name": "product",
  "id": 994
 },
 {
  "path": "/product/namo-bharat-ent-nbedsg001-300w/673192721669",
  "name": "product",
  "id": 995
 },
 {
  "path": "/product/govardhan-sales-no-200w-1/634483853190",
  "name": "product",
  "id": 996
 },
 {
  "path": "/products/hair-straightners",
  "name": "category",
  "term": "Hair Straightner"
 },
 {
  "path": "/product/lenon-mini-multicolor-hair-straightener/685820957349",
  "name": "product",
  "id": 997
 },
 {
  "path": "/product/purple-dust-mini-hair-straighten/644909531657",
  "name": "product",
  "id": 998
 },
 {
  "path": "/product/lenon-enzo-hair-serum-multicolor/631778750874",
  "name": "product",
  "id": 999
 },
 {
  "path": "/product/denzcart-km329-black-hair-straightener/627964283721",
  "name": "product",
  "id": 1000
 },
 {
  "path": "/product/multi-deal-mini-straightener-multicolor/647854346427",
  "name": "product",
  "id": 1001
 },
 {
  "path": "/product/bentag-2-in-1-pn2009/655314605778",
  "name": "product",
  "id": 1002
 },
 {
  "path": "/products/wall-stickers",
  "name": "category",
  "term": "Wall Stickers"
 },
 {
  "path": "/product/creanya-70-cm-half-colourful/624606463710",
  "name": "product",
  "id": 1003
 },
 {
  "path": "/product/sai-designs-1-cm-birds/640626124837",
  "name": "product",
  "id": 1004
 },
 {
  "path": "/product/decorative-deer-head-wall-hook/678201738427",
  "name": "product",
  "id": 1005
 },
 {
  "path": "/product/meditating-buddha-on-lotus-flower/634778849311",
  "name": "product",
  "id": 1006
 },
 {
  "path": "/product/laxmi-charan-paduka-decorative-stickers/662881100803",
  "name": "product",
  "id": 1007
 },
 {
  "path": "/product/archi-graphics-studio-160-cm/619407812688",
  "name": "product",
  "id": 1008
 },
 {
  "path": "/products/appliances-water-purifiers",
  "name": "category",
  "term": "Water Purifier"
 },
 {
  "path": "/product/ro-service-single-plastic-aqua/640182630926",
  "name": "product",
  "id": 1009
 },
 {
  "path": "/product/kalra-magic-single-pvc-purple/634862724210",
  "name": "product",
  "id": 1010
 },
 {
  "path": "/product/homestoreyep-single-pvc-brown-water/679774577896",
  "name": "product",
  "id": 1011
 },
 {
  "path": "/product/kalra-magic-single-pvc-multi/657223208647",
  "name": "product",
  "id": 1012
 },
 {
  "path": "/product/eretailer-single-pvc-red-water/684018891521",
  "name": "product",
  "id": 1013
 },
 {
  "path": "/product/eretailer-single-pvc-multi-water/641722501839",
  "name": "product",
  "id": 1014
 },
 {
  "path": "/products/jewelry",
  "name": "category",
  "term": "Jewellery"
 },
 {
  "path": "/product/isubucci-silver-bracelet-pack-of/683824438819",
  "name": "product",
  "id": 1015
 },
 {
  "path": "/product/samridhi-dc-earcuff-earrings-silver/647350404443",
  "name": "product",
  "id": 1016
 },
 {
  "path": "/product/spiry-multicolor-bracelet-pack-of/633644482147",
  "name": "product",
  "id": 1017
 },
 {
  "path": "/products/handbags-clutches",
  "name": "category",
  "term": "Handbags & Clutches"
 },
 {
  "path": "/product/khatushyam-collection-shoulder-bag-pu/684705327483",
  "name": "product",
  "id": 1018
 },
 {
  "path": "/product/the-monaina-ceapt-shoulder-bag/6341068961907086785",
  "name": "product",
  "id": 1019
 },
 {
  "path": "/product/khatushyam-collection-shoulder-bag-pu/680694888661",
  "name": "product",
  "id": 1020
 },
 {
  "path": "/product/baxparrow-shoulder-bag-fabric-set/660777303472",
  "name": "product",
  "id": 1021
 },
 {
  "path": "/product/khatushyam-collection-handheld-bag-pu/662514132141",
  "name": "product",
  "id": 1022
 },
 {
  "path": "/product/reprox-hobo-bag-pu-set/5188147389616696641",
  "name": "product",
  "id": 1023
 },
 {
  "path": "/products/kids-toys-diapers",
  "name": "category",
  "term": "Diapers & Potty Training"
 },
 {
  "path": "/product/kiddysoft-s-diaper-pants-pack/646821777515",
  "name": "product",
  "id": 1024
 },
 {
  "path": "/product/jenny-garment-reusable-cloth-nappy/652827919094",
  "name": "product",
  "id": 1025
 },
 {
  "path": "/product/arokleen-scented-wet-wipes-for/649394174090",
  "name": "product",
  "id": 1026
 },
 {
  "path": "/product/anmolg-xxxl-cloth-diapers-pack/681892195434",
  "name": "product",
  "id": 1027
 },
 {
  "path": "/product/kalra-magic-adjustable-waterproof-nappy/645846164425",
  "name": "product",
  "id": 1028
 },
 {
  "path": "/product/kidogem-scented-wet-wipes-for/630588752811",
  "name": "product",
  "id": 1029
 },
 {
  "path": "/products/electronics-earphones",
  "name": "category",
  "term": "Earphone"
 },
 {
  "path": "/product/xybel-wrdephwhite1nos-35-mm-wired/645276723804",
  "name": "product",
  "id": 1030
 },
 {
  "path": "/product/philips-tae1126-35-mm-wired/648522007125",
  "name": "product",
  "id": 1031
 },
 {
  "path": "/product/bhavi-for-redmimivivoopposamsung-bluetooth-neckband/621201976622",
  "name": "product",
  "id": 1032
 },
 {
  "path": "/product/rpm-euro-games-ge-10/659351804809",
  "name": "product",
  "id": 1033
 },
 {
  "path": "/product/u7-in-ear-wired-earphones/678071579483",
  "name": "product",
  "id": 1034
 },
 {
  "path": "/product/xybel-wrdephwhite1nos-35-mm-wired/676530607501",
  "name": "product",
  "id": 1035
 },
 {
  "path": "/products/alarm-clocks",
  "name": "category",
  "term": "Alarm Clock"
 },
 {
  "path": "/product/scodella-analog-alarm-clock-pack/629685377887",
  "name": "product",
  "id": 1036
 },
 {
  "path": "/product/sg-digital-alarm-clock-pack/674807807777",
  "name": "product",
  "id": 1037
 },
 {
  "path": "/product/geeo-analog-new-alarm-clock/633044622309",
  "name": "product",
  "id": 1038
 },
 {
  "path": "/product/degosh-digital-1019-alarm-clock/638243744617",
  "name": "product",
  "id": 1039
 },
 {
  "path": "/product/sakimo-digital-alarm-clock-pack/625845767503",
  "name": "product",
  "id": 1040
 },
 {
  "path": "/product/charkee-digital-alarm-clock-pack/676508564696",
  "name": "product",
  "id": 1041
 },
 {
  "path": "/products/women-apparel-sweatshirts",
  "name": "category",
  "term": "Sweatshirt for Women"
 },
 {
  "path": "/product/twentytwo-creation-women-fleece-vneck/6917529697250886372",
  "name": "product",
  "id": 1042
 },
 {
  "path": "/product/harpita-fleece-womens-hooded-sweatshirt/680893127814",
  "name": "product",
  "id": 1043
 },
 {
  "path": "/product/brief-chickade-women-fleece-hooded/680639093546",
  "name": "product",
  "id": 1044
 },
 {
  "path": "/product/nuno-women-fleece-hooded-sweatshirt/7493990424076726050",
  "name": "product",
  "id": 1045
 },
 {
  "path": "/product/brief-chickade-women-fleece-hooded/667170575122",
  "name": "product",
  "id": 1046
 },
 {
  "path": "/product/kanhuzzz-women-fleece-hooded-sweatshirt/7493990422851824097",
  "name": "product",
  "id": 1047
 },
 {
  "path": "/products/women-apparel-trousers-jeans",
  "name": "category",
  "term": "Jeans for Women"
 },
 {
  "path": "/product/kashian-womens-boyfriend-fit-highrise/8070451217131022673",
  "name": "product",
  "id": 1048
 },
 {
  "path": "/product/sacchiyay-womens-straight-fit-highrise/5764608198655714463",
  "name": "product",
  "id": 1049
 },
 {
  "path": "/product/kashian-womens-boyfriend-fit-highrise/5764608190922635777",
  "name": "product",
  "id": 1050
 },
 {
  "path": "/product/yangerboys-womens-baggy-highrise-jeans/633879192981",
  "name": "product",
  "id": 1051
 },
 {
  "path": "/product/kashian-blue-denim-relaxed-fit/663487771582",
  "name": "product",
  "id": 1052
 },
 {
  "path": "/product/sacchiyay-womens-straight-fit-highrise/6917529655688692084",
  "name": "product",
  "id": 1053
 },
 {
  "path": "/products/women-apparel-tees",
  "name": "category",
  "term": "T Shirt for Women"
 },
 {
  "path": "/product/aoosh-women-cotton-blend-printed/6341068939305539444",
  "name": "product",
  "id": 1054
 },
 {
  "path": "/product/infirax-women-cotton-regular-fit/620506766589",
  "name": "product",
  "id": 1055
 },
 {
  "path": "/product/hellcat-women-cotton-blend-printed/6917529673337735796",
  "name": "product",
  "id": 1056
 },
 {
  "path": "/product/senotex-women-cotton-solid-oversized/639526823096",
  "name": "product",
  "id": 1057
 },
 {
  "path": "/product/appulse-cotton-black-tshirts/676103475707",
  "name": "product",
  "id": 1058
 },
 {
  "path": "/product/ekadravin-pack-of-1-cotton/628723273630",
  "name": "product",
  "id": 1059
 },
 {
  "path": "/products/women-apparel-shirts-blouses",
  "name": "category",
  "term": "Shirts for Women"
 },
 {
  "path": "/product/qioa-women-striped-poly-cotton/641190105757",
  "name": "product",
  "id": 1060
 },
 {
  "path": "/product/maykr-women-solid-rayon-shirt/659910420693",
  "name": "product",
  "id": 1061
 },
 {
  "path": "/product/qioa-women-striped-cotton-shirt/6917529711976647275",
  "name": "product",
  "id": 1062
 },
 {
  "path": "/product/canblar-women-striped-cotton-shirt/5188147453469746245",
  "name": "product",
  "id": 1063
 },
 {
  "path": "/product/god-bless-red-cotton-shirt/653436919612",
  "name": "product",
  "id": 1064
 },
 {
  "path": "/product/quaclo-black-rayon-womens-shirt/669787760033",
  "name": "product",
  "id": 1065
 }
]
const router=createBrowserRouter(routes)
const listingPaths=router.listings
function listingURL(term){return router.byTerm.get(term)||'/search?keyword='+encodeURIComponent(term)}
function visit(path){
 if(location.pathname+location.search!==path){history.replaceState({...history.state,y:scrollY},'',location.href);history.pushState({origin:last},'',path)}
 route()
}
function go(term){visit(listingURL(term.trim()))}
function productLink(i){visit(router.byProduct.get(Number(i)))}
function route(){
 const path=location.pathname,product=data[router.resolve(path)?.id],listing=listingPaths.has(path)||path==='/search'
 const previous=last
 hideMenu();el('modal').close();el('userbox').hidden=el('suggest').hidden=el('pop').hidden=true
 el('homepart').hidden=!!product||listing
 el('listing').hidden=!listing
 el('full').hidden=!product
 document.body.classList.toggle('innerpage',!!product||listing)
 if(product){
  last=history.state?.origin||previous||product.categoryPath
  document.title=product.name+' · Snapdeal demo'
  openProduct(product.id,true)
 }else if(listing){
  const term=listingPaths.get(path)??(new URLSearchParams(location.search).get('keyword')||'')
  document.title=(term||'All products')+' · Snapdeal demo'
  el('q').value=term
  el('heading').textContent=el('crumb').textContent=term||'All products'
  if(scope!==term||!el('filters').children.length){scope=term;filters(term);el('sort').selectedIndex=0;el('within').value='';reset()}
  else render()
  last=path+location.search
 }else{
  document.title='Snapdeal · Independent shopping demo'
  last='';el('q').value=''
 }
 sync();scrollTo(0,0)
}
history.scrollRestoration='manual'
window.onpopstate=()=>{route();scrollTo(0,history.state?.y||0)}
el('return').onclick=()=>visit(last||data[selected].categoryPath)
el('go').onclick=side.onchange=el('sort').onchange=el('within').oninput=render
function legacy(){
 const hash=location.hash
 if(hash==='#home')return '/'
 if(hash.startsWith('#browse/'))return listingURL(decodeURIComponent(hash.slice(8)))
 if(hash.startsWith('#product/'))return data[Number(hash.slice(9))]?.route||'/'
}
if(legacy())history.replaceState({},'',legacy())
document.addEventListener('click',e=>{
 const anchor=e.target.closest('a[href]')
 if(!anchor||e.ctrlKey||e.metaKey||anchor.download||anchor.hasAttribute('download')||anchor.origin!==location.origin)return
 if(anchor.pathname==='/'||listingPaths.has(anchor.pathname)||router.resolve(anchor.pathname)?.name==='product'||anchor.pathname==='/search'){
 e.preventDefault();visit(anchor.pathname+anchor.search)
 }
})
route()
save(false)

el('orders').onclick=async()=>{
 try{
 await pending
 const orders=await api('orders')
 el('cart').innerHTML='<h2>My demo orders</h2>'+(orders.map(o=>'<h3>Order #'+o.id+' · '+money(o.total)+'</h3><small>'+o.created+' UTC</small>'+Object.entries(o.cart).map(([k,n])=>{
 const [i,s]=k.split('-')
 return '<div class=cartrow><img alt="" src="'+data[i].src+'"><span>'+data[i].name+' · '+s+' × '+n+'</span><button data-open="'+i+'">View</button><button data-again="'+k+'">Buy again</button></div>'
 }).join('')).join('')||'<p>No demo orders yet.</p>')
 show(true)
 }catch(e){warn(e)}
}
el('store').hidden=false
}
boot().catch(e=>warn(e,true))
