// Trạng thái cá nhân (Xem sau / Đã xem / Xem tiếp). Luôn lưu localStorage;
// nếu có cấu hình Firebase + mã gia đình thì đồng bộ qua Firestore (last-write-wins).
import { useSyncExternalStore } from 'react'

export type Prog = { t: number; d: number; at: number }
export type St = { saved: Record<string, number>; watched: Record<string, number>; prog: Record<string, Prog>; u: number }

const KEY = 'pce-state', CODE_KEY = 'pce-family'
const empty = (): St => ({ saved: {}, watched: {}, prog: {}, u: 0 })
let state: St = (() => { try { return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return empty() } })()
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())

export const useStore = () => useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb) } }, () => state)

function commit(next: St, push = true) {
  state = next
  localStorage.setItem(KEY, JSON.stringify(state))
  emit()
  if (push) schedulePush()
}

export function toggle(k: 'saved' | 'watched', id: string) {
  const m = { ...state[k] }
  if (m[id]) delete m[id]; else m[id] = Date.now()
  commit({ ...state, [k]: m, u: Date.now() })
}

export function markWatched(id: string) {
  if (!state.watched[id]) commit({ ...state, watched: { ...state.watched, [id]: Date.now() }, u: Date.now() })
}

export function setProg(id: string, t: number, d: number) {
  if (!(t > 5)) return
  let prog = { ...state.prog, [id]: { t: Math.floor(t), d: Math.floor(d), at: Date.now() } }
  const ids = Object.keys(prog)
  if (ids.length > 300) prog = Object.fromEntries(Object.entries(prog).sort((a, b) => b[1].at - a[1].at).slice(0, 300))
  commit({ ...state, prog, u: Date.now() })
}

// ---------- Đồng bộ Firebase (tuỳ chọn) ----------
const env = import.meta.env
const cfg = { apiKey: env.VITE_FB_API_KEY, projectId: env.VITE_FB_PROJECT_ID, appId: env.VITE_FB_APP_ID, authDomain: `${env.VITE_FB_PROJECT_ID}.firebaseapp.com` }
export const fbEnabled = !!cfg.apiKey
export const getCode = () => localStorage.getItem(CODE_KEY) || ''

let pushFn: ((s: St) => Promise<void>) | null = null
let unsub: (() => void) | null = null
let timer: ReturnType<typeof setTimeout> | undefined

function schedulePush() {
  if (!pushFn) return
  clearTimeout(timer)
  timer = setTimeout(() => pushFn?.(state).catch(e => console.warn('sync', e)), 1500)
}

export async function startSync(code: string) {
  code = code.trim().toLowerCase()
  if (!fbEnabled || code.length < 8) return false
  localStorage.setItem(CODE_KEY, code)
  const { initializeApp, getApps } = await import('firebase/app')
  const { getFirestore, doc, onSnapshot, setDoc } = await import('firebase/firestore')
  const app = getApps()[0] ?? initializeApp(cfg)
  const ref = doc(getFirestore(app), 'families', code)
  unsub?.()
  pushFn = s => setDoc(ref, s)
  unsub = onSnapshot(ref, snap => {
    const remote = snap.data() as St | undefined
    if (!remote) { schedulePush(); return }
    if ((remote.u || 0) > state.u) commit({ ...empty(), ...remote }, false)
    else if ((remote.u || 0) < state.u) schedulePush()
  })
  return true
}

export function stopSync() { unsub?.(); unsub = null; pushFn = null; localStorage.removeItem(CODE_KEY) }

if (fbEnabled && getCode()) startSync(getCode())
