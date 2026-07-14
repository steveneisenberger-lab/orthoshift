import React, { useState, useMemo } from 'react'
import {
  useDB, addClaim, addPatient, addPayment, deletePayment, deleteClaim,
  setClaimStatus, updateClaimLines, updateClaim, uid,
  claimBilled, claimPaid, claimOutstanding, paymentsFor, round2, num, isoToday, STATUSES,
} from '../store.js'
import { C, money, money0, fmtDate, StatusPill, Modal, Field, Empty, STATUS_META } from '../ui.jsx'

// ─── NEW CLAIM FORM ──────────────────────────────────────────────────────────
export function ClaimForm({ onClose, onSaved }) {
  const db = useDB()
  const codes = db.codes
  const [patientId, setPatientId] = useState('')      // '' = new patient
  const [name,  setName]  = useState('')
  const [dob,   setDob]   = useState('')
  const [medId, setMedId] = useState('')
  const [dos,   setDos]   = useState(isoToday())
  const [provider, setProvider] = useState('')
  const [office,   setOffice]   = useState('')
  const [claimNo,  setClaimNo]  = useState('')
  const [notes,    setNotes]    = useState('')
  const [lines,    setLines]    = useState([])
  const [pick,     setPick]     = useState('')
  const [err,      setErr]      = useState('')

  function choosePatient(id) {
    setPatientId(id)
    const p = db.patients.find(x => x.id === id)
    if (p) { setName(p.name); setDob(p.dob || ''); setMedId(p.medicaidId || '') }
    else { setName(''); setDob(''); setMedId('') }
  }
  function addLine() {
    const c = codes.find(x => x.code === pick)
    if (!c) return
    setLines(l => [...l, { key: uid(), code: c.code, description: c.description, tooth: '', fee: num(c.fee) }])
    setPick('')
  }
  const setLine = (key, f, v) => setLines(l => l.map(r => r.key === key ? { ...r, [f]: v } : r))
  const rmLine = key => setLines(l => l.filter(r => r.key !== key))
  const billed = lines.reduce((s, l) => s + num(l.fee), 0)

  function save(submit) {
    setErr('')
    if (!name.trim()) return setErr('Patient name is required.')
    if (!lines.length) return setErr('Add at least one procedure code.')
    let pid = patientId
    if (!pid) {
      const p = addPatient({ name, dob, medicaidId: medId })
      pid = p.id
    }
    addClaim({
      patientId: pid, patientName: name, dob, medicaidId: medId, dos,
      provider, office, claimNumber: claimNo, notes,
      status: submit ? 'submitted' : 'draft',
      lines: lines.map(l => ({ code: l.code, description: l.description, tooth: l.tooth, fee: l.fee })),
    })
    onSaved()
  }

  return (
    <Modal title="New Claim" subtitle="Record a Medicaid claim and its procedure lines" width={640} onClose={onClose}
      footer={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn" onClick={() => save(false)}>Save Draft</button>
        <button className="btn btn-p" onClick={() => save(true)}>Save &amp; Mark Submitted</button>
      </>}>
      {err && <div className="banner banner-w">⚠ {err}</div>}

      <Field label="Patient">
        <select className="inp" value={patientId} onChange={e => choosePatient(e.target.value)}>
          <option value="">➕ New patient…</option>
          {db.patients.map(p => <option key={p.id} value={p.id}>{p.name}{p.medicaidId ? ' · ' + p.medicaidId : ''}</option>)}
        </select>
      </Field>

      <div className="grid2" style={{ marginTop: 14 }}>
        <Field label="Patient Name *"><input className="inp" value={name} onChange={e => setName(e.target.value)} placeholder="Jane Doe" disabled={!!patientId} /></Field>
        <Field label="Date of Birth"><input className="inp" type="date" value={dob} onChange={e => setDob(e.target.value)} disabled={!!patientId} /></Field>
        <Field label="Medicaid ID"><input className="inp" value={medId} onChange={e => setMedId(e.target.value)} placeholder="AB12345C" disabled={!!patientId} /></Field>
        <Field label="Date of Service *"><input className="inp" type="date" value={dos} onChange={e => setDos(e.target.value)} /></Field>
        <Field label="Provider"><input className="inp" value={provider} onChange={e => setProvider(e.target.value)} placeholder="Dr. Smith" /></Field>
        <Field label="Office / Location"><input className="inp" value={office} onChange={e => setOffice(e.target.value)} placeholder="Main office" /></Field>
        <Field label="Claim / Reference #" span><input className="inp" value={claimNo} onChange={e => setClaimNo(e.target.value)} placeholder="Payer or clearinghouse claim #" /></Field>
      </div>

      <div className="sub-t">Procedure Codes</div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <select className="inp" value={pick} onChange={e => setPick(e.target.value)}>
          <option value="">Select a CDT code to add…</option>
          {codes.filter(c => c.active).map(c => <option key={c.code} value={c.code}>{c.code} — {c.description} ({money0(c.fee)})</option>)}
        </select>
        <button className="btn btn-p" onClick={addLine} disabled={!pick}>+ Add</button>
      </div>

      {lines.length > 0 && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="tbl-wrap">
            <table className="t">
              <thead><tr><th>Code</th><th>Description</th><th style={{ width: 70 }}>Tooth</th><th style={{ width: 120 }}>Fee</th><th style={{ width: 36 }}></th></tr></thead>
              <tbody>
                {lines.map(l => (
                  <tr key={l.key}>
                    <td className="code-tag">{l.code}</td>
                    <td className="muted" style={{ fontSize: 12 }}>{l.description}</td>
                    <td><input className="inp inp-sm" style={{ width: 58 }} value={l.tooth} onChange={e => setLine(l.key, 'tooth', e.target.value)} placeholder="—" /></td>
                    <td><input className="inp inp-sm" style={{ width: 100 }} type="number" step="0.01" value={l.fee} onChange={e => setLine(l.key, 'fee', e.target.value)} /></td>
                    <td><button className="btn-gh" style={{ color: C.red }} onClick={() => rmLine(l.key)}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 2px 14px' }}>
        <span className="muted">Total billed</span>
        <span style={{ fontSize: 20, fontWeight: 800, color: C.brandInk }}>{money(billed)}</span>
      </div>

      <Field label="Notes"><textarea className="inp" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional notes…" /></Field>
    </Modal>
  )
}

// ─── CLAIM DETAIL ────────────────────────────────────────────────────────────
export function ClaimDetail({ claimId, onClose }) {
  const db = useDB()
  const claim = db.claims.find(c => c.id === claimId)
  const [payOpen, setPayOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const [payDate, setPayDate] = useState(isoToday())
  const [method, setMethod] = useState('EFT')
  const [reference, setReference] = useState('')
  const [editLines, setEditLines] = useState(false)
  const [draftLines, setDraftLines] = useState(null)

  if (!claim) return null
  const billed = claimBilled(claim)
  const paid = claimPaid(claim)
  const outstanding = claimOutstanding(claim)
  const pays = paymentsFor(claim.id)

  function record() {
    const amt = num(amount)
    if (amt <= 0) return
    addPayment(claim.id, { amount: amt, paidDate: payDate, method, reference })
    setAmount(''); setReference(''); setPayOpen(false)
  }
  function startEdit() {
    setDraftLines(claim.lines.map(l => ({ ...l })))
    setEditLines(true)
  }
  function saveLines() {
    updateClaimLines(claim.id, draftLines.map(l => ({
      ...l, fee: round2(l.fee), allowed: l.allowed === '' || l.allowed == null ? null : round2(l.allowed),
      paid: round2(l.paid || 0), writeOff: round2(l.writeOff || 0),
    })))
    setEditLines(false)
  }
  const setDL = (id, f, v) => setDraftLines(ls => ls.map(l => l.id === id ? { ...l, [f]: v } : l))

  function remove() {
    if (window.confirm('Delete this claim and all its payments? This cannot be undone.')) { deleteClaim(claim.id); onClose() }
  }

  const lineAllocated = claim.lines.reduce((s, l) => s + num(l.paid), 0)
  const reconMismatch = Math.abs(lineAllocated - paid) > 0.01 && lineAllocated > 0

  return (
    <Modal title={claim.patientName} width={680} onClose={onClose}
      subtitle={`DOS ${fmtDate(claim.dos)}${claim.medicaidId ? ' · Medicaid ' + claim.medicaidId : ''}`}
      footer={<>
        <button className="btn btn-d" onClick={remove}>Delete</button>
        <button className="btn btn-p" onClick={onClose}>Done</button>
      </>}>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: -34, marginBottom: 8 }}><StatusPill status={claim.status} /></div>

      <div className="mini3">
        <div className="mini"><div className="mini-l">Billed</div><div className="mini-v">{money(billed)}</div></div>
        <div className="mini"><div className="mini-l">Paid</div><div className="mini-v" style={{ color: C.green }}>{money(paid)}</div></div>
        <div className="mini"><div className="mini-l">Outstanding</div><div className="mini-v" style={{ color: outstanding > 0.01 ? C.amber : C.faint }}>{money(outstanding)}</div></div>
      </div>

      <div className="meta-row">
        {claim.office && <span>🏢 {claim.office}</span>}
        {claim.provider && <span>🩺 {claim.provider}</span>}
        {claim.claimNumber && <span># {claim.claimNumber}</span>}
        {claim.submittedDate && <span>📨 Submitted {fmtDate(claim.submittedDate)}</span>}
      </div>

      {/* Lines */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="sub-t" style={{ margin: '4px 0 9px' }}>Procedure Lines</div>
        {editLines
          ? <button className="btn btn-p btn-sm" onClick={saveLines}>Save Lines</button>
          : <button className="btn-gh" onClick={startEdit}>Reconcile (EOB) ✎</button>}
      </div>
      <div className="card" style={{ marginBottom: reconMismatch ? 8 : 16 }}>
        <div className="tbl-wrap">
          <table className="t">
            <thead><tr><th>Code</th><th>Description</th><th>Tooth</th><th className="num">Fee</th><th className="num">Allowed</th><th className="num">Paid</th><th className="num">Adj/W-O</th></tr></thead>
            <tbody>
              {(editLines ? draftLines : claim.lines).map(l => (
                <tr key={l.id}>
                  <td className="code-tag">{l.code}</td>
                  <td className="muted" style={{ fontSize: 12 }}>{l.description}</td>
                  <td className="muted">{l.tooth || '—'}</td>
                  <td className="num">{money(l.fee)}</td>
                  {editLines ? <>
                    <td className="num"><input className="inp inp-sm num" style={{ width: 82 }} type="number" step="0.01" value={l.allowed ?? ''} placeholder="—" onChange={e => setDL(l.id, 'allowed', e.target.value)} /></td>
                    <td className="num"><input className="inp inp-sm num" style={{ width: 82 }} type="number" step="0.01" value={l.paid ?? 0} onChange={e => setDL(l.id, 'paid', e.target.value)} /></td>
                    <td className="num"><input className="inp inp-sm num" style={{ width: 82 }} type="number" step="0.01" value={l.writeOff ?? 0} onChange={e => setDL(l.id, 'writeOff', e.target.value)} /></td>
                  </> : <>
                    <td className="num muted">{l.allowed == null ? '—' : money(l.allowed)}</td>
                    <td className="num" style={{ color: num(l.paid) > 0 ? C.green : C.faint }}>{money(l.paid)}</td>
                    <td className="num muted">{num(l.writeOff) ? money(l.writeOff) : '—'}</td>
                  </>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {reconMismatch && <div className="banner banner-w" style={{ marginBottom: 16 }}>⚠ Line-level paid ({money(lineAllocated)}) doesn't match recorded payments ({money(paid)}).</div>}

      {/* Payments */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="sub-t" style={{ margin: '4px 0 9px' }}>Payments Received</div>
        {!payOpen && <button className="btn-gh" onClick={() => setPayOpen(true)}>+ Record Payment</button>}
      </div>

      {payOpen && (
        <div className="card" style={{ padding: 16, marginBottom: 14, background: C.panelAlt }}>
          <div className="grid2">
            <Field label="Amount *"><input className="inp" type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" autoFocus /></Field>
            <Field label="Paid Date"><input className="inp" type="date" value={payDate} onChange={e => setPayDate(e.target.value)} /></Field>
            <Field label="Method"><select className="inp" value={method} onChange={e => setMethod(e.target.value)}><option>EFT</option><option>Check</option><option>Other</option></select></Field>
            <Field label="Reference (check/EFT/EOB #)"><input className="inp" value={reference} onChange={e => setReference(e.target.value)} placeholder="Optional" /></Field>
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 }}>
            <button className="btn" onClick={() => setPayOpen(false)}>Cancel</button>
            <button className="btn btn-p" onClick={record}>Save Payment</button>
          </div>
        </div>
      )}

      {pays.length === 0
        ? <div className="muted" style={{ fontSize: 13, padding: '2px 2px 16px' }}>No payments recorded yet.</div>
        : (
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="tbl-wrap">
              <table className="t">
                <thead><tr><th>Date</th><th>Method</th><th>Reference</th><th className="num">Amount</th><th style={{ width: 36 }}></th></tr></thead>
                <tbody>
                  {pays.map(p => (
                    <tr key={p.id}>
                      <td>{fmtDate(p.paidDate)}</td>
                      <td className="muted">{p.method}</td>
                      <td className="muted">{p.reference || '—'}</td>
                      <td className="num" style={{ color: C.green, fontWeight: 600 }}>{money(p.amount)}</td>
                      <td><button className="btn-gh" style={{ color: C.red }} onClick={() => deletePayment(p.id)}>✕</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      {/* Status */}
      <div className="sub-t">Update Status</div>
      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
        {STATUSES.map(st => (
          <button key={st} className="chip" onClick={() => setClaimStatus(claim.id, st)}
            style={claim.status === st ? { background: STATUS_META[st].color, borderColor: STATUS_META[st].color, color: '#fff' } : undefined}>
            {STATUS_META[st].label}
          </button>
        ))}
      </div>
    </Modal>
  )
}

// ─── CLAIMS LIST (exported view) ─────────────────────────────────────────────
export function ClaimsTable({ claims, onOpen }) {
  if (!claims.length) return <Empty icon="📋" title="No claims yet" sub="Create your first claim to start tracking." />
  return (
    <div className="card">
      <div className="tbl-wrap">
        <table className="t">
          <thead><tr><th>Patient</th><th>DOS</th><th>Office</th><th>Provider</th><th className="num">Billed</th><th className="num">Paid</th><th>Status</th></tr></thead>
          <tbody>
            {claims.map(c => (
              <tr key={c.id} className="click" onClick={() => onOpen(c.id)}>
                <td>
                  <div style={{ fontWeight: 600 }}>{c.patientName}</div>
                  {c.medicaidId && <div className="faint" style={{ fontSize: 11 }}>{c.medicaidId}</div>}
                </td>
                <td className="muted">{fmtDate(c.dos)}</td>
                <td className="muted">{c.office || '—'}</td>
                <td className="muted">{c.provider || '—'}</td>
                <td className="num" style={{ fontWeight: 600 }}>{money(claimBilled(c))}</td>
                <td className="num" style={{ fontWeight: 600, color: claimPaid(c) > 0 ? C.green : C.faint }}>{money(claimPaid(c))}</td>
                <td><StatusPill status={c.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function Claims({ setOpenClaim }) {
  const db = useDB()
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return db.claims.filter(c => (filter === 'all' || c.status === filter))
      .filter(c => !q || [c.patientName, c.medicaidId, c.claimNumber, c.provider].some(v => (v || '').toLowerCase().includes(q)))
  }, [db.claims, filter, search])

  const counts = STATUSES.reduce((m, s) => (m[s] = db.claims.filter(c => c.status === s).length, m), {})

  return (
    <div>
      <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
        <input className="search" placeholder="🔍  Search patient, Medicaid ID, claim #…" value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      <div className="chips">
        <button className={'chip' + (filter === 'all' ? ' on' : '')} onClick={() => setFilter('all')}>All · {db.claims.length}</button>
        {STATUSES.map(s => (
          <button key={s} className={'chip' + (filter === s ? ' on' : '')} onClick={() => setFilter(s)}>
            {STATUS_META[s].label}{counts[s] ? ' · ' + counts[s] : ''}
          </button>
        ))}
      </div>

      <ClaimsTable claims={filtered} onOpen={setOpenClaim} />
    </div>
  )
}
