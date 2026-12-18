import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight, Bot, Check, CircleAlert, ClipboardCheck, Gift, LockKeyhole,
  PackageOpen, Pin, PinOff, Printer, RotateCcw, Search, Truck
} from 'lucide-react';
import { forecast } from '../plugin/forecast.mjs';
import { validate } from '../plugin/match.mjs';
import { winterHall } from '../sample/winter-hall.mjs';
import sample from '../sample/holly-house.json';
import captured from '../sample/forecast.json';
import { Stack, Toy } from './art.jsx';
import { Item, Receipts } from './desk.jsx';
import { Modal, ask } from './dialogs.jsx';

const table = [
  ['flexible','Keep open',PackageOpen],
  ['stable','Wrap now',Gift],
  ['waiting','Pending',Truck],
  ['wrapped','Wrapped',LockKeyhole]
];

function startingPoint(drive,large) {
  const stock = large ? winterHall() : null;
  if (JSON.stringify(drive)!==JSON.stringify(validate(stock?.drive ?? sample))) return null;
  if (stock) return {
    source:'Simulation',events:[],forecast:{pending:stock.delta.lost},
    note:`These gifts might miss the handoff: ${stock.delta.lost.join(', ')}. Everything else is here.`
  };
  return { ...captured, source:'Sample replay' };
}

function Delivery({drive,initial,protectedDemo,close,apply}) {
  const [selected,setSelected] = useState(initial?.forecast.pending ?? []);
  const [note,setNote] = useState(initial?.note ?? '');
  const [mode,setMode] = useState('Inventory');
  const [filter,setFilter] = useState('');
  const [model,setModel] = useState(null);
  const [events,setEvents] = useState([]);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  useEffect(()=>{
    if (location.hostname !== '127.0.0.1') return;
    fetch('/api/model').then(r=>r.json()).then(status=>{
      if (status.ready && (!protectedDemo || status.openShell)) setModel(status);
    }).catch(()=>{});
  },[protectedDemo]);
  const fixed = new Set(drive.tags.filter(t=>t.wrapped).map(t=>t.assigned));
  const choices = drive.gifts.filter(g=>!drive.missing.includes(g.id) && !fixed.has(g.id) &&
    `${g.id} ${g.name}`.toLowerCase().includes(filter.toLowerCase()));
  async function run() {
    setBusy(true);
    setEvents([]);
    setError('');
    try {
      const next = mode==='Inventory'
        ? {source:'Simulation',events:[],forecast:{pending:selected}}
        : await ask(drive,note,setEvents,model.openShell,true);
      forecast(drive,next.forecast.pending);
      apply(next);
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <Modal title="Pending delivery" close={busy ? null : close}>
    <div className="filters">{['Inventory','OpenClaw'].map(option=>
      <button key={option} aria-pressed={mode===option} disabled={busy}
        onClick={()=>{setMode(option);setError('');setEvents([]);}}>{option}</button>)}</div>
    {mode==='Inventory' ? <>
      <div className="forecast-search">
        <Search size={16}/><input aria-label="Find unit" value={filter} placeholder="Gift or unit ID" onChange={e=>setFilter(e.target.value)}/>
        <button className="text" disabled={!selected.length} onClick={()=>setSelected([])}>Clear ({selected.length})</button>
      </div>
      <div className="choices">
        {choices.map(g=><label key={g.id}>
          <input type="checkbox" checked={selected.includes(g.id)} aria-label={`Pending ${g.id}`}
            onChange={e=>setSelected(e.target.checked ? [...selected,g.id] : selected.filter(id=>id!==g.id))}/>
          <Item gift={g} stock/>
        </label>)}
        {!choices.length && <p className="muted">No available units match.</p>}
      </div>
    </> : <>
      <label className="field">Delivery note<textarea value={note} disabled={busy} maxLength={500}
        placeholder="The van with G01 might be late. G03 is confirmed." onChange={e=>setNote(e.target.value)}/></label>
      <div className="quiet">{model ? `${model.model} / ${model.openShell ? 'OpenShell' : 'Local'} / Read only` :
        'Local agent offline. Inventory selection is available.'}</div>
      <Receipts events={events} busy={busy}/>
    </>}
    {error && <p className="warning" role="alert">{error}</p>}
    <button className="primary full" disabled={busy || (mode==='Inventory' ? !selected.length : !note.trim() || !model)} onClick={run}>
      {mode==='Inventory' ? <><Truck/>Forecast {selected.length} pending</> : <><Bot/>Run forecast</>}
    </button>
  </Modal>;
}

function BatchSheet({drive,report,gifts,close}) {
  return <Modal title="Wrap list" close={close}>
    <section className="wrap-sheet">
      <h3>{drive.name}</h3>
      <p>Forecast only. Verify pending units before wrapping.</p>
      <p>Pending: {report.pending.join(', ')}</p>
      <p>{report.ifLate} of {report.total} still possible if this delivery falls through.</p>
      {[table[1],table[0],table[2]].map(([key,label])=>report[key].length>0 && <section key={key}>
        <h2>{label} ({report[key].length})</h2>
        {drive.tags.filter(t=>report[key].includes(t.id)).map(t=><div key={t.id}>
          <span className="action-name">{key==='stable' && <span className="tickbox"/>}{label}</span>
          <b>{t.id}</b><span>{gifts[t.assigned].name}</span><code>{t.assigned}</code>
        </div>)}
      </section>)}
    </section>
    <button className="primary full" onClick={()=>window.print()}><Printer/>Print wrap list</button>
  </Modal>;
}

function ForecastBoard({drive,gifts,report,locked,toggle}) {
  const [tab,setTab] = useState(report.flexible.length ? 'flexible' : report.waiting.length ? 'waiting' : 'stable');
  const changes = new Map(report.changes.map(c=>[c.tag,c.to]));
  const rows = drive.tags.filter(t=>report[tab].includes(t.id));
  return <section className="surface forecast-board">
    <div className="wrap-tabs">
      {table.map(([key,label,Icon])=><button key={key} className={key} aria-pressed={tab===key} onClick={()=>setTab(key)}>
        <Icon size={18}/>{locked.length && key==='stable' ? 'Test batch' : label} <b>{report[key].length}</b>
      </button>)}
    </div>
    <div className="wrap-line head"><span>Tag</span><span>On the list</span><span>If late</span><span>Test</span></div>
    {rows.map(t=>{
      const next = changes.get(t.id);
      const tested = locked.includes(t.id);
      return <div key={t.id} className="wrap-line">
        <span className="tag">{t.id}</span>
        <Item gift={gifts[t.assigned]} stock/>
        {changes.has(t.id) ? <div className="proposed"><ArrowRight size={16}/><Item gift={gifts[next]} stock/></div> :
          <span className="muted">{tested ? 'Test wrap' : 'No change'}</span>}
        {tab==='wrapped' ? <LockKeyhole size={17}/> : tab==='waiting' ? <Truck size={17}/> :
          <button className="icon" aria-pressed={tested} title={tested ? `Release ${t.id}` : `Test wrapping ${t.id}`}
            onClick={()=>toggle(t.id)}>{tested ? <PinOff/> : <Pin/>}</button>}
      </div>;
    })}
    {!rows.length && <p className="empty">No tags in this group.</p>}
  </section>;
}

// Follow the pending tag's replacements back to the shelf, then show
// physical handoffs in the order a volunteer could perform them.
function Handoff({drive,baseline,gifts,locked,toggle}) {
  if (baseline.waiting.length!==1 || baseline.changes.length>6) return null;
  const chain=[];
  const owners=new Map(drive.tags.map(t=>[t.assigned,t.id]));
  const moves=new Map(baseline.changes.map(c=>[c.tag,c]));
  let step=moves.get(baseline.waiting[0]);
  while (step?.to && chain.length<moves.size) {
    chain.unshift(step);
    step=moves.get(owners.get(step.to));
  }
  if (chain.length<2 || owners.has(chain[0].to)) return null;
  return <section className="handoff">
    <h2>Backup route</h2>
    <div className="handoff-flow">
      {chain.map(({tag,to})=>{
        const from = owners.get(to);
        const stopped = locked.includes(from);
        return <div className={'handoff-step'+(stopped?' stopped':'')} key={tag}>
          <div className="handoff-top">
            <span>{stopped ? <LockKeyhole size={16}/> : null}{from ?? 'Spare'}</span>
            <ArrowRight size={16}/><strong>{tag}</strong>
          </div>
          <Toy name={gifts[to].name}/>
          <b>{gifts[to].name}</b>
          <small>{to}</small>
          {from && <button className="text" onClick={()=>toggle(from)}>
            {stopped ? <><PinOff/>Undo {from}</> : <><Pin/>Wrap {from}?</>}
          </button>}
        </div>;
      })}
    </div>
  </section>;
}

export function WrapAhead({drive,gifts,large,protectedDemo,back,stale}) {
  const [initial] = useState(()=>startingPoint(drive,large));
  const [record,setRecord] = useState(initial);
  const [locked,setLocked] = useState([]);
  const [dialog,setDialog] = useState(null);
  const close = ()=>setDialog(null);
  const pending = record?.forecast.pending;
  const baseline = useMemo(()=>pending && forecast(drive,pending),[drive,pending]);
  const report = useMemo(()=>locked.length ? forecast(drive,pending,locked) : baseline,[drive,pending,locked,baseline]);
  const loss = report && baseline.ifLate-report.ifLate;
  const matched = drive.tags.every(t=>t.assigned);
  const apply = next=>{ setRecord(next);setLocked([]);close(); };
  const toggle = id=>setLocked(locked.includes(id) ? locked.filter(t=>t!==id) : [...locked,id]);
  const list = pending?.map(id=>`${gifts[id].name} (${id})`).join(', ');
  return <>
    <div className="title wrap-title">
      <div><h1>Wrap ahead</h1><div className="quiet">Approved inventory / Simulation only</div></div><Stack/>
      <div className="commands">
        {report && <button className="secondary" disabled={locked.length>0} onClick={()=>setDialog('print')}><Printer/>Wrap list</button>}
        <button className="primary" disabled={!matched} onClick={()=>setDialog('delivery')}><Truck/>Pending delivery</button>
      </div>
    </div>
    {!matched ? <div><h2>Unmatched tags remain</h2><button className="text" onClick={back}>Return to matching desk<ArrowRight/></button></div>
    : report ? <>
      <div className="wrap-summary" aria-live="polite">
        <div><span>{locked.length?'Test batch':'Wrap now'}</span><b>{report.stable.length}</b></div>
        <div><span>Keep open</span><b>{report.flexible.length}</b></div>
        <div><span>If delivery fails</span><b>{report.ifLate} <small>/ {report.total}</small></b></div>
        <div><span>If all on hand are wrapped</span><b>{report.ifAllWrapped} <small>/ {report.total}</small></b></div>
      </div>
      <div className="workspace">
        <div className="wrap-main">
          {locked.length>0 && <div className={'wrap-test'+(loss ? ' loss':'')} role="status">
            {loss ? <CircleAlert/> : <Check/>}
            <div><strong>{loss ? `${loss} fewer ${loss===1?'match':'matches'} if wrapped` : 'Coverage unchanged'}</strong>
              <p>Test wrap: {locked.join(', ')}. {report.gaps.length>0 && `Unmatched if late: ${report.gaps.join(', ')}.`}</p></div>
            <button className="text" onClick={()=>setLocked([])}><RotateCcw/>Reset test</button>
          </div>}
          <Handoff {...{drive,baseline,gifts,locked,toggle}}/>
          <ForecastBoard key={`${pending.join(',')}:${locked.join(',')}`} {...{drive,gifts,report,locked,toggle}}/>
        </div>
        <aside className="surface review wrap-report">
          <div className="bar"><h2>{record.events.length ? <><Bot/>OpenClaw</> : <><Truck/>Delivery</>}</h2><span className="source">{record.source}</span></div>
          <div className="inside">
            {record.note && <blockquote>{record.note}</blockquote>}
            {pending.length===1 ? <div className="unit"><Toy name={gifts[pending[0]].name}/><b>{list}</b><span>Pending</span></div> :
              <details><summary>{pending.length} pending units</summary><p>{list}</p></details>}
            {!!record.events.length && <button className="receiptLink" onClick={()=>setDialog('tools')}><Bot/>View forecast calls<ArrowRight size={15}/></button>}
            <section className="wrap-conclusion">
              <span className="label">{locked.length ? 'What if?' : 'Largest batch'}</span>
              <h3>{locked.length ? `${report.ifLate} of ${report.total} still possible` : `${report.stable.length} ready to wrap`}</h3>
              <p>{loss ? `Without the test wraps, ${baseline.ifLate} tags could still be covered.` :
                report.ifLate===report.ifAllWrapped ? 'Wrapping everything on hand preserves coverage.' :
                `Keeping these gifts open protects ${report.ifLate-report.ifAllWrapped} more ${report.ifLate-report.ifAllWrapped===1?'match':'matches'} than wrapping everything on hand.`}</p>
              {report.flexible.length>0 && <button className="secondary full" onClick={()=>toggle(report.flexible[0])}>
                <Pin/>Test next wrap: {report.flexible[0]}</button>}
              {!!locked.length && <button className="text full" onClick={()=>setLocked([])}><RotateCcw/>Clear test wraps</button>}
              <div className="quiet"><ClipboardCheck size={16}/>No changes to stock or approvals</div>
              {initial && !protectedDemo && <a className="wrap-switch" href={large ? '?forecast=1' : '?drive=200&forecast=1'}>
                {large ? '12-tag forecast' : '200-tag forecast'} <ArrowRight size={15}/>
              </a>}
            </section>
          </div>
        </aside>
      </div>
    </> : <section className="no-delivery"><PackageOpen/><h2>No pending units selected</h2>
      <button className="text" onClick={()=>setDialog('delivery')}>Select units<ArrowRight/></button></section>}
    {!stale && dialog==='delivery' && <Delivery {...{drive,protectedDemo,apply,close}} initial={record}/>}
    {!stale && dialog==='print' && createPortal(<BatchSheet {...{drive,gifts,report,close}}/>,document.getElementById('root'))}
    {!stale && dialog==='tools' && <Modal title="OpenClaw forecast" close={close}>
      <div className="quiet">{record.source} / {record.model} / {record.openShell?'OpenShell':'Local'}</div>
      <p>{record.note}</p><Receipts events={record.events}/>
    </Modal>}
  </>;
}
