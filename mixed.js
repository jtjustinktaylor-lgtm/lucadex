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
 let im=await createImageBitmap(f),sig=signature(im)
 function crop(x,y,a,b,width,height){
 let c=document.createElement('canvas');c.width=width;c.height=height
 c.getContext('2d').drawImage(im,x*im.width,y*im.height,a*im.width,b*im.height,0,0,width,height);return c
 }
 let thumb=crop(0,0,1,1,112,156),top=crop(0,0,1,.12,1000,168),strip=crop(.16,.025,.62,.071,620,100),bottom=crop(.035,.93,.27,.045,900,140)
 im.close();box.append(thumb)
 let norm=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'')
 await w.setParameters({tessedit_pageseg_mode:'11'})
 let name=norm((await w.recognize(top)).data.text)
 await w.setParameters({tessedit_pageseg_mode:'7'})
 name+=' '+norm((await w.recognize(strip)).data.text)
 let n=(await w.recognize(bottom)).data.text.match(/\b(\d{1,3})\s*\//)?.[1]
 let finish=document.createElement('select'),condition=document.createElement('select');finish.setAttribute('aria-label','Finish');condition.setAttribute('aria-label','Condition');for(let v of ['Unchecked','Regular','Holo','Reverse holo'])finish.add(new Option(v==='Unchecked'?'Finish?':v,v));for(let v of ['Unchecked','Near mint','Light play','Moderate play','Heavy play','Damaged'])condition.add(new Option(v==='Unchecked'?'Condition?':v,v));let input=document.createElement('input'),out=document.createElement('div'),go=document.createElement('button')
 input.placeholder='Number before /';input.setAttribute('aria-label','Collector number');input.value=n||'';go.textContent='Check number';box.append(input,go,finish,condition,out)
 let serial=0
 async function match(){
 let turn=++serial,q=key(input.value.trim().toUpperCase()),rows=[]
 for(let [set,all] of Object.entries(packs.en[1]))for(let [num,v] of all)if((!q||key(num)===q)&&norm(v).length>=3&&name.includes(norm(v)))rows.push({set,num,v})
 if(!rows.length||rows.length>12){out.textContent='Check the number or search by name below.';return}
 out.textContent='Comparing artwork…'
 let candidates=[]
 for(let j=0;j<rows.length;j+=3){
 if(run!==mixRun||serial!==turn)return
 await Promise.allSettled(rows.slice(j,j+3).map(async x=>{
 let id=x.set+'-'+x.num,r=await fetch('https://api.tcgdex.net/v2/en/cards/'+encodeURIComponent(id),{signal:AbortSignal.timeout(7000)}),card=await r.json()
 if(card.id!==id||card.name!==x.v||!card.image?.startsWith('https://assets.tcgdex.net/'))return
 let pic=new Image();pic.crossOrigin='anonymous';pic.src=card.image+'/low.webp';await pic.decode()
 let d=distance(sig,signature(pic));if(d<=25)candidates.push({...x,d,pic,rarity:card.rarity})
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
 if(n)await match();else out.textContent='Enter the number before the slash to narrow down the set.'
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
