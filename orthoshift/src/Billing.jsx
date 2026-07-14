import React, { useState, useEffect, useCallback } from 'react'
import { supabase } from './supabaseClient'

// ─── COLORS (mirrors App.jsx palette) ────────────────────────────────────────
const C = {
  navy:'#0A1628', navyMid:'#122040', navyLt:'#1A3058',
  teal:'#0BBFA3', tealDim:'rgba(11,191,163,0.15)',
  amber:'#F5A623', amberDim:'rgba(245,166,35,0.15)',
  red:'#E8455A',   redDim:'rgba(232,69,90,0.15)',
  white:'#F0F6FF', gray:'#8BA5C4',
  grayDim:'rgba(139,165,196,0.12)', border:'rgba(139,165,196,0.15)',
  purple:'#9B6DFF', purpleDim:'rgba(155,109,255,0.15)',
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
function isoToday() { return new Date().toISOString().split('T')[0] }
function money(n) {
  const v = Number(n || 0)
  return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function money0(n) {
  return '$' + Math.round(Number(n || 0)).toLocaleString('en-US')
}
function fmtDate(ds) {
  if (!ds) return '—'
  const d = new Date(ds + 'T00:00:00')
  return d.toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' })
}

// draft | submitted | paid | partial | denied | appealed
const STATUS = {
  draft:     { label:'Draft',     cls:'', color:C.gray,   bg:C.grayDim   },
  submitted: { label:'Submitted', cls:'', color:C.amber,  bg:C.amberDim  },
  partial:   { label:'Partial',   cls:'', color:C.amber,  bg:C.amberDim  },
  paid:      { label:'Paid',      cls:'', color:C.teal,   bg:C.tealDim   },
  denied:    { label:'Denied',    cls:'', color:C.red,    bg:C.redDim    },
  appealed:  { label:'Appealed',  cls:'', color:C.purple, bg:C.purpleDim },
}
function StatusPill({ status }) {
  const s = STATUS[status] || STATUS.draft
  return <span style={{ display:'inline-flex', alignItems:'center', gap:6, padding:'4px 10px', borderRadius:6, fontSize:11, fontWeight:600, background:s.bg, color:s.color }}>{s.label}</span>
}

function Stat({ label, value, sub, v }) {
  return (
    <div className={'sc ' + (v || '')}>
      <div className="scl">{label}</div>
      <div className="scv">{value}</div>
      {sub && <div className="scs">{sub}</div>}
    </div>
  )
}

// ─── NEW / EDIT CLAIM MODAL ──────────────────────────────────────────────────
function ClaimForm({ codes, offices, profile, onClose, onSaved }) {
  const [patient,  setPatient]  = useState('')
  const [dob,      setDob]      = useState('')
  const [medId,    setMedId]    = useState('')
  const [dos,      setDos]      = useState(isoToday())
  const [office,   setOffice]   = useState(offices[0]?.abbr || '')
  const [provider, setProvider] = useState('')
  const [claimNo,  setClaimNo]  = useState('')
  const [notes,    setNotes]    = useState('')
  const [lines,    setLines]    = useState([])   // {code, description, tooth, fee}
  const [pickCode, setPickCode] = useState('')
  const [busy,     setBusy]     = useState(false)
  const [err,      setErr]      = useState('')

  function addLine() {
    if (!pickCode) return
    const c = codes.find(x => x.code === pickCode)
    if (!c) return
    setLines(l => [...l, { code: c.code, description: c.description, tooth: '', fee: Number(c.default_fee) }])
    setPickCode('')
  }
  function updateLine(i, field, val) {
    setLines(l => l.map((row, idx) => idx === i ? { ...row, [field]: val } : row))
  }
  function removeLine(i) { setLines(l => l.filter((_, idx) => idx !== i)) }

  const totalBilled = lines.reduce((s, l) => s + Number(l.fee || 0), 0)

  async function save(submitNow) {
    setErr('')
    if (!patient.trim()) { setErr('Patient name is required.'); return }
    if (lines.length === 0) { setErr('Add at least one procedure code.'); return }
    setBusy(true)
    const status = submitNow ? 'submitted' : 'draft'
    const { data: claim, error } = await supabase.from('claims').insert({
      patient_name:    patient.trim(),
      patient_dob:     dob || null,
      medicaid_id:     medId.trim() || null,
      date_of_service: dos,
      office_abbr:     office || null,
      provider:        provider.trim() || null,
      claim_number:    claimNo.trim() || null,
      status,
      submitted_date:  submitNow ? isoToday() : null,
      total_billed:    totalBilled,
      notes:           notes.trim() || null,
      created_by:      profile.id,
    }).select().single()
    if (error) { setErr(error.message); setBusy(false); return }

    const lineRows = lines.map(l => ({
      claim_id:    claim.id,
      code:        l.code,
      description: l.description,
      tooth:       l.tooth?.trim() || null,
      fee:         Number(l.fee || 0),
      status:      'pending',
    }))
    const { error: lErr } = await supabase.from('claim_lines').insert(lineRows)
    if (lErr) { setErr(lErr.message); setBusy(false); return }

    setBusy(false)
    onSaved()
  }

  return (
    <div className="ovl" onClick={onClose}>
      <div className="mdl" onClick={e => e.stopPropagation()} style={{ width: 620, maxHeight:'92vh', overflowY:'auto' }}>
        <div className="mdlt">New Claim</div>
        <div className="mdls">Record a Medicaid claim and its procedure lines</div>
        {err && <div style={{ background:C.redDim, border:'1px solid rgba(232,69,90,.27)', borderRadius:8, padding:'10px 14px', fontSize:13, color:C.red, marginBottom:16 }}>⚠ {err}</div>}

        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
          <div>
            <div className="mdll">Patient Name *</div>
            <input className="mdlx" value={patient} onChange={e => setPatient(e.target.value)} placeholder="Jane Doe" />
          </div>
          <div>
            <div className="mdll">Date of Birth</div>
            <input className="mdlx" type="date" value={dob} onChange={e => setDob(e.target.value)} />
          </div>
          <div>
            <div className="mdll">Medicaid ID</div>
            <input className="mdlx" value={medId} onChange={e => setMedId(e.target.value)} placeholder="AB12345C" />
          </div>
          <div>
            <div className="mdll">Date of Service *</div>
            <input className="mdlx" type="date" value={dos} onChange={e => setDos(e.target.value)} />
          </div>
          <div>
            <div className="mdll">Office</div>
            <select className="mdlx" value={office} onChange={e => setOffice(e.target.value)}>
              <option value="">— None —</option>
              {offices.map(o => <option key={o.abbr} value={o.abbr}>{o.abbr} — {o.name}</option>)}
            </select>
          </div>
          <div>
            <div className="mdll">Provider</div>
            <input className="mdlx" value={provider} onChange={e => setProvider(e.target.value)} placeholder="Dr. Smith" />
          </div>
        </div>

        <div className="mdll">Claim / Reference #</div>
        <input className="mdlx" value={claimNo} onChange={e => setClaimNo(e.target.value)} placeholder="Payer or clearinghouse claim #" />

        {/* Line items */}
        <div style={{ marginTop:8, marginBottom:8, fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:14 }}>Procedure Codes</div>
        <div style={{ display:'flex', gap:8, marginBottom:12 }}>
          <select className="mdlx" style={{ marginBottom:0, flex:1 }} value={pickCode} onChange={e => setPickCode(e.target.value)}>
            <option value="">Select a CDT code to add…</option>
            {codes.filter(c => c.active).map(c => (
              <option key={c.code} value={c.code}>{c.code} — {c.description} ({money0(c.default_fee)})</option>
            ))}
          </select>
          <button className="bpr" style={{ flex:'none', padding:'0 20px' }} onClick={addLine}>+ Add</button>
        </div>

        {lines.length > 0 && (
          <div className="cd" style={{ marginBottom:16 }}>
            <table className="tl">
              <thead><tr><th>Code</th><th>Description</th><th style={{ width:70 }}>Tooth</th><th style={{ width:110 }}>Fee</th><th style={{ width:40 }}></th></tr></thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i}>
                    <td style={{ fontWeight:700, color:C.teal }}>{l.code}</td>
                    <td style={{ color:C.gray, fontSize:12 }}>{l.description}</td>
                    <td>
                      <input className="tin" style={{ width:56 }} value={l.tooth} onChange={e => updateLine(i,'tooth',e.target.value)} placeholder="—" />
                    </td>
                    <td>
                      <input className="tin" style={{ width:92 }} type="number" step="0.01" value={l.fee} onChange={e => updateLine(i,'fee',e.target.value)} />
                    </td>
                    <td>
                      <button onClick={() => removeLine(i)} style={{ background:'none', border:'none', color:C.red, cursor:'pointer', fontSize:16 }}>×</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'0 2px', marginBottom:16 }}>
          <span style={{ fontSize:13, color:C.gray }}>Total billed</span>
          <span style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:20, color:C.teal }}>{money(totalBilled)}</span>
        </div>

        <div className="mdll">Notes</div>
        <textarea className="mdlx" rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional notes…" style={{ resize:'vertical', fontFamily:"'DM Sans',sans-serif" }} />

        <div className="mdlf">
          <button className="bsc" onClick={onClose}>Cancel</button>
          <button className="bsc" onClick={() => save(false)} disabled={busy}>{busy ? '…' : 'Save Draft'}</button>
          <button className="bpr" onClick={() => save(true)} disabled={busy}>{busy ? 'Saving…' : 'Save & Mark Submitted'}</button>
        </div>
      </div>
    </div>
  )
}

// ─── CLAIM DETAIL MODAL ──────────────────────────────────────────────────────
function ClaimDetail({ claim, offices, profile, onClose, onChanged }) {
  const [lines,    setLines]    = useState([])
  const [payments, setPayments] = useState([])
  const [loading,  setLoading]  = useState(true)
  const [busy,     setBusy]     = useState(false)
  const [payOpen,  setPayOpen]  = useState(false)
  const [amount,   setAmount]   = useState('')
  const [payDate,  setPayDate]  = useState(isoToday())
  const [method,   setMethod]   = useState('EFT')
  const [reference,setReference]= useState('')

  const load = useCallback(async () => {
    const [lRes, pRes] = await Promise.all([
      supabase.from('claim_lines').select('*').eq('claim_id', claim.id),
      supabase.from('payments').select('*').eq('claim_id', claim.id).order('paid_date'),
    ])
    setLines(lRes.data || [])
    setPayments(pRes.data || [])
    setLoading(false)
  }, [claim.id])

  useEffect(() => { load() }, [load])

  const totalPaid = payments.reduce((s, p) => s + Number(p.amount || 0), 0)
  const outstanding = Number(claim.total_billed) - totalPaid

  function deriveStatus(paid) {
    if (claim.status === 'denied' || claim.status === 'appealed') return claim.status
    if (paid <= 0) return claim.status === 'submitted' ? 'submitted' : claim.status
    if (paid >= Number(claim.total_billed) - 0.01) return 'paid'
    return 'partial'
  }

  async function setStatus(status) {
    setBusy(true)
    const patch = { status }
    if (status === 'submitted' && !claim.submitted_date) patch.submitted_date = isoToday()
    await supabase.from('claims').update(patch).eq('id', claim.id)
    setBusy(false)
    onChanged()
    onClose()
  }

  async function recordPayment() {
    const amt = Number(amount)
    if (!amt || amt <= 0) return
    setBusy(true)
    await supabase.from('payments').insert({
      claim_id: claim.id, amount: amt, paid_date: payDate,
      method, reference: reference.trim() || null, created_by: profile.id,
    })
    const newPaid = totalPaid + amt
    await supabase.from('claims').update({ total_paid: newPaid, status: deriveStatus(newPaid) }).eq('id', claim.id)
    setAmount(''); setReference(''); setPayOpen(false); setBusy(false)
    await load()
    onChanged()
  }

  async function deleteClaim() {
    if (!window.confirm('Delete this claim and all its lines/payments? This cannot be undone.')) return
    setBusy(true)
    await supabase.from('claims').delete().eq('id', claim.id)
    setBusy(false)
    onChanged()
    onClose()
  }

  const off = offices.find(o => o.abbr === claim.office_abbr)

  return (
    <div className="ovl" onClick={onClose}>
      <div className="mdl" onClick={e => e.stopPropagation()} style={{ width: 640, maxHeight:'92vh', overflowY:'auto' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
          <div>
            <div className="mdlt">{claim.patient_name}</div>
            <div className="mdls">DOS {fmtDate(claim.date_of_service)}{claim.medicaid_id ? ' · Medicaid ' + claim.medicaid_id : ''}</div>
          </div>
          <StatusPill status={claim.status} />
        </div>

        {/* Summary */}
        <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:10, margin:'8px 0 18px' }}>
          <div style={{ background:C.navy, border:'1px solid '+C.border, borderRadius:10, padding:'12px 14px' }}>
            <div style={{ fontSize:10, color:C.gray, textTransform:'uppercase', letterSpacing:.5 }}>Billed</div>
            <div style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:20 }}>{money(claim.total_billed)}</div>
          </div>
          <div style={{ background:C.navy, border:'1px solid '+C.border, borderRadius:10, padding:'12px 14px' }}>
            <div style={{ fontSize:10, color:C.gray, textTransform:'uppercase', letterSpacing:.5 }}>Paid</div>
            <div style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:20, color:C.teal }}>{money(totalPaid)}</div>
          </div>
          <div style={{ background:C.navy, border:'1px solid '+C.border, borderRadius:10, padding:'12px 14px' }}>
            <div style={{ fontSize:10, color:C.gray, textTransform:'uppercase', letterSpacing:.5 }}>Outstanding</div>
            <div style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:20, color: outstanding > 0.01 ? C.amber : C.gray }}>{money(outstanding)}</div>
          </div>
        </div>

        <div style={{ display:'flex', gap:20, fontSize:12, color:C.gray, marginBottom:16, flexWrap:'wrap' }}>
          {off && <span>🏢 {off.name}</span>}
          {claim.provider && <span>🩺 {claim.provider}</span>}
          {claim.claim_number && <span># {claim.claim_number}</span>}
          {claim.submitted_date && <span>📨 Submitted {fmtDate(claim.submitted_date)}</span>}
        </div>

        {loading ? <div style={{ color:C.gray, padding:20 }}>Loading…</div> : (
          <>
            {/* Line items */}
            <div style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:14, marginBottom:8 }}>Procedure Lines</div>
            <div className="cd" style={{ marginBottom:18 }}>
              <table className="tl">
                <thead><tr><th>Code</th><th>Description</th><th>Tooth</th><th style={{ textAlign:'right' }}>Fee</th></tr></thead>
                <tbody>
                  {lines.map(l => (
                    <tr key={l.id}>
                      <td style={{ fontWeight:700, color:C.teal }}>{l.code}</td>
                      <td style={{ color:C.gray, fontSize:12 }}>{l.description}</td>
                      <td style={{ color:C.gray }}>{l.tooth || '—'}</td>
                      <td style={{ textAlign:'right', fontWeight:600 }}>{money(l.fee)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Payments */}
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
              <div style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:14 }}>Payments Received</div>
              {!payOpen && <button className="sha" onClick={() => setPayOpen(true)}>+ Record Payment</button>}
            </div>

            {payOpen && (
              <div style={{ background:C.navy, border:'1px solid '+C.border, borderRadius:10, padding:16, marginBottom:14 }}>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                  <div>
                    <div className="mdll">Amount *</div>
                    <input className="mdlx" style={{ marginBottom:0 }} type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" />
                  </div>
                  <div>
                    <div className="mdll">Paid Date</div>
                    <input className="mdlx" style={{ marginBottom:0 }} type="date" value={payDate} onChange={e => setPayDate(e.target.value)} />
                  </div>
                  <div>
                    <div className="mdll">Method</div>
                    <select className="mdlx" style={{ marginBottom:0 }} value={method} onChange={e => setMethod(e.target.value)}>
                      <option>EFT</option><option>Check</option><option>Other</option>
                    </select>
                  </div>
                  <div>
                    <div className="mdll">Reference (check/EFT/EOB #)</div>
                    <input className="mdlx" style={{ marginBottom:0 }} value={reference} onChange={e => setReference(e.target.value)} placeholder="Optional" />
                  </div>
                </div>
                <div style={{ display:'flex', gap:8, marginTop:14, justifyContent:'flex-end' }}>
                  <button className="bsc" onClick={() => setPayOpen(false)}>Cancel</button>
                  <button className="bpr" style={{ flex:'none', padding:'11px 20px' }} onClick={recordPayment} disabled={busy}>{busy ? 'Saving…' : 'Save Payment'}</button>
                </div>
              </div>
            )}

            {payments.length === 0 ? (
              <div style={{ color:C.gray, fontSize:13, padding:'8px 2px 18px' }}>No payments recorded yet.</div>
            ) : (
              <div className="cd" style={{ marginBottom:18 }}>
                <table className="tl">
                  <thead><tr><th>Date</th><th>Method</th><th>Reference</th><th style={{ textAlign:'right' }}>Amount</th></tr></thead>
                  <tbody>
                    {payments.map(p => (
                      <tr key={p.id}>
                        <td>{fmtDate(p.paid_date)}</td>
                        <td style={{ color:C.gray }}>{p.method}</td>
                        <td style={{ color:C.gray }}>{p.reference || '—'}</td>
                        <td style={{ textAlign:'right', fontWeight:600, color:C.teal }}>{money(p.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* Status actions */}
        <div style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:14, marginBottom:8 }}>Update Status</div>
        <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:18 }}>
          {['draft','submitted','denied','appealed'].map(st => (
            <button key={st} className="bsc" style={{ padding:'8px 14px', ...(claim.status === st ? { borderColor:STATUS[st].color, color:STATUS[st].color } : {}) }}
              onClick={() => setStatus(st)} disabled={busy || claim.status === st}>
              {STATUS[st].label}
            </button>
          ))}
        </div>

        <div className="mdlf">
          <button className="bsc" style={{ color:C.red, borderColor:'rgba(232,69,90,.3)' }} onClick={deleteClaim} disabled={busy}>Delete Claim</button>
          <button className="bpr" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  )
}

// ─── FEE SCHEDULE TAB ────────────────────────────────────────────────────────
function FeeSchedule({ codes, onReload }) {
  const [rows,  setRows]  = useState(codes)
  const [saved, setSaved] = useState(false)
  const [busy,  setBusy]  = useState(false)

  useEffect(() => { setRows(codes) }, [codes])

  function update(code, field, val) {
    setRows(r => r.map(x => x.code === code ? { ...x, [field]: val } : x))
    setSaved(false)
  }

  async function save() {
    setBusy(true)
    await Promise.all(rows.map(r =>
      supabase.from('procedure_codes')
        .update({ default_fee: Number(r.default_fee || 0), active: r.active })
        .eq('code', r.code)
    ))
    setBusy(false); setSaved(true)
    onReload()
  }

  return (
    <div>
      <div className="sh">
        <div className="sht">💲 CDT Fee Schedule</div>
        <button className="bpr" style={{ flex:'none', padding:'9px 18px' }} onClick={save} disabled={busy}>
          {busy ? 'Saving…' : saved ? '✓ Saved' : 'Save Fees'}
        </button>
      </div>
      <div style={{ fontSize:13, color:C.gray, marginBottom:16 }}>
        Set the amount your practice bills for each code. These prefill new claim lines (you can still override per claim).
      </div>
      <div className="cd">
        <table className="tl">
          <thead><tr><th>Code</th><th>Description</th><th>Category</th><th style={{ width:130 }}>Default Fee</th><th style={{ width:80 }}>Active</th></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.code}>
                <td style={{ fontWeight:700, color:C.teal }}>{r.code}</td>
                <td style={{ fontSize:12 }}>{r.description}</td>
                <td>
                  <span style={{ fontSize:10, fontWeight:700, textTransform:'uppercase', letterSpacing:.5, padding:'2px 8px', borderRadius:4,
                    color: r.category === 'diagnostic' ? C.purple : C.teal,
                    background: r.category === 'diagnostic' ? C.purpleDim : C.tealDim }}>
                    {r.category}
                  </span>
                </td>
                <td>
                  <div style={{ display:'flex', alignItems:'center', gap:4 }}>
                    <span style={{ color:C.gray }}>$</span>
                    <input className="tin" style={{ width:92 }} type="number" step="0.01" value={r.default_fee}
                      onChange={e => update(r.code, 'default_fee', e.target.value)} />
                  </div>
                </td>
                <td>
                  <label className="tgsw">
                    <input type="checkbox" checked={r.active} onChange={() => update(r.code, 'active', !r.active)} />
                    <span className="tgsl" />
                  </label>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ─── BILLING (main) ──────────────────────────────────────────────────────────
export default function Billing({ offices, profile }) {
  const [tab,      setTab]      = useState('dashboard')
  const [codes,    setCodes]    = useState([])
  const [claims,   setClaims]   = useState([])
  const [loading,  setLoading]  = useState(true)
  const [showNew,  setShowNew]  = useState(false)
  const [detail,   setDetail]   = useState(null)
  const [filter,   setFilter]   = useState('all')
  const [search,   setSearch]   = useState('')

  const load = useCallback(async () => {
    const [cRes, clRes] = await Promise.all([
      supabase.from('procedure_codes').select('*').order('sort_order'),
      supabase.from('claims').select('*').order('date_of_service', { ascending: false }),
    ])
    setCodes(cRes.data || [])
    setClaims(clRes.data || [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <div style={{ color:C.gray, padding:40 }}>Loading billing data…</div>

  // ─ Dashboard aggregates ─
  const totalBilled = claims.reduce((s, c) => s + Number(c.total_billed || 0), 0)
  const totalPaid   = claims.reduce((s, c) => s + Number(c.total_paid || 0), 0)
  const outstanding = totalBilled - totalPaid
  const submitted   = claims.filter(c => c.status === 'submitted').length
  const deniedCount = claims.filter(c => c.status === 'denied').length
  const decided     = claims.filter(c => ['paid','partial','denied'].includes(c.status)).length
  const denialRate  = decided ? Math.round((deniedCount / decided) * 100) : 0
  const collectRate = totalBilled ? Math.round((totalPaid / totalBilled) * 100) : 0

  const filtered = claims
    .filter(c => filter === 'all' ? true : c.status === filter)
    .filter(c => {
      if (!search.trim()) return true
      const q = search.toLowerCase()
      return (c.patient_name || '').toLowerCase().includes(q) ||
             (c.medicaid_id || '').toLowerCase().includes(q) ||
             (c.claim_number || '').toLowerCase().includes(q)
    })

  const filterTabs = [
    { id:'all',       lbl:'All' },
    { id:'draft',     lbl:'Draft' },
    { id:'submitted', lbl:'Submitted' },
    { id:'partial',   lbl:'Partial' },
    { id:'paid',      lbl:'Paid' },
    { id:'denied',    lbl:'Denied' },
    { id:'appealed',  lbl:'Appealed' },
  ]

  return (
    <div>
      {showNew && <ClaimForm codes={codes} offices={offices} profile={profile} onClose={() => setShowNew(false)} onSaved={() => { setShowNew(false); load() }} />}
      {detail && <ClaimDetail claim={detail} offices={offices} profile={profile} onClose={() => setDetail(null)} onChanged={load} />}

      {/* sub-tabs */}
      <div className="tabs">
        {[{ id:'dashboard', lbl:'📊 Dashboard' }, { id:'claims', lbl:'📋 Claims' }, { id:'fees', lbl:'💲 Fee Schedule' }].map(t => (
          <button key={t.id} className="tab"
            style={{ borderColor: tab === t.id ? C.teal : C.border, background: tab === t.id ? C.tealDim : 'transparent', color: tab === t.id ? C.teal : C.gray }}
            onClick={() => setTab(t.id)}>{t.lbl}</button>
        ))}
        <button className="bpr" style={{ flex:'none', padding:'8px 18px', marginLeft:'auto' }} onClick={() => setShowNew(true)}>+ New Claim</button>
      </div>

      {tab === 'dashboard' && (
        <div>
          <div className="sg">
            <Stat label="Total Billed"  value={money0(totalBilled)} sub={claims.length + ' claims'} />
            <Stat label="Total Collected" value={money0(totalPaid)}  sub={collectRate + '% of billed'} v="stl" />
            <Stat label="Outstanding"   value={money0(outstanding)} sub={submitted + ' awaiting payment'} v="sta" />
            <Stat label="Denial Rate"   value={denialRate + '%'}    sub={deniedCount + ' denied'} v="str" />
          </div>

          {/* Revenue by code */}
          <div className="sh"><div className="sht">💰 Billed by Procedure Code</div></div>
          <RevenueByCode codes={codes} />

          {/* Recent claims */}
          <div className="sh" style={{ marginTop:28 }}>
            <div className="sht">🕑 Recent Claims</div>
            <button className="sha" onClick={() => setTab('claims')}>View all →</button>
          </div>
          <ClaimsTable claims={claims.slice(0, 8)} offices={offices} onOpen={setDetail} />
        </div>
      )}

      {tab === 'claims' && (
        <div>
          <div style={{ display:'flex', gap:10, alignItems:'center', marginBottom:16, flexWrap:'wrap' }}>
            <input className="mdlx" style={{ marginBottom:0, maxWidth:280 }} placeholder="🔍 Search patient, Medicaid ID, claim #…"
              value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div className="tabs" style={{ marginBottom:16 }}>
            {filterTabs.map(f => (
              <button key={f.id} className="tab"
                style={{ borderColor: filter === f.id ? C.teal : C.border, background: filter === f.id ? C.tealDim : 'transparent', color: filter === f.id ? C.teal : C.gray, padding:'6px 14px' }}
                onClick={() => setFilter(f.id)}>{f.lbl}</button>
            ))}
          </div>
          {filtered.length === 0
            ? <div style={{ textAlign:'center', padding:50, color:C.gray }}>No claims match. Click <strong>+ New Claim</strong> to add one.</div>
            : <ClaimsTable claims={filtered} offices={offices} onOpen={setDetail} />}
        </div>
      )}

      {tab === 'fees' && <FeeSchedule codes={codes} onReload={load} />}
    </div>
  )
}

// ─── SHARED: claims table ────────────────────────────────────────────────────
function ClaimsTable({ claims, offices, onOpen }) {
  if (claims.length === 0) {
    return <div style={{ textAlign:'center', padding:40, color:C.gray }}>No claims yet.</div>
  }
  return (
    <div className="cd">
      <table className="tl">
        <thead>
          <tr><th>Patient</th><th>DOS</th><th>Office</th><th>Provider</th><th style={{ textAlign:'right' }}>Billed</th><th style={{ textAlign:'right' }}>Paid</th><th>Status</th></tr>
        </thead>
        <tbody>
          {claims.map(c => {
            const off = offices.find(o => o.abbr === c.office_abbr)
            return (
              <tr key={c.id} style={{ cursor:'pointer' }} onClick={() => onOpen(c)}>
                <td>
                  <div style={{ fontWeight:600 }}>{c.patient_name}</div>
                  {c.medicaid_id && <div style={{ fontSize:11, color:C.gray }}>{c.medicaid_id}</div>}
                </td>
                <td style={{ color:C.gray }}>{fmtDate(c.date_of_service)}</td>
                <td style={{ color:C.gray }}>{c.office_abbr ? (off?.name || c.office_abbr) : '—'}</td>
                <td style={{ color:C.gray }}>{c.provider || '—'}</td>
                <td style={{ textAlign:'right', fontWeight:600 }}>{money(c.total_billed)}</td>
                <td style={{ textAlign:'right', fontWeight:600, color: Number(c.total_paid) > 0 ? C.teal : C.gray }}>{money(c.total_paid)}</td>
                <td><StatusPill status={c.status} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ─── SHARED: billed-by-code bar list ─────────────────────────────────────────
function RevenueByCode({ codes }) {
  const [rows,    setRows]    = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.from('claim_lines').select('code, fee, paid').then(({ data }) => {
      const agg = {}
      ;(data || []).forEach(l => {
        if (!agg[l.code]) agg[l.code] = { code: l.code, billed: 0, paid: 0, count: 0 }
        agg[l.code].billed += Number(l.fee || 0)
        agg[l.code].paid   += Number(l.paid || 0)
        agg[l.code].count  += 1
      })
      const list = Object.values(agg).sort((a, b) => b.billed - a.billed)
      setRows(list)
      setLoading(false)
    })
  }, [])

  if (loading) return <div style={{ color:C.gray, padding:'8px 2px' }}>Loading…</div>
  if (rows.length === 0) return <div style={{ color:C.gray, fontSize:13, padding:'8px 2px' }}>No procedure lines billed yet.</div>

  const max = Math.max(...rows.map(r => r.billed), 1)
  const descOf = c => codes.find(x => x.code === c)?.description || ''

  return (
    <div className="cd">
      <table className="tl">
        <thead><tr><th>Code</th><th>Description</th><th style={{ width:60, textAlign:'center' }}>Qty</th><th style={{ width:220 }}>Billed</th><th style={{ textAlign:'right' }}>Amount</th></tr></thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.code}>
              <td style={{ fontWeight:700, color:C.teal }}>{r.code}</td>
              <td style={{ color:C.gray, fontSize:12 }}>{descOf(r.code)}</td>
              <td style={{ textAlign:'center', color:C.gray }}>{r.count}</td>
              <td>
                <div style={{ height:6, background:C.grayDim, borderRadius:3, overflow:'hidden', maxWidth:180 }}>
                  <div style={{ height:'100%', borderRadius:3, background:C.teal, width: Math.round((r.billed / max) * 100) + '%' }} />
                </div>
              </td>
              <td style={{ textAlign:'right', fontWeight:600 }}>{money(r.billed)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
