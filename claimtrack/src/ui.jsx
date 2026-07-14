import React from 'react'

// ─── PALETTE (clean, professional light theme) ───────────────────────────────
export const C = {
  bg:'#EEF2F7', panel:'#FFFFFF', panelAlt:'#F8FAFC',
  ink:'#0F172A', muted:'#64748B', faint:'#94A3B8',
  border:'#E2E8F0', borderStrong:'#CBD5E1',
  brand:'#4F46E5', brandDim:'#EEF0FE', brandInk:'#4338CA',
  green:'#059669', greenDim:'#E7F6F0',
  amber:'#D97706', amberDim:'#FCF2E3',
  red:'#DC2626',   redDim:'#FCECEC',
  violet:'#7C3AED', violetDim:'#F1EBFD',
  slate:'#475569', slateDim:'#EEF2F7',
}

export const STATUS_META = {
  draft:     { label:'Draft',     color:C.slate,  bg:C.slateDim  },
  submitted: { label:'Submitted', color:C.brand,  bg:C.brandDim  },
  partial:   { label:'Partial',   color:C.amber,  bg:C.amberDim  },
  paid:      { label:'Paid',      color:C.green,  bg:C.greenDim  },
  denied:    { label:'Denied',    color:C.red,    bg:C.redDim    },
  appealed:  { label:'Appealed',  color:C.violet, bg:C.violetDim },
}

// ─── FORMAT HELPERS ──────────────────────────────────────────────────────────
export function money(n) {
  return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
export function money0(n) {
  return '$' + Math.round(Number(n || 0)).toLocaleString('en-US')
}
export function fmtDate(ds) {
  if (!ds) return '—'
  const d = new Date(ds + 'T00:00:00')
  if (isNaN(d)) return ds
  return d.toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' })
}
export function initials(name) {
  return (name || '').split(' ').filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 2) || '—'
}

// ─── SMALL COMPONENTS ────────────────────────────────────────────────────────
export function StatusPill({ status }) {
  const s = STATUS_META[status] || STATUS_META.draft
  return <span className="pill" style={{ color: s.color, background: s.bg }}>{s.label}</span>
}

export function Stat({ label, value, sub, accent }) {
  return (
    <div className="stat">
      <div className="stat-l">{label}</div>
      <div className="stat-v" style={accent ? { color: accent } : undefined}>{value}</div>
      {sub != null && <div className="stat-s">{sub}</div>}
    </div>
  )
}

export function Modal({ title, subtitle, onClose, children, width = 560, footer }) {
  return (
    <div className="ovl" onClick={onClose}>
      <div className="modal" style={{ width }} onClick={e => e.stopPropagation()}>
        <div className="modal-h">
          <div>
            <div className="modal-t">{title}</div>
            {subtitle && <div className="modal-s">{subtitle}</div>}
          </div>
          <button className="x" onClick={onClose}>×</button>
        </div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  )
}

export function Field({ label, children, span }) {
  return (
    <label className="field" style={span ? { gridColumn: '1 / -1' } : undefined}>
      <span className="field-l">{label}</span>
      {children}
    </label>
  )
}

export function Empty({ icon = '📄', title, sub, action }) {
  return (
    <div className="empty">
      <div className="empty-i">{icon}</div>
      <div className="empty-t">{title}</div>
      {sub && <div className="empty-s">{sub}</div>}
      {action}
    </div>
  )
}

// ─── GLOBAL CSS ──────────────────────────────────────────────────────────────
export const css = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
  *{box-sizing:border-box;margin:0;padding:0;}
  html,body,#root{height:100%;}
  body{background:${C.bg};color:${C.ink};font-family:'Inter',system-ui,sans-serif;font-size:14px;-webkit-font-smoothing:antialiased;}
  button{font-family:inherit;}
  input,select,textarea{font-family:inherit;}

  /* LAYOUT */
  .app{display:flex;min-height:100vh;}
  .side{width:236px;background:${C.panel};border-right:1px solid ${C.border};display:flex;flex-direction:column;position:fixed;inset:0 auto 0 0;z-index:50;}
  .brand{padding:22px 22px 18px;border-bottom:1px solid ${C.border};display:flex;align-items:center;gap:11px;}
  .brand-mark{width:34px;height:34px;border-radius:9px;background:${C.brand};display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:16px;flex-shrink:0;}
  .brand-n{font-weight:800;font-size:16px;letter-spacing:-.3px;}
  .brand-s{font-size:10px;color:${C.faint};text-transform:uppercase;letter-spacing:.7px;margin-top:1px;}
  .nav{padding:14px 12px;flex:1;}
  .nav-l{font-size:10px;font-weight:700;color:${C.faint};letter-spacing:1px;text-transform:uppercase;padding:0 12px 8px;}
  .nav-i{display:flex;align-items:center;gap:11px;width:100%;padding:9px 12px;border-radius:9px;border:none;background:none;color:${C.slate};font-size:14px;font-weight:500;cursor:pointer;text-align:left;margin-bottom:2px;transition:all .12s;}
  .nav-i:hover{background:${C.slateDim};color:${C.ink};}
  .nav-i.on{background:${C.brandDim};color:${C.brandInk};font-weight:600;}
  .nav-ic{font-size:16px;width:20px;text-align:center;}
  .nav-bd{margin-left:auto;font-size:11px;font-weight:700;background:${C.brand};color:#fff;border-radius:10px;padding:1px 7px;}
  .side-f{padding:14px 16px;border-top:1px solid ${C.border};font-size:11px;color:${C.faint};line-height:1.5;}

  .main{margin-left:236px;flex:1;padding:26px 32px 60px;min-width:0;}
  .top{display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:24px;gap:16px;flex-wrap:wrap;}
  .top-t{font-size:24px;font-weight:800;letter-spacing:-.5px;}
  .top-s{font-size:13px;color:${C.muted};margin-top:2px;}

  /* BUTTONS */
  .btn{padding:9px 16px;border-radius:9px;border:1px solid ${C.border};background:${C.panel};color:${C.ink};font-size:13px;font-weight:600;cursor:pointer;transition:all .12s;white-space:nowrap;}
  .btn:hover{border-color:${C.borderStrong};background:${C.panelAlt};}
  .btn:disabled{opacity:.5;cursor:not-allowed;}
  .btn-p{background:${C.brand};border-color:${C.brand};color:#fff;}
  .btn-p:hover{background:${C.brandInk};border-color:${C.brandInk};}
  .btn-d{color:${C.red};border-color:${C.redDim};}
  .btn-d:hover{background:${C.redDim};border-color:${C.red};}
  .btn-sm{padding:6px 12px;font-size:12px;}
  .btn-gh{background:none;border:none;color:${C.brand};font-weight:600;cursor:pointer;font-size:13px;padding:4px;}
  .btn-gh:hover{text-decoration:underline;}

  /* STATS */
  .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:26px;}
  .stat{background:${C.panel};border:1px solid ${C.border};border-radius:13px;padding:17px 18px;}
  .stat-l{font-size:11px;font-weight:600;color:${C.muted};text-transform:uppercase;letter-spacing:.5px;margin-bottom:9px;}
  .stat-v{font-size:27px;font-weight:800;letter-spacing:-.6px;line-height:1;}
  .stat-s{font-size:12px;color:${C.faint};margin-top:5px;}

  /* SECTION */
  .sec-h{display:flex;align-items:center;justify-content:space-between;margin:26px 0 13px;}
  .sec-t{font-size:15px;font-weight:700;}
  .sec-h:first-child{margin-top:0;}

  /* CARD + TABLE */
  .card{background:${C.panel};border:1px solid ${C.border};border-radius:13px;overflow:hidden;}
  .tbl-wrap{overflow-x:auto;}
  table.t{width:100%;border-collapse:collapse;font-size:13px;}
  table.t th{text-align:left;padding:11px 16px;font-size:11px;font-weight:600;color:${C.muted};text-transform:uppercase;letter-spacing:.5px;background:${C.panelAlt};border-bottom:1px solid ${C.border};white-space:nowrap;}
  table.t td{padding:12px 16px;border-bottom:1px solid ${C.border};vertical-align:middle;}
  table.t tr:last-child td{border-bottom:none;}
  table.t tbody tr.click{cursor:pointer;}
  table.t tbody tr.click:hover td{background:${C.panelAlt};}
  .code-tag{font-weight:700;color:${C.brandInk};font-variant-numeric:tabular-nums;}
  .num{font-variant-numeric:tabular-nums;text-align:right;}
  .muted{color:${C.muted};}
  .faint{color:${C.faint};}

  .pill{display:inline-flex;align-items:center;font-size:11px;font-weight:700;padding:3px 10px;border-radius:20px;letter-spacing:.2px;}
  .cat{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.4px;padding:2px 8px;border-radius:5px;}

  .avatar{width:34px;height:34px;border-radius:9px;background:${C.brandDim};color:${C.brandInk};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;flex-shrink:0;}

  /* FILTER CHIPS */
  .chips{display:flex;gap:7px;flex-wrap:wrap;align-items:center;margin-bottom:16px;}
  .chip{padding:6px 13px;border-radius:20px;border:1px solid ${C.border};background:${C.panel};color:${C.muted};font-size:12px;font-weight:600;cursor:pointer;transition:all .12s;}
  .chip:hover{border-color:${C.borderStrong};}
  .chip.on{background:${C.brand};border-color:${C.brand};color:#fff;}
  .search{padding:8px 13px;border-radius:9px;border:1px solid ${C.border};background:${C.panel};font-size:13px;outline:none;min-width:240px;}
  .search:focus{border-color:${C.brand};}

  /* FORM CONTROLS */
  .grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px;}
  .field{display:block;}
  .field-l{display:block;font-size:11px;font-weight:600;color:${C.muted};text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;}
  .inp{width:100%;padding:9px 12px;border-radius:9px;border:1px solid ${C.border};background:${C.panel};color:${C.ink};font-size:14px;outline:none;transition:border-color .12s;}
  .inp:focus{border-color:${C.brand};}
  .inp::placeholder{color:${C.faint};}
  textarea.inp{resize:vertical;min-height:60px;}
  .inp-sm{padding:6px 9px;font-size:13px;border-radius:7px;}

  /* MODAL */
  .ovl{position:fixed;inset:0;background:rgba(15,23,42,.45);backdrop-filter:blur(3px);z-index:200;display:flex;align-items:flex-start;justify-content:center;padding:40px 16px;overflow-y:auto;}
  .modal{background:${C.panel};border-radius:16px;box-shadow:0 24px 60px rgba(15,23,42,.28);max-width:96vw;margin:auto;}
  .modal-h{display:flex;align-items:flex-start;justify-content:space-between;padding:22px 24px 0;gap:12px;}
  .modal-t{font-size:18px;font-weight:800;letter-spacing:-.3px;}
  .modal-s{font-size:13px;color:${C.muted};margin-top:3px;}
  .modal-b{padding:18px 24px 4px;}
  .modal-f{padding:16px 24px 22px;display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;}
  .x{width:30px;height:30px;border-radius:8px;border:none;background:${C.panelAlt};color:${C.muted};font-size:20px;line-height:1;cursor:pointer;flex-shrink:0;}
  .x:hover{background:${C.slateDim};color:${C.ink};}

  /* MINI STAT BOXES (in modal) */
  .mini3{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:4px 0 18px;}
  .mini{background:${C.panelAlt};border:1px solid ${C.border};border-radius:10px;padding:11px 13px;}
  .mini-l{font-size:10px;color:${C.muted};text-transform:uppercase;letter-spacing:.4px;}
  .mini-v{font-size:19px;font-weight:800;margin-top:3px;letter-spacing:-.4px;}

  .meta-row{display:flex;gap:18px;flex-wrap:wrap;font-size:12.5px;color:${C.muted};margin-bottom:16px;}

  .sub-t{font-size:13px;font-weight:700;margin:16px 0 9px;text-transform:uppercase;letter-spacing:.4px;color:${C.slate};}

  /* BARS */
  .bar{height:7px;background:${C.slateDim};border-radius:4px;overflow:hidden;min-width:80px;}
  .bar-f{height:100%;border-radius:4px;background:${C.brand};}

  /* EMPTY */
  .empty{text-align:center;padding:54px 20px;color:${C.muted};}
  .empty-i{font-size:34px;margin-bottom:12px;}
  .empty-t{font-size:16px;font-weight:700;color:${C.ink};margin-bottom:5px;}
  .empty-s{font-size:13px;margin-bottom:16px;}

  .banner{display:flex;align-items:center;gap:10px;padding:11px 15px;border-radius:10px;font-size:13px;margin-bottom:18px;}
  .banner-i{background:${C.brandDim};color:${C.brandInk};border:1px solid #DDE1FB;}
  .banner-w{background:${C.amberDim};color:${C.amber};border:1px solid #F5E4C6;}

  /* MOBILE */
  .mnav{display:none;}
  @media(max-width:860px){
    .side{display:none;}
    .main{margin-left:0;padding:18px 16px 84px;}
    .stats{grid-template-columns:repeat(2,1fr);}
    .grid2{grid-template-columns:1fr;}
    .mini3{grid-template-columns:1fr;}
    .top-t{font-size:20px;}
    .mnav{display:flex;position:fixed;left:0;right:0;bottom:0;background:${C.panel};border-top:1px solid ${C.border};z-index:100;padding:6px 0 calc(6px + env(safe-area-inset-bottom));}
    .mnav-i{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;border:none;background:none;color:${C.muted};font-size:10px;font-weight:600;cursor:pointer;padding:5px 2px;}
    .mnav-i.on{color:${C.brand};}
    .mnav-ic{font-size:19px;}
  }
`
