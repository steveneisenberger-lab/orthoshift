import React, { useState } from 'react'
import { useDB, claimOutstanding } from './store.js'
import { css } from './ui.jsx'
import Dashboard from './views/Dashboard.jsx'
import Claims, { ClaimForm, ClaimDetail } from './views/Claims.jsx'
import Patients from './views/Patients.jsx'
import Reports from './views/Reports.jsx'
import Codes from './views/Codes.jsx'

const NAV = [
  { id: 'dashboard', icon: '📊', label: 'Dashboard' },
  { id: 'claims',    icon: '📋', label: 'Claims'    },
  { id: 'patients',  icon: '👤', label: 'Patients'  },
  { id: 'reports',   icon: '📈', label: 'Reports'   },
  { id: 'codes',     icon: '💲', label: 'Fee Schedule' },
]
const TITLES = {
  dashboard: ['Dashboard', 'Medicaid billing overview'],
  claims:    ['Claims', 'Track claims from submission to payment'],
  patients:  ['Patients', 'Per-patient claim & payment history'],
  reports:   ['Reports & Backup', 'Aging, exports, and data backup'],
  codes:     ['Fee Schedule', 'Your CDT codes and billed amounts'],
}

export default function App() {
  const db = useDB()
  const [page, setPage] = useState('dashboard')
  const [openClaim, setOpenClaim] = useState(null)
  const [newOpen, setNewOpen] = useState(false)

  const outstandingCount = db.claims.filter(c => claimOutstanding(c) > 0.01 && ['submitted', 'partial', 'appealed'].includes(c.status)).length
  const [title, subtitle] = TITLES[page]

  return (
    <>
      <style>{css}</style>
      <div className="app">
        <aside className="side">
          <div className="brand">
            <div className="brand-mark">C</div>
            <div>
              <div className="brand-n">ClaimTrack</div>
              <div className="brand-s">Medicaid · Ortho</div>
            </div>
          </div>
          <nav className="nav">
            <div className="nav-l">Billing</div>
            {NAV.map(n => (
              <button key={n.id} className={'nav-i' + (page === n.id ? ' on' : '')} onClick={() => setPage(n.id)}>
                <span className="nav-ic">{n.icon}</span>
                {n.label}
                {n.id === 'claims' && outstandingCount > 0 && <span className="nav-bd">{outstandingCount}</span>}
              </button>
            ))}
          </nav>
          <div className="side-f">
            {db.claims.length} claims · {db.patients.length} patients<br />
            Data stored in this browser.
          </div>
        </aside>

        <main className="main">
          <div className="top">
            <div>
              <div className="top-t">{title}</div>
              <div className="top-s">{subtitle}</div>
            </div>
            <button className="btn btn-p" onClick={() => setNewOpen(true)}>+ New Claim</button>
          </div>

          {page === 'dashboard' && <Dashboard setOpenClaim={setOpenClaim} goClaims={() => setPage('claims')} />}
          {page === 'claims'    && <Claims setOpenClaim={setOpenClaim} />}
          {page === 'patients'  && <Patients onOpenClaim={setOpenClaim} />}
          {page === 'reports'   && <Reports />}
          {page === 'codes'     && <Codes />}
        </main>

        <nav className="mnav">
          {NAV.map(n => (
            <button key={n.id} className={'mnav-i' + (page === n.id ? ' on' : '')} onClick={() => setPage(n.id)}>
              <span className="mnav-ic">{n.icon}</span>
              <span>{n.label}</span>
            </button>
          ))}
        </nav>
      </div>

      {newOpen && <ClaimForm onClose={() => setNewOpen(false)} onSaved={() => setNewOpen(false)} />}
      {openClaim && <ClaimDetail claimId={openClaim} onClose={() => setOpenClaim(null)} />}
    </>
  )
}
