import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bot, Check, Download, Gift, LockKeyhole, Printer, RotateCcw, Upload, X } from 'lucide-react';
import { Receipts, Item } from './desk.jsx';
import sample from '../sample/holly-house.json';
import turn from '../sample/turn.json';
import { validate } from '../plugin/match.mjs';

export function Modal({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-label={title} onCancel={e => { e.preventDefault(); close?.(); }}
    onClick={e => e.target === ref.current && close?.()}>
    <div><div className="bar"><h2>{title}</h2>{close && <button title="Close" className="icon" onClick={close}><X/></button>}</div>
      <div className="inside">{children}</div>
    </div>
  </dialog>;
}

async function ask(drive, note, show) {
  const response = await fetch('/api/turn', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ drive, note }) });
  if (!response.ok) throw Error((await response.json()).error);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  const events = [];
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = (buffer + value).split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      const part = JSON.parse(line);
      if (part.error) throw Error(part.error);
      if (part.event) {
        events.push(part.event);
        show([...events]);
      }
      if (part.delta) return { source: 'Live run', events, note, delta: part.delta, model: part.model };
    }
  }
  throw Error('Local connection closed before staging.');
}

export function Update({ drive, draft, preselect, stage, close }) {
  const [ready, setReady] = useState(null);
  const [busy, setBusy] = useState(false);
  const [events, setEvents] = useState([]);
  const isSample = JSON.stringify(drive) === JSON.stringify(validate(sample));
  const [mode, setMode] = useState(preselect ? 'Stock' : 'OpenClaw');
  const [note, setNote] = useState(isSample ? turn.note : '');
  const [selected, setSelected] = useState(preselect ? [preselect] : []);
  const [error, setError] = useState('');
  useEffect(() => {
    if (location.hostname !== '127.0.0.1') return setReady(false);
    fetch('/api/model').then(r => r.json()).then(r => setReady(r.ready)).catch(() => setReady(false));
  }, []);
  const run = async () => {
    setError('');
    setEvents([]);
    setBusy(true);
    try {
      if (mode === 'OpenClaw') stage(await ask(drive, note, setEvents));
      else {
        const lost = selected.filter(id => !drive.missing.includes(id));
        const back = selected.filter(id => drive.missing.includes(id));
        stage({ source: 'Manual', events: [], delta: { lost, back } });
      }
    } catch (e) {
      setError(e.message);
    } finally { setBusy(false); }
  };
  return <Modal title="New update" close={busy ? null : close}>
    <div className="filters">
      {['OpenClaw', 'Stock'].map(f => <button key={f} disabled={busy} aria-pressed={mode === f}
        onClick={() => { setMode(f); setError(''); setEvents([]); }}>{f}</button>)}
    </div>
    {mode === 'OpenClaw' ? <>
      <label className="field">Coordinator note
        <textarea disabled={busy} maxLength={500} value={note} placeholder="G02 is no longer coming."
          onChange={e => setNote(e.target.value)}/>
      </label>
      <div className="quiet">{ready ? `Local Ollama / ${turn.model}` : ready === null ? 'Checking local model...' : 'Local model offline. Stock selection is available.'}</div>
      {isSample && !ready && <button className="secondary full" onClick={() => stage({ ...turn, source: 'Sample replay' })}>Load recorded sample</button>}
      <Receipts events={events} busy={busy}/>
    </> : <div className="choices">
      {drive.gifts.map(g => {
        const wrapped = drive.tags.some(t => t.wrapped && t.assigned === g.id);
        return <label key={g.id}>
          <input type="checkbox" disabled={wrapped} checked={selected.includes(g.id)}
            onChange={e => setSelected(e.target.checked ? [...selected, g.id] : selected.filter(id => id !== g.id))}/>
          <Item gift={g} stock/>{wrapped ? <LockKeyhole size={16}/> : drive.missing.includes(g.id) ? 'Return' : 'Cancel'}
        </label>;
      })}
    </div>}
    {draft && !busy && <p className="muted">A new draft replaces the current proposal.</p>}
    {error && <p role="alert" className="warning">{error}</p>}
    <button className="primary full" onClick={run} disabled={busy || mode === 'OpenClaw' && (!ready || !note.trim()) || mode === 'Stock' && !selected.length && drive.tags.every(t => t.assigned)}>
      {mode === 'OpenClaw' ? <><Bot/>Run OpenClaw</> : <><Gift/>Calculate matches</>}
    </button>
  </Modal>;
}

export function Changes({ changes, gifts }) {
  const name = id => id ? `${gifts[id].name} (${id})` : 'Unmatched';
  return changes.map(c => <div className="move" key={c.tag}>
    <b>{c.tag}</b><span>{name(c.from)}</span><ArrowRight size={15}/><span>{name(c.to)}</span>
  </div>);
}

export function Approval({ draft, proposal, gifts, close, approve }) {
  return <Modal title="Review plan" close={close}>
    {['lost','back'].map(key => draft.delta[key].length > 0 && <p key={key}>
      <b>{key === 'lost' ? 'Cancelled' : 'Returned'}:</b> {draft.delta[key].map(id => `${gifts[id].name} (${id})`).join(', ')}
    </p>)}
    <p>{proposal.matched} of {proposal.drive.tags.length} matched. {proposal.changes.length} changes.</p>
    <Changes changes={proposal.changes} gifts={gifts}/>
    {proposal.shortage && <p className="warning">Unmatched after approval: {proposal.drive.tags.filter(t => !t.assigned).map(t => t.id).join(', ')}</p>}
    <div className="actions"><button className="secondary" onClick={close}>Back</button>
      <button className="primary" onClick={approve}><Check/>{proposal.shortage ? 'Approve with gaps' : 'Approve plan'}</button></div>
  </Modal>;
}

export function TagDialog({ tag, gifts, draft, toggle, close }) {
  return <Modal title={`Wish tag ${tag.id}`} close={close}>
    <p>Wishes in preference order</p>
    {tag.wishes.map(g => <div key={g} className="reason"><Item gift={gifts[g]} stock/>{tag.assigned === g && 'Current'}</div>)}
    {draft ? <p className="muted">Wrap status is frozen during review.</p> :
      <button className="primary full" onClick={toggle} disabled={!tag.assigned}>
        <LockKeyhole/>{tag.wrapped ? 'Mark unwrapped' : 'Mark wrapped'}</button>}
  </Modal>;
}

export function DriveDialog({ drive, close, replace }) {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null);
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(drive, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gift-relay.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  return <Modal title="Manage drive" close={close}>
    <h3>{drive.name}</h3><p>{drive.tags.length} tags / {drive.gifts.length} gifts</p>
    <button className="secondary full" onClick={download}><Download/>Export approved drive</button>
    <label className="secondary full file"><Upload/>Import JSON
      <input type="file" accept=".json" onChange={async e => {
        const file = e.target.files[0];
        if (!file) return;
        setError('');
        setPending(null);
        try {
          if (file.size > 800000) throw Error('Use a file under 800 KB.');
          setPending({ drive: validate(JSON.parse(await file.text())) });
        } catch (err) { setError(err.message); }
      }}/>
    </label>
    <button className="secondary full" onClick={() => { setPending({ drive: sample, sample: true }); setError(''); }}><RotateCcw/>Reset sample</button>
    {error && <p className="warning" role="alert">{error}</p>}
    {pending && <><p>Replace the current drive, activity and proposal with {pending.drive.name} ({pending.drive.tags.length} tags)?</p>
      <button className="primary full" onClick={() => replace(pending)}>Replace drive</button></>}
  </Modal>;
}

export function Print({ drive, gifts, ids, close }) {
  const tags = drive.tags.filter(t => ids.includes(t.id) && t.assigned);
  return <Modal title="Print tags" close={close}>
    <div className="sheet">
      {tags.map(t => <div className="labelCard" key={t.id}>
        <span>{drive.name}</span><b>{t.id}</b><Item gift={gifts[t.assigned]} stock/>
      </div>)}
    </div>
    <button className="primary full" disabled={!tags.length} onClick={() => window.print()}><Printer/>Print {tags.length} tags</button>
  </Modal>;
}
