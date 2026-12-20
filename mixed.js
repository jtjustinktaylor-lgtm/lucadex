const mixPanel=document.createElement('details')
mixPanel.innerHTML='<summary>MIXED SINGLES · BETA</summary><p>Select the printed language. Sideways photos rotate automatically. Choose up to 20 tightly cropped photos, one card each. Review each suggestion before adding. Photos stay here. Reference art loads from TCGdex.</p><label>Card language <select id=scanLang><option value=en>English</option><option value=es>Español</option><option value=fr>Français</option></select></label><input type=file multiple accept="image/*" id=mfiles aria-label="Loose card photos"><p role=status id=mstate></p><button id=clearMix>Clear photos</button><div id=mresults></div>'
$('stack').before(mixPanel)
let mixRun=0
$('clearMix').onclick=()=>{mixRun++;$('mresults').replaceChildren();$('mstate').textContent=''}
$('mfiles').onchange=async e=>{
 let lang=$("scanLang").value,files=Array.from(e.target.files);e.target.value=''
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
 try{await identify(f,w,box,run,lang)}catch{box.append(' Could not read. Use the catalogue search.')}
 }
 if(run===mixRun)$('mstate').textContent='Review the number, artwork and set before adding.'
 }catch{if(run===mixRun)$('mstate').textContent='Reader unavailable. Try search.'}finally{if(w)await w.terminate()}
}
async function identify(f,w,box,run,lang){
 let raw=await createImageBitmap(f)
 function rotate(src,angle){
 let c=document.createElement('canvas'),g=c.getContext('2d')
 c.width=angle===180?src.width:src.height;c.height=angle===180?src.height:src.width
 g.translate(c.width/2,c.height/2);g.rotate(angle*Math.PI/180);g.drawImage(src,-src.width/2,-src.height/2);src.close?.();return c
 }
 let im=frame(raw.width>raw.height?rotate(raw,90):raw),sig=signature(im)
 
 function crop(x,y,a,b,width,height){
 let c=document.createElement('canvas');c.width=width;c.height=height
 c.getContext('2d').drawImage(im,x*im.width,y*im.height,a*im.width,b*im.height,0,0,width,height);return c
 }
 let thumb=crop(0,0,1,1,112,156),top=crop(0,0,1,.12,1000,168),strip=crop(.16,.025,.62,.071,620,100),bottom=crop(.035,.93,.27,.045,900,140)
 let wide=crop(.135,0,.545,.068,750,135);box.append(thumb)
 let norm=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'')
 await w.setParameters({tessedit_pageseg_mode:'11'})
 let name=norm((await w.recognize(top)).data.text)
 await w.setParameters({tessedit_pageseg_mode:'7'})
 name+=' '+norm((await w.recognize(strip)).data.text)
 name+=' '+norm((await w.recognize(wide)).data.text)
 const readNum=async c=>(await w.recognize(c)).data.text.toUpperCase().match(/((?:GG|TG)?\d{1,3})\s*\//)?.[1]
 let n=await readNum(bottom)
 async function details(){
 await w.setParameters({tessedit_pageseg_mode:'11'})
 let words=norm((await w.recognize(crop(.025,.45,.95,.425,1040,660))).data.text)
 await w.setParameters({tessedit_pageseg_mode:'7'})
 let extra=norm((await w.recognize(crop(.015,.045,.51,.055,620,94))).data.text)
 return {words,extra}
 }
 const originalFrame=im
 const sample=img=>{let c=document.createElement('canvas');c.width=40;c.height=56;let g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(img,0,0,40,56);return g.getImageData(0,0,40,56).data}
 const scene=sample(im)
 function correlation(ref){
 let best=-1
 for(let dx=-2;dx<=2;dx++)for(let dy=-4;dy<=2;dy++){
 let a=0,b=0,aa=0,bb=0,ab=0,n=0
 for(let y=9;y<=23;y++)for(let x=5;x<35;x++){
 let i=4*(40*y+x),j=i+4*(40*dy+dx)
 let u=ref[i]+2*ref[i+1]+ref[i+2],v=scene[j]+2*scene[j+1]+scene[j+2]
 a+=u;b+=v;aa+=u*u;bb+=v*v;ab+=u*v;n++
 }
 best=Math.max(best,(n*ab-a*b)/Math.sqrt(Math.max(1,(n*aa-a*a)*(n*bb-b*b))))
 }
 return best
 }
 let orange=0
 for(let y=18;y<29;y++)for(let x=30;x<40;x++){
 let i=(40*y+x)*4,r=scene[i],g=scene[i+1],b=scene[i+2]
 if(r>75&&r>g*1.55&&g>b*1.35&&r-b>54)orange++
 }
 const live=box.id==='lensReview'
 if(live&&!n){
 let digits=(await w.recognize(crop(.02,.915,.38,.075,880,165))).data.text
 n=digits.match(/\b((?:GG|TG)?\d{1,3})\s*\/\s*\d{2,3}/i)?.[1]
 }
 let fast=live&&n&&Object.values(packs[lang][1]).some(list=>list.some(([num,v])=>key(num)===key(n)&&norm(v).length>=4&&name.includes(norm(v))))
 let detail=fast?{words:'',extra:''}:await details();name+=' '+detail.extra
 if(!fast&&detail.words.length<35){
 for(let y of [.575,.59,.61,.63]){
 let line=crop(.28,y,.54,.06,620,96)
 detail.words+=' '+norm((await w.recognize(line)).data.text)
 }
 }
 
 const titleFound=t=>Object.values(packs[lang][1]).some(list=>list.some(([,v])=>norm(v).length>=4&&t.includes(norm(v))))
 if(!titleFound(name)){
 for(let y of [.066,.045,.021]){
 let t=norm((await w.recognize(crop(.035,y,.88,.064,1000,104))).data.text)
 if(titleFound(t)){name+=' '+t;break}
 }
 }
 if(im.backup&&!titleFound(name)){
 let old=im;im=old.backup
 let extra=''
 for(let y of [.026,.005,.055]){
 let patch=crop(.14,y,.555,.067,650,108)
 extra+=' '+norm((await w.recognize(patch)).data.text)
 if(titleFound(extra))break
 }
 let body=crop(.025,.45,.95,.425,930,590)
 // Normalize uneven lighting against a blurred local background.
 let ctx=body.getContext('2d'),data=ctx.getImageData(0,0,930,590)
 ctx.filter='blur(9px)';ctx.drawImage(body,0,0);ctx.filter='none'
 let blur=ctx.getImageData(0,0,930,590).data
 for(let i=0;i<data.data.length;i+=4){
 let v=220+4*(data.data[i+1]-blur[i+1])
 data.data[i]=data.data[i+1]=data.data[i+2]=v
 }
 ctx.putImageData(data,0,0)
 await w.setParameters({tessedit_pageseg_mode:'11'})
 if(titleFound(extra))detail.words+=norm((await w.recognize(body)).data.text)
 await w.setParameters({tessedit_pageseg_mode:'7'})
 name+=extra
 if(titleFound(extra)){sig=signature(im);thumb.replaceWith(crop(0,0,1,1,112,156));n=undefined}
 else im=old
 }
 if(!n&&!titleFound(name)){
 let original=im;im=rotateCopy(original)
 let alt=await readNum(crop(.035,.93,.27,.045,900,140))
 let title=norm((await w.recognize(crop(.135,0,.545,.068,750,135))).data.text)
 const hasName=t=>Object.values(packs[lang][1]).some(list=>list.some(([,v])=>norm(v).length>=4&&t.includes(norm(v))))
 if(!hasName(name)&&!hasName(title)){
 let flipped=await details()
 if(flipped.words.length>detail.words.length+8){detail=flipped;title+=' '+detail.extra;alt=alt||'';sig=signature(im);name=title;thumb.replaceWith(crop(0,0,1,1,112,156))}
 }
 if(alt||(!hasName(name)&&hasName(title))){n=alt;name=title;sig=signature(im);thumb.replaceWith(crop(0,0,1,1,112,156))}
 original.close?.()
 }
 function rotateCopy(src){let c=crop(0,0,1,1,src.width,src.height);return rotate(c,180)}
 im.close?.()
 
 const known=t=>Object.values(packs[lang][1]).some(list=>list.some(([,v])=>norm(v).length>=4&&t.includes(norm(v))))
 if(!known(name)){
 await w.setParameters({tessedit_pageseg_mode:'11'})
 let full=(await w.recognize(f)).data.text
 name+=' '+norm(full.slice(0,90))
 if(!known(name)){
 let src=await createImageBitmap(f)
 if(src.width>src.height){
 let other=rotate(src,-90);let text=(await w.recognize(other)).data.text
 name+=' '+norm(text.slice(0,100))
 }else src.close?.()
 }
 }
 let finish=document.createElement('select'),condition=document.createElement('select');finish.setAttribute('aria-label','Finish');condition.setAttribute('aria-label','Condition');for(let v of ['Unchecked','Regular','Holo','Reverse holo'])finish.add(new Option(v==='Unchecked'?'Finish?':v,v));for(let v of ['Unchecked','Near mint','Light play','Moderate play','Heavy play','Damaged'])condition.add(new Option(v==='Unchecked'?'Condition?':v,v));let input=document.createElement('input'),out=document.createElement('div'),go=document.createElement('button')
 input.placeholder='Number before /';input.setAttribute('aria-label','Collector number');input.value=n||'';go.textContent='Check number';let titleInput=document.createElement('input')
 titleInput.placeholder='Correct name if missed';titleInput.setAttribute('aria-label','Correct card name')
 let stamp=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.style.width='auto'
 stamp.append(check,' Special stamp or holiday logo?');box.append(titleInput,input,go,finish,condition,stamp,out)
 check.onchange=()=>{if(check.checked){serial++;out.textContent='Stamped reprint: check its special set manually. Standard suggestions paused.'}else match()}
 let correction
 if(live){
 correction=document.createElement('details')
 correction.innerHTML='<summary>Change card or check number</summary>'
 box.prepend(correction);correction.append(titleInput,input,go,stamp);correction.open=true
 }
 let serial=0,edited=false,second=false
 input.addEventListener('input',()=>edited=true)
 // Attack names for heavily reprinted cards, from PokemonTCG/pokemon-tcg-data.
 const commonMoves={"base1-58":["gnaw","thunderjolt"],"base1-100":[],"base2-51":["tailwag","quickattack"],"base2-60":["spark"],"base4-87":["gnaw","thunderjolt"],"base4-128":[],"base5-55":["tackle","sandattack"],"basep-1":["growl","thundershock"],"basep-4":["recharge","thunderbolt"],"basep-11":["bite"],"basep-26":["scratch","thunderbolt"],"basep-27":["thundershock","agility"],"bw1-108":[],"bw1-115":["energize","thunderbolt"],"bw11-RC7":["thundershock","tailwhap"],"bw11-RC14":["surpriseattack"],"bw4-39":["thundershock","tailwhap"],"bw5-83":["surpriseattack"],"bw5-84":["smashkick","tailwhap"],"bw7-50":["pikapunch","doublevoltage"],"bw9-89":["growl","quickattack"],"bw9-90":["signsofevolution","bite"],"bwp-BW54":["quickattack","electroball"],"bwp-BW77":["tailwhap","thundershock"],"bwp-BW94":["growl","quickattack"],"bwp-BW97":["growl","quickattack"],"cel25-5":["gnaw","thunderjolt"],"col1-56":["tackle","bite"],"col1-91":[],"dp1-126":[],"dp2-94":["bikabika"],"dp5-62":["callforfamily","lunge"],"dp5-63":["gnaw","sandattack"],"dp5-70":["quickattack","volttackle"],"dp7-70":["pikapunch","speedbolt"],"dpp-DP16":["bikabika"],"ecard1-124":["lightningtail","tackle"],"ecard1-163":[],"ecard2-75":["chargeup","lunge"],"ecard3-54":["smashkick","takedown"],"ecard3-84":["maxvoltage"],"ex1-109":[],"ex10-55":["tailwhap"],"ex11-69":["callforfamily","rearkick"],"ex13-78":["thunderwave","quickattack"],"ex13-108":[],"ex16-57":["charge","slam"],"ex16-106":[],"ex2-63":["signsofevolution","quickattack"],"ex2-72":["scratch","pikabolt"],"ex4-43":["agility","thundershock"],"ex6-74":["plasma"],"ex9-60":["pikaball","thundershock"],"ex9-104":[],"g1-26":["nuzzle","quickattack"],"g1-78":[],"g1-RC29":["nuzzle","quickattack"],"gym1-130":[],"gym2-130":[],"hgss1-78":["tailslap","quickattack"],"hgss1-118":[],"hgss3-47":["tackle","bite"],"hgss3-48":["callforfamily","tickle"],"hgss3-61":["slam"],"neo1-70":["quickattack","agility"],"neo1-109":[],"neo2-38":["smashkick"],"np-12":["agility","thundershock"],"pl2-59":["signsofevolution","bounce"],"pl2-112":["gnaw","thunderjolt"],"pl3-120":["gnaw","thundershock"],"pl4-71":["pikaball","megashot"],"pop2-16":["gnaw","thunderjolt"],"pop3-13":["tackle","takedown"],"pop4-13":["spark"],"pop5-12":["lightningball","thunderbolt"],"pop6-9":["spark"],"pop9-15":["growl","numb"],"ru1-7":["volttackle"],"sm1-101":["quickdraw"],"sm1-167":[],"sm10-54":["pikaball"],"sm11-55":["mealtime","gnaw"],"sm11-56":["tailwhap","electricball"],"sm115-19":["quickattack","electroball"],"sm115-48":["curiosity","spintackle"],"sm115-49":["gnaw"],"sm12-66":["nuzzle","volttackle"],"sm12-166":["lead","bite"],"sm12-167":["followmytail","tackle"],"sm12-241":["nuzzle","volttackle"],"sm2-168":[],"sm3-40":["tailwhap","thundershock"],"sm4-30":["pikadraw","quickattack"],"sm5-104":["gnaw"],"sm5-105":["paletteoffriends"],"sm8-155":["gnaw"],"sma-SV41":["quickdraw"],"smp-SM04":["thunderwave","electroball"],"smp-SM76":["thunderwave","electroball"],"smp-SM81":["thunderwave","electroball"],"smp-SM86":["tailwhap","spark"],"smp-SM98":["tailwhap","thundershock"],"smp-SM157":["staticshock"],"smp-SM162":["nuzzle","thunderjolt"],"smp-SM183":["thunderjolt"],"smp-SM184":["findafriend","smashkick"],"smp-SM206":["thundershock"],"smp-SM227":["quickattack","thunderbolt"],"smp-SM234":["findafriend","gnaw"],"smp-SM235":["runningcharge"],"sv02-062":["growl","pikabolt"],"sv03-166":["cheerup","kick"],"sv03.5-025":["charge","pikapunch"],"sv03.5-133":["colorfulfriends","skip"],"sv03.5-173":["charge","pikapunch"],"sv04.5-018":["growl","pikabolt"],"sv04.5-131":["growl","pikabolt"],"sv05-051":["randomspark"],"sv06-135":["ascension","quickattack"],"sv06-188":["ascension","quickattack"],"sv06.5-050":["colorfulcatch","headbutt"],"sv07-113":["callforfamily","gnaw"],"sv08-143":["recklesscharge"],"sv08.5-074":["recklesscharge"],"svp-027":["adventuringtogether"],"svp-043":["callforfamily","tackle"],"svp-088":["growl","pikabolt"],"svp-101":["scrappyspark"],"swsh1-65":["charge","electroball"],"swsh10-119":["tackle"],"swsh11-052":["whimsytackle"],"swsh11tg-TG05":["whimsytackle"],"swsh12-049":["pikastrike"],"swsh12.5-155":[],"swsh12.5-160":["wildcharge"],"swsh12.5gg-GG30":["whimsytackle"],"swsh4-130":["gnaw","tailwhap"],"swsh7-49":["energize","electroball"],"swsh7-125":["veesearch","stampede"],"swsh7-235":[],"swsh8-205":["continuoussteps"],"swsh9tg-TG11":["veesearch","stampede"],"swshp-SWSH020":["irontail","electroball"],"swshp-SWSH039":["tailwhip","pikabolt"],"swshp-SWSH042":["signsofevolution","wildkick"],"swshp-SWSH095":["firststep","tailwhap"],"swshp-SWSH118":["signsofevolution","wildkick"],"swshp-SWSH127":["beprepared","bite"],"swshp-SWSH153":["thundershock"],"swshp-SWSH175":["beprepared","bite"],"swshp-SWSH190":["beprepared","bite"],"swshp-SWSH212":["beprepared","bite"],"swshp-SWSH234":["giftdelivery","pikaball"],"xy1-42":["nuzzle","quickattack"],"xy1-135":[],"xy12-35":["gnaw","thunderjolt"],"xy12-94":[],"xy3-27":["thundershock"],"xy3-80":["gnaw"],"xy6-20":["tailwhip","electroball"],"xy7-63":["tackle","lunge"],"xy8-48":["gnaw","agility"],"xyp-XY89":["thunderwave","electricring"],"xyp-XY95":["letseattogether","quickattack"],"xyp-XY202":["charge","thunderbolt"]}
 function near(text,t){
 if(t.length<9)return false
 for(let i=0;i<=text.length-t.length;i++){
 let errors=0
 for(let j=0;j<t.length;j++)if(text[i+j]!==t[j]&&++errors>1)break
 if(errors<=1)return true
 }
 return false
 }
 const hp=Number(name.match(/(?:hp|p|w)([1-9]\d?0)\b/)?.[1])
 async function match(){
 if(correction)correction.open=true
 if(check.checked)return;let turn=++serial,q=key(input.value.trim().toUpperCase()),rows=[]
 for(let [set,all] of Object.entries(packs[lang][1]))for(let [num,v] of all)if(!/^[AB]\d/.test(set)&&(!edited||!q||key(num)===q)&&norm(v).length>=3&&(titleInput.value.trim()?norm(titleInput.value)===norm(v):name.includes(norm(v))||(norm(v).length>=12&&name.includes(norm(v).slice(-11)))))rows.push({set,num,v})
 if(!rows.length&&!edited&&!titleInput.value.trim()){
 let similar=new Set()
 for(let list of Object.values(packs[lang][1]))for(let [,v] of list)if(!similar.has(v)&&near(name,norm(v)))similar.add(v)
 if(similar.size===1)for(let [set,list] of Object.entries(packs[lang][1]))for(let [num,v] of list)if(similar.has(v)&&!/^[AB]\d/.test(set))rows.push({set,num,v,fuzzy:true})
 }
 let uncertain=q&&!edited&&!rows.some(x=>key(x.num)===q)
 if(uncertain){input.value='';q=''}
 if(!edited&&q&&rows.some(x=>key(x.num)===q)&&q.length>=2)rows=rows.filter(x=>key(x.num)===q)
 if(!fast&&turn===1&&!second&&(!rows.length||rows[0]?.fuzzy||rows.length>20||detail.words.length<35)){
 second=true
 await w.setParameters({tessedit_pageseg_mode:'11'})
 let full=(await w.recognize(f)).data.text
 if(turn!==serial||run!==mixRun)return
 detail.words+=norm(full)
 if(!rows.length){name+=' '+norm(full.slice(0,100));return match()}
 }
 if(lang==='en'&&rows.length>55){
 let strong=rows.filter(x=>commonMoves[x.set+'-'+x.num]?.some(t=>t.length>=8&&detail.words.includes(t)))
 if(strong.length)rows=strong
 }
 const manual=live&&q&&edited&&titleInput.value.trim()&&rows.length===1
 if(!rows.length||rows.length>80){out.textContent='Enter the printed name and number, then tap Check number.';return}
 out.textContent='Comparing artwork…'
 let candidates=[],fallback=[]
 const stride=live?6:3,deadline=Date.now()+9500
 for(let j=0;j<rows.length;j+=stride){
 if(live&&Date.now()>deadline){out.textContent='Too many printings or slow connection. Enter the printed number and tap Check number.';return}
 if(run!==mixRun||serial!==turn)return
 out.textContent='Comparing '+Math.min(j+stride,rows.length)+' of '+rows.length+' printings…'
 await Promise.allSettled(rows.slice(j,j+stride).map(async x=>{
 let id=x.set+'-'+x.num,r=await fetch('https://api.tcgdex.net/v2/'+lang+'/cards/'+encodeURIComponent(id),{signal:AbortSignal.timeout(7000)}),card=await r.json()
 if(card.id!==id||card.name!==x.v)return
 let moves=[...(card.attacks||[]),...(card.abilities||[])].map(a=>norm(a.name||'')).filter(t=>t.length>=4)
 let hits=moves.filter(t=>detail.words.includes(t)||t.length>=12&&near(detail.words,t))
 x.moves=hits.length
 if(manual){candidates.push({...x,d:0,market:card.pricing?.tcgplayer,rarity:card.rarity});return}
 if(x.fuzzy&&!hits.length)return
 let skip=moves.length&&!hits.length&&!titleInput.value.trim()&&(!q||key(x.num)!==q)
 if(skip&&rows.length>36)return
 let bonus=hits.length*4+(hp&&card.hp===hp?3:0)+(q&&key(x.num)===q?4:0)
 if(!card.image?.startsWith('https://assets.tcgdex.net/')){if((q&&key(x.num)===q)||hits.some(t=>t.length>=8)){
 let rank=99-bonus
 if(lang!=='en')try{
 let ref=await (await fetch('https://api.tcgdex.net/v2/en/cards/'+encodeURIComponent(id),{signal:AbortSignal.timeout(4500)})).json()
 if(ref.id===id&&ref.image?.startsWith('https://assets.tcgdex.net/')){
 let art=new Image();art.crossOrigin='anonymous';art.src=ref.image+'/low.webp';await art.decode()
 rank=50+artDiff(sig,signature(art))-bonus
 }
 }catch{}
 candidates.push({...x,d:rank,market:card.pricing?.tcgplayer,rarity:card.rarity})
 }return} let pic=new Image();pic.crossOrigin='anonymous';pic.src=card.image+'/low.webp';await Promise.race([pic.decode(),new Promise((_,reject)=>setTimeout(reject,5000))])
 let ref=signature(pic),d=artDiff(sig,ref)
 let sim=correlation(sample(pic))
 if(sim>.61)fallback.push({...x,pic,market:card.pricing?.tcgplayer,rarity:card.rarity,d:35-30*sim,sim,weak:true})
 if(skip)return
 // Compare the illustration band independently of foil and text.
 let band=artDiff(sig.slice(108,252),ref.slice(108,252))
 if(hits.length)d=.7*d+.3*band
 if(lang==='en'&&d>30&&d<=39&&hits.some(t=>t.length>=10)&&card.image)candidates.push({...x,d:60+d-bonus,pic,market:card.pricing?.tcgplayer,rarity:card.rarity,weak:true})
 else if((d>30&&hits.length>=2)||(d>23&&!hits.length&&q&&titleInput.value.trim()))candidates.push({...x,d:99-bonus,market:card.pricing?.tcgplayer,rarity:card.rarity});if(d<=23||hits.length&&d<=30)candidates.push({...x,d:d-bonus,pic,market:card.pricing?.tcgplayer,rarity:card.rarity})
 }))
 }
 if(run!==mixRun||turn!==serial)return
 if(manual&&!candidates.length)candidates.push({...rows[0],d:0})
 fallback.sort((a,b)=>b.sim-a.sim)
 if(!candidates.length&&fallback.length)candidates=fallback
 else if(fallback[0]?.sim>.84&&!candidates.some(x=>x.set===fallback[0].set&&x.num===fallback[0].num))candidates.push(fallback[0])
 const holiday={"gengar:57":[2024,2022],"mewtwo:56":[2022],"mismagius:59":[2022],"dusknoir:62":[2022],"darkrai:105":[2022],"chandelure:33":[2022],"trevenant:15":[2022],"gourgeist:77":[2022],"mimikyu:81":[2022],"hatterene:73":[2022],"pikachu:49":[2022],"cubone:69":[2022],"zubat:89":[2022],"gastly:55":[2022],"haunter:56":[2022],"spinarak:102":[2022],"ariados:103":[2022],"murkrow:93":[2022],"misdreavus:58":[2022],"duskull:60":[2022],"dusclops:61":[2022],"litwick:31":[2022],"lampent:32":[2022],"phantump:16":[2022,2023],"pumpkaboo:76":[2022],"nickit:103":[2022],"hatenna:18":[2022],"hattrem:72":[2022],"sinistea:82":[2022],"polteageist:83":[2022],"trevenant:17":[2023],"dhelmise:19":[2023],"houndoom:34":[2023],"litwick:24":[2023],"lampent:25":[2023],"chandelure:26":[2023],"pikachu:62":[2023],"lycanroc:95":[2023],"galarian runerigus:102":[2023],"gastly:64":[2023],"haunter:65":[2023],"gengar:66":[2023],"duskull:69":[2023],"dusclops:70":[2023],"dusknoir:71":[2023],"shuppet:87":[2023],"banette:73":[2023],"mismagius:88":[2023],"drifloon:89":[2023],"drifblim:90":[2023],"mimikyu:97":[2023],"marshadow:80":[2023],"spectrier:81":[2023],"sinistea:89":[2023],"polteageist:90":[2023],"greavard:104":[2023],"houndstone:106":[2023],"zubat:103":[2023],"murkrow:131":[2023],"sprigatito:12":[2024],"quaxly:50":[2024],"umbreon:130":[2024],"houndour:131":[2024],"houndoom:133":[2024],"darkrai:136":[2024],"fuecoco:23":[2024],"pumpkaboo:77":[2024],"gourgeist:78":[2024],"pikachu:18":[2024],"mimikyu:37":[2024],"greavard:42":[2024],"houndstone:43":[2024],"scream tail:77":[2024],"flutter mane:78":[2024],"gastly:102":[2024],"haunter:103":[2024],"iron jugulis:139":[2024],"phantump:12":[2024],"trevenant:13":[2024],"poltchageist:21":[2024],"sinistcha:22":[2024],"teal mask ogerpon:24":[2024],"litwick:36":[2024],"lampent:37":[2024],"chandelure:38":[2024],"munkidori:95":[2024],"fezandipiti:96":[2024],"okidogi:111":[2024]}
 if(lang==='en'&&orange>=7)for(let x of candidates){
 let years=holiday[x.v.toLowerCase()+':'+key(x.num)]
 if(years?.length===1)x.special='EN · Trick or Trade '+years[0]
 }
 out.textContent=candidates.length?(uncertain?'Number unclear. ':'')+'Suggestions only. Check artwork, number and any stamps before adding.':'No art match. Check number or use search.'
 const ranked=candidates.sort((a,b)=>a.d-b.d)
 // Present one best result. Auto-confidence is used only when the evidence is strong;
 // otherwise the single card is clearly marked for confirmation instead of a choice list.
 const lead=ranked[0], runner=ranked[1]
 if(live && lead && !manual && !edited && !uncertain && q && key(lead.num)===q && lead.pic && !lead.special && !lead.weak && !lead.fuzzy && lead.d<=18 && (rows.length===1 || (runner && runner.d-lead.d>=8 && lead.moves))) lead.auto=true
 const picks=ranked.slice(0,live?1:3)
 let fx,refresh=[]
 if(live&&picks.length){
 correction.open=false
 out.textContent=manual?'Manual lookup. Check the set before saving.':picks[0]?.auto?'Card matched automatically. Check the number and save.':q?'One possible match. Confirm the set and number before saving.':'One possible match. Check the printed number before saving.'
 finish.onchange=()=>refresh.forEach(fn=>fn())
 }
 for(let x of picks){
 let set=x.special||packLabel(lang,x.set),num=key(x.num),button=document.createElement('button')
 if(x.special)button.append('Pumpkin stamp? Verify before adding · ');if(x.weak||x.fuzzy)button.append('Possible match, verify set · ');if(x.pic){x.pic.style.display='block';x.pic.alt=x.v;button.append(x.pic)}else button.append('Text only, verify artwork · ');button.append('Add '+x.v+' · '+(x.special||packs[lang][0][x.set])+' #'+x.num+(db.items.some(y=>y.set===set&&y.num===num)?' · already owned':''))
 button.onclick=()=>{
 if(!button.isConnected||check.checked)return;if(live&&!q&&!manual&&key((prompt('Enter the number before / on your card to confirm this printing.')||'').trim().toUpperCase())!==num){$('lensNote').textContent='Number not confirmed. Nothing saved. Check the printed number above.';return}if(live&&!x.auto&&!x.special&&!confirm('Does your card match '+x.v+' · '+set+' #'+x.num+'? Check the printed number and artwork.'))return;if(x.special&&!confirm('Does the card have an orange pumpkin stamp? Reference image shows the base artwork.'))return;let prev=JSON.stringify(db),old=db.items.find(y=>y.set===set&&y.num===num&&y.finish===finish.value&&y.cond===condition.value)
 if(old)old.qty++
 else db.items.push({set,num,name:x.v,qty:1,finish:finish.value,cond:condition.value,price:0,date:today,source:'',rarity:x.rarity})
 db.wish=db.wish.filter(y=>y!==(set==='151'?num:lang+':'+x.set+':'+num));save()
 if(localStorage.lucadexV2!==JSON.stringify(db)){db=JSON.parse(prev);alert('Not saved. Export a backup first.');return}
 if(box.id==='lensReview')$('lensNote').textContent='Saved. Swap cards, then tap Next card.';box.textContent='Saved '+x.v+' #'+x.num+' · '+set+' · '+finish.value+' · '+condition.value;render(0)
 };out.append(button)
 if(live){
 const wrap=document.createElement('section'),heading=document.createElement('strong'),why=document.createElement('p'),price=document.createElement('div'),source=document.createElement('small')
 wrap.style.cssText='background:#171e30;border:1px solid #46516e;border-radius:16px;padding:14px;margin:14px 0;overflow:hidden'
 heading.textContent=x.v+' · '+(x.special||packs[lang][0][x.set])+' #'+x.num
 heading.style.cssText='display:block;font-size:18px;color:white'
 why.textContent=[x.rarity||'Rarity unknown',manual?'Entered by you':q&&num===q?(edited?'Entered number matches':'Number read: #'+x.num):'Number not verified',x.moves?x.moves+' matching move(s)':'',x.special?'Check pumpkin stamp':x.weak||x.fuzzy?'Possible match':x.pic?'Artwork compared':'Text only'].filter(Boolean).join(' · ')
 why.style.cssText='color:#e9c686;font-size:14px'
 const owned=db.items.filter(y=>y.set===set&&y.num===num).reduce((sum,y)=>sum+y.qty,0)
 button.replaceChildren();button.textContent=(x.auto?'Save matched card':'Confirm this card and save')+(owned?' · '+owned+' owned':'')
 if(x.pic){x.pic.style.cssText='width:98px;float:right;margin:0 0 10px 10px;border-radius:6px';wrap.append(x.pic)}
 wrap.append(heading,why,price,source,button);out.append(wrap)
 price.style.cssText='clear:both;color:#a0ffda;font-size:19px;font-weight:700;line-height:1.6;white-space:pre-line'
 source.style.cssText='display:block;color:#becde2;margin:6px 0 12px'
 let market=x.market
 price.textContent='No CAD estimate for this printing'
 if(!x.special&&lang==='en'&&market?.unit==='USD'){
 price.textContent='Getting CAD prices…'
 fx??=fetch('https://www.bankofcanada.ca/valet/observations/FXUSDCAD/json?recent=1',{signal:AbortSignal.timeout(6000)}).then(r=>r.json()).then(data=>Number(data.observations.at(-1).FXUSDCAD.v))
 fx.then(rate=>{
 const variants=[['Regular','normal'],['Holo','holofoil'],['Reverse holo','reverse-holofoil']]
 function show(){
 const lines=variants.filter(([label])=>finish.value==='Unchecked'||label===finish.value).map(([label,id])=>{
 const cad=market[id]?.marketPrice*rate
 return Number.isFinite(cad)&&cad>0?label+'  CA$'+cad.toFixed(2):null
 }).filter(Boolean)
 price.textContent=lines.join('\n')||(finish.value==='Unchecked'?'No CAD estimate':'No price for '+finish.value)
 source.textContent=(finish.value==='Unchecked'?'Choose finish above. ':'')+'TCGplayer market · '+(market.updated||'').slice(0,10)+' · Before wear. Estimate only.'
 }
 refresh.push(show);show()
 }).catch(()=>price.textContent='CAD conversion unavailable')
 }
 }
 }
 }
 titleInput.oninput=input.oninput=()=>{serial++;out.replaceChildren()};go.onclick=match
 if(n||name.trim())await match();else out.textContent='Enter the number before the slash to narrow down the set.'
}
const originalTrade=trade
trade=function(){
 originalTrade()
 let x=db.items[$('give').value],v=Math.round(Number($('offer').value)*100),note=$('diff')
 if(!x)return
 if(held(x)){note.textContent='Card Guard · Check this copy before trading. '+(x.guard||'Expected holo.');return}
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
 // Intersect independently fitted edges and resample a wider backup crop.
 let out=document.createElement('canvas');out.width=650;out.height=910
 let g=out.getContext('2d'),scale=w/im.width
 g.translate(325,455);g.scale(650/width,910/height);g.transform(1,-(t[1]+b[1])/2,-(l[1]+r[1])/2,1,0,0)
 g.translate(-(l[0]+r[0])/2,-(t[0]+b[0])/2);g.scale(scale,scale);g.drawImage(im,0,0)
 function corner(X,Y){
 let x=(X[0]+X[1]*(Y[0]-h/2-Y[1]*w/2))/(1-X[1]*Y[1])
 return [x,Y[0]+Y[1]*(x-w/2)]
 }
 let A=corner(l,t),B=corner(r,t),C=corner(l,b),D=corner(r,b)
 let back=document.createElement('canvas');back.width=650;back.height=910
 let bg=back.getContext('2d'),src=document.createElement('canvas')
 src.width=Math.min(im.width,1600);src.height=Math.round(src.width*im.height/im.width)
 let sc=src.getContext('2d');sc.drawImage(im,0,0,src.width,src.height)
 let pixels=sc.getImageData(0,0,src.width,src.height).data,dst=bg.createImageData(650,910)
 for(let y=0;y<910;y++){
 let v=y/910*1.09-.09
 let left=A[0]+v*(C[0]-A[0]),right=B[0]+v*(D[0]-B[0]),top=A[1]+v*(C[1]-A[1]),end=B[1]+v*(D[1]-B[1])
 for(let x=0;x<650;x++){
 let u=x/650*1.08-.04,xx=Math.round((left+u*(right-left))*src.width/w),yy=Math.round((top+u*(end-top))*src.height/h)
 if(xx<0||xx>=src.width||yy<0||yy>=src.height)continue
 let a=4*(yy*src.width+xx),z=4*(y*650+x)
 for(let ch=0;ch<4;ch++)dst.data[z+ch]=pixels[a+ch]
 }}
 bg.putImageData(dst,0,0);out.backup=back;im.close?.();return out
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

function held(x){return !!x.guard||(/\[swsh12\.5gg\]$/i.test(x.set)&&/^GG(19|65)$/i.test(x.num)&&x.finish==='Regular')}
const priorFresh=fresh,priorBadge=badge,priorDraw=drawValue
fresh=x=>!held(x)&&priorFresh(x)
badge=(x,i)=>priorBadge(x,i)+'<p style="color:#ffda86">Card Guard · '+esc(x.guard||(held(x)?'Expected holo. Check finish before trading.':'Photo alone cannot verify authenticity.'))+'</p><button onclick="guardReview('+i+')">Check finish</button> <button onclick="guardToggle('+i+')">'+(x.guard?'Clear manual hold':'Hold for review')+'</button>'
function guardToggle(i){
 let x=db.items[i]
 if(x.guard)delete x.guard
 else x.guard='Manual review requested for this entry.'
 save();render();binder()
}
async function guardReview(i){
 let x=db.items[i],m=x.set==='151'?['','EN','sv03.5']:/^([A-Z-]+) · .* \[([^\]]+)\]$/.exec(x.set)
 let lang=m?.[1].toLowerCase(),row=packs[lang]?.[1]?.[m[2]]?.find(([n,v])=>key(n)===x.num&&v===x.name)
 if(!row)return alert('No exact catalogue match. Check the set and number.')
 try{
 let id=m[2]+'-'+row[0],c=await (await fetch('https://api.tcgdex.net/v2/'+lang+'/cards/'+encodeURIComponent(id),{signal:AbortSignal.timeout(8000)})).json()
 if(c.id!==id||c.name!==x.name||!db.items.includes(x))throw Error()
 let list=['Regular','Holo','Reverse holo'].filter((v,j)=>c.variants?.[['normal','holo','reverse'][j]])
 if(!list.length)throw Error()
 let f=prompt('TCGdex lists: '+list.join(', ')+'. Enter Regular, Holo or Reverse holo as seen on your copy. This checks finish only.',x.finish)
 if(!f)return
 f=['Regular','Holo','Reverse holo'].find(v=>v.toLowerCase()===f.trim().toLowerCase())
 if(!f)return alert('Finish unchanged. Choose Regular, Holo or Reverse holo.')
 if(f!==x.finish){x.price=0;x.source='';x.finish=f}
 if(!list.includes(f))x.guard='Finish mismatch. Catalogue: '+list.join(', ')+'. Verify before trading.'
 else alert('Listed finish. This does not authenticate the card. Any existing review hold stays until cleared.')
 save();render();binder()
 }catch{alert('Finish data unavailable. No changes made.')}
}
portfolio.insertAdjacentHTML('beforeend','<section id="leaders"></section>')
drawValue=function(){
 priorDraw()
 let top=db.items.filter(fresh).sort((a,b)=>b.price*b.qty-a.price*a.qty).slice(0,3)
 $('leaders').innerHTML='<h3>Top holdings · CAD</h3>'+ (top.map(x=>'<p>'+esc(x.name)+' #'+esc(String(x.num))+' × '+x.qty+' · '+money(x.price*x.qty)+'</p>').join('')||'<p>Check prices to see your top cards.</p>')+'<p>Card Guard · '+db.items.filter(held).reduce((s,x)=>s+x.qty,0)+' copies held out of estimates</p><h3>Recent binder totals</h3>'+(db.log||[]).slice(0,5).map(z=>'<p>'+esc(z.time)+'<br>'+esc(z.summary)+'</p>').join('')
}
drawValue()

{
 const merge=document.createElement('label')
 merge.textContent='Merge missing copies from file'
 const picker=document.createElement('input')
 picker.type='file';picker.accept='.json';picker.id='mergeCopies'
 merge.append(picker);$('timeline').before(merge)
 picker.onchange=async()=>{
  try{
   const file=picker.files[0];if(!file)return
   const a=JSON.parse(await file.text()),before=JSON.stringify(db),adds=[]
   if(!Array.isArray(a.items)||a.items.length>10000)throw Error()
   const id=x=>JSON.stringify([x.set,key(x.num)])
   const counts=new Map()
   for(const x of db.items)counts.set(id(x),(counts.get(id(x))||0)+x.qty)
   let skipped=0,total=0
   for(const x of a.items){
    if(!['name','set','num','finish','cond','date'].every(k=>typeof x[k]==='string'&&x[k].length<200&&!/[<>]/.test(x[k]))||!Number.isSafeInteger(x.qty)||x.qty<1||x.qty>10000)throw Error()
    const k=id(x),skip=Math.min(counts.get(k)||0,x.qty),qty=x.qty-skip
    counts.set(k,(counts.get(k)||0)-skip);skipped+=skip
    if(qty)adds.push({set:x.set,num:key(x.num),name:x.name,qty,finish:x.finish,cond:x.cond,date:x.date,source:'',price:0,rarity:String(x.rarity||'').replace(/[<>]/g,''),...(x.guard?{guard:String(x.guard).replace(/[<>]/g,'')}:{} )})
    total+=qty
   }
   if(!total)return alert('No missing copies. Binder unchanged.')
   if(!confirm('Add '+total+' copies? '+skipped+' already counted by set and number, regardless of finish. Existing entries stay intact. New copies start unpriced.'))return
   if(JSON.stringify(db)!==before)return alert('Binder changed. Please retry.')
   db.items.push(...adds);save()
   if(localStorage.lucadexV2!==JSON.stringify(db)){db=JSON.parse(before);return alert('Could not save. Check storage.')}
   render(0);historyView();alert('Saved '+total+' copies.')
  }catch{alert('Could not merge. Choose a LucaDex JSON backup.')}finally{picker.value=''}
 }
}

{
 const panel=document.createElement('details')
 panel.id='quickLens'
 panel.innerHTML=`<summary style="color:#abf7d5">LIVE CARD SCANNER · BETA</summary>
 <p>One upright card at a time. Fill the outline, let the text sharpen, then tap the preview to scan. Images stay on this device. Card references load from TCGdex.</p>
 <select id="lensLang" aria-label="Printed language"><option value="en">English</option><option value="es">Español</option><option value="fr">Français</option></select>
 <label><input type="checkbox" style="width:auto" id="autoAim"> Auto capture when steady</label><button id="openLens">Open camera</button>
 <div id="lensStage" hidden style="position:relative;width:min(100%,46svh);aspect-ratio:3/4;margin:10px auto;background:#080b15;border-radius:16px;overflow:hidden">
 <video playsinline muted autoplay id="cardFeed" style="object-fit:cover;width:100%;height:100%;display:block;max-height:none"></video>
 <div style="position:absolute;inset:6% 8%;border:2px solid #83ffcf;border-radius:12px;box-shadow:0 0 0 80px #05091866"></div></div>
 <label hidden id="zoomCtl"><span id="zoomRead"></span><input style="width:100%;height:32px" id="lensZoom" type="range" min="1" max="1" step="0.1" value="1" aria-label="Camera zoom"></label><button hidden id="focusLens">Refocus</button>
 <p id="lensNote" role="status"></p><button hidden id="snapCard">Scan now</button> <button hidden id="closeLens">Stop camera</button><article id="lensReview"></article><button hidden id="againLens">Next card / retry</button>`
 mixPanel.before(panel)
 const video=$('cardFeed'),status=$('lensNote'),box=$('lensReview'),stage=$('lensStage'),zoomCtl=$('zoomCtl'),zoomInput=$('lensZoom'),focusBtn=$('focusLens')
 let crop=1,busy=false,settle=0,canFocus=false
 let active=false,timer,phase='off',worker,epoch=0
 const oldStop=stopLive
 stopLive=function(...args){
 if(active){
 active=false;phase='off';epoch++;mixRun++;clearInterval(timer);worker?.terminate();worker=null;video.srcObject=null;crop=1;video.style.transform="";busy=false;settle=0
 zoomCtl.hidden=focusBtn.hidden=true
 stage.hidden=$('snapCard').hidden=$('closeLens').hidden=$('againLens').hidden=true
 $('openLens').hidden=$('lensLang').disabled=false;box.replaceChildren();status.textContent='Camera off.'
 }
 oldStop(...args)
 }
 panel.ontoggle=()=>{if(!panel.open&&active)stopLive()}
 $('closeLens').onclick=()=>stopLive()
 function shot(w){
 const c=document.createElement('canvas'),v=video.videoWidth,h=video.videoHeight
 if(!v||!h)throw Error()
 const sw=Math.min(v,h*.75)/crop,sh=sw/.75
 c.width=w;c.height=Math.round(w/.75)
 c.getContext('2d').drawImage(video,(v-sw)/2,(h-sh)/2,sw,sh,0,0,c.width,c.height)
 return c
 }
 function clarity(c){
 const a=document.createElement('canvas');a.width=360;a.height=480
 const g=a.getContext('2d');g.drawImage(c,0,0,360,480)
 const p=g.getImageData(0,0,360,480).data
 let score=0,dark=0,white=0
 for(let y=40;y<445;y+=2)for(let x=42;x<318;x+=2){
 const i=4*(360*y+x)+1,v=p[i]
 score+=Math.min(100,Math.abs(4*v-p[i-4]-p[i+4]-p[i-1440]-p[i+1440]))
 dark+=v<35;white+=v>249
 }
 return {score:score/28014,bad:dark>21000?'More light needed.':white>12500?'Tilt away from glare.':score<90000?'Text looks soft. Hold steady or move back slightly.':''}
 }
 function ready(){
 if(!active||!worker)return
 clearInterval(timer);phase='aim';zoomCtl.hidden=false;focusBtn.hidden=!canFocus;box.replaceChildren();stage.hidden=$('snapCard').hidden=false;$('againLens').hidden=true
 stage.scrollIntoView({block:'start'})
 status.textContent=(zoomCtl.hidden?'':'Use zoom if needed. ')+'Keep all four corners inside the frame.'
 let prior,steady=0,start=Date.now()
 timer=setInterval(()=>{
 if(phase!=='aim'||video.readyState<2)return
 if(busy||Date.now()<settle){steady=0;return}
 const data=shot(48).getContext('2d').getImageData(0,0,48,64).data
 let delta=0,edges=0
 for(let y=6;y<58;y++)for(let x=6;x<42;x++){
 let i=4*(48*y+x)+1
 delta+=Math.abs(data[i]-(prior?.[i]??0))
 if(Math.abs(data[i]-data[i+4])+Math.abs(data[i]-data[i+192])>40)edges++
 }
 prior=data;steady=delta<8500&&edges>90?steady+1:0
 const quality=clarity(shot(360))
 if(quality.bad)steady=0
 stage.lastElementChild.style.borderColor=quality.bad?'#ffbd65':'#83ffcf'
 status.textContent=quality.bad||($('autoAim').checked?'Hold still to scan…':'Ready · Tap the preview to scan.')
 if($('autoAim').checked&&steady>=7&&Date.now()-start>3000)snap()
 },300)
 }
 async function snap(){
 if(!active||phase!=='aim'||busy||Date.now()<settle)return
 zoomCtl.hidden=focusBtn.hidden=true
 const token=epoch,run=++mixRun;phase='reading';clearInterval(timer);$('snapCard').hidden=true
 status.textContent='Reading card and comparing artwork…'
 try{
 let best,high=-1,why=''
 for(let i=0;i<3;i++){
 if(i)await new Promise(ok=>setTimeout(ok,115))
 if(token!==epoch)return
 const c=shot(Math.min(1440,video.videoWidth,video.videoHeight*.75)),q=clarity(c)
 if(q.score>high){best=c;high=q.score;why=q.bad}
 }
 if(why){ready();status.textContent=why;return}
 const file=await new Promise(resolve=>best.toBlob(resolve,'image/jpeg',.96))
 if(token!==epoch)return
 stage.hidden=true
 await identify(file,worker,box,run,$('lensLang').value)
 if(token!==epoch)return
 status.textContent=box.querySelector('section')?'Check the finish for a CAD estimate.':'No clear match. Enter the name and number below, or retry in brighter light.'
 }catch{if(token===epoch)status.textContent='Could not read that frame. Retry or use Mixed Singles.'}
 if(token===epoch){phase='review';$('againLens').hidden=false;status.scrollIntoView({block:'start'})}
 }
 stage.onclick=()=>{if(active&&phase==='aim'&&video.readyState>=2)snap()}
 $('snapCard').style.cssText='width:100%;min-height:54px;font-size:19px'
 $('againLens').onclick=ready;$('snapCard').onclick=snap
 $('openLens').onclick=async()=>{
 if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){status.textContent='Open in Safari or Chrome, or use Mixed Singles below.';return}
 if(!packs[$('lensLang').value]){status.textContent='Catalogue loading. Try again shortly.';return}
 stopLive();active=true;let token=++epoch;phase='opening'
 $('openLens').hidden=$('lensLang').disabled=true;$('closeLens').hidden=false;status.textContent='Opening camera…'
 try{
 const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440}}})
 if(token!==epoch){stream.getTracks().forEach(t=>t.stop());return}
 camStream=stream;const tr=stream.getVideoTracks()[0]
 const caps=tr.getCapabilities?.()||{},modes=caps.focusMode||[]
 canFocus=modes.includes('single-shot')
 let native=caps.zoom?.max>1 && caps.zoom.min<=1
 const settings=()=>tr.getSettings?.()||{}
 function label(){ $('zoomRead').textContent=(native?'Camera zoom ':'Digital crop ')+Number(zoomInput.value).toFixed(1)+'×' }
 zoomInput.min=1;zoomInput.max=native?Math.min(4,caps.zoom.max):2;zoomInput.step=native?caps.zoom.step||.1:.1
 zoomInput.value=native?settings().zoom||1:1;label()
 async function adjust(focus=false){
 if(token!==epoch||phase!=='aim'||busy)return
 busy=true;focusBtn.disabled=zoomInput.disabled=true
 status.textContent=focus?'Refocusing…':'Adjusting zoom…'
 try{
 const z=Number(zoomInput.value)
 if(native||focus){
 const opts={}
 if(native)opts.zoom=z
 if(focus)opts.focusMode='single-shot'
 else if(modes.includes('continuous'))opts.focusMode='continuous'
 await tr.applyConstraints({advanced:[opts]})
 if(token!==epoch)return
 if(native&&!focus&&Math.abs((settings().zoom??1)-z)>.05)throw Error()
 }
 if(!native&&!focus){crop=z;video.style.transform='scale('+crop+')'}
 status.textContent='Hold steady…'
 }catch{
 if(token!==epoch)return
 if(!focus&&native&&(settings().zoom??1)===1){
 native=false;zoomInput.max=2;zoomInput.step=.1;crop=Number(zoomInput.value);video.style.transform='scale('+crop+')'
 }else if(native)zoomInput.value=settings().zoom||1
 status.textContent=focus?'Move back slightly to help focus.':native?'Zoom unavailable.':'Using digital crop.'
 }finally{
 if(token===epoch){label();busy=false;settle=Date.now()+850;focusBtn.disabled=zoomInput.disabled=false}
 }
 }
 zoomInput.disabled=focusBtn.disabled=false
 zoomInput.oninput=label;zoomInput.onchange=()=>adjust();focusBtn.onclick=()=>adjust(true)
 if(modes.includes('continuous'))tr.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{})
 video.srcObject=stream;stage.hidden=false;await video.play()
 if(token!==epoch)return
 status.textContent='Preparing reader…'
 if(!window.Tesseract)await new Promise((ok,no)=>{let s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';s.onload=ok;s.onerror=no;document.head.append(s)})
 if(token!==epoch)return
 const w=await Tesseract.createWorker('eng')
 if(token!==epoch){w.terminate();return}
 worker=w;ready()
 }catch(e){if(token===epoch){stopLive();status.textContent=e.name==='NotAllowedError'?'Allow camera access in Safari or Chrome, or use Mixed Singles below.':'Camera or reader unavailable. Try Mixed Singles below.'}}
 }
}
