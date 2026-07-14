import React, { useMemo, useRef, useState } from 'react'
import {
  useDB, claimBilled, claimPaid, claimOutstanding, num, daysSince,
  exportJSON, importJSON, resetAll,
} from '../store.js'
import { C, money, money0, fmtDate, StatusPill, Stat } from '../ui.jsx'

function download(filename, text, type = 'text/plain') {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click()
  document.body.removeChild(a); URL.revokeObjectURL(url)
}
function csvCell(v) {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}
function stamp() {
  return new Date().toISOString().split('T')[0]
}

export default function Reports() {
  const db = useDB()
  const fileRef = useRef(null)
  const [msg, setMsg] = useState('')

  // Aging on outstanding, collectible claims
  const aging = useMemo(() => {
    const buckets = { b0: 0, b30: 0, b60: 0, b90: 0 }
    const rows = []
    db.claims.forEach(c => {
      const out = claimOutstanding(c)
      if (out <= 0.01) return
      if (!['submitted', 'partial', 'appealed'].includes(c.status)) return
      const age = daysSince(c.submittedDate || c.dos)
      let bucket = 'b0'
      if (age > 90) bucket = 'b90'
      else if (age > 60) bucket = 'b60'
      else if (age > 30) bucket = 'b30'
      buckets[bucket] += out
      rows.push({ ...c, out, age })
    })
    rows.sort((a, b) => b.age - a.age)
    return { buckets, rows, total: buckets.b0 + buckets.b30 + buckets.b60 + buckets.b90 }
  }, [db.claims])

  function exportClaimsCSV() {
    const header = ['Patient', 'Medicaid ID', 'DOB', 'Date of Service', 'Provider', 'Office', 'Claim #', 'Status', 'Submitted', 'Code', 'Description', 'Tooth', 'Fee', 'Allowed', 'Line Paid', 'Adjustment', 'Claim Billed', 'Claim Paid', 'Claim Outstanding']
    const lines = [header.map(csvCell).join(',')]
    db.claims.forEach(c => {
      const billed = claimBilled(c), paid = claimPaid(c), out = claimOutstanding(c)
      const rows = c.lines && c.lines.length ? c.lines : [{}]
      rows.forEach(l => {
        lines.push([
          c.patientName, c.medicaidId, c.dob, c.dos, c.provider, c.office, c.claimNumber, c.status, c.submittedDate,
          l.code || '', l.description || '', l.tooth || '', l.fee ?? '', l.allowed ?? '', l.paid ?? '', l.writeOff ?? '',
          billed, paid, out,
        ].map(csvCell).join(','))
      })
    })
    download(`claimtrack-claims-${stamp()}.csv`, lines.join('\n'), 'text/csv')
    setMsg('Exported ' + db.claims.length + ' claims to CSV.')
  }

  function exportPaymentsCSV() {
    const header = ['Paid Date', 'Patient', 'Medicaid ID', 'Method', 'Reference', 'Amount', 'Claim #', 'DOS']
    const lines = [header.map(csvCell).join(',')]
    db.payments.forEach(p => {
      const c = db.claims.find(x => x.id === p.claimId) || {}
      lines.push([p.paidDate, c.patientName, c.medicaidId, p.method, p.reference, p.amount, c.claimNumber, c.dos].map(csvCell).join(','))
    })
    download(`claimtrack-payments-${stamp()}.csv`, lines.join('\n'), 'text/csv')
    setMsg('Exported ' + db.payments.length + ' payments to CSV.')
  }

  function backup() {
    download(`claimtrack-backup-${stamp()}.json`, exportJSON(), 'application/json')
    setMsg('Full backup downloaded.')
  }
  function onImportFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (!window.confirm('Importing will REPLACE all current data. Continue?')) { e.target.value = ''; return }
      try { importJSON(reader.result); setMsg('Backup restored.') }
      catch (err) { setMsg('Import failed: ' + err.message) }
      e.target.value = ''
    }
    reader.readAsText(file)
  }
  function wipe() {
    if (window.confirm('Erase ALL data (claims, patients, payments) and reset to defaults? This cannot be undone. Consider a backup first.')) {
      resetAll(); setMsg('All data reset.')
    }
  }

  const B = aging.buckets
  return (
    <div>
      {msg && <div className="banner banner-i">✓ {msg}</div>}

      <div className="sec-h" style={{ marginTop: 0 }}><div className="sec-t">Accounts Receivable — Aging</div></div>
      <div className="stats">
        <Stat label="0–30 days" value={money0(B.b0)} accent={C.green} />
        <Stat label="31–60 days" value={money0(B.b30)} accent={C.amber} />
        <Stat label="61–90 days" value={money0(B.b60)} accent={C.amber} />
        <Stat label="90+ days" value={money0(B.b90)} accent={C.red} />
      </div>

      {aging.rows.length === 0
        ? <div className="card"><div className="empty"><div className="empty-i">✅</div><div className="empty-t">Nothing outstanding</div><div className="empty-s">No submitted claims are awaiting payment.</div></div></div>
        : (
          <div className="card">
            <div className="tbl-wrap">
              <table className="t">
                <thead><tr><th>Patient</th><th>DOS</th><th>Submitted</th><th className="num">Age</th><th>Status</th><th className="num">Outstanding</th></tr></thead>
                <tbody>
                  {aging.rows.map(c => (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 600 }}>{c.patientName}</td>
                      <td className="muted">{fmtDate(c.dos)}</td>
                      <td className="muted">{fmtDate(c.submittedDate || c.dos)}</td>
                      <td className="num" style={{ color: c.age > 90 ? C.red : c.age > 30 ? C.amber : C.muted }}>{c.age}d</td>
                      <td><StatusPill status={c.status} /></td>
                      <td className="num" style={{ fontWeight: 600 }}>{money(c.out)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr><td colSpan={5} style={{ fontWeight: 700, textAlign: 'right', background: C.panelAlt }}>Total outstanding</td><td className="num" style={{ fontWeight: 800, background: C.panelAlt }}>{money(aging.total)}</td></tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

      <div className="sec-h"><div className="sec-t">Export</div></div>
      <div className="card" style={{ padding: 18 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn" onClick={exportClaimsCSV}>⬇ Claims CSV</button>
          <button className="btn" onClick={exportPaymentsCSV}>⬇ Payments CSV</button>
        </div>
        <div className="muted" style={{ fontSize: 12.5, marginTop: 12 }}>Spreadsheet-ready exports — one row per procedure line (claims) or per payment. Open in Excel or Google Sheets.</div>
      </div>

      <div className="sec-h"><div className="sec-t">Backup &amp; Restore</div></div>
      <div className="card" style={{ padding: 18 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-p" onClick={backup}>⬇ Download Full Backup (JSON)</button>
          <button className="btn" onClick={() => fileRef.current?.click()}>⬆ Restore From Backup</button>
          <input ref={fileRef} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={onImportFile} />
          <button className="btn btn-d" style={{ marginLeft: 'auto' }} onClick={wipe}>Reset All Data</button>
        </div>
        <div className="banner banner-w" style={{ marginTop: 14, marginBottom: 0 }}>
          ⚠ Your data lives in this browser only. Download a backup regularly — clearing browser data or switching computers will otherwise lose your records.
        </div>
      </div>
    </div>
  )
}
