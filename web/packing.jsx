import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CircleAlert, CircleCheck, Play, Printer, ScanLine, ShieldCheck, Undo2 } from 'lucide-react';
import { compareLabel, labelBatch } from '../plugin/labels.mjs';
import { plan } from '../plugin/match.mjs';
import sample from '../sample/holly-house.json';
import { winterHall } from '../sample/winter-hall.mjs';
import turn from '../entry/openshell-turn.json';
import { Ribbon, Stack, Toy } from './art.jsx';
import './packing.css';

const outcomes={
  retired:'Remove old label', wrong:'Wrong gift', repeat:'Already checked',
  outside:'Not in batch', match:'Correct label'
};
const sources={
  live:'OpenShell rechecked at approval', recorded:'Recorded OpenShell draft / Local comparison',
  edited:'Manually revised batch', local:'Local approval'
};

function savedChecks(key,at,labels) {
  if (!key) return [];
  try {
    const last=JSON.parse(sessionStorage.getItem(key));
    if (last?.at===at && Array.isArray(last.checked)) {
      return labels.filter(row=>last.checked.includes(row.tag)).map(row=>row.tag);
    }
  } catch { /* The checklist still works without browser storage. */ }
  return [];
}

export function Packing({drive,batch,storageKey}) {
  const {changes,at,check}=batch;
  const {remove,labels}=labelBatch(changes);
  const gifts=Object.fromEntries(drive.gifts.map(g=>[g.id,g]));
  const rehearsal=!storageKey;
  const key=storageKey && `${storageKey}-labels`;
  const example=rehearsal && changes.find(c=>c.from && c.to && drive.tags.some(t=>t.assigned===c.from));
  const [tag,setTag]=useState(example?.tag ?? '');
  const [unit,setUnit]=useState(example?.from ?? '');
  const [checked,setChecked]=useState(()=>savedChecks(key,at,labels));
  const [result,setResult]=useState(null);
  const [unsaved,setUnsaved]=useState(false);
  const first=useRef(null);
  const second=useRef(null);
  const gaps=changes.filter(c=>!c.to).length;
  function save(next) {
    setChecked(next);
    if (!key) return;
    try {
      sessionStorage.setItem(key,JSON.stringify({at,checked:next}));
      setUnsaved(false);
    } catch { setUnsaved(true); }
  }
  function inspect(e) {
    e.preventDefault();
    const pair=compareLabel(drive,changes,checked,tag,unit);
    setResult({...pair,tag,unit});
    if (pair.kind==='match') save([...checked,tag]);
    if (pair.kind==='retired' || pair.kind==='wrong') {
      setUnit('');
      second.current.focus();
    } else {
      setTag('');
      setUnit('');
      first.current.focus();
    }
  }
  const input=(label,ref,value,set)=> <label>{label}<input ref={ref} value={value} autoComplete="off"
    onChange={e=>set(e.target.value.trim().toUpperCase())} pattern="[A-Z0-9][A-Z0-9_\-]{0,11}"
    onKeyDown={e=>{
      if (e.key==='Enter' && ref===first) {
        e.preventDefault();
        second.current.select();
      }
    }} required/></label>;
  return <section className="packing">
    <div className="pack-bar">
      <div><h2>{drive.name}</h2><div className="quiet">
        {check==='live' && <ShieldCheck size={16}/>}
        {rehearsal ? batch.source : sources[check] ?? 'Approved batch'}
      </div></div>
      <button className="secondary" onClick={()=>window.print()}><Printer/>Print recall list</button>
    </div>
    <div className="pack-counts">
      <span>Remove <b>{remove.length}</b></span><span>Reprint <b>{labels.length}</b></span>
      <span>Checked <b>{checked.length} / {labels.length}</b></span>
    </div>
    {gaps>0 && <p className="pack-gap">{gaps} {gaps===1?'tag has':'tags have'} no replacement. Remove the old label without printing a new one.</p>}
    <form onSubmit={inspect} className="pair-form">
      {input('Tag ID',first,tag,setTag)}
      {input('Gift ID',second,unit,setUnit)}
      <button className="primary" disabled={!tag || !unit}><ScanLine/>Check pair</button>
    </form>
    <div role="status" className={`pair-result ${result?.kind ?? 'idle'}`}>
      {result ? <>
        {result.kind==='match' ? <CircleCheck/> : <CircleAlert/>}
        <div><strong>{outcomes[result.kind]}: {result.tag} / {result.unit}</strong>
          <div>{result.message}</div></div>
      </> : <><ScanLine/><span>{labels.length ? 'Ready for a label' : 'Removal only. No new labels.'}</span></>}
    </div>
    {unsaved && <p className="warning">Checks are only available until this window closes.</p>}
    <table className="recall">
      <thead><tr><th>Tag</th><th>Remove</th><th>Replacement</th><th>Check</th></tr></thead>
      <tbody>{changes.map(({tag:id,from,to})=>
        <tr key={id} className={result?.tag===id ? 'current' : ''}>
          <th scope="row">{id}</th>
          <td>{from ? <><b>{from}</b><small>{gifts[from].name}</small></> : 'None'}</td>
          <td>{to ? <div><Toy name={gifts[to].name}/><span><b>{to}</b><small>{gifts[to].name}</small></span></div> :
            <strong className="warning">No replacement</strong>}</td>
          <td>{to ? checked.includes(id) ? <button className="icon" title={`Undo check ${id}`}
            onClick={()=>{save(checked.filter(t=>t!==id));setResult(null);}}>
              <CircleCheck/><Undo2/>
            </button> : <>
              <button className="icon start-pair" title={`Check tag ${id}`} onClick={()=>{
                setTag(id);setUnit('');setResult(null);second.current.focus();
              }}><ScanLine/></button><span className="blank-check"/>
            </> : 'N/A'}</td>
        </tr>
      )}</tbody>
    </table>
    {checked.length>0 && checked.length===labels.length && <p className="quiet"><CircleCheck size={18}/>All replacement pairs checked.</p>}
    {check==='live' && <p className="quiet">Draft SHA-256: {batch.proof.sha256.slice(0,16)}</p>}
  </section>;
}

export function Rehearsal({large}) {
  const [result]=useState(()=>{
    const {drive,delta}=large ? winterHall() : {drive:sample,delta:turn.delta};
    return plan(drive,delta);
  });
  const desk=large ? '?drive=200' : '?openshell=1';
  return <div className="trialPage rehearsal">
    <header><div className="wrap nav">
      <a className="brand" href={desk}><Ribbon/>Gift Relay</a>
      <a href={desk}><ArrowLeft size={16}/>Matching desk</a>
    </div></header>
    <main className="wrap">
      <div className="title"><div><h1>Packing check</h1>
        <div className="deskLinks">
          <a href={large?'?handoff=1':'?drive=200&handoff=1'}>{large?'12-tag':'200-tag'} rehearsal<ArrowRight size={15}/></a>
          {!large && <a href={desk}><ShieldCheck size={15}/>OpenShell receipt</a>}
          {location.hostname==='emrebayramc.github.io' && <a href="./entry/packing-check.mp4"><Play size={15}/>Watch live run (52s)</a>}
        </div></div><Stack/></div>
      <Packing drive={result.drive} batch={{changes:result.changes,source:large ?
        'Rehearsal / Simulated van cancellation' : 'Rehearsal / Recorded OpenShell draft'}}/>
    </main>
  </div>;
}
