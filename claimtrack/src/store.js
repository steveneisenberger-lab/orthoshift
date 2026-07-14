// ═══════════════════════════════════════════════════════════════════════════
//  ClaimTrack — data store
//  A tiny localStorage-backed store. No backend, no accounts. Everything lives
//  in the browser; use Reports → Backup to export/import a JSON snapshot.
// ═══════════════════════════════════════════════════════════════════════════
import { useSyncExternalStore } from 'react'

const KEY = 'claimtrack.v1'

// The CDT codes this practice uses. `fee` is what you bill; edit in Fee Schedule.
export const SEED_CODES = [
  { code:'D0330', description:'Panoramic radiographic image',                                              category:'diagnostic',  fee:150,  active:true, order:10 },
  { code:'D0340', description:'2D cephalometric radiographic image — acquisition, measurement & analysis', category:'diagnostic',  fee:125,  active:true, order:20 },
  { code:'D0350', description:'2D oral/facial photographic image (intra- or extra-oral)',                   category:'diagnostic',  fee:60,   active:true, order:30 },
  { code:'D0470', description:'Diagnostic casts',                                                           category:'diagnostic',  fee:90,   active:true, order:40 },
  { code:'D8010', description:'Limited orthodontic treatment of the primary dentition',                     category:'orthodontic', fee:1200, active:true, order:50 },
  { code:'D8020', description:'Limited orthodontic treatment of the transitional dentition',                category:'orthodontic', fee:1500, active:true, order:60 },
  { code:'D8080', description:'Comprehensive orthodontic treatment of the adolescent dentition',            category:'orthodontic', fee:5500, active:true, order:70 },
  { code:'D8660', description:'Pre-orthodontic treatment examination to monitor growth & development',      category:'orthodontic', fee:95,   active:true, order:80 },
  { code:'D8670', description:'Periodic orthodontic treatment visit',                                       category:'orthodontic', fee:250,  active:true, order:90 },
  { code:'D8680', description:'Orthodontic retention — removal of appliances & placement of retainer(s)',   category:'orthodontic', fee:650,  active:true, order:100 },
]

export const STATUSES = ['draft', 'submitted', 'partial', 'paid', 'denied', 'appealed']

function emptyDB() {
  return { version: 1, codes: clone(SEED_CODES), patients: [], claims: [], payments: [] }
}
function clone(x) { return JSON.parse(JSON.stringify(x)) }
export function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36)
}

// ─── module state ────────────────────────────────────────────────────────────
let db = null
let ver = 0
const listeners = new Set()

function readStorage() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed.codes || !parsed.codes.length) parsed.codes = clone(SEED_CODES)
    parsed.patients ||= []
    parsed.claims   ||= []
    parsed.payments ||= []
    return parsed
  } catch { return null }
}

function ensure() {
  if (!db) db = readStorage() || emptyDB()
  return db
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(db)) } catch (e) { console.error('save failed', e) }
  ver++
  listeners.forEach(fn => fn())
}
function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) }

// React hook — returns the live db, re-renders on any mutation.
export function useDB() {
  ensure()
  useSyncExternalStore(subscribe, () => ver, () => ver)
  return db
}

// ─── derived helpers ─────────────────────────────────────────────────────────
export function claimBilled(claim) {
  return (claim.lines || []).reduce((s, l) => s + num(l.fee), 0)
}
export function claimPaid(claim) {
  return paymentsFor(claim.id).reduce((s, p) => s + num(p.amount), 0)
}
export function claimOutstanding(claim) {
  return round2(claimBilled(claim) - claimPaid(claim))
}
export function paymentsFor(claimId) {
  return ensure().payments.filter(p => p.claimId === claimId)
    .sort((a, b) => (a.paidDate || '').localeCompare(b.paidDate || ''))
}
export function deriveStatus(claim, paid) {
  if (claim.status === 'denied' || claim.status === 'appealed') return claim.status
  const billed = claimBilled(claim)
  if (paid <= 0.001) return claim.status === 'submitted' ? 'submitted' : claim.status
  if (paid >= billed - 0.01) return 'paid'
  return 'partial'
}

export function num(x) { const n = Number(x); return isNaN(n) ? 0 : n }
export function round2(n) { return Math.round(num(n) * 100) / 100 }

// ─── mutations ───────────────────────────────────────────────────────────────
export function addPatient(data) {
  ensure()
  const p = { id: uid(), name: (data.name || '').trim(), dob: data.dob || '', medicaidId: (data.medicaidId || '').trim(), phone: (data.phone || '').trim(), notes: (data.notes || '').trim(), createdAt: new Date().toISOString() }
  db.patients = [...db.patients, p]
  persist()
  return p
}
export function updatePatient(id, patch) {
  ensure()
  db.patients = db.patients.map(p => p.id === id ? { ...p, ...patch } : p)
  persist()
}
export function deletePatient(id) {
  ensure()
  db.patients = db.patients.filter(p => p.id !== id)
  persist()
}

export function addClaim(data) {
  ensure()
  const claim = {
    id: uid(),
    patientId:    data.patientId || null,
    patientName:  (data.patientName || '').trim(),
    dob:          data.dob || '',
    medicaidId:   (data.medicaidId || '').trim(),
    dos:          data.dos,
    provider:     (data.provider || '').trim(),
    office:       (data.office || '').trim(),
    claimNumber:  (data.claimNumber || '').trim(),
    status:       data.status || 'draft',
    submittedDate: data.submittedDate || (data.status === 'submitted' ? isoToday() : ''),
    notes:        (data.notes || '').trim(),
    lines:        (data.lines || []).map(l => ({
      id: uid(), code: l.code, description: l.description, tooth: (l.tooth || '').trim(),
      fee: round2(l.fee), allowed: l.allowed === '' || l.allowed == null ? null : round2(l.allowed),
      paid: round2(l.paid || 0), writeOff: round2(l.writeOff || 0),
      status: l.status || 'pending', denialReason: l.denialReason || '',
    })),
    createdAt: new Date().toISOString(),
  }
  db.claims = [claim, ...db.claims]
  persist()
  return claim
}
export function updateClaim(id, patch) {
  ensure()
  db.claims = db.claims.map(c => c.id === id ? { ...c, ...patch } : c)
  persist()
}
export function updateClaimLines(id, lines) {
  ensure()
  db.claims = db.claims.map(c => c.id === id ? { ...c, lines } : c)
  persist()
}
export function setClaimStatus(id, status) {
  ensure()
  db.claims = db.claims.map(c => {
    if (c.id !== id) return c
    const next = { ...c, status }
    if (status === 'submitted' && !c.submittedDate) next.submittedDate = isoToday()
    return next
  })
  persist()
}
export function deleteClaim(id) {
  ensure()
  db.claims = db.claims.filter(c => c.id !== id)
  db.payments = db.payments.filter(p => p.claimId !== id)
  persist()
}

export function addPayment(claimId, data) {
  ensure()
  const pay = {
    id: uid(), claimId, amount: round2(data.amount), paidDate: data.paidDate || isoToday(),
    method: data.method || 'EFT', reference: (data.reference || '').trim(), notes: (data.notes || '').trim(),
    createdAt: new Date().toISOString(),
  }
  db.payments = [...db.payments, pay]
  // recompute claim status from new paid total (immutably, so memoized views update)
  const paid = db.payments.filter(p => p.claimId === claimId).reduce((s, p) => s + num(p.amount), 0)
  db.claims = db.claims.map(c => c.id === claimId ? { ...c, status: deriveStatus(c, paid) } : c)
  persist()
  return pay
}
export function deletePayment(id) {
  ensure()
  const pay = db.payments.find(p => p.id === id)
  db.payments = db.payments.filter(p => p.id !== id)
  if (pay) {
    const paid = db.payments.filter(p => p.claimId === pay.claimId).reduce((s, p) => s + num(p.amount), 0)
    db.claims = db.claims.map(c => c.id === pay.claimId ? { ...c, status: deriveStatus(c, paid) } : c)
  }
  persist()
}

export function updateCode(code, patch) {
  ensure()
  db.codes = db.codes.map(c => c.code === code ? { ...c, ...patch } : c)
  persist()
}
export function addCode(data) {
  ensure()
  if (db.codes.some(c => c.code === data.code)) return false
  const maxOrder = db.codes.reduce((m, c) => Math.max(m, c.order || 0), 0)
  db.codes = [...db.codes, { code: data.code.trim().toUpperCase(), description: (data.description || '').trim(), category: data.category || 'orthodontic', fee: round2(data.fee), active: true, order: maxOrder + 10 }]
  persist()
  return true
}

// ─── backup / restore ────────────────────────────────────────────────────────
export function exportJSON() {
  ensure()
  return JSON.stringify(db, null, 2)
}
export function importJSON(text) {
  const parsed = JSON.parse(text)
  if (!parsed || typeof parsed !== 'object') throw new Error('Invalid file')
  db = {
    version: 1,
    codes:    parsed.codes && parsed.codes.length ? parsed.codes : clone(SEED_CODES),
    patients: parsed.patients || [],
    claims:   parsed.claims || [],
    payments: parsed.payments || [],
  }
  persist()
}
export function resetAll() {
  db = emptyDB()
  persist()
}

// ─── date helpers ────────────────────────────────────────────────────────────
export function isoToday() { return new Date().toISOString().split('T')[0] }
export function daysSince(iso) {
  if (!iso) return 0
  const then = new Date(iso + 'T00:00:00')
  const now = new Date(isoToday() + 'T00:00:00')
  return Math.round((now - then) / 86400000)
}
