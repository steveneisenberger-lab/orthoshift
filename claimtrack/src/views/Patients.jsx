import React, { useState, useMemo } from 'react'
import { useDB, addPatient, updatePatient, deletePatient, claimBilled, claimPaid } from '../store.js'
import { C, money, fmtDate, initials, StatusPill, Modal, Field, Empty } from '../ui.jsx'

function PatientModal({ patient, onClose, onOpenClaim }) {
  const db = useDB()
  const claims = useMemo(
    () => db.claims.filter(c => c.patientId === patient.id || (!c.patientId && c.patientName === patient.name))
      .sort((a, b) => (b.dos || '').localeCompare(a.dos || '')),
    [db.claims, patient])
  const [edit, setEdit] = useState(false)
  const [form, setForm] = useState({ name: patient.name, dob: patient.dob || '', medicaidId: patient.medicaidId || '', phone: patient.phone || '', notes: patient.notes || '' })

  const billed = claims.reduce((s, c) => s + claimBilled(c), 0)
  const paid = claims.reduce((s, c) => s + claimPaid(c), 0)

  function save() { updatePatient(patient.id, form); setEdit(false) }
  function remove() {
    if (claims.length) { alert('This patient has claims. Delete or reassign their claims first.'); return }
    if (window.confirm('Delete this patient?')) { deletePatient(patient.id); onClose() }
  }

  return (
    <Modal title={patient.name} width={640} onClose={onClose}
      subtitle={[patient.medicaidId && 'Medicaid ' + patient.medicaidId, patient.dob && 'DOB ' + fmtDate(patient.dob)].filter(Boolean).join(' · ') || 'Patient record'}
      footer={<>
        <button className="btn btn-d" onClick={remove}>Delete</button>
        {edit ? <button className="btn btn-p" onClick={save}>Save</button> : <button className="btn" onClick={() => setEdit(true)}>Edit Info</button>}
        <button className="btn btn-p" onClick={onClose}>Done</button>
      </>}>

      <div className="mini3">
        <div className="mini"><div className="mini-l">Claims</div><div className="mini-v">{claims.length}</div></div>
        <div className="mini"><div className="mini-l">Billed</div><div className="mini-v">{money(billed)}</div></div>
        <div className="mini"><div className="mini-l">Collected</div><div className="mini-v" style={{ color: C.green }}>{money(paid)}</div></div>
      </div>

      {edit ? (
        <div className="grid2">
          <Field label="Name"><input className="inp" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Date of Birth"><input className="inp" type="date" value={form.dob} onChange={e => setForm({ ...form, dob: e.target.value })} /></Field>
          <Field label="Medicaid ID"><input className="inp" value={form.medicaidId} onChange={e => setForm({ ...form, medicaidId: e.target.value })} /></Field>
          <Field label="Phone"><input className="inp" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label="Notes" span><textarea className="inp" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></Field>
        </div>
      ) : (
        <>
          {patient.notes && <div className="banner banner-i" style={{ marginBottom: 16 }}>📝 {patient.notes}</div>}
          <div className="sub-t">Claim History</div>
          {claims.length === 0
            ? <div className="muted" style={{ fontSize: 13, padding: '2px 2px 8px' }}>No claims for this patient yet.</div>
            : (
              <div className="card">
                <div className="tbl-wrap">
                  <table className="t">
                    <thead><tr><th>DOS</th><th>Codes</th><th className="num">Billed</th><th className="num">Paid</th><th>Status</th></tr></thead>
                    <tbody>
                      {claims.map(c => (
                        <tr key={c.id} className="click" onClick={() => onOpenClaim(c.id)}>
                          <td>{fmtDate(c.dos)}</td>
                          <td className="muted" style={{ fontSize: 12 }}>{(c.lines || []).map(l => l.code).join(', ')}</td>
                          <td className="num">{money(claimBilled(c))}</td>
                          <td className="num" style={{ color: claimPaid(c) > 0 ? C.green : C.faint }}>{money(claimPaid(c))}</td>
                          <td><StatusPill status={c.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
        </>
      )}
    </Modal>
  )
}

function NewPatient({ onClose }) {
  const [form, setForm] = useState({ name: '', dob: '', medicaidId: '', phone: '', notes: '' })
  const [err, setErr] = useState('')
  function save() {
    if (!form.name.trim()) return setErr('Name is required.')
    addPatient(form); onClose()
  }
  return (
    <Modal title="New Patient" width={520} onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-p" onClick={save}>Add Patient</button></>}>
      {err && <div className="banner banner-w">⚠ {err}</div>}
      <div className="grid2">
        <Field label="Name *"><input className="inp" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} autoFocus /></Field>
        <Field label="Date of Birth"><input className="inp" type="date" value={form.dob} onChange={e => setForm({ ...form, dob: e.target.value })} /></Field>
        <Field label="Medicaid ID"><input className="inp" value={form.medicaidId} onChange={e => setForm({ ...form, medicaidId: e.target.value })} /></Field>
        <Field label="Phone"><input className="inp" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></Field>
        <Field label="Notes" span><textarea className="inp" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

export default function Patients({ onOpenClaim }) {
  const db = useDB()
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(null)
  const [adding, setAdding] = useState(false)

  const stats = useMemo(() => {
    const m = {}
    db.claims.forEach(c => {
      const key = c.patientId || c.patientName
      m[key] ||= { billed: 0, paid: 0, count: 0 }
      m[key].billed += claimBilled(c); m[key].paid += claimPaid(c); m[key].count += 1
    })
    return m
  }, [db.claims])

  const q = search.trim().toLowerCase()
  const list = db.patients.filter(p => !q || [p.name, p.medicaidId, p.phone].some(v => (v || '').toLowerCase().includes(q)))

  return (
    <div>
      {open && <PatientModal patient={open} onClose={() => setOpen(null)} onOpenClaim={(id) => { setOpen(null); onOpenClaim(id) }} />}
      {adding && <NewPatient onClose={() => setAdding(false)} />}

      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <input className="search" placeholder="🔍  Search patients…" value={search} onChange={e => setSearch(e.target.value)} />
        <button className="btn btn-p" onClick={() => setAdding(true)}>+ New Patient</button>
      </div>

      {list.length === 0
        ? <Empty icon="👤" title="No patients yet" sub="Patients are created automatically when you add a claim, or add one here." action={<button className="btn btn-p" onClick={() => setAdding(true)}>+ New Patient</button>} />
        : (
          <div className="card">
            <div className="tbl-wrap">
              <table className="t">
                <thead><tr><th>Patient</th><th>Medicaid ID</th><th>DOB</th><th className="num">Claims</th><th className="num">Billed</th><th className="num">Collected</th></tr></thead>
                <tbody>
                  {list.map(p => {
                    const s = stats[p.id] || stats[p.name] || { billed: 0, paid: 0, count: 0 }
                    return (
                      <tr key={p.id} className="click" onClick={() => setOpen(p)}>
                        <td><div style={{ display: 'flex', alignItems: 'center', gap: 11 }}><div className="avatar">{initials(p.name)}</div><span style={{ fontWeight: 600 }}>{p.name}</span></div></td>
                        <td className="muted">{p.medicaidId || '—'}</td>
                        <td className="muted">{p.dob ? fmtDate(p.dob) : '—'}</td>
                        <td className="num">{s.count}</td>
                        <td className="num">{money(s.billed)}</td>
                        <td className="num" style={{ color: s.paid > 0 ? C.green : C.faint }}>{money(s.paid)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
    </div>
  )
}
