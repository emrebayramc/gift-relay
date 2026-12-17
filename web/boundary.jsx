import { ChevronDown, CircleCheck, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Modal } from './dialogs.jsx';
import './boundary.css';

export function Boundary({record,close}) {
  const { proof } = record;
  const replay = record.source === 'Sample replay';
  return <Modal title="NVIDIA OpenShell" close={close}>
    <div className="proof">
      <div className="quiet"><ShieldCheck size={18}/>{replay ? 'Recorded run' : 'Original run'} / {proof.version} / {proof.box}</div>
      <h3>Draft only</h3>
      <p>Policy revision {proof.revision}. Same worker, same {proof.labels} labels, two destinations.</p>
      <details className="policy">
        <summary>Effective policy <ChevronDown size={16}/></summary>
        <pre>{JSON.stringify(proof.policy,null,2)}</pre>
      </details>
      <div className="decision">
        <strong><CircleCheck size={19}/>Draft written</strong>
        <code>{proof.draft}</code>
        <div className="manifest">{proof.manifest.map(row => <span key={row.tag}>{row.tag} : {row.unit}</span>)}</div>
      </div>
      <div className="decision blocked">
        <strong><LockKeyhole size={18}/>Approval blocked: {proof.denied}</strong>
        <code>{proof.approval}</code>
        <span>Test destination absent after {proof.syscall}. Worker and folder owner: UID {proof.guestUid}. Mode {proof.ownerMode}.</span>
      </div>
      <div className="decision">
        <strong><CircleCheck size={19}/>Host verified draft on readback</strong>
        <code>SHA-256: {proof.sha256}</code>
      </div>
      <div className="quiet">This receipt covers the original proposal, before any human edits or holds.</div>
    </div>
  </Modal>;
}
