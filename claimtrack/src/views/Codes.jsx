import React, { useState } from 'react'
import { useDB, updateCode, addCode, num } from '../store.js'
import { C, money, Modal, Field } from '../ui.jsx'

function AddCode({ onClose }) {
  const [form, setForm] = useState({ code: '', description: '', category: 'orthodontic', fee: '' })
  const [err, setErr] = useState('')
  function save() {
    if (!form.code.trim()) return setErr('Code is required.')
    const ok = addCode(form)
    if (!ok) return setErr('That code already exists.')
    onClose()
  }
  return (
    <Modal title="Add Procedure Code" width={480} onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-p" onClick={save}>Add Code</button></>}>
      {err && <div className="banner banner-w">⚠ {err}</div>}
      <div className="grid2">
        <Field label="CDT Code *"><input className="inp" value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} placeholder="D8090" autoFocus /></Field>
        <Field label="Default Fee"><input className="inp" type="number" step="0.01" value={form.fee} onChange={e => setForm({ ...form, fee: e.target.value })} placeholder="0.00" /></Field>
        <Field label="Category">
          <select className="inp" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
            <option value="orthodontic">Orthodontic</option>
            <option value="diagnostic">Diagnostic</option>
          </select>
        </Field>
        <Field label="Description" span><input className="inp" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Procedure description" /></Field>
      </div>
    </Modal>
  )
}

export default function Codes() {
  const db = useDB()
  const [adding, setAdding] = useState(false)
  const codes = [...db.codes].sort((a, b) => (a.order || 0) - (b.order || 0))

  return (
    <div>
      {adding && <AddCode onClose={() => setAdding(false)} />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 12, flexWrap: 'wrap' }}>
        <div className="muted" style={{ fontSize: 13, maxWidth: 620 }}>
          Set the amount your practice bills for each code — these prefill new claim lines (you can still override per claim). Toggle a code off to hide it from the claim form.
        </div>
        <button className="btn btn-p" onClick={() => setAdding(true)}>+ Add Code</button>
      </div>

      <div className="card">
        <div className="tbl-wrap">
          <table className="t">
            <thead><tr><th>Code</th><th>Description</th><th>Category</th><th style={{ width: 150 }}>Default Fee</th><th style={{ width: 90 }}>Active</th></tr></thead>
            <tbody>
              {codes.map(c => (
                <tr key={c.code}>
                  <td className="code-tag">{c.code}</td>
                  <td style={{ fontSize: 12.5 }}>{c.description}</td>
                  <td>
                    <span className="cat" style={{ color: c.category === 'diagnostic' ? C.violet : C.brandInk, background: c.category === 'diagnostic' ? C.violetDim : C.brandDim }}>{c.category}</span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span className="muted">$</span>
                      <input className="inp inp-sm num" style={{ width: 100 }} type="number" step="0.01" value={c.fee}
                        onChange={e => updateCode(c.code, { fee: num(e.target.value) })} />
                    </div>
                  </td>
                  <td>
                    <button className="chip" style={c.active ? { background: C.green, borderColor: C.green, color: '#fff' } : undefined}
                      onClick={() => updateCode(c.code, { active: !c.active })}>
                      {c.active ? 'Active' : 'Off'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
