import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Boxes, ChevronDown, History, House, LayoutGrid, Plus, Printer, RotateCcw, Timer, Tags, Gift, ScanLine } from 'lucide-react';
import { Ribbon, Stack } from './art.jsx';
import { Board, Complete, Item, Metrics, Receipts, Review } from './desk.jsx';
import { Approval, Changes, DriveDialog, Modal, Print, Recovery, TagDialog, Update } from './dialogs.jsx';
import { plan, validate } from '../plugin/match.mjs';
import { Trial, Comparison, trialUrl } from './trial.jsx';
import { Boundary } from './boundary.jsx';
import { WrapAhead } from './wrap-ahead.jsx';
import { Packing, Rehearsal } from './packing.jsx';
import { winterHall } from '../sample/winter-hall.mjs';
import winterTurn from '../sample/winter-replay.mjs';
import sample from '../sample/holly-house.json';
import turn from '../sample/turn.json';
import protectedTurn from '../entry/openshell-turn.json';
import './style.css';
import './responsive.css';
import './wrap-ahead.css';

const params = new URLSearchParams(location.search);
const large = params.get('drive') === '200';
const protectedDemo = !large && params.get('openshell') === '1';
const replay = protectedDemo ? protectedTurn : large ? winterTurn : turn;
const key = protectedDemo ? 'gift-relay-openshell-v1' : large ? 'gift-relay-winter-v1' : 'gift-relay-desk-v1';
const views = { 'Matching desk': LayoutGrid, 'Wrap ahead':Gift, Inventory: Boxes, Activity: History };
const desk = Object.keys(views)[0];
function fresh() {
  const drive = large ? winterHall().drive : sample;
  const draft = { ...replay, source:'Sample replay' };
  return { drive: validate(drive), draft, hold: [], log: [], sample:true };
}

function stored() {
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : fresh();
}
function Nav({ view, setView, drive, manage }) {
  return <header><div className="wrap nav">
    <button className="brand" onClick={() => setView(desk)}><Ribbon/>Gift Relay</button>
    <nav>{Object.entries(views).map(([name, Icon]) =>
      <button key={name} aria-current={view === name ? 'page' : undefined} onClick={() => setView(name)}>
        <Icon/>{name}
      </button>)}</nav>
    <button className="house" onClick={manage} title="Manage drive"><House/><span>{drive.name}</span><ChevronDown size={15}/></button>
  </div></header>;
}

function Inventory({ drive, begin }) {
  const [filter, setFilter] = useState('All');
  const owners = new Map(drive.tags.map(t => [t.assigned, t]));
  const status = id => drive.missing.includes(id) ? 'Missing' : owners.has(id) ?
    (owners.get(id).wrapped ? 'Wrapped' : 'Assigned') : 'Spare';
  const list = drive.gifts.filter(g => filter === 'All' || status(g.id) === filter);
  return <section className="surface inventory">
    <div className="bar"><h2>Approved stock</h2>
      <select aria-label="Filter stock" value={filter} onChange={e => setFilter(e.target.value)}>
        {['All','Assigned','Wrapped','Missing','Spare'].map(s => <option key={s}>{s}</option>)}
      </select></div>
    {list.map(g => <div className="stock" key={g.id}>
      <Item gift={g} stock/><span>{owners.get(g.id)?.id}</span><span>{status(g.id)}</span>
      <button className="text" disabled={owners.get(g.id)?.wrapped} onClick={() => begin(g.id)}>
        {drive.missing.includes(g.id) ? 'Return' : 'Cancel'}
      </button>
    </div>)}
    {!list.length && <p className="empty">No gifts in this group.</p>}
  </section>;
}

function Activity({ log, gifts, receipt, print }) {
  return <section className="surface activity"><div className="bar"><h2>Approved activity</h2></div>
    {!log.length && <p className="empty">No changes approved yet.</p>}
    {log.map(entry => <article key={entry.at}>
      <div className="quiet">{new Date(entry.at).toLocaleString('en-US')} / {entry.source}</div>
      {entry.note && <p>{entry.note}</p>}
      {entry.delta && <p>{[...entry.delta.lost.map(id => `${id} cancelled`), ...entry.delta.back.map(id => `${id} returned`)].join(', ')}</p>}
      {entry.hold?.length > 0 && <p>Held: {entry.hold.join(', ')}</p>}
      <Changes gifts={gifts} changes={entry.changes}/>
      {!!entry.events?.length && <button className="text" onClick={() => receipt(entry)}>View tool calls</button>}
      {entry === log[0] && entry.changes.some(c => c.to) &&
        <button className="text" onClick={() => print(entry.changes.map(c => c.tag))}>Print changed tags</button>}
    </article>)}
  </section>;
}

function App() {
  const [state, setState] = useState(stored);
  const [view, setView] = useState(params.get('forecast')==='1' ? 'Wrap ahead' : desk);
  const [dialog, setDialog] = useState(null);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState('');
  const { drive, draft, hold, log } = state;
  const latestBatch = log.find(entry=>entry.delta);
  const proposal = useMemo(() => draft ? plan(drive, { ...draft.delta, hold }) : null,[drive,draft,hold]);
  const gifts = Object.fromEntries(drive.gifts.map(g => [g.id, g]));
  const close = () => setDialog(null);
  const update = id => setDialog({ type: 'update', id });
  const print = ids => setDialog({ type: 'print', ids });
  const packing = () => setDialog({ type:'packing' });
  const receipt = record => setDialog({ type: 'receipt', record });
  const navigate = name => {
    const url = new URL(location.href);
    if (name==='Wrap ahead') url.searchParams.set('forecast','1');
    else url.searchParams.delete('forecast');
    history.replaceState(null,'',url);
    setView(name);
  };
  useEffect(() => {
    const changed = e => { if (e.key === key) setStale(true); };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);
  function save(next) {
    if (stored().rev !== state.rev) return setStale(true);
    const value = { ...state, ...next, rev: crypto.randomUUID() };
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      setError('Could not store this change. Check browser storage.');
      close();
      return;
    }
    setState(value);
    close();
    navigate(desk);
  }
  function stage(record, locks = []) {
    if (record.model && !record.delta.lost.length && !record.delta.back.length && drive.tags.every(t => t.assigned)) {
      throw Error('OpenClaw found no stock change. Check the gift ID or select the item in Stock.');
    }
    plan(drive, { ...record.delta, hold:locks });
    save({ draft: record, hold:locks });
  }
  function commit(next, entry) {
    save({ drive: validate(next), draft: null, hold: [], log: [{ ...entry, at: Date.now() }, ...log].slice(0, 40) });
  }
  function wrap(tag) {
    const tags = drive.tags.map(t => t === tag ? { ...t, wrapped: !t.wrapped } : t);
    commit({ ...drive, tags }, { note: `${tag.id} marked ${tag.wrapped ? 'unwrapped' : 'wrapped'}`, changes: [], source: 'Manual' });
  }
  return <>
    <Nav view={view} setView={navigate} drive={drive} manage={() => setDialog({ type: 'drive' })}/>
    <main className="wrap">
      {view === 'Wrap ahead' ? <WrapAhead {...{drive,gifts,large,protectedDemo,stale}} back={()=>navigate(desk)}/> : <>
      <div className="title">
        <div><h1>{view}</h1>
          {view === desk && state.sample !== false && <div className="deskLinks">
            <a href={trialUrl(large,true)}><Timer size={15}/>Try by hand</a>
            <a href={trialUrl(!large,false)}><Tags size={15}/>{large ? '12-tag drive' : '200-tag drive'}</a>
            <a href={large ? '?drive=200&handoff=1' : '?handoff=1'}><ScanLine size={15}/>Check old labels</a>
          </div>}
        </div><Stack/>
        <div className="commands">
          <button className="secondary" disabled={!drive.tags.some(t => t.assigned)} onClick={() => print(drive.tags.map(t => t.id))}
            title="Print approved tags"><Printer/>Print tags</button>
          <button className="primary" onClick={() => update()}><Plus/>New update</button>
        </div>
      </div>
      {error && <p role="alert" className="warning">{error}</p>}
      {view === desk ? <>
        <Metrics drive={proposal?.drive ?? drive} draft={draft}/>
        <div className="workspace">
          <Board key={draft ? 'review' : 'current'} {...{ drive, gifts, draft, proposal, hold }}
            toggleHold={id => save({ hold: hold.includes(id) ? hold.filter(h => h !== id) : [...hold, id] })}
            openTag={tag => setDialog({ type: 'tag', tag })}/>
          {draft ? <Review {...{ draft, proposal, gifts, hold }} compare={() => setDialog({type:'compare'})} clearHolds={() => save({ hold: [] })}
            recover={() => setDialog({type:'recover'})}
            editStock={() => setDialog({type:'update',correction:true})}
            discard={() => save({ draft: null, hold: [] })} approve={() => setDialog({ type: 'approve' })}
            receipt={() => receipt(draft)} proof={() => setDialog({type:'proof'})} release={() => update()}/> :
            <Complete last={log[0]} drive={drive} update={() => update()} print={print}
              packing={latestBatch?.changes.length ? packing : null} showActivity={() => setView('Activity')}/>}
        </div>
      </> : view === 'Inventory' ? <Inventory drive={drive} begin={update}/> :
        <Activity {...{ log, gifts, receipt, print }}/>}
      </>}
    </main>
    {stale ? <Modal title="Drive updated in another tab">
      <button className="primary full" onClick={() => location.reload()}><RotateCcw/>Reload drive</button>
    </Modal> : <>
      {dialog?.type === 'drive' && <DriveDialog drive={drive} close={close}
        replace={d => save(d.sample ? fresh() : { drive:d.drive, draft:null, sample:false, hold:[], log:[] })}/>}
      {dialog?.type === 'compare' && <Modal close={close} title="Compare plans">
        <Comparison {...{ drive, draft, hold, proposal }}/>
      </Modal>}
      {dialog?.type === 'recover' && <Recovery {...{ proposal, hold, gifts, close }}/> }
      {dialog?.type === 'update' && <Update {...{ drive, draft, stage, close, large, hold, replay, protectedDemo }} preselect={dialog.id} correction={dialog.correction}/>}
      {dialog?.type === 'tag' && <TagDialog {...{ draft, gifts, close }} tag={dialog.tag} toggle={() => wrap(dialog.tag)}/>}
      {dialog?.type === 'receipt' && <Modal close={close} title="OpenClaw tool calls">
        <div className="quiet">{dialog.record.source} / {dialog.record.model}</div>
        <p>{dialog.record.note}</p><Receipts events={dialog.record.events}/>
        {dialog.record.proof && <button className="text" onClick={()=>setDialog({type:'proof',record:dialog.record})}>Original OpenShell receipt</button>}
      </Modal>}
      {dialog?.type === 'proof' && <Boundary close={close} record={dialog.record ?? draft}/>}
      {dialog?.type === 'approve' && <Approval {...{ draft, gifts, proposal, close, hold }}
        approve={check => commit(proposal.drive, { ...draft, changes: proposal.changes, hold, check })}/>}
      {dialog?.type === 'packing' && <Modal title="Packing check" close={close}>
        <Packing drive={drive} batch={latestBatch} storageKey={key}/>
      </Modal>}
      {dialog?.type === 'print' && <Print {...{ drive, gifts, close }} ids={dialog.ids}/>}
    </>}
  </>;
}
createRoot(document.getElementById('root')).render(params.get('handoff')==='1' ? <Rehearsal large={large}/> :
  params.get('trial') === '1' ? <Trial large={large}/> : <App/>);
