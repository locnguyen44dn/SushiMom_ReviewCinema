// Trạng thái cá nhân (Xem sau / Đã xem / Xem tiếp). Luôn lưu localStorage;
// khi đăng nhập thì đồng bộ qua Firestore giữa TV, điện thoại, Mac.
import { useSyncExternalStore } from 'react'
import { firebaseConfig } from './firebase-config'

export type Prog = { t: number; d: number; at: number }
// drop: bộ phim đã bấm "Bỏ theo dõi" (key nhóm → thời điểm); xem lại sau thời điểm đó thì bộ tự hiện lại
export type St = { saved: Record<string, number>; watched: Record<string, number>; prog: Record<string, Prog>; drop: Record<string, number>; u: number }

const KEY = 'pce-state', AUTH_KEY = 'pce-auth'
const empty = (): St => ({ saved: {}, watched: {}, prog: {}, drop: {}, u: 0 })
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

// Bỏ phim khỏi "Xem tiếp" (xoá tiến độ xem dở)
export function clearProg(ids: string[]) {
  const prog = { ...state.prog }
  for (const id of ids) delete prog[id]
  commit({ ...state, prog, u: Date.now() })
}

export function dropFollow(key: string) {
  commit({ ...state, drop: { ...state.drop, [key]: Date.now() }, u: Date.now() })
}

export function setProg(id: string, t: number, d: number) {
  if (!(t > 5)) return
  let prog = { ...state.prog, [id]: { t: Math.floor(t), d: Math.floor(d), at: Date.now() } }
  const ids = Object.keys(prog)
  if (ids.length > 300) prog = Object.fromEntries(Object.entries(prog).sort((a, b) => b[1].at - a[1].at).slice(0, 300))
  commit({ ...state, prog, u: Date.now() })
}

// ---------- Đồng bộ Firebase: đăng nhập email + mật khẩu ----------
// Firebase chỉ được tải khi máy này đã từng đăng nhập hoặc khi mở hộp đăng nhập (giữ app nhẹ trên TV).
export type Auth = { email: string | null; status: 'off' | 'loading' | 'ok' | 'denied' }
let auth: Auth = { email: null, status: localStorage.getItem(AUTH_KEY) ? 'loading' : 'off' }
const authSubs = new Set<() => void>()
const setAuth = (a: Auth) => { auth = a; authSubs.forEach(f => f()) }
export const useAuth = () => useSyncExternalStore(cb => { authSubs.add(cb); return () => { authSubs.delete(cb) } }, () => auth)

let pushFn: ((s: St) => Promise<void>) | null = null
let unsub: (() => void) | null = null
let timer: ReturnType<typeof setTimeout> | undefined

function schedulePush() {
  if (!pushFn) return
  clearTimeout(timer)
  timer = setTimeout(() => pushFn?.(state).catch(e => console.warn('sync', e)), 1500)
}

// Lần đầu nối với dữ liệu trên mạng: gộp cả hai bên để không mất gì.
function merge(a: St, b: St): St {
  const prog = { ...a.prog }
  for (const [k, v] of Object.entries(b.prog || {})) if (!prog[k] || prog[k].at < v.at) prog[k] = v
  return { saved: { ...a.saved, ...b.saved }, watched: { ...a.watched, ...b.watched }, prog, drop: { ...a.drop, ...b.drop }, u: Date.now() }
}

type FB = { login: (e: string, p: string) => Promise<unknown>; logout: () => Promise<void> }
let fb: Promise<FB> | null = null
const loadFb = () => fb ??= (async () => {
  const [{ initializeApp }, A, F] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')])
  const app = initializeApp(firebaseConfig)
  const au = A.getAuth(app)
  const ref = F.doc(F.getFirestore(app), 'shared', 'main')
  A.onAuthStateChanged(au, u => {
    unsub?.(); unsub = null; pushFn = null
    if (!u) { localStorage.removeItem(AUTH_KEY); setAuth({ email: null, status: 'off' }); return }
    localStorage.setItem(AUTH_KEY, '1')
    setAuth({ email: u.email, status: 'ok' })
    pushFn = s => F.setDoc(ref, s)
    let first = true
    unsub = F.onSnapshot(ref, snap => {
      const remote = snap.data() as St | undefined
      if (first) { first = false; commit(remote ? merge(state, remote) : { ...state, u: Date.now() }); return }
      if (!remote) return
      if ((remote.u || 0) > state.u) commit({ ...empty(), ...remote }, false)
    }, () => setAuth({ email: u.email, status: 'denied' }))
  })
  return { login: (e, p) => A.signInWithEmailAndPassword(au, e, p), logout: () => A.signOut(au) }
})()

const MSG: Record<string, string> = {
  'auth/invalid-credential': 'Sai email hoặc mật khẩu.',
  'auth/invalid-email': 'Email không đúng định dạng.',
  'auth/too-many-requests': 'Thử sai nhiều lần, đợi một lát rồi thử lại.',
  'auth/network-request-failed': 'Không có mạng.',
  'auth/operation-not-allowed': 'Chưa bật đăng nhập Email/Password trong Firebase.',
}
export async function login(email: string, pw: string): Promise<string | null> {
  try { await (await loadFb()).login(email.trim(), pw); return null }
  catch (e: any) { return MSG[e?.code] ?? 'Không đăng nhập được (' + (e?.code ?? e) + ').' }
}
export async function logout() { await (await loadFb()).logout() }
export const warmUp = () => { loadFb() }

if (localStorage.getItem(AUTH_KEY)) loadFb()
