import { useEffect, useMemo, useState } from 'react'
import Player from './Player'
import Greeting from './Greeting'
import ChannelPicker from './ChannelPicker'
import { login, logout, toggle, useAuth, useStore, warmUp } from './store'

export type Video = { id: string; title: string; name: string; eps?: string; ch: string; pub: string; country: 'han' | 'trung' | 'khac'; kind?: 'nguoi' | 'ai' }
type Data = { updated: string; channels: { id: string; name: string; country?: string; type?: string }[]; videos: Video[] }
type Tab = 'new' | 'cont' | 'saved' | 'watched'

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
const COUNTRIES = [['all', 'Tất cả'], ['han', '🇰🇷 Hàn'], ['trung', '🇨🇳 Trung'], ['khac', '🌏 Khác']] as const
const SORTS = [['new', '↓ Mới nhất'], ['old', '↑ Cũ nhất'], ['channel', '📺 Theo kênh'], ['random', '🎲 Ngẫu nhiên']] as const
// Xáo trộn cố định theo "seed" để danh sách không nhảy lung tung mỗi lần vẽ lại
function shuffle<T>(arr: T[], seed: number) {
  const a = arr.slice()
  let x = seed * 2654435761 >>> 0
  const rnd = () => { x = (x + 0x6D2B79F5) >>> 0; let t = Math.imul(x ^ x >>> 15, 1 | x); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
const KINDS = [['all', 'Tất cả'], ['nguoi', '🎬 Người đóng'], ['ai', '🤖 Phim AI']] as const
const TABS: [Tab, string][] = [['new', 'Trang chủ'], ['cont', 'Xem tiếp'], ['saved', 'Xem sau'], ['watched', 'Đã xem']]

function ago(iso: string) {
  const m = (Date.now() - Date.parse(iso)) / 60000
  if (m < 60) return `${Math.max(1, Math.round(m))} phút trước`
  if (m < 1440) return `${Math.round(m / 60)} giờ trước`
  if (m < 43200) return `${Math.round(m / 1440)} ngày trước`
  return new Date(iso).toLocaleDateString('vi-VN')
}

export default function App({ tv }: { tv: boolean }) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState(false)
  const [tab, setTab] = useState<Tab>('new')
  const [country, setCountry] = useState('all')
  const [kind, setKindState] = useState(() => localStorage.getItem('pce-kind') || 'all')
  const setKind = (k: string) => { setKindState(k); localStorage.setItem('pce-kind', k) }
  const [ch, setCh] = useState('all')
  const [q, setQ] = useState('')
  const [playing, setPlaying] = useState<Video | null>(null)
  const [showSync, setShowSync] = useState(false)
  const [showCh, setShowCh] = useState(false)
  const [sort, setSortState] = useState(() => localStorage.getItem('pce-sort') || 'new')
  const setSort = (v: string) => { setSortState(v); localStorage.setItem('pce-sort', v) }
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9))
  const [limit, setLimit] = useState(48)
  const st = useStore()
  const auth = useAuth()

  useEffect(() => {
    const t0 = Date.now()
    const hideSplash = () => setTimeout(() => document.getElementById('splash')?.classList.add('hide'), Math.max(0, 1100 - (Date.now() - t0)))
    fetch('./data/videos.json', { cache: 'no-cache' }).then(r => r.json()).then(setData).catch(() => setError(true)).finally(hideSplash)
  }, [])

  // Nút Back của điện thoại / remote TV đóng player
  useEffect(() => {
    const onPop = () => setPlaying(null)
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [])
  const open = (v: Video) => { if (!playing) history.pushState({ p: 1 }, ''); setPlaying(v) }
  const close = () => history.back()

  const chName = useMemo(() => Object.fromEntries((data?.channels ?? []).map(c => [c.id, c.name])), [data])

  const list = useMemo(() => {
    if (!data) return []
    let vs = data.videos
    if (tab === 'cont') vs = vs.filter(v => st.prog[v.id] && !st.watched[v.id]).sort((a, b) => st.prog[b.id].at - st.prog[a.id].at)
    if (tab === 'saved') vs = vs.filter(v => st.saved[v.id]).sort((a, b) => st.saved[b.id] - st.saved[a.id])
    if (tab === 'watched') vs = vs.filter(v => st.watched[v.id]).sort((a, b) => st.watched[b.id] - st.watched[a.id])
    if (kind !== 'all') vs = vs.filter(v => (v.kind ?? 'nguoi') === kind)
    if (country !== 'all') vs = vs.filter(v => v.country === country)
    if (ch !== 'all') vs = vs.filter(v => v.ch === ch)
    const nq = norm(q.trim())
    if (nq) vs = vs.filter(v => norm(v.title).includes(nq))
    if (tab === 'new') {
      if (sort === 'old') vs = vs.slice().reverse()
      else if (sort === 'channel') vs = vs.slice().sort((a, b) => (chName[a.ch] ?? '').localeCompare(chName[b.ch] ?? '', 'vi') || b.pub.localeCompare(a.pub))
      else if (sort === 'random') vs = shuffle(vs, seed)
    }
    return vs
  }, [data, tab, kind, country, ch, q, st, sort, seed, chName])

  useEffect(() => setLimit(48), [tab, kind, country, ch, q, sort, seed])

  const cont = useMemo(() => {
    if (!data) return null
    const ids = Object.entries(st.prog).filter(([id]) => !st.watched[id]).sort((a, b) => b[1].at - a[1].at).map(([id]) => id)
    return ids.map(id => data.videos.find(v => v.id === id)).find(Boolean) ?? null
  }, [data, st])

  const idx = playing ? list.findIndex(v => v.id === playing.id) : -1
  const next = idx >= 0 && idx < list.length - 1 ? () => setPlaying(list[idx + 1]) : undefined

  const chip = (on: boolean) => `px-3.5 py-1.5 rounded-full text-sm whitespace-nowrap border transition ${on ? 'gold-bg border-gold font-semibold' : 'border-white/15 text-zinc-300 hover:bg-white/10'}`

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-20 bg-night/90 backdrop-blur border-b border-gold/15">
        <div className="max-w-7xl mx-auto px-4 pt-3 pb-2 space-y-3">
          <div className="flex items-center gap-3">
            <h1 className="flex items-center gap-2.5 shrink-0" title="Rạp 0512 · Phòng chiếu riêng của Hêu"><img src="./icon-192.png" alt="" className="w-9 h-9 rounded-[10px] shadow-lg shadow-black/40" /><span className="wm text-[28px]"><span className="rap gold-text">RẠP</span><span className="num gold-text">0512</span></span></h1>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm phim… (gõ không dấu cũng được)"
              className="flex-1 min-w-0 bg-white/10 rounded-xl px-3 py-2 text-sm outline-none focus:bg-white/15" />
            <button onClick={() => setShowSync(true)} className="p-2 rounded-xl hover:bg-white/10" title="Đăng nhập để đồng bộ">
              {auth.status === 'ok' ? '👤' : auth.status === 'denied' ? '⚠️' : '🔑'}
            </button>
          </div>
          <nav className="flex gap-1 overflow-x-auto no-scrollbar">
            {TABS.map(([k, label]) => (
              <button key={k} onClick={() => setTab(k)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium ${tab === k ? 'bg-velvet text-gold-soft ring-1 ring-gold/40' : 'text-zinc-300 hover:bg-white/10'}`}>{label}</button>
            ))}
          </nav>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/5 max-w-md">
            {KINDS.map(([k, label]) => (
              <button key={k} onClick={() => setKind(k)}
                className={`py-1.5 rounded-lg text-sm font-medium whitespace-nowrap ${kind === k ? 'gold-bg font-semibold' : 'text-zinc-300 hover:bg-white/10'}`}>{label}</button>
            ))}
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {COUNTRIES.map(([k, label]) => <button key={k} className={chip(country === k)} onClick={() => setCountry(k)}>{label}</button>)}
            <span className="w-px bg-white/10 mx-1 shrink-0" />
            <button className={chip(ch !== 'all') + ' inline-flex items-center gap-1.5 max-w-[60vw]'} onClick={() => setShowCh(true)}>
              <span className="truncate">📺 {ch === 'all' ? 'Mọi kênh' : chName[ch] ?? 'Kênh'}</span><span className="text-xs opacity-70">▾</span>
            </button>
            {ch !== 'all' && <button className={chip(false) + ' px-2.5'} onClick={() => setCh('all')} title="Bỏ lọc kênh">✕</button>}
            {tab === 'new' && <>
              <span className="w-px bg-white/10 mx-1 shrink-0" />
              <label className="relative inline-flex shrink-0" title="Sắp xếp">
                <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sắp xếp"
                  className={chip(sort !== 'new') + ' appearance-none pr-7 cursor-pointer outline-none [&_option]:bg-white [&_option]:text-black'}>
                  {SORTS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </select>
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs opacity-70">▾</span>
              </label>
              {sort === 'random' && <button className={chip(false) + ' px-2.5'} onClick={() => setSeed(s => s + 1)} title="Xáo lại">🔀</button>}
            </>}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 pt-4">
        {data && tab === 'new' && !q.trim() && <Greeting cont={cont} onOpen={open} />}
        {error && <p className="text-center text-zinc-400 py-20">Không tải được dữ liệu. Thử tải lại trang nhé.</p>}
        {!data && !error && <p className="text-center text-zinc-400 py-20">Đang tải…</p>}
        {data && list.length === 0 && (
          <p className="text-center text-zinc-400 py-20">
            {tab === 'cont' ? 'Chưa có phim nào đang xem dở.' : tab === 'saved' ? 'Chưa lưu phim nào. Bấm ☆ để lưu xem sau.' : tab === 'watched' ? 'Chưa đánh dấu phim nào.' : 'Không tìm thấy phim phù hợp.'}
          </p>
        )}
        <div className={`grid gap-x-4 gap-y-6 ${tv ? 'grid-cols-4' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'}`}>
          {list.slice(0, limit).map(v => {
            const p = st.prog[v.id]
            return (
              <article key={v.id} className="group">
                <button onClick={() => open(v)} className="block w-full text-left rounded-xl">
                  <div className="relative aspect-video rounded-xl overflow-hidden bg-zinc-800">
                    <img src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition" />
                    {v.eps && <span className="absolute top-2 left-2 text-[11px] font-semibold bg-black/75 rounded px-1.5 py-0.5">{v.eps}</span>}
                    {v.kind === 'ai' && <span className="absolute bottom-2 left-2 text-[11px] font-semibold bg-violet-600/90 rounded px-1.5 py-0.5">🤖 AI</span>}
                    {st.watched[v.id] && <span className="absolute top-2 right-2 text-[11px] font-semibold bg-emerald-600 rounded px-1.5 py-0.5">✓ Đã xem</span>}
                    {p && !st.watched[v.id] && p.d > 0 && (
                      <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20"><div className="h-full bg-gold" style={{ width: `${Math.min(100, (p.t / p.d) * 100)}%` }} /></div>
                    )}
                  </div>
                  <h3 className="mt-2 text-[15px] font-medium leading-snug line-clamp-2">{v.name}</h3>
                </button>
                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-zinc-400">
                  <span className="truncate">{chName[v.ch]} · {ago(v.pub)}</span>
                  <button onClick={() => toggle('saved', v.id)} className="shrink-0 text-base px-1.5 rounded hover:bg-white/10" title="Xem sau">
                    {st.saved[v.id] ? <span className="text-amber-400">★</span> : '☆'}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
        {list.length > limit && (
          <div className="text-center mt-8">
            <button onClick={() => setLimit(l => l + 48)} className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20">Xem thêm</button>
          </div>
        )}
        {data && <p className="text-center text-xs text-zinc-600 mt-10">Cập nhật {ago(data.updated)} · Video thuộc về các kênh YouTube tương ứng<br /><span className="text-gold/60">Rạp 0512 · Phòng chiếu riêng của Hêu</span></p>}
      </main>

      {playing && <Player v={playing} chName={chName[playing.ch]} onClose={close} onNext={next} />}
      {showSync && <SyncDialog onClose={() => setShowSync(false)} />}
      {showCh && data && (
        <ChannelPicker channels={data.channels} value={ch} onChange={setCh} onClose={() => setShowCh(false)}
          videos={data.videos.filter(v => (kind === 'all' || (v.kind ?? 'nguoi') === kind) && (country === 'all' || v.country === country))} />
      )}
    </div>
  )
}

function SyncDialog({ onClose }: { onClose: () => void }) {
  const auth = useAuth()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(warmUp, [])
  const btn = 'px-4 py-2.5 rounded-xl text-sm font-medium disabled:opacity-50'
  const inp = 'w-full bg-white/10 rounded-xl px-3 py-2.5 outline-none focus:bg-white/15'
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg('')
    const err = await login(email, pw)
    setBusy(false)
    if (err) setMsg(err); else onClose()
  }
  return (
    <div data-modal className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-md bg-[#0c1a12] border border-gold/20 rounded-2xl p-5 space-y-4" onClick={e => e.stopPropagation()}>
        <h2 className="text-lg font-semibold">Đồng bộ điện thoại · TV · Mac</h2>
        {auth.status === 'ok' || auth.status === 'denied' ? (
          <>
            <p className="text-sm">Đang đăng nhập: <b>{auth.email}</b></p>
            {auth.status === 'denied'
              ? <p className="text-sm text-amber-400">Tài khoản này chưa được cấp quyền đồng bộ. Nhờ người quản lý thêm vào danh sách nhé.</p>
              : <p className="text-sm text-emerald-400">Đã đồng bộ ✓ Xem sau, Đã xem, Xem tiếp dùng chung trên mọi thiết bị.</p>}
            <button className={btn + ' bg-white/10'} onClick={() => logout()}>Đăng xuất</button>
          </>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <p className="text-sm text-zinc-400">Đăng nhập để dùng chung danh sách trên mọi thiết bị. Không đăng nhập vẫn xem phim bình thường.</p>
            <input className={inp} type="email" autoComplete="username" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
            <input className={inp} type="password" autoComplete="current-password" placeholder="Mật khẩu" value={pw} onChange={e => setPw(e.target.value)} required />
            {msg && <p className="text-sm text-rose-400">{msg}</p>}
            <button className={btn + ' gold-bg w-full'} disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
          </form>
        )}
        <button className={btn + ' bg-white/10 w-full'} onClick={onClose}>Đóng</button>
      </div>
    </div>
  )
}
