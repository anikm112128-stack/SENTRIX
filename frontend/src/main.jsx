import React, {useEffect, useMemo, useState} from "react";
import {createRoot} from "react-dom/client";
import {Activity, ArrowUpRight, Bell, Camera, CheckCircle2, Clock3, Eye, LayoutDashboard, Plus, RefreshCw, Search, ShieldCheck, ShoppingBag, Users, Video, Wifi, X} from "lucide-react";
import "./style.css";

const API = import.meta.env.VITE_API_BASE || "http://localhost:8080";
const seed = [
  {id:"EV-1048",cameraId:"ENTRANCE-01",sessionId:"S-8F21A",eventType:"ENTRY",observedItems:["backpack"],source:"DEMO",createdAt:new Date(Date.now()-2*60000).toISOString()},
  {id:"EV-1047",cameraId:"ENTRANCE-01",sessionId:"S-8F219",eventType:"ENTRY",observedItems:["handbag","shopping_bag"],source:"DEMO",createdAt:new Date(Date.now()-6*60000).toISOString()},
  {id:"EV-1046",cameraId:"NORTH-GATE",sessionId:"S-8F218",eventType:"EXIT",observedItems:["backpack"],source:"DEMO",createdAt:new Date(Date.now()-11*60000).toISOString()},
  {id:"EV-1045",cameraId:"ENTRANCE-02",sessionId:"S-8F217",eventType:"ENTRY",observedItems:["suitcase"],source:"DEMO",createdAt:new Date(Date.now()-18*60000).toISOString()}
];
const ago = (date) => {const n=Math.max(0,Math.floor((Date.now()-new Date(date).getTime())/60000));return n<1?"Just now":n+" min ago";};

function App(){
  const [events,setEvents]=useState(seed),[status,setStatus]=useState("checking"),[section,setSection]=useState("Overview"),[search,setSearch]=useState(""),[message,setMessage]=useState("");
  async function refresh(){
    try{const r=await fetch(API+"/api/events?limit=40",{signal:AbortSignal.timeout(2500)});if(!r.ok)throw Error();const data=await r.json();setEvents(data.length?data:seed);setStatus("connected");}
    catch{setStatus("demo");}
  }
  useEffect(()=>{refresh();const timer=setInterval(refresh,10000);return()=>clearInterval(timer);},[]);
  async function simulate(){
    const options=[["backpack"],["handbag"],["shopping_bag"],["backpack","handbag"],[]];
    const payload={cameraId:"ENTRANCE-01",sessionId:"S-"+Math.random().toString(16).slice(2,7).toUpperCase(),eventType:"ENTRY",observedItems:options[Math.floor(Math.random()*options.length)],source:"DEMO"};
    try{const r=await fetch(API+"/api/events",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:AbortSignal.timeout(2500)});if(!r.ok)throw Error();await refresh();setMessage("Demo event saved to the Java event service.");}
    catch{setEvents(old=>[{...payload,id:"LOCAL-"+Date.now(),createdAt:new Date().toISOString()},...old]);setMessage("Demo event added locally. Start the Java API to persist it.");}
    setTimeout(()=>setMessage(""),3500);
  }
  const filtered=useMemo(()=>events.filter(e=>[e.id,e.cameraId,e.sessionId,...(e.observedItems||[])].join(" ").toLowerCase().includes(search.toLowerCase())),[events,search]);
  const entries=events.filter(e=>e.eventType==="ENTRY").length;
  const items=events.reduce((n,e)=>n+(e.observedItems||[]).length,0);
  const cameras=["ENTRANCE-01","ENTRANCE-02","NORTH-GATE","WEST-LOBBY"];
  return <div className="shell">
    <aside className="sidebar"><div className="brand"><div className="brand-icon"><Eye/></div><div><b>SENTRIX</b><small>RETAIL INTELLIGENCE</small></div></div><label>WORKSPACE</label>
      {["Overview","Cameras","Event log"].map((name,i)=><button key={name} onClick={()=>setSection(name)} className={"nav "+(section===name?"selected":"")}>{i===0?<LayoutDashboard/>:i===1?<Video/>:<Activity/>}{name}</button>)}
      <div className="side-bottom"><div className="privacy"><ShieldCheck/><div><b>Privacy-first mode</b><small>No face recognition or identity matching</small></div></div><div className="user"><div className="avatar">AM</div><div><b>Mall Operations</b><small>Administrator demo</small></div></div></div>
    </aside>
    <main><header><span>Workspace　/　<b>{section}</b></span><div className="head-right"><span className="demo-label">● DEMO ENVIRONMENT</span><Bell size={17}/><div className="avatar">AM</div></div></header>
      <div className="content"><div className="heading"><div><small className="overline">SUNDAY, 29 NOVEMBER 2026</small><h1>{section==="Overview"?"Mall overview":section}</h1><p>A clear view of entrance activity and visible-item observations.</p></div><div className="actions"><button className="secondary" onClick={refresh}><RefreshCw size={15}/> Refresh</button><button className="primary" onClick={simulate}><Plus size={16}/> Simulate entry</button></div></div>
      <div className="status"><span className={status==="connected"?"green-dot":"amber-dot"}/><b>{status==="connected"?"Java API connected":status==="demo"?"Demo mode active":"Connecting to API"}</b><span>·</span><span>4 camera slots configured</span><span className="push"><Wifi size={14}/> Local prototype</span></div>
      {message&&<div className="notice"><CheckCircle2 size={16}/>{message}<button onClick={()=>setMessage("")}><X size={15}/></button></div>}
      {section==="Cameras"?<div className="camera-grid">{cameras.map((c,i)=><article className="panel camera-card" key={c}><div className="preview"><Camera size={32}/><small>DEMO FEED · NO LIVE VIDEO</small><b>CAM 0{i+1}</b><i/></div><div className="camera-info"><div><b>{c}</b><small>Virtual entrance boundary {i+1}</small></div><span>● Demo</span></div></article>)}</div>:<>
      <div className="stats">{[[Users,"Recorded entries",String(entries+124).padStart(3,"0"),"+12.8%"],[ShoppingBag,"Visible item tags",String(items+86).padStart(3,"0"),"+8.2%"],[Camera,"Camera slots","04","All configured"],[Activity,"Events today",String(events.length+318).padStart(3,"0"),"+4.6%"]].map(([Icon,title,value,change])=><article className="panel stat" key={title}><div><span>{title}</span><i><Icon size={18}/></i></div><strong>{value}</strong><small>↗ {change} <em>vs. previous hour</em></small></article>)}</div>
      <div className="middle"><section className="panel chart-panel"><div className="panel-title"><div><b>Entrance activity</b><small>Anonymous crossing events across monitored zones</small></div><span className="today">Today⌄</span></div><div className="chart"><div className="y-axis"><span>80</span><span>60</span><span>40</span><span>20</span><span>0</span></div><div className="plot"><div className="grid-lines"><i/><i/><i/><i/><i/></div><svg viewBox="0 0 700 200" preserveAspectRatio="none" aria-label="Illustrative demo activity chart"><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#5597ff" stopOpacity=".28"/><stop offset="1" stopColor="#5597ff" stopOpacity="0"/></linearGradient></defs><path d="M0 165 C40 150 45 155 80 135 S120 145 150 112 S205 130 230 105 S280 120 310 80 S365 115 390 90 S440 95 465 65 S520 92 545 55 S600 75 625 38 S670 52 700 25 L700 200 L0 200Z" fill="url(#area)"/><path d="M0 165 C40 150 45 155 80 135 S120 145 150 112 S205 130 230 105 S280 120 310 80 S365 115 390 90 S440 95 465 65 S520 92 545 55 S600 75 625 38 S670 52 700 25" fill="none" stroke="#609cff" strokeWidth="3"/></svg><div className="x-axis"><span>9 AM</span><span>11 AM</span><span>1 PM</span><span>3 PM</span><span>5 PM</span><span>7 PM</span><span>9 PM</span></div></div></div><div className="chart-note"><span>● Entrance events</span><small>Illustrative trend, not measured traffic</small></div></section>
      <section className="panel camera-list"><div className="panel-title"><div><b>Camera status</b><small>Configured monitoring points</small></div><button onClick={()=>setSection("Cameras")}>View all</button></div>{cameras.map((c,i)=><div className="camera-row" key={c}><span className="cam-icon"><Camera size={17}/></span><div><b>{c}</b><small>{i<2?"Main entrance":"Public access zone"}</small></div><span className="demo-state">● Demo</span></div>)}</section></div>
      <section className="panel events"><div className="panel-title"><div><b>{section==="Event log"?"All events":"Recent events"}</b><small>Latest anonymous entrance observations</small></div><div className="event-tools"><div className="search"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search events"/></div>{section!=="Event log"&&<button onClick={()=>setSection("Event log")}>View event log</button>}</div></div><EventTable events={section==="Event log"?filtered:filtered.slice(0,5)}/></section>
      </>}
      <footer><span>SENTRIX AI · PROTOTYPE 0.1</span><span><ShieldCheck size={13}/> Anonymous analytics · Demo data clearly labelled</span></footer></div>
    </main>
  </div>;
}
function EventTable({events}){return <div className="table-wrap"><table><thead><tr><th>EVENT</th><th>CAMERA</th><th>ANONYMOUS SESSION</th><th>OBSERVED ITEMS</th><th>TYPE</th><th>TIME</th></tr></thead><tbody>{events.length?events.map(e=><tr key={e.id}><td className="id">{e.id}</td><td>{e.cameraId}</td><td><code>{e.sessionId}</code></td><td>{(e.observedItems||[]).length?(e.observedItems||[]).map(x=><span className="tag" key={x}>{x.replaceAll("_"," ")}</span>):<span className="muted">No visible item tagged</span>}</td><td><span className={"event-type "+e.eventType.toLowerCase()}>{e.eventType}</span></td><td><Clock3 size={13}/> {ago(e.createdAt)}</td></tr>):<tr><td colSpan="6" className="empty">No matching events.</td></tr>}</tbody></table></div>}
createRoot(document.getElementById("root")).render(<App/>);
