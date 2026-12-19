function familyPanel(){
 $('timeline').insertAdjacentHTML('afterend','<details><summary>FAMILY SYNC · BETA</summary><p>Requires your own family server. Open the shared copy before editing. Save changes here when done. Photos stay on this phone.</p><input id=server type=url placeholder="https://your-server.workers.dev" aria-label="Family server"><input id=familyKey autocomplete=off type=password aria-label="Private family key" placeholder="Private family key"><button onclick="syncFamily(false)">Open shared copy</button> <button onclick="syncFamily(true)">Save to family</button><p role=status id=syncNote></p></details>')
 $('server').value=localStorage.ldServer||''
}
familyPanel()
let busyFamily=false
async function syncFamily(push){
 if(busyFamily)return
 busyFamily=true
 let note=$('syncNote'),url=$('server').value.trim().replace(/\/$/,''),key=$('familyKey').value.trim(),snapshot=JSON.stringify(db)
 try{
 if(!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(url)||key.length<32)throw Error('Enter the family server address and private key first.')
 let id='ldRevision:'+url,rev=localStorage.getItem(id)||'0'
 if(push&&!confirm('Share this binder, notes and wishlist with everyone who has the family key?'))return
 note.textContent='Connecting…'
 let r=await fetch(url,{method:push?'PUT':'GET',headers:{Authorization:'Bearer '+key,'If-Match':rev,'Content-Type':'application/json'},body:push?snapshot:undefined,redirect:'error',signal:AbortSignal.timeout(12000)})
 if(r.status===409)throw Error('A newer family copy exists. Export your changes first, then open the shared copy. Nothing overwritten.')
 if(!r.ok)throw Error(r.status===401?'Check the family key.':r.status===413?'Binder too large. Export a backup.':'Server unavailable or not configured.')
 let result=await r.json()
 if(!Number.isSafeInteger(result.rev))throw Error('Unexpected server response.')
 if(!push){
 if(!result.db){note.textContent='Empty family binder. Save to family to start.';return}
 if(JSON.stringify(db)!==snapshot)throw Error('Local changes detected. Retry.')
 let a=result.db
 if(!a.items.every(x=>['name','set','num','finish','cond','date','source'].every(k=>typeof x[k]==='string')&&Number.isSafeInteger(x.qty)&&x.qty>0&&Number.isSafeInteger(x.price)&&x.price>=0)||!a.wish.every(x=>typeof x==='string')||!(a.log||[]).every(x=>typeof x?.summary==='string'&&typeof x.time==='string'))throw Error('Invalid shared copy.')
 if(!confirm('Replace local binder with '+a.items.length+' shared entries? Export local changes first.'))return
 localStorage.ldBeforeSync=snapshot
 let clean={items:a.items,wish:a.wish,notes:String(a.notes||''),log:a.log||[]}
 localStorage.lucadexV2=JSON.stringify(clean);db=clean;lastStack=null;historyView();compare();render(0)
 }
 localStorage.ldServer=url;localStorage.setItem(id,String(result.rev))
 note.textContent=(push?'Saved':'Opened')+' family version '+result.rev+'.'
 }catch(e){note.textContent=e.message||'Sync failed.'}finally{busyFamily=false}
}
