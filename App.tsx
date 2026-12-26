import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import './style.css'

type P={name:string;seller:string;price:number|null;category:string;why:string;bought?:boolean}
type M={role:'user'|'model';text:string;sources?:{uri:string;title:string}[];suggest?:string;suppliers?:{name:string;area:string;phone:string}[]}
function useStored<T>(k:string,init:T){
  const [v,set]=useState<T>(()=>{try{return JSON.parse(localStorage.getItem(k)!)??init}catch{return init}})
  useEffect(()=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}},[k,v])
  return [v,set] as const
}
const rs=(n:number)=>'₹'+n.toLocaleString('en-IN')
function split(t:string){
  const m=t.match(/```json\s*([\s\S]*?)```/)
  let items:P[]=[]
  try{const j=JSON.parse(m![1]);if(Array.isArray(j))items=j}catch{}
  return {body:items.length?t.replace(m![0],''):t,items}
}

const KIT:[string,string[]][]=[
  ['Furniture',['Parlour chair','Facial bed','Mirror aur dressing table','Reception table','Trolley']],
  ['Facial equipment',['Facial steamer','Magnifying lamp','Towel warmer']],
  ['Skincare',['Facial kits','Cleanser, toner, massage cream','Bleach aur de-tan']],
  ['Haircare',['Hair dryer','Straightener','Hair wash unit','Shampoo aur hair spa cream','Scissors aur combs']],
  ['Makeup',['Makeup kit','Brush set']],['Bridal makeup',['Bridal makeup kit','Hair accessories']],
  ['Manicure',['Manicure kit']],['Pedicure',['Pedicure tub aur kit']],
  ['Waxing',['Wax heater','Wax aur strips']],['Threading',['Threading thread aur powder']],
  ['Hygiene',['Sterilizer','Disposable sheets aur gloves','Towels']],
  ['General supplies',['Cotton, tissue, headbands','Storage rack']]]

function App(){
  const [pw,setPw]=useStored('pw','')
  const [chat,setChat]=useStored<M[]>('chat',[])
  const [budget,setBudget]=useStored('budget',0)
  const [list,setList]=useStored<P[]>('list',[])
  const [saved,setSaved]=useStored<P[]>('saved',[])
  const [dark,setDark]=useStored('dark',false)
  const [text,setText]=useState(''),[image,setImage]=useState(''),[busy,setBusy]=useState(false)
  const [err,setErr]=useState(''),[open,setOpen]=useState(false),[approve,setApprove]=useState<number|null>(null)
  const end=useRef<HTMLDivElement>(null)
  useEffect(()=>{document.documentElement.classList.toggle('dark',dark)},[dark])
  useEffect(()=>{end.current?.scrollIntoView({behavior:'smooth'})},[chat,busy])

  const spent=list.filter(p=>p.bought).reduce((s,p)=>s+(p.price||0),0)
  const pending=list.filter(p=>!p.bought).reduce((s,p)=>s+(p.price||0),0)
  const cats:Record<string,number>={}
  list.forEach(p=>cats[p.category]=(cats[p.category]||0)+(p.price||0))

  async function send(t=text){
    if(busy||(!t.trim()&&!image))return
    setBusy(true);setErr('')
    try{
      const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json','x-password':encodeURIComponent(pw)},
        body:JSON.stringify({history:chat,text:t,image,context:{budget,spent,list,saved}})})
      const d=await r.json()
      if(r.status===401)setPw('')
      if(!r.ok)throw new Error(d.error)
      setChat([...chat,{role:'user' as const,text:t||'📷 Photo'},{role:'model' as const,...d}].slice(-40))
      setText('');setImage('')
    }catch(e:any){setErr(e.message)}
    setBusy(false)
  }
  function mic(){
    const S=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition
    if(!S)return setErr('Voice is not supported here. Open in Chrome.')
    const r=new S();r.lang='hi-IN'
    r.onresult=(e:any)=>setText(e.results[0][0].transcript)
    r.onerror=(e:any)=>setErr('Mic error: '+e.error)
    r.start();setErr('Boliye…')
    r.onend=()=>setErr(x=>x==='Boliye…'?'':x)
  }
  async function pick(f?:File){
    if(!f)return
    const b=await createImageBitmap(f),k=Math.min(1,1024/Math.max(b.width,b.height))
    const c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k
    c.getContext('2d')!.drawImage(b,0,0,c.width,c.height)
    setImage(c.toDataURL('image/jpeg',.7).split(',')[1])
  }

  if(!pw)return <form className="p-6 pt-24 flex flex-col gap-3" onSubmit={e=>{e.preventDefault();setPw(new FormData(e.currentTarget).get('p') as string)}}>
    <h1 className="text-3xl">Apsara AI</h1>
    <input name="p" type="password" placeholder="Owner password" required/><button className="p">Open</button></form>

  return <div className="h-dvh flex flex-col max-w-lg mx-auto">
    <header className="p-4" style={{paddingTop:'calc(16px + env(safe-area-inset-top))'}}>
      <div className="flex justify-between items-center"><h1 className="text-2xl">✿ Apsara AI</h1>
        <button aria-label="Light or dark mode" onClick={()=>setDark(!dark)}>{dark?'☀️':'🌙'}</button></div>
      <p>Sarkar, kya chahiye?</p>
      <button className="w-full mt-2 justify-between!" onClick={()=>setOpen(!open)}>
        <span>Budget {rs(budget)}</span><b>Bacha {rs(budget-spent)}</b></button>
    </header>

    <main className="flex-1 overflow-y-auto px-4 space-y-3">
      {open?<section className="space-y-3 pb-4">
        <label className="block">Total budget (₹)<input className="w-full" type="number" min="0" value={budget||''} onChange={e=>setBudget(+e.target.value)}/></label>
        <p>Kharida {rs(spent)}, pending {rs(pending)}</p>
        {Object.entries(cats).map(([c,n])=><p key={c} className="flex justify-between"><span>{c}</span><span>{rs(n)}</span></p>)}
        <h2 className="font-semibold">Shopping list</h2>
        <button onClick={()=>setList([...list,...KIT.flatMap(([category,names])=>names.filter(n=>!list.some(x=>x.name===n)).map(name=>({name,category,seller:'',price:null,why:''})))])}>Poore parlour ki checklist jodein</button>
        {!list.length&&<p>List khali hai. Chat mein product maangiye.</p>}
        {list.map((p,i)=><div key={i} className="p-3 rounded-2xl bg-(--card)">
          <p>{p.bought&&'✓ '}{p.name}{p.seller&&', '+p.seller}</p>
          <button onClick={()=>{setOpen(false);send(p.name+' ka best price compare karo')}}>Price compare</button>
          <label>Final price ₹ <input type="number" min="0" value={p.price??''} onChange={e=>setList(list.map((x,j)=>j===i?{...x,price:+e.target.value}:x))}/></label>
          <div className="flex gap-2 mt-2 flex-wrap">
            {approve===i?<><p className="w-full">Confirm: aapne {rs(p.price||0)} ka order khud place kar diya?</p>
              <button className="p" onClick={()=>{setList(list.map((x,j)=>j===i?{...x,bought:true}:x));setApprove(null)}}>Haan, kharid liya</button>
              <button onClick={()=>setApprove(null)}>Cancel</button></>
            :!p.bought&&<button onClick={()=>setApprove(i)}>Mark as bought</button>}
            <button onClick={()=>{setList(list.filter((_,j)=>j!==i));setApprove(null)}}>Remove</button>
          </div></div>)}
        <h2 className="font-semibold">Saved for later</h2>
        {saved.map((p,i)=><div key={i} className="flex gap-2 items-center"><span className="flex-1">{p.name}</span>
          <button onClick={()=>{setList([...list,p]);setSaved(saved.filter((_,j)=>j!==i))}}>Add to list</button></div>)}
      </section>:<>
        {!chat.length&&<button onClick={()=>send('Parlour ke liye best facial kit find karke do')}>Best facial kit dhoondo</button>}
        {chat.map((m,i)=>{const {body,items}=split(m.text);return <div key={i} className={m.role==='user'?'ml-10':''}>
          <div className={'p-3 rounded-2xl whitespace-pre-wrap '+(m.role==='user'?'bg-(--pink)':'bg-(--card)')}>{body}</div>
          {items.map((p,j)=><article key={j} className="mt-2 p-3 rounded-2xl bg-(--card) border border-(--soft)">
            <b>{p.name}</b><p>{p.seller}, {p.price?rs(p.price)+' (seller page par check karein)':'price nahi mila'}</p><p>{p.why}</p>
            <div className="grid grid-cols-2 gap-2 mt-2">
              <a className="b" target="_blank" rel="noreferrer" href={'https://www.google.com/search?q='+encodeURIComponent(p.name+' '+p.seller)}>View Product</a>
              <button onClick={()=>send('Compare karo price, specs, seller aur delivery: '+p.name)}>Compare</button>
              <button className="p" disabled={list.some(x=>x.name===p.name)} onClick={()=>setList([...list,p])}>{list.some(x=>x.name===p.name)?'In list':'Add to Shopping List'}</button>
              <button disabled={saved.some(x=>x.name===p.name)} onClick={()=>setSaved([...saved,p])}>{saved.some(x=>x.name===p.name)?'Saved':'Save for Later'}</button>
            </div></article>)}
          {m.suppliers?.map((x,j)=><article key={'s'+j} className="mt-2 p-3 rounded-2xl bg-(--card)">
            <b>{x.name}</b><p>{x.area}{x.phone?', '+x.phone:', number nahi mila'}</p>
            <div className="flex gap-2 flex-wrap">
              {x.phone&&<a className="b" href={'tel:'+x.phone}>Call</a>}
              {/^[6-9]/.test(x.phone)&&<a className="b" target="_blank" rel="noreferrer" href={'https://wa.me/91'+x.phone+'?text='+encodeURIComponent('Namaste, beauty parlour ke saaman ka wholesale rate chahiye.')}>WhatsApp</a>}
              <a className="b" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/'+encodeURIComponent(x.name+' '+x.area)}>Map</a>
            </div></article>)}
          {m.sources?.map((s,j)=><a key={j} className="block underline py-1" href={s.uri} target="_blank" rel="noreferrer">Source: {s.title}</a>)}
          {m.suggest&&<iframe title="Google Search suggestions" className="w-full h-16" sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={'<base target="_blank">'+m.suggest}/>}
        </div>})}
        <div className="flex gap-2 flex-wrap pb-2">
          <button disabled={busy} onClick={()=>send('Mumbai aur poore Maharashtra mein beauty parlour saaman ke wholesale supplier aur contact number')}>Suppliers</button>
          <button disabled={busy} onClick={()=>send('Parlour chair ka best price compare karo')}>Chairs</button>
          <button disabled={busy} onClick={()=>send('Facial bed ka best price compare karo')}>Facial bed</button>
          <a className="b" target="_blank" rel="noreferrer" href="https://www.google.com/maps/search/beauty+parlour+equipment+suppliers+in+Mumbai+Maharashtra">Maps par dukaan</a>
        </div>
        {busy&&<p>Dhoond raha hoon…</p>}<div ref={end}/></>}
    </main>

    <footer className="p-3" style={{paddingBottom:'calc(12px + env(safe-area-inset-bottom))'}}>
      {err&&<p role="alert">{err}</p>}
      {image&&<button onClick={()=>setImage('')}>Photo attached ✕</button>}
      <form className="flex gap-2" onSubmit={e=>{e.preventDefault();setOpen(false);send()}}>
        <label aria-label="Upload image" className="min-h-11 flex items-center">📷<input hidden type="file" accept="image/*" onChange={e=>{pick(e.target.files?.[0]);e.target.value=''}}/></label>
        <button type="button" aria-label="Speak" onClick={mic}>🎤</button>
        <input className="flex-1" placeholder="Message likhiye" value={text} onChange={e=>setText(e.target.value)}/>
        <button className="p" disabled={busy}>Send</button>
      </form>
    </footer>
  </div>
}
const l=document.createElement('link');l.rel='manifest';l.href='/manifest.json';document.head.append(l)
navigator.serviceWorker?.register('/sw.js')
createRoot(document.getElementById('root')!).render(<App/>)
