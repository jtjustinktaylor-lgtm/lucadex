const mixPanel=document.createElement('details')
mixPanel.innerHTML='<summary>MIXED SINGLES · BETA</summary><p>English cards from different sets. Choose up to 20 upright, tightly cropped photos, one card each. Review each suggestion before adding. Photos stay here. Reference art loads from TCGdex.</p><input type=file multiple accept="image/*" id=mfiles aria-label="Loose card photos"><p role=status id=mstate></p><button id=clearMix>Clear photos</button><div id=mresults></div>'
$('stack').before(mixPanel)
let mixRun=0
$('clearMix').onclick=()=>{mixRun++;$('mresults').replaceChildren();$('mstate').textContent=''}
$('mfiles').onchange=async e=>{
 let files=Array.from(e.target.files);e.target.value=''
 if(!files.length)return
 if(files.length>20||!packs.en){$('mstate').textContent='Wait for the catalogue and select up to 20 photos.';return}
 stopLive();let run=++mixRun,w
 try{
 $('mstate').textContent='Opening reader…'
 if(!window.Tesseract)await new Promise((ok,no)=>{let a=document.createElement('script');a.src='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';a.onload=ok;a.onerror=no;document.head.append(a)})
 w=await Tesseract.createWorker('eng')
 for(let [i,f] of files.entries()){
 if(run!==mixRun)return
 $('mstate').textContent='Reading '+(i+1)+' of '+files.length
 let box=document.createElement('article');$('mresults').append(box)
 try{await identify(f,w,box,run)}catch{box.append(' Could not read. Use the catalogue search.')}
 }
 if(run===mixRun)$('mstate').textContent='Review the number, artwork and set before adding.'
 }catch{if(run===mixRun)$('mstate').textContent='Reader unavailable. Try search.'}finally{if(w)await w.terminate()}
}
async function identify(f,w,box,run){
 let im=frame(await createImageBitmap(f)),sig=signature(im)
 function crop(x,y,a,b,width,height){
 let c=document.createElement('canvas');c.width=width;c.height=height
 c.getContext('2d').drawImage(im,x*im.width,y*im.height,a*im.width,b*im.height,0,0,width,height);return c
 }
 let thumb=crop(0,0,1,1,112,156),top=crop(0,0,1,.12,1000,168),strip=crop(.16,.025,.62,.071,620,100),bottom=crop(.035,.93,.27,.045,900,140)
 let wide=crop(.135,0,.545,.068,750,135);im.close?.();box.append(thumb)
 let norm=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'')
 await w.setParameters({tessedit_pageseg_mode:'11'})
 let name=norm((await w.recognize(top)).data.text)
 await w.setParameters({tessedit_pageseg_mode:'7'})
 name+=' '+norm((await w.recognize(strip)).data.text)
 name+=' '+norm((await w.recognize(wide)).data.text)
 let n=(await w.recognize(bottom)).data.text.match(/\b(\d{1,3})\s*\//)?.[1]
 let finish=document.createElement('select'),condition=document.createElement('select');finish.setAttribute('aria-label','Finish');condition.setAttribute('aria-label','Condition');for(let v of ['Unchecked','Regular','Holo','Reverse holo'])finish.add(new Option(v==='Unchecked'?'Finish?':v,v));for(let v of ['Unchecked','Near mint','Light play','Moderate play','Heavy play','Damaged'])condition.add(new Option(v==='Unchecked'?'Condition?':v,v));let input=document.createElement('input'),out=document.createElement('div'),go=document.createElement('button')
 input.placeholder='Number before /';input.setAttribute('aria-label','Collector number');input.value=n||'';go.textContent='Check number';box.append(input,go,finish,condition,out)
 let serial=0
 async function match(){
 let turn=++serial,q=key(input.value.trim().toUpperCase()),rows=[]
 for(let [set,all] of Object.entries(packs.en[1]))for(let [num,v] of all)if((!q||key(num)===q)&&norm(v).length>=3&&(name.includes(norm(v))||(norm(v).length>=12&&name.includes(norm(v).slice(-11)))))rows.push({set,num,v})
 if(!rows.length||rows.length>24){out.textContent='Check the number or search by name below.';return}
 out.textContent='Comparing artwork…'
 let candidates=[]
 for(let j=0;j<rows.length;j+=3){
 if(run!==mixRun||serial!==turn)return
 await Promise.allSettled(rows.slice(j,j+3).map(async x=>{
 let id=x.set+'-'+x.num,r=await fetch('https://api.tcgdex.net/v2/en/cards/'+encodeURIComponent(id),{signal:AbortSignal.timeout(7000)}),card=await r.json()
 if(card.id!==id||card.name!==x.v||!card.image?.startsWith('https://assets.tcgdex.net/'))return
 let pic=new Image();pic.crossOrigin='anonymous';pic.src=card.image+'/low.webp';await pic.decode()
 let d=artDiff(sig,signature(pic));if(d<=23)candidates.push({...x,d,pic,rarity:card.rarity})
 }))
 }
 if(run!==mixRun||turn!==serial)return
 out.textContent=candidates.length?'Possible matches. Choose one:':'No art match. Check number or use search.'
 for(let x of candidates.sort((a,b)=>a.d-b.d).slice(0,3)){
 let set=packLabel('en',x.set),num=key(x.num),button=document.createElement('button')
 x.pic.style.display='block';x.pic.alt=x.v;button.append(x.pic,'Add '+x.v+' · '+packs.en[0][x.set]+' #'+x.num+(db.items.some(y=>y.set===set&&y.num===num)?' · already owned':''))
 button.onclick=()=>{
 if(!button.isConnected)return;let prev=JSON.stringify(db),old=db.items.find(y=>y.set===set&&y.num===num&&y.finish===finish.value&&y.cond===condition.value)
 if(old)old.qty++
 else db.items.push({set,num,name:x.v,qty:1,finish:finish.value,cond:condition.value,price:0,date:today,source:'',rarity:x.rarity})
 db.wish=db.wish.filter(y=>y!==(set==='151'?num:'en:'+x.set+':'+num));save()
 if(localStorage.lucadexV2!==JSON.stringify(db)){db=JSON.parse(prev);alert('Not saved. Export a backup first.');return}
 box.textContent='Saved '+x.v+' #'+x.num+' · '+set+' · '+finish.value+' · '+condition.value;render(0)
 };out.append(button)
 }
 }
 input.oninput=()=>{serial++;out.replaceChildren()};go.onclick=match
 if(n||name.trim())await match();else out.textContent='Enter the number before the slash to narrow down the set.'
}
const originalTrade=trade
trade=function(){
 originalTrade()
 let x=db.items[$('give').value],v=Math.round(Number($('offer').value)*100),note=$('diff')
 if(!x)return
 let warnings=[]
 if(x.cond==='Unchecked'||x.finish==='Unchecked')warnings.push('Check finish and condition first.')
 if(!fresh(x))warnings.push('Get a recent price for your card.')
 if(x.price>=2000||v>=2000)warnings.push('Ask a grown-up before trading a $20+ card.')
 if(fresh(x)&&v>0&&v<x.price*.8)warnings.push('Their offer is over 20% below your estimate. Pause and double-check.')
 if(warnings.length){note.prepend('⚠ '+warnings.join(' ')+' ');note.style.color='#ffda86'}else note.style.color=''
}
function frame(im){
 if(Math.abs(im.width/im.height-.716)<.022)return im
 const c=document.createElement('canvas'),w=c.width=320,h=c.height=Math.round(320*im.height/im.width),ctx=c.getContext('2d')
 if(h<300||h>640)return im
 ctx.drawImage(im,0,0,w,h)
 const data=ctx.getImageData(0,0,w,h).data
 function edge(vertical,side){
 let size=vertical?w:h,len=vertical?h:w,best=0,line,lines=[]
 for(let x=4;x<size*.38;x++)for(let a=-.1;a<=.101;a+=.01){
 let score=0
 for(let j=Math.floor(.34*len);j<.66*len;j+=2){
 let k=Math.round((side?size-x:x)+a*(j-len/2))
 if(k<2||k>=size-2)continue
 let t=(vertical?j*w+k:k*w+j)*4,d=vertical?4:w*4
 let diff=0
 for(let ch=0;ch<3;ch++)diff+=Math.abs(data[t+ch-d]-data[t+ch+d])
 score+=Math.min(135,diff)
 }
 score*=1-x/size*.6
 lines.push([side?size-x:x,a,score/len]);if(score>best){best=score;line=[side?size-x:x,a,score/len]}
 }
 let top=[];for(let q of lines.sort((a,b)=>b[2]-a[2])){if(q[2]>4&&top.every(v=>Math.abs(v[0]-q[0])>4))top.push(q);if(top.length===10)break}return top
 }
 let [ls,rs,ts,bs]=[edge(true,false),edge(true,true),edge(false,false),edge(false,true)]
 let best=-Infinity,l,r,t,b
 for(let L of ls)for(let R of rs)for(let T of ts)for(let B of bs){
 let W=R[0]-L[0],H=B[0]-T[0],ratio=W/H
 if(Math.abs(ratio-.716)>.052)continue
 let score=L[2]+R[2]+T[2]+B[2]-Math.abs(ratio-.716)*180-Math.abs(L[1]-R[1])*45-Math.abs(T[1]-B[1])*45-Math.abs(T[1]+L[1])*35+W*.05
 if(score>best){best=score;l=L;r=R;t=T;b=B}
 }
 if(!l)return im
 let width=r[0]-l[0],height=b[0]-t[0]
 if(width/height<.64||width/height>.81)return im
 let out=document.createElement('canvas');out.width=650;out.height=910
 let g=out.getContext('2d'),scale=w/im.width
 g.translate(325,455);g.scale(650/width,910/height);g.transform(1,-(t[1]+b[1])/2,-(l[1]+r[1])/2,1,0,0)
 g.translate(-(l[0]+r[0])/2,-(t[0]+b[0])/2);g.scale(scale,scale);g.drawImage(im,0,0);im.close();return out
}
function artDiff(a,b){
 let avg=x=>x.reduce((s,v)=>s+v,0)/x.length
 let offset=avg(a)-avg(b)
 return avg(a.map((v,i)=>Math.abs(v-b[i]-offset)))
}
const portfolio=document.createElement('details')
portfolio.id='portfolio'
$('pass').after(portfolio)
portfolio.innerHTML='<summary id="valueHead"></summary><div class=row><button id=byValue>CAD value</button><button id=byCount>Card count</button></div><div id=wheel></div><div id=parts></div><p id=coverage></p><button id=refreshPrices>Refresh prices & rarities</button><p id=refreshNote role=status></p>'
let byCountMode=false
$('byValue').onclick=()=>{byCountMode=false;drawValue()}
$('byCount').onclick=()=>{byCountMode=true;drawValue()}
$('refreshPrices').onclick=async()=>{
 if(checking)return
 $('refreshPrices').disabled=true
 $('refreshNote').textContent='Checking market references…'
 try{await appraise();drawValue();$('refreshNote').textContent='Check complete. See individual entries for missing prices.'}
 finally{$('refreshPrices').disabled=false}
}
function drawValue(){
 let groups=new Map(),total=0,count=0,priced=0
 for(let x of db.items){
 let label=x.rarity||'Not checked',v=fresh(x)?x.qty*x.price:0
 count+=x.qty;total+=v;if(v)priced+=x.qty
 let g=groups.get(label)||{qty:0,value:0};g.qty+=x.qty;g.value+=v;groups.set(label,g)
 }
 $('valueHead').textContent=(priced?money(total)+' CAD':'Value pending')+' · '+priced+'/'+count+' priced · Breakdown'
 $('byValue').classList.toggle('active',!byCountMode);$('byCount').classList.toggle('active',byCountMode)
 let all=byCountMode?count:total,offset=0,stops=[],parts=$('parts')
 parts.replaceChildren()
 let colors={silver:'#d2dbe7',green:'#83efae',blue:'#83caff',violet:'#d5a5ff',gold:'#ffc953',promo:'#ffabc9',neutral:'#818ba4'}
 for(let [r,g] of groups){
 let row=document.createElement('div');row.className='row';row.innerHTML=rarityChip(r)
 let color=colors[row.firstChild.classList[1]],amount=byCountMode?g.qty:g.value
 let n=document.createElement('b');n.textContent=byCountMode?g.qty:g.value?money(g.value):'Unpriced';row.append(n);parts.append(row)
 if(amount){let end=offset+amount/all*100;stops.push(color+' '+offset+'% '+end+'%');offset=end}
 }
 let wheel=$('wheel');wheel.style.cssText='margin:18px auto;width:168px;height:168px;display:grid;place-items:center;border-radius:50%;background:'+(all?'conic-gradient('+stops.join(',')+')':'#3b435a')
 wheel.innerHTML='<b style="background:#141827;width:126px;height:126px;border-radius:50%;display:grid;place-content:center;text-align:center;font-size:16px">'+(byCountMode?count+' cards':priced?money(total)+'<br>CAD':'No prices')+'</b>'
 $('coverage').textContent=(count-priced)+' copies without a current price. Estimates include duplicates and exclude prices older than 30 days. Rarity is for the printing. Prices can change.'
}
const renderBase=render
render=function(...args){renderBase(...args);drawValue()}
drawValue()
