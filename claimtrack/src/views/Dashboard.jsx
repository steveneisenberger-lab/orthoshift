import React, { useMemo } from 'react'
import { useDB, claimBilled, claimPaid, num } from '../store.js'
import { C, money0, money, Stat, Empty } from '../ui.jsx'
import { ClaimsTable } from './Claims.jsx'

export default function Dashboard({ setOpenClaim, goClaims }) {
  const db = useDB()

  const agg = useMemo(() => {
    let billed = 0, paid = 0, submitted = 0, denied = 0, decided = 0
    db.claims.forEach(c => {
      billed += claimBilled(c)
      paid += claimPaid(c)
      if (c.status === 'submitted' || c.status === 'partial') submitted++
      if (c.status === 'denied') denied++
      if (['paid', 'partial', 'denied'].includes(c.status)) decided++
    })
    const byCode = {}
    db.claims.forEach(c => (c.lines || []).forEach(l => {
      byCode[l.code] ||= { code: l.code, description: l.description, billed: 0, count: 0 }
      byCode[l.code].billed += num(l.fee)
      byCode[l.code].count += 1
    }))
    return {
      billed, paid, outstanding: billed - paid, submitted, denied,
      denialRate: decided ? Math.round((denied / decided) * 100) : 0,
      collectRate: billed ? Math.round((paid / billed) * 100) : 0,
      codes: Object.values(byCode).sort((a, b) => b.billed - a.billed),
    }
  }, [db.claims])

  if (db.claims.length === 0) {
    return <Empty icon="📊" title="No claims yet" sub="Once you record claims, your billing overview appears here." />
  }

  const maxCode = Math.max(...agg.codes.map(c => c.billed), 1)

  return (
    <div>
      <div className="stats">
        <Stat label="Total Billed" value={money0(agg.billed)} sub={db.claims.length + ' claims'} />
        <Stat label="Total Collected" value={money0(agg.paid)} sub={agg.collectRate + '% of billed'} accent={C.green} />
        <Stat label="Outstanding" value={money0(agg.outstanding)} sub={agg.submitted + ' awaiting payment'} accent={C.amber} />
        <Stat label="Denial Rate" value={agg.denialRate + '%'} sub={agg.denied + ' denied'} accent={agg.denied ? C.red : C.faint} />
      </div>

      <div className="sec-h"><div className="sec-t">Billed by Procedure Code</div></div>
      <div className="card">
        <div className="tbl-wrap">
          <table className="t">
            <thead><tr><th>Code</th><th>Description</th><th className="num">Qty</th><th style={{ width: 220 }}>Billed</th><th className="num">Amount</th></tr></thead>
            <tbody>
              {agg.codes.map(r => (
                <tr key={r.code}>
                  <td className="code-tag">{r.code}</td>
                  <td className="muted" style={{ fontSize: 12 }}>{r.description}</td>
                  <td className="num muted">{r.count}</td>
                  <td><div className="bar" style={{ maxWidth: 180 }}><div className="bar-f" style={{ width: Math.round((r.billed / maxCode) * 100) + '%' }} /></div></td>
                  <td className="num" style={{ fontWeight: 600 }}>{money(r.billed)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="sec-h"><div className="sec-t">Recent Claims</div><button className="btn-gh" onClick={goClaims}>View all →</button></div>
      <ClaimsTable claims={db.claims.slice(0, 8)} onOpen={setOpenClaim} />
    </div>
  )
}
