import { useEffect, useMemo, useState } from 'react'
import Player from './Player'
import { fbEnabled, getCode, startSync, stopSync, toggle, useStore } from './store'

export type Video = { id: string; title: string; name: string; eps?: string; ch: string; pub: string; country: 'han' | 'trung' | 'khac' }
type Data = { updated: string; channels: { id: string; name: string }[]; videos: Video[] }
type Tab = 'new' | 'cont' | 'saved' | 'watched'

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
const COUNTRIES = [['all', 'Tất cả'], ['han', '🇰🇷 Hàn'], ['trung', '🇨🇳 Trung'], ['khac', '🌏 Khác']] as const
const TABS: [Tab, string][] = [['new', 'Mới nhất'], ['cont', 'Xem tiếp'], ['saved', 'Xem sau'], ['watched', 'Đã xem']]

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
  const [ch, setCh] = useState('all')
  const [q, setQ] = useState('')
  const [playing, setPlaying] = useState<Video | null>(null)
  const [showSync, setShowSync] = useState(false)
  const [limit, setLimit] = useState(48)
  const st = useStore()

  useEffect(() => {
    fetch('./data/videos.json', { cache: 'no-cache' }).then(r => r.json()).then(setData).catch(() => setError(true))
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
    if (country !== 'all') vs = vs.filter(v => v.country === country)
    if (ch !== 'all') vs = vs.filter(v => v.ch === ch)
    const nq = norm(q.trim())
    if (nq) vs = vs.filter(v => norm(v.title).includes(nq))
    return vs
  }, [data, tab, country, ch, q, st])

  useEffect(() => setLimit(48), [tab, country, ch, q])

  const idx = playing ? list.findIndex(v => v.id === playing.id) : -1
  const next = idx >= 0 && idx < list.length - 1 ? () => setPlaying(list[idx + 1]) : undefined

  const chip = (on: boolean) => `px-3.5 py-1.5 rounded-full text-sm whitespace-nowrap border transition ${on ? 'bg-rose-600 border-rose-600 text-white' : 'border-white/15 text-zinc-300 hover:bg-white/10'}`

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-20 bg-[#0b0b12]/90 backdrop-blur border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 pt-3 pb-2 space-y-3">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold whitespace-nowrap"><span className="text-rose-500">▶</span> Phim Của Em</h1>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm phim… (gõ không dấu cũng được)"
              className="flex-1 min-w-0 bg-white/10 rounded-xl px-3 py-2 text-sm outline-none focus:bg-white/15" />
            <button onClick={() => setShowSync(true)} className="p-2 rounded-xl hover:bg-white/10" title="Đồng bộ thiết bị">
              {getCode() ? '🔗' : '⚙️'}
            </button>
          </div>
          <nav className="flex gap-1 overflow-x-auto no-scrollbar">
            {TABS.map(([k, label]) => (
              <button key={k} onClick={() => setTab(k)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium ${tab === k ? 'bg-white text-black' : 'text-zinc-300 hover:bg-white/10'}`}>{label}</button>
            ))}
          </nav>
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {COUNTRIES.map(([k, label]) => <button key={k} className={chip(country === k)} onClick={() => setCountry(k)}>{label}</button>)}
            <span className="w-px bg-white/10 mx-1 shrink-0" />
            <button className={chip(ch === 'all')} onClick={() => setCh('all')}>Mọi kênh</button>
            {data?.channels.map(c => <button key={c.id} className={chip(ch === c.id)} onClick={() => setCh(c.id)}>{c.name}</button>)}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 pt-4">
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
                    {st.watched[v.id] && <span className="absolute top-2 right-2 text-[11px] font-semibold bg-emerald-600 rounded px-1.5 py-0.5">✓ Đã xem</span>}
                    {p && !st.watched[v.id] && p.d > 0 && (
                      <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20"><div className="h-full bg-rose-500" style={{ width: `${Math.min(100, (p.t / p.d) * 100)}%` }} /></div>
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
        {data && <p className="text-center text-xs text-zinc-600 mt-10">Cập nhật {ago(data.updated)} · Video thuộc về các kênh YouTube tương ứng</p>}
      </main>

      {playing && <Player v={playing} chName={chName[playing.ch]} onClose={close} onNext={next} />}
      {showSync && <SyncDialog onClose={() => setShowSync(false)} />}
    </div>
  )
}

function SyncDialog({ onClose }: { onClose: () => void }) {
  const [code, setCode] = useState(getCode())
  const [msg, setMsg] = useState('')
  const linked = !!getCode()
  const btn = 'px-4 py-2 rounded-xl text-sm font-medium'
  const gen = () => setCode(Array.from(crypto.getRandomValues(new Uint8Array(10)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join(''))
  return (
    <div data-modal className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-md bg-zinc-900 rounded-2xl p-5 space-y-4" onClick={e => e.stopPropagation()}>
        <h2 className="text-lg font-semibold">Đồng bộ điện thoại · TV · Mac</h2>
        {!fbEnabled ? (
          <p className="text-sm text-zinc-400">Chưa bật đồng bộ (cần cấu hình Firebase). Hiện tại "Xem sau / Đã xem" chỉ lưu trên thiết bị này.</p>
        ) : (
          <>
            <p className="text-sm text-zinc-400">Nhập cùng một <b>mã gia đình</b> trên mọi thiết bị để dùng chung danh sách Xem sau, Đã xem, Xem tiếp. Thiết bị đầu tiên bấm "Tạo mã mới".</p>
            <input value={code} onChange={e => setCode(e.target.value)} placeholder="Mã gia đình (≥ 8 ký tự)"
              className="w-full bg-white/10 rounded-xl px-3 py-2.5 font-mono tracking-widest text-center text-lg outline-none" />
            {msg && <p className="text-sm text-emerald-400">{msg}</p>}
            <div className="flex flex-wrap gap-2">
              <button className={btn + ' bg-rose-600'} onClick={async () => setMsg(await startSync(code) ? 'Đã kết nối ✓' : 'Mã cần ít nhất 8 ký tự')}>Kết nối</button>
              {!linked && <button className={btn + ' bg-white/10'} onClick={gen}>Tạo mã mới</button>}
              {linked && <button className={btn + ' bg-white/10'} onClick={() => { stopSync(); setCode(''); setMsg('Đã ngắt đồng bộ') }}>Ngắt</button>}
            </div>
          </>
        )}
        <button className={btn + ' bg-white/10 w-full'} onClick={onClose}>Đóng</button>
      </div>
    </div>
  )
}
