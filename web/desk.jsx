import { useState } from 'react';
import {
  ArrowRight, Bot, Check, ChevronDown, CircleAlert, CircleCheck, Gift, LockKeyhole,
  PackageCheck, Pin, PinOff, Play, Printer, Search, Tags, Undo2, X, ChartNoAxesColumn, Pencil, ShieldCheck, ScanLine
} from 'lucide-react';
import { Toy } from './art.jsx';

export function Metrics({ drive, draft }) {
  const covered = drive.tags.filter(t => t.assigned).length;
  const total = drive.tags.length;
  const wrapped = drive.tags.filter(t => t.wrapped).length;
  const stock = drive.gifts.length - drive.missing.length;
  return <section className="metrics" aria-label={draft ? 'Proposed totals' : 'Drive totals'}>
    {[
      [Tags, 'Wish tags', total, 'blue'],
      [CircleCheck, draft ? 'Projected matches' : 'Matched', covered, 'green'],
      [PackageCheck, 'Wrapped', wrapped, 'gold'],
      [Gift, 'Spare gifts', stock - covered, 'pink']
    ].map(([Icon, label, val, color]) =>
      <div key={label}><span className={'medallion ' + color}><Icon size={23}/></span>
        <div><span>{label}</span><b>{val}{Icon === CircleCheck && <small> / {total}</small>}</b></div>
      </div>)}
  </section>;
}

export function Item({ gift, lost = false, stock = false }) {
  if (!gift) return <span className="item warning"><CircleAlert size={18}/>Unmatched</span>;
  return <span className={'item' + (lost ? ' lost' : '')} title={gift.id}>
    <Toy name={gift.name}/><span>{gift.name}{stock && <small>{gift.id}</small>}</span>
  </span>;
}

export function Board({ drive, gifts, draft, proposal, hold, toggleHold, openTag }) {
  const [filter, setFilter] = useState(drive.tags.length > 40 && proposal?.changes.length ? 'Changes' : 'All');
  const showIds = new Set(drive.gifts.map(g=>g.name)).size < drive.gifts.length;
  const [search, setSearch] = useState(null);
  const changes = new Map(proposal?.changes.map(c => [c.tag, c]));
  const filters = draft ? ['All', 'Changes', 'Wrapped'] : ['All', 'Unwrapped', 'Wrapped'];
  const active = filters.includes(filter) ? filter : 'All';
  const tags = drive.tags.filter(t => {
    if (active === 'Changes' && !changes.has(t.id) && !hold.includes(t.id)) return false;
    if (active === 'Unwrapped' && t.wrapped || active === 'Wrapped' && !t.wrapped) return false;
    return !search || [t.id, ...t.wishes, ...t.wishes.map(g => gifts[g].name)]
      .some(v => v.toLowerCase().includes(search.toLowerCase()));
  });
  return <section className="board surface">
    <div className="bar">
      {search === null ? <><h2>Wish tags</h2><div className="filters">
        {filters.map(f => <button key={f} aria-pressed={active === f} onClick={() => setFilter(f)}>
          {f}{f === 'Changes' ? ` (${changes.size})` : ''}</button>)}
      </div></> : <input autoFocus value={search} placeholder="Search tags or gifts" aria-label="Search tags or gifts"
        onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Escape' && setSearch(null)}/>}
      <button className="icon" title={search === null ? 'Search' : 'Close search'} onClick={() => setSearch(search === null ? '' : null)}>
        {search === null ? <Search/> : <X/>}
      </button>
    </div>
    <div className="row head"><span>Tag</span><span>Current gift</span><span>{draft ? 'Proposed gift' : 'Other wishes'}</span><span>{draft ? 'Hold' : 'Status'}</span></div>
    {tags.map(t => {
      const change = changes.get(t.id);
      const pinned = hold.includes(t.id);
      const lost = draft?.delta.lost.includes(t.assigned);
      const fixed = !t.assigned || t.wrapped || lost;
      const tip = pinned ? 'Release' : 'Hold';
      return <div className={'row ' + (change ? 'changed' : '')} key={t.id}>
        <button className="taglink" title={`View ${t.id}`} onClick={() => openTag(t)}>
          <span className="tag">{t.id}</span></button>
        <Item gift={gifts[t.assigned]} lost={lost} stock={showIds}/>
        {draft ? <div className="proposed">
          {change ? <><ArrowRight size={17}/><Item gift={gifts[change.to]} stock={showIds}/></> :
            <span className="muted">{t.wrapped ? 'Wrapped' : pinned ? 'On hold' : 'No change'}</span>}
        </div> : <span className="muted">{t.wishes.filter(g => g !== t.assigned).map(g => gifts[g].name).join(', ') || 'None'}</span>}
        {t.wrapped ? <span className="fixed" title="Wrapped"><LockKeyhole size={16}/></span> :
          draft ? fixed ? <span className="fixed">{lost ? <CircleAlert color="#c1422f" size={17}/> : null}</span> :
            <button className={'icon hold ' + (pinned ? 'held' : '')} title={`${tip} ${t.id}`} aria-pressed={pinned} onClick={() => toggleHold(t.id)}>
              {pinned ? <PinOff/> : <Pin/>}
            </button> :
            <button className="icon hold" title={`Wrap ${t.id}`} disabled={!t.assigned} onClick={() => openTag(t)}><Gift/></button>}
      </div>;
    })}
    {!tags.length && <p className="empty">No tags match this filter.</p>}
  </section>;
}

function eventLabel({ name, result }) {
  if (result.error) return result.error;
  if (name === 'relay_stock') return result.total ? `${result.stock.length} references in ${result.total} units` : `Checked ${result.stock.length} gifts`;
  if (name === 'relay_forecast') return `${result.wrapNow.length} to wrap, ${result.keepOpen.length} to keep open`;
  if (name === 'relay_solve') return `Matched ${result.matched} of ${result.total} tags`;
  if (result.receipt) return `Draft saved. Approval write: ${result.receipt.denied}`;
  return 'Staged for review';
}

export function Receipts({ events, busy = false }) {
  return <div className="events" aria-live="polite">
    {events.map((event, i) =>
      <details key={i}><summary>
        {event.result.error ? <CircleAlert size={17} className="warning"/> : <CircleCheck size={17}/>}
        <span><code>{event.name}</code>{eventLabel(event)}</span><ChevronDown size={15}/>
      </summary><pre>{JSON.stringify(event, null, 2)}</pre></details>)}
    {busy && <div className="busy"><Bot size={20}/>OpenClaw is working...</div>}
  </div>;
}

function Deficit({ shortage, gifts, drive, recover }) {
  const returns = shortage.blocked.filter(id => drive.missing.includes(id));
  const large = shortage.tags.length > 5 || shortage.blocked.length > 5;
  const detail = <>
    <p>{shortage.tags.join(', ')}: {shortage.tags.length} {shortage.tags.length === 1 ? 'tag' : 'tags'} but only {shortage.gifts.length} usable {shortage.gifts.length === 1 ? 'gift' : 'gifts'}
      {shortage.gifts.length ? ` (${shortage.gifts.map(id => large ? id : gifts[id].name).join(', ')})` : ''}.</p>
    {shortage.blocked.map(id => <div className="reason" key={id}>
      {gifts[id].name} {id} <b>{drive.missing.includes(id) ? 'Missing' :
        drive.tags.some(t => t.wrapped && t.assigned === id) ? 'Wrapped' : 'On hold'}</b>
    </div>)}
    {returns.length > 0 && <p>Recover {returns.map(id => `${gifts[id].name} (${id})`).join(' or ')} for one more match.</p>}
  </>;
  return <div className="deficit">
    <strong>{shortage.gap} still unmatched</strong>
    {large ? <details><summary>{shortage.tags.length} tags, {shortage.gifts.length} usable gifts <ChevronDown size={16}/></summary>{detail}</details> : detail}
    <button className="text" onClick={recover}>Find minimum returns<ArrowRight size={15}/></button>
  </div>;
}

export function Review({ draft, proposal, gifts, hold, discard, approve, receipt, release, clearHolds, compare, recover, editStock, proof }) {
  const { changes, matched, direct, shortage, drive } = proposal;
  const { note, events, delta, source } = draft;
  const total = drive.tags.length;
  return <aside className="surface review">
    <div className="bar"><h2>{events.length ? <Bot size={23}/> : <Gift size={22}/>}{events.length ? 'OpenClaw' : 'Stock update'}</h2>
      <span className="source">{source}</span></div>
    <div className="inside">
      {note && <blockquote>{note}</blockquote>}
      {['lost','back'].map(key => {
        const status = key === 'lost' ? 'cancelled' : 'returned';
        const list = delta[key].map(id => <div className={'delta ' + key} key={id}>
          {key === 'lost' ? <CircleAlert/> : <CircleCheck/>}{gifts[id].name} {status} <code>{id}</code>
        </div>);
        return list.length > 3 ? <details className="stocklist" key={key}>
          <summary className={'delta ' + key}>{list.length} gifts {status}<ChevronDown size={15}/></summary>{list}
        </details> : list;
      })}
      <div className="reviewlinks">
        {!!events.length && <button className="receiptLink" onClick={receipt}>
          <Play size={15}/>View {events.length} tool calls<ArrowRight size={15}/>
        </button>}
        <button className="receiptLink" onClick={editStock}><Pencil size={15}/>Edit stock</button>
      </div>
      {draft.proof && <button className="boundary" onClick={proof}>
        <ShieldCheck size={18}/>{hold.length || source === 'Corrected' ? 'Original OpenShell receipt' : 'OpenShell receipt'}<ArrowRight size={15}/>
      </button>}
      <div className="outcome" aria-live="polite">
        <span className="label">{hold.length ? 'What if?' : 'Proposed plan'}</span>
        <h3>{matched === total ? `All ${total} wishes covered` : `${matched} of ${total} wishes covered`}</h3>
        <div className="bargraph" aria-label={`${direct} current matches, ${matched} proposed matches`}>
          {drive.tags.map((t, i) => <i key={t.id} className={i < direct ? 'base' : i < matched ? 'gain' : ''}/>)}
        </div>
        <p>{direct} <ArrowRight size={15}/> {matched} matches <span>/</span> {changes.length} {changes.length === 1 ? 'change' : 'changes'}</p>
        {!!hold.length && <button className="text" onClick={clearHolds}><Undo2 size={14}/>Clear holds ({hold.join(', ')})</button>}
        {shortage && <Deficit shortage={shortage} gifts={gifts} drive={drive} recover={recover}/>}
        <div className="quiet"><LockKeyhole size={15}/>{drive.tags.filter(t => t.wrapped).length} wrapped gifts untouched</div>
        <button className="text compare" onClick={compare}><ChartNoAxesColumn/>Compare plans</button>
      </div>
      <div className="actions">
        <button className="secondary" onClick={discard}>Discard</button>
        <button className="primary" onClick={approve}><Check/>Review plan</button>
      </div>
      {source === 'Sample replay' && <button className="text rerun" onClick={release}>Run a new update</button>}
    </div>
  </aside>;
}

export function Complete({ last, drive, update, print, showActivity, packing }) {
  const changed = last?.changes.filter(c => c.to).map(c => c.tag);
  const count = drive.tags.filter(t => !t.assigned).length;
  return <aside className="surface review">
    <div className="bar"><h2><Bot size={23}/>OpenClaw</h2></div>
    <div className="inside">
      <h3>{last?.changes.length ? 'Plan approved' : 'Drive status'}</h3>
      <p>{count ? `${count} unmatched` : `All ${drive.tags.length} wishes covered`}</p>
      {last?.check==='live' && <div className="quiet"><ShieldCheck size={16}/>OpenShell rechecked at approval</div>}
      {packing && <button className="secondary full" onClick={packing}><ScanLine/>Check labels</button>}
      {!!changed?.length && <button className="primary full" onClick={() => print(changed)}>
        <Printer/>Print {changed.length} changed tags</button>}
      {last && <button className="text" onClick={showActivity}>View activity <ArrowRight size={15}/></button>}
      <button className="secondary full" onClick={update}>New update</button>
    </div>
  </aside>;
}
