(()=>{
const q=s=>document.querySelector(s),pass=q('#pass'),nav=q('nav'),view=q('#view')
if(!pass||!nav||q('#dock'))return
let style=document.createElement('style')
style.textContent=`
body{background:#f7f6f0;color:#182f38;max-width:980px;padding:18px clamp(12px,4vw,36px) 70px;font-family:system-ui,sans-serif}
header{font-size:26px;letter-spacing:-1px}header svg{background:#163d45;border-radius:11px;padding:5px;width:44px;height:40px}header small{color:#356356;letter-spacing:1.5px}
body #pass{background:#c2eedb;color:#163c38;border:1.5px solid #285e52;box-shadow:0 4px #aad8c6;margin:16px 0;padding:18px 20px;border-radius:24px;position:relative;overflow:hidden}
#pass:after,.deck{display:none!important}#pass #rank{display:block;margin-top:21px;font-size:13px;line-height:1.5;color:#1f4944}#pass #stats{font-size:14px;color:#315e55}#pass small{font:750 11px system-ui;letter-spacing:1.7px}#pass #count{color:#123c36;font-weight:850}
#pass progress{height:10px;border-radius:10px;overflow:hidden;background:#ffffffc9;accent-color:#176e59}#pass progress::-webkit-progress-bar{background:#ffffffc9}#pass progress::-webkit-progress-value{background:#177b65;border-radius:16px}
#ill{position:absolute;right:2%;top:6px;width:min(38%,183px);height:119px;pointer-events:none}
body nav{display:grid;grid-template-columns:repeat(4,1fr);background:#fffefaef;border:1px solid #cddad4;box-shadow:0 3px 6px #18352d0c;margin:14px 0 12px;border-radius:18px;gap:0;isolation:isolate}
body nav button,body nav button.active{color:#31545a;background:transparent;min-height:44px;transition:color .18s;font-weight:720;font-size:clamp(12px,3.4vw,15px)}
body nav button.active{color:white}body nav:before{position:absolute;content:'';background:#16574e;border-radius:13px;inset:5px auto 5px 5px;width:calc((100% - 10px)/4);transform:translateX(var(--pos,0));transition:transform .26s cubic-bezier(.2,.8,.25,1);z-index:-1}
body :is(input,select,textarea,button,details){color:#1e4041;background:#fffefa;border-color:#cddbd3;border-radius:14px}
body :is(input,select,textarea){font-size:16px;min-height:46px}
body :is(button,summary){touch-action:manipulation;transition:transform .16s ease;cursor:pointer}button:active{transform:scale(.97)}
body :is(label,small,p,summary),#filters label,#loading,#view p[style],body details>summary[style],footer{color:#415e5c!important}
body :is(button.primary,button.active):not(nav button){background:#16574e;color:white}
body a{color:#116057}body :focus-visible{outline:3px solid #7356bc;outline-offset:2px}
#dock{display:flex;gap:8px;align-items:center;margin:10px 0}#dock button{padding:11px 5px;min-height:46px;flex:1;font-size:13px;font-weight:bold}#dock button:first-child{background:#ffdb8a;border-color:#d8ad5b;color:#523714}
body>details[hidden]{display:none!important}body>details:not([hidden]){display:block!important;margin:8px 0;padding:12px}body>details summary{font:700 13px system-ui}
#filters{grid-template-columns:1fr 1.14fr}#filters select{padding-inline:6px}#loading{font-size:12px;margin:8px 0}#view h2{letter-spacing:-.8px;font-size:24px;margin:18px 0 12px}
#view :is(.card,.panel,.tile,.item),#matches button{background:#fffefa;color:#1e4041}
@media(prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
`
document.head.append(style)
pass.insertAdjacentHTML('beforeend',`<svg id="ill" aria-hidden="true" viewBox="0 0 180 136"><ellipse cx="96" cy="116" rx="67" ry="8" fill="#90cbb4"/><g stroke="#183f41" stroke-width="3" stroke-linejoin="round"><g transform="rotate(-19 82 76)"><rect x="40" y="22" width="71" height="94" rx="10" fill="#f9bbad"/><rect x="47" y="29" width="57" height="79" rx="5" fill="#fff5cb"/></g><g transform="rotate(11 115 70)"><rect x="78" y="12" width="74" height="102" rx="10" fill="#fffdf0"/><rect x="84" y="19" width="62" height="74" rx="6" fill="#a7b7f7"/><path d="m115 29 10 18 19 4-15 14 2 20-17-9-19 8 4-20-13-15 20-2z" fill="#ffe276"/><path d="M107 55v4m14-4v4m-10 5q4 5 8 0M91 103h23m6 0h9" fill="none" stroke-linecap="round"/></g><path d="M41 5l4 12 12 4-12 4-4 12-4-12-12-4 12-4zM159 81l3 9 9 3-9 3-3 10-3-10-9-3 9-3z" fill="#ffdc78" stroke-width="2"/></g></svg>`)
pass.after(nav)
const dock=document.createElement('div');dock.id='dock';dock.innerHTML='<button>Scan card</button><button>Collection tools</button>';nav.after(dock)
const panels=[...document.querySelectorAll('body>details')],lens=q('#quickLens')
let mode=''
function change(v){
 mode=v;panels.forEach(p=>{const visible=v==='tools'?p!==lens:v==='scan'&&p===lens;if(!visible)p.open=false;p.hidden=!visible})
 if(lens&&mode==='scan')lens.open=true
 ;[...dock.children].forEach((b,i)=>{const active=mode===['scan','tools'][i];b.setAttribute('aria-expanded',active);b.textContent=active?'Close '+(i?'tools':'scanner'):i?'Collection tools':'Scan card'})
}
change('')
dock.children[0].onclick=()=>change(mode==='scan'?'':'scan')
dock.children[1].onclick=()=>change(mode==='tools'?'':'tools')
for(let p of panels)p.addEventListener('toggle',()=>{if(p.open&&p.hidden)change(p===lens?'scan':'tools')})
const sync=()=>{let idx=[...nav.children].findIndex(e=>e.classList.contains('active'));nav.style.setProperty('--pos',Math.max(0,idx)*100+'%');[...nav.children].forEach((e,i)=>e.setAttribute('aria-pressed',String(idx===i)))}
new MutationObserver(sync).observe(nav,{childList:true});sync()
nav.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;e.stopPropagation();let i=[...nav.children].indexOf(b);change('');render(i);nav.children[i]?.focus({preventScroll:true});if(nav.getBoundingClientRect().top<=6)nav.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})},true)
})()
