import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Eye, LockKeyhole, Play, RotateCcw, Timer, Undo2 } from 'lucide-react';
import { Ribbon, Stack } from './art.jsx';
import { Item } from './desk.jsx';
import { Changes } from './dialogs.jsx';
import { compare } from './compare.mjs';
import { plan } from '../plugin/match.mjs';
import sample from '../sample/holly-house.json';
import turn from '../sample/turn.json';
import { winterHall } from '../sample/winter-hall.mjs';
import './trial.css';

export function Comparison({ drive, draft, hold, proposal }) {
  const scores = compare(drive,draft.delta,hold,proposal);
  const extra = scores.relay.matches - scores.direct.matches;
  const saved = scores.ranked.reprints - scores.relay.reprints;
  return <>
    <h3>{extra ? `${extra} more ${extra === 1 ? 'match' : 'matches'} than direct swaps` : 'Same coverage as direct swaps'}</h3>
    <table className="score">
      <thead><tr><th>Plan</th><th>Matched</th><th>First choice</th><th>New labels</th></tr></thead>
      <tbody>{[['direct','Direct only'],['ranked','Rank first'],['relay','Gift Relay']].map(([key,label]) =>
        <tr key={key}><th>{label}</th><td>{scores[key].matches}</td><td>{scores[key].first}</td><td>{scores[key].reprints}</td></tr>)}</tbody>
    </table>
    <p>{saved ? `${saved} fewer labels to print than the rank-first plan.` : 'Both full searches need the same number of new labels.'}</p>
    <p className="muted">Direct swaps fill open tags from spare stock. Rank first reshuffles all movable gifts by wish-list order. Gift Relay prioritizes existing assignments after coverage.</p>
    <p className="quiet"><LockKeyhole size={14}/>All three preserve wrapped gifts and holds.</p>
  </>;
}

export function trialUrl(large, manual) {
  const url = new URL(location.href);
  url.search = '';
  if (large) url.searchParams.set('drive','200');
  if (manual) url.searchParams.set('trial','1');
  return url.href;
}

function Clock({start, end}) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!start || end) return;
    const id = setInterval(() => setNow(performance.now()),100);
    return () => clearInterval(id);
  }, [start,end]);
  return <span className="clock"><Timer size={20}/>{start ? (Math.max(0,(end ?? now)-start)/1000).toFixed(1) : '0.0'} s</span>;
}

function Exercise({ large, reset }) {
  const [{ drive, delta, proposal, gifts, baseline, note }] = useState(() => {
    const { drive, delta, note } = large ? winterHall() : { drive:sample, delta:turn.delta, note:turn.note };
    return { drive, delta, note, proposal:plan(drive,delta), gifts:Object.fromEntries(drive.gifts.map(g=>[g.id,g])),
      baseline:drive.tags.map(t => delta.lost.includes(t.assigned) ? null : t.assigned) };
  });
  const [start, setStart] = useState(null);
  const [stop, setStop] = useState(null);
  const [moves, setMoves] = useState([]);
  const assigned = [...baseline];
  for (const [index,unit] of moves) {
    const current = assigned.indexOf(unit);
    if (current !== -1) assigned[current] = null;
    assigned[index] = unit;
  }
  const gaps = drive.tags.flatMap((t,i)=>assigned[i] ? [] : [i]);
  const changed = assigned.filter((id,i)=>id && id !== drive.tags[i].assigned).length;
  const target = proposal.matched;
  const matched = assigned.length - gaps.length;
  const hit = matched === target;
  const finished = stop || hit;
  function give(i,unit) {
    if (finished) return;
    if (!assigned.includes(unit) && matched + 1 === target) setStop(performance.now());
    setMoves([...moves,[i,unit]]);
  }
  return <>
    <header><div className="wrap nav">
      <a className="brand" href={trialUrl(large,false)}><Ribbon/>Gift Relay</a>
      <a href={trialUrl(large,false)}><ArrowLeft size={16}/>Matching desk</a>
    </div></header>
    <main className="wrap trial">
      <div className="title"><h1>Beat the clock</h1><Stack/></div>
      <div className="trialbar">
        <b>{drive.name}</b><span>{matched} / {assigned.length} matched</span>
        <span>{moves.length} moves</span><Clock start={start} end={stop}/>
      </div>
      {!start ? <section>
        <h2>Can you cover {target} wish tags?</h2>
        <blockquote>{note}</blockquote>
        <p>{drive.tags.filter(t=>t.wrapped).length} gifts are wrapped and cannot move. Only gifts on a tag's wish list count.</p>
        <div className="actions">
          <button className="primary" onClick={()=>setStart(performance.now())}><Play/>Start trial</button>
          <a className="secondary" href={trialUrl(!large,true)}>{large ? 12 : 200} tags</a>
        </div>
      </section> : !finished ? <section>
        <div className="trial-actions">
          <h2>Open tags ({gaps.length})</h2>
          <button className="text" disabled={!moves.length} onClick={()=>setMoves(moves.slice(0,-1))}><Undo2/>Undo</button>
          <button className="text" onClick={()=>setStop(performance.now())}><Eye/>Reveal plan</button>
        </div>
        {gaps.map(i => <div className="open-tag" key={drive.tags[i].id}>
          <h3>{drive.tags[i].id}</h3>
          <div>{drive.tags[i].wishes.map(unit=>{
            const owner = drive.tags[assigned.indexOf(unit)];
            const missing = delta.lost.includes(unit);
            return <button key={unit} disabled={missing || owner?.wrapped} onClick={()=>give(i,unit)}
              aria-label={`Give ${unit} to ${drive.tags[i].id}`}>
              <Item gift={gifts[unit]} stock/>
              {missing ? 'Cancelled' : owner?.wrapped ? <><LockKeyhole/>Wrapped</> :
                owner ? <>From {owner.id}<ArrowRight/></> : <><Check/>Spare</>}
            </button>;
          })}</div>
        </div>)}
      </section> : <section>
        <h2>{hit ? `You matched ${matched} tags in ${((stop-start)/1000).toFixed(1)} seconds` : `Trial stopped at ${matched} matches`}</h2>
        {hit && <p>Your plan needs {changed} new labels. Gift Relay needs {proposal.changes.filter(c=>c.to).length}.</p>}
        <div className="actions">
          <button className="primary" onClick={reset}><RotateCcw/>Try again</button>
          <a className="secondary" href={trialUrl(!large,true)}>{large ? 12 : 200} tags</a>
        </div>
        <h2>Gift Relay</h2>
        <Changes changes={proposal.changes} gifts={gifts}/>
      </section>}
      <footer>Practice drive only. No names, scores or times are sent or saved.</footer>
    </main>
  </>;
}

export function Trial({large}) {
  const [round,setRound] = useState(0);
  return <div className="trialPage"><Exercise key={round} large={large} reset={()=>setRound(round+1)}/></div>;
}
