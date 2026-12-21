import { useEffect, useMemo, useRef, useState } from 'react'
import Player from './Player'
import Greeting from './Greeting'
import Wrapped, { WrappedBanner, wrappedAuto, wrappedOpen } from './Wrapped'
import Picker, { type Item } from './Picker'
import { GENRES, genresOf, norm } from './filters'
import { FilmCard, FollowRow, PartsSheet, Shelf, ago, type Follow } from './FilmCard'
import { buildGroups, fresh, partLabel, single, target, type Group } from './groups'
import { clearProg, login, logout, useAuth, useStore, warmUp } from './store'

export type Video = { id: string; title: string; name: string; eps?: string; ch: string; pub: string; country: 'han' | 'trung' | 'nhat' | 'khac'; kind?: 'nguoi' | 'ai' | 'hoathinh' }
type Row = Video & { k: 'nguoi' | 'ai' | 'hoathinh'; s: string; g: string[] }
type Data = { updated: string; channels: { id: string; name: string; country?: string; type?: string }[]; videos: Video[] }
type Tab = 'new' | 'cont' | 'saved' | 'watched'

const KINDS = [['nguoi', '🎬', 'Người đóng'], ['ai', '🤖', 'Phim AI'], ['hoathinh', '🎨', 'Hoạt hình']] as const
const COUNTRIES = [['han', '🇰🇷', 'Hàn'], ['trung', '🇨🇳', 'Trung'], ['nhat', '🇯🇵', 'Nhật'], ['khac', '🌏', 'Khác']] as const
const FLAG: Record<string, string> = { han: '🇰🇷', trung: '🇨🇳', nhat: '🇯🇵', khac: '🌏' }
const SORTS = [['new', '↓ Mới nhất'], ['old', '↑ Cũ nhất'], ['channel', '📺 Theo kênh'], ['random', '🎲 Ngẫu nhiên']] as const
const TABS: [Tab, string][] = [['new', 'Trang chủ'], ['cont', 'Xem tiếp'], ['saved', 'Xem sau'], ['watched', 'Đã xem']]
// Xáo trộn cố định theo "seed" để danh sách không nhảy lung tung mỗi lần vẽ lại
function shuffle<T>(arr: T[], seed: number) {
  const a = arr.slice()
  let x = seed * 2654435761 >>> 0
  const rnd = () => { x = (x + 0x6D2B79F5) >>> 0; let t = Math.imul(x ^ x >>> 15, 1 | x); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
// State có lưu vào localStorage (giữ lựa chọn lọc khi mở lại app)
function useSaved(key: string, def: string) {
  const [v, setV] = useState(() => localStorage.getItem(key) || def)
  return [v, (x: string) => { setV(x); localStorage.setItem(key, x) }] as const
}

export default function App({ tv }: { tv: boolean }) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState(false)
  const [tab, setTab] = useState<Tab>('new')
  const [kind, setKind] = useSaved('pce-kind', 'all')
  const [country, setCountry] = useSaved('pce-country', 'all')
  const [genre, setGenre] = useSaved('pce-genre', 'all')
  const [sort, setSort] = useSaved('pce-sort', 'new')
  const [grp, setGrp] = useSaved('pce-group', '1')
  const grouped = grp === '1'
  const [sheet, setSheet] = useState<Group | null>(null)
  const [ch, setCh] = useState('all')
  const [q, setQ] = useState('')
  const [playing, setPlaying] = useState<Video | null>(null)
  const [showSync, setShowSync] = useState(false)
  const [wrap, setWrap] = useState(wrappedAuto)
  const [picker, setPicker] = useState<'' | 'ch' | 'genre'>('')
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9))
  const [limit, setLimit] = useState(48)
  const [hideBar, setHideBar] = useState(false)
  const headRef = useRef<HTMLElement>(null)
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

  // Cuộn xuống thì ẩn thanh trên cho rộng chỗ xem, cuộn lên thì hiện lại (không áp dụng trên TV)
  useEffect(() => {
    if (tv) return
    let last = scrollY
    const on = () => {
      const y = scrollY, d = y - last
      if (y < 80) setHideBar(false)
      else if (Math.abs(d) > 10) setHideBar(d > 0)
      else return
      last = y
    }
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [tv])

  const chName = useMemo(() => Object.fromEntries((data?.channels ?? []).map(c => [c.id, c.name])), [data])

  // Chuẩn hoá 1 lần: chuỗi tìm kiếm (tiêu đề + tên kênh, bỏ dấu) và thể loại của từng video
  const rows = useMemo<Row[]>(() => (data?.videos ?? []).map(v => {
    const t = norm(v.title)
    return { ...v, k: v.kind ?? 'nguoi', s: t + ' ' + norm(chName[v.ch] ?? ''), g: v.kind === 'hoathinh' ? [...new Set([...genresOf(t), 'hoathinh'])] : genresOf(t) }
  }), [data, chName])

  // Lọc + đếm số phim cho từng lựa chọn (đếm theo các bộ lọc còn lại) trong một lượt duyệt
  const { list, cnt } = useMemo(() => {
    let vs = rows
    if (tab === 'cont') vs = vs.filter(v => st.prog[v.id] && !st.watched[v.id]).sort((a, b) => st.prog[b.id].at - st.prog[a.id].at)
    if (tab === 'saved') vs = vs.filter(v => st.saved[v.id]).sort((a, b) => st.saved[b.id] - st.saved[a.id])
    if (tab === 'watched') vs = vs.filter(v => st.watched[v.id]).sort((a, b) => st.watched[b.id] - st.watched[a.id])
    const nq = norm(q.trim())
    if (nq) vs = vs.filter(v => nq.split(/\s+/).every(w => v.s.includes(w)))
    const cnt = { kind: {} as Record<string, number>, country: {} as Record<string, number>, genre: {} as Record<string, number>, ch: {} as Record<string, number>, genreAll: 0, chAll: 0 }
    const inc = (m: Record<string, number>, k: string) => { m[k] = (m[k] ?? 0) + 1 }
    let out: Row[] = []
    for (const v of vs) {
      const K = kind === 'all' || v.k === kind, C = country === 'all' || v.country === country
      const G = genre === 'all' || v.g.includes(genre), H = ch === 'all' || v.ch === ch
      if (C && G && H) inc(cnt.kind, v.k)
      if (K && G && H) inc(cnt.country, v.country)
      if (K && C && H) { cnt.genreAll++; for (const g of v.g) inc(cnt.genre, g) }
      if (K && C && G) { cnt.chAll++; inc(cnt.ch, v.ch) }
      if (K && C && G && H) out.push(v)
    }
    if (tab === 'new') {
      if (sort === 'old') out = out.reverse()
      else if (sort === 'channel') out.sort((a, b) => (chName[a.ch] ?? '').localeCompare(chName[b.ch] ?? '', 'vi') || b.pub.localeCompare(a.pub))
      else if (sort === 'random') out = shuffle(out, seed)
    }
    return { list: out, cnt }
  }, [rows, tab, kind, country, genre, ch, q, st, sort, seed, chName])

  useEffect(() => setLimit(48), [tab, kind, country, genre, ch, q, sort, seed])

  const cont = useMemo(() => {
    if (!data) return null
    const ids = Object.entries(st.prog).filter(([id]) => !st.watched[id]).sort((a, b) => b[1].at - a[1].at).map(([id]) => id)
    return ids.map(id => data.videos.find(v => v.id === id)).find(Boolean) ?? null
  }, [data, st])

  // Gom video cùng phim thành thẻ phim (giữ thứ tự của danh sách đã lọc/sắp xếp)
  const G = useMemo(() => buildGroups(data?.videos ?? []), [data])
  const groupOf = (v: Video) => G.groups.get(G.keyOf[v.id]) ?? single(v)
  const items = useMemo(() => {
    if (!grouped) return list.map(single)
    const seen = new Set<string>(), res: Group[] = []
    for (const v of list) { const k = G.keyOf[v.id]; if (!seen.has(k)) { seen.add(k); res.push(G.groups.get(k)!) } }
    return res
  }, [list, grouped, G])

  // Đang theo dõi: bộ nhiều video đã xem/lưu, chưa xem hết (hoặc có phần mới)
  const follow = useMemo(() => {
    const res: Follow[] = []
    for (const g of G.groups.values()) {
      if (g.all.length < 2) continue
      const last = Math.max(0, ...g.all.map(v => Math.max(st.watched[v.id] ?? 0, st.prog[v.id]?.at ?? 0, st.saved[v.id] ?? 0)))
      if (!last || (st.drop?.[g.key] ?? 0) >= last) continue // đã bấm "Bỏ theo dõi" và chưa xem lại
      const n = fresh(g, st)
      if (!n && g.main.every(v => st.watched[v.id])) continue
      res.push({ g, n, last })
    }
    return res.sort((a, b) => +(b.n > 0) - +(a.n > 0) || b.last - a.last).slice(0, 12)
  }, [G, st])

  // Phát tiếp: phần kế tiếp của cùng bộ, hết bộ thì sang thẻ kế tiếp
  const pg = playing && grouped ? groupOf(playing) : null
  const nextVid = (() => {
    if (!playing) return undefined
    if (pg) {
      const i = pg.main.indexOf(playing)
      if (i >= 0 && i < pg.main.length - 1) return pg.main[i + 1]
      const gi = items.findIndex(g => g.key === pg.key)
      return gi >= 0 && gi < items.length - 1 ? target(items[gi + 1], st) : undefined
    }
    const i = list.findIndex(v => v.id === playing.id)
    return i >= 0 && i < list.length - 1 ? list[i + 1] : undefined
  })()
  const next = nextVid ? () => setPlaying(nextVid) : undefined
  const playFromSheet = (v: Video) => { setSheet(null); open(v) }

  const filtered = kind !== 'all' || country !== 'all' || genre !== 'all' || ch !== 'all' || !!q.trim()
  const clearAll = () => { setKind('all'); setCountry('all'); setGenre('all'); setCh('all'); setQ('') }

  // Trang chủ dạng kệ phim (khi không lọc/tìm). "Xem tất cả" → chuyển sang lưới với bộ lọc tương ứng
  const [grid, setGrid] = useState(false)
  const shelfMode = tab === 'new' && !filtered && !grid
  const goto = (f: () => void) => { clearAll(); f(); scrollTo({ top: 0 }) }
  const shelves = useMemo(() => {
    if (!data) return []
    const rowOf = new Map(rows.map(r => [r.id, r]))
    const all = [...G.groups.values()].sort((a, b) => b.latest.localeCompare(a.latest))
    const head = (g: Group) => rowOf.get((g.main[0] ?? g.all[0]).id)!
    const pick = (f: (r: Row) => boolean) => all.filter(g => f(head(g))).slice(0, 16)
    // Gợi ý cho Hêu: điểm theo thể loại + kênh của những phim đã xem/xem dở/đã lưu, ưu tiên phim mới
    const seen = new Set([...Object.keys(st.watched), ...Object.keys(st.prog), ...Object.keys(st.saved)])
    let suggest: Group[] = []
    if (seen.size >= 3) {
      const gw: Record<string, number> = {}, cw: Record<string, number> = {}
      for (const id of seen) { const r = rowOf.get(id); if (!r) continue; for (const x of r.g) gw[x] = (gw[x] ?? 0) + 1; cw[r.ch] = (cw[r.ch] ?? 0) + 1 }
      const now = Date.now()
      suggest = all.filter(g => !g.all.some(v => seen.has(v.id)))
        .map(g => { const r = head(g); return { g, sc: r.g.reduce((a, x) => a + (gw[x] ?? 0), 0) + 1.5 * (cw[r.ch] ?? 0) - (now - Date.parse(g.latest)) / 864e5 * 0.3 } })
        .filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 16).map(x => x.g)
    }
    const isK = (r: Row, k: string) => r.k === k
    return [
      { id: 'goiy', title: '💕 Gợi ý cho Hêu', items: suggest },
      { id: 'han', title: '🇰🇷 Phim Hàn mới', items: pick(r => r.country === 'han' && isK(r, 'nguoi')), more: () => goto(() => { setCountry('han'); setKind('nguoi') }) },
      { id: 'trung', title: '🇨🇳 Phim Trung người đóng', items: pick(r => r.country === 'trung' && isK(r, 'nguoi')), more: () => goto(() => { setCountry('trung'); setKind('nguoi') }) },
      { id: 'nhat', title: '🇯🇵 Phim Nhật', items: pick(r => r.country === 'nhat' && isK(r, 'nguoi')), more: () => goto(() => { setCountry('nhat'); setKind('nguoi') }) },
      { id: 'anime', title: '🎨 Anime mới tập', items: pick(r => isK(r, 'hoathinh')), more: () => goto(() => setKind('hoathinh')) },
      { id: 'ai', title: '🤖 Phim AI hôm nay', items: pick(r => isK(r, 'ai')), more: () => goto(() => setKind('ai')) },
      { id: 'kinhdi', title: '👻 Kinh dị', items: pick(r => r.g.includes('kinhdi') && !isK(r, 'ai')), more: () => goto(() => setGenre('kinhdi')) },
      { id: 'khac', title: '🌏 Âu Mỹ & nước khác', items: pick(r => r.country === 'khac' && isK(r, 'nguoi')), more: () => goto(() => { setCountry('khac'); setKind('nguoi') }) },
    ]
  }, [data, rows, G, st])
  const genreOf = GENRES.find(g => g.id === genre)
  const tags = [
    kind !== 'all' && KINDS.find(k => k[0] === kind)?.slice(1).join(' '),
    country !== 'all' && COUNTRIES.find(c => c[0] === country)?.slice(1).join(' '),
    genreOf && `${genreOf.icon} ${genreOf.label}`,
    ch !== 'all' && `📺 ${chName[ch] ?? 'Kênh'}`,
    q.trim() && `“${q.trim()}”`,
  ].filter(Boolean) as string[]

  const chip = (on: boolean, n?: number) => `shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm whitespace-nowrap border transition ${on ? 'gold-bg border-gold font-semibold' : 'border-white/15 text-zinc-300 hover:bg-white/10'}${n === 0 && !on ? ' opacity-40' : ''}`
  const num = (n = 0) => <span className="text-[11px] tabular-nums opacity-60">{n}</span>
  const sep = <span className="w-px bg-white/10 mx-0.5 shrink-0" />

  const chItems: Item[] = (data?.channels ?? []).map(c => ({ id: c.id, label: c.name, icon: FLAG[c.country ?? ''] ?? '🎬', count: cnt.ch[c.id] ?? 0, sub: c.type === 'ai' ? '🤖 Phim AI' : c.type === 'hoathinh' ? '🎨 Hoạt hình' : undefined }))
  const genreItems: Item[] = GENRES.map(g => ({ ...g, count: cnt.genre[g.id] ?? 0 }))

  return (
    <div className="min-h-screen pb-16">
      <header ref={headRef} style={{ top: hideBar ? -((headRef.current?.offsetHeight ?? 200) + 2) : 0 }}
        className="sticky z-20 bg-night/90 backdrop-blur border-b border-gold/15 transition-[top] duration-300">
        <div className="max-w-7xl mx-auto px-4 pt-3 pb-2.5 space-y-2.5">
          <div className="flex items-center gap-3">
            <h1 className="flex items-center gap-2.5 shrink-0" title="Rạp 0512 · Phòng chiếu riêng của Hêu"><img src="./icon-192.png" alt="" className="w-9 h-9 rounded-[10px] shadow-lg shadow-black/40" /><span className="wm text-[28px]"><span className="rap gold-text">RẠP</span><span className="num gold-text">0512</span></span></h1>
            <div className="relative flex-1 min-w-0">
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm phim, tên kênh…"
                className="w-full bg-white/10 rounded-xl pl-3 pr-8 py-2 text-sm outline-none focus:bg-white/15" />
              {q && <button onClick={() => setQ('')} className="absolute right-1 top-1/2 -translate-y-1/2 px-2 py-1 text-zinc-400 hover:text-white" title="Xoá">✕</button>}
            </div>
            <button onClick={() => setShowSync(true)} className="p-2 rounded-xl hover:bg-white/10" title="Đăng nhập để đồng bộ">
              {auth.status === 'ok' ? '👤' : auth.status === 'denied' ? '⚠️' : '🔑'}
            </button>
          </div>
          <nav className="flex gap-1 overflow-x-auto no-scrollbar">
            {TABS.map(([k, label]) => (
              <button key={k} onClick={() => setTab(k)}
                className={`shrink-0 px-3 py-1.5 rounded-lg text-sm font-medium ${tab === k ? 'bg-velvet text-gold-soft ring-1 ring-gold/40' : 'text-zinc-300 hover:bg-white/10'}`}>{label}</button>
            ))}
          </nav>
          {/* Một hàng lọc duy nhất: bấm để chọn, bấm lại để bỏ chọn */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
            {KINDS.map(([k, i, label]) => (
              <button key={k} className={chip(kind === k, cnt.kind[k])} onClick={() => setKind(kind === k ? 'all' : k)}>{i} {label} {num(cnt.kind[k])}</button>
            ))}
            {sep}
            {COUNTRIES.map(([k, i, label]) => (
              <button key={k} className={chip(country === k, cnt.country[k])} onClick={() => setCountry(country === k ? 'all' : k)}>{i} {label} {num(cnt.country[k])}</button>
            ))}
            {sep}
            <button className={chip(genre !== 'all') + ' max-w-[60vw]'} onClick={() => setPicker('genre')}>
              <span className="truncate">{genreOf ? `${genreOf.icon} ${genreOf.label}` : '🏷️ Thể loại'}</span><span className="text-xs opacity-70">▾</span>
            </button>
            <button className={chip(ch !== 'all') + ' max-w-[60vw]'} onClick={() => setPicker('ch')}>
              <span className="truncate">📺 {ch === 'all' ? 'Kênh' : chName[ch] ?? 'Kênh'}</span><span className="text-xs opacity-70">▾</span>
            </button>
            {sep}
            <button className={chip(grouped)} onClick={() => setGrp(grouped ? '0' : '1')} title="Gom các video cùng một phim thành một thẻ">📚 Gom theo phim</button>
            {tab === 'new' && <>
              <label className="relative inline-flex shrink-0" title="Sắp xếp">
                <select value={sort} onChange={e => { setSort(e.target.value); setGrid(true) }} aria-label="Sắp xếp"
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
        {data && filtered && (
          <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
            <span className="text-zinc-300"><b className="text-gold-soft tabular-nums">{items.length}</b> phim{grouped && items.length !== list.length && <span className="text-zinc-500"> · {list.length} video</span>}</span>
            {tags.map(t => <span key={t} className="px-2 py-0.5 rounded-md bg-white/5 text-zinc-400 text-xs truncate max-w-[70vw]">{t}</span>)}
            <button onClick={clearAll} className="ml-auto px-3 py-1 rounded-lg text-gold-soft hover:bg-white/10">✕ Xoá lọc</button>
          </div>
        )}
        {data && tab === 'new' && !filtered && wrappedOpen() && <WrappedBanner onOpen={() => setWrap(true)} />}
        {data && tab === 'new' && !q.trim() && <Greeting cont={cont} onOpen={open} />}
        {data && tab === 'new' && !filtered && <FollowRow items={follow} st={st} onPlay={open} onParts={setSheet} />}
        {error && <p className="text-center text-zinc-400 py-20">Không tải được dữ liệu. Thử tải lại trang nhé.</p>}
        {!data && !error && <p className="text-center text-zinc-400 py-20">Đang tải…</p>}
        {data && list.length === 0 && (
          <div className="text-center text-zinc-400 py-20 space-y-4">
            <p>{filtered ? 'Không có phim nào khớp bộ lọc này.' : tab === 'cont' ? 'Chưa có phim nào đang xem dở.' : tab === 'saved' ? 'Chưa lưu phim nào. Bấm ☆ để lưu xem sau.' : tab === 'watched' ? 'Chưa đánh dấu phim nào.' : 'Chưa có phim.'}</p>
            {filtered && <button onClick={clearAll} className="px-5 py-2.5 rounded-xl gold-bg font-semibold">Xoá lọc</button>}
          </div>
        )}
        {data && shelfMode && <>
          {shelves.map(sh => <Shelf key={sh.id} title={sh.title} items={sh.items} st={st} chName={chName} onPlay={open} onParts={setSheet} onMore={sh.more} />)}
          <div className="text-center mt-2">
            <button onClick={() => { setGrid(true); scrollTo({ top: 0 }) }} className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20">▦ Xem tất cả phim mới nhất</button>
          </div>
        </>}
        {data && tab === 'new' && !filtered && grid && (
          <button onClick={() => { setGrid(false); scrollTo({ top: 0 }) }} className="mb-4 px-3 py-1.5 rounded-lg text-sm text-gold-soft hover:bg-white/10">‹ Về trang kệ phim</button>
        )}
        {!shelfMode && <div className={`grid gap-x-4 gap-y-6 ${tv ? 'grid-cols-4' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'}`}>
          {items.slice(0, limit).map(g => <FilmCard key={g.key} g={g} st={st} chName={chName} onPlay={open} onParts={setSheet}
            onRemove={tab === 'cont' ? () => clearProg(g.all.map(v => v.id)) : undefined} />)}
        </div>}
        {!shelfMode && items.length > limit && (
          <div className="text-center mt-8">
            <button onClick={() => setLimit(l => l + 48)} className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20">Xem thêm</button>
          </div>
        )}
        {data && <p className="text-center text-xs text-zinc-600 mt-10">Cập nhật {ago(data.updated)} · Video thuộc về các kênh YouTube tương ứng<br /><span className="text-gold/60">Rạp 0512 · Phòng chiếu riêng của Hêu</span></p>}
      </main>

      {playing && <Player v={playing} chName={chName[playing.ch]} onClose={close} onNext={next}
        nextName={nextVid && (pg && pg.main.includes(nextVid) ? `${partLabel(pg, nextVid)} · ${pg.name}` : nextVid.name)}
        parts={pg && pg.main.length > 1 ? pg.main : undefined} onPick={setPlaying} />}
      {sheet && <PartsSheet g={sheet} st={st} chName={chName} onPlay={playFromSheet} onClose={() => setSheet(null)} />}
      {wrap && data && <Wrapped rows={rows} st={st} groups={G} chName={chName} onClose={() => setWrap(false)} />}
      {showSync && <SyncDialog onClose={() => setShowSync(false)} />}
      {picker === 'ch' && <Picker title="Chọn kênh" value={ch} onChange={setCh} onClose={() => setPicker('')} sortByCount
        all={{ id: 'all', label: 'Mọi kênh', icon: '📺', count: cnt.chAll }} items={chItems} />}
      {picker === 'genre' && <Picker title="Chọn thể loại" value={genre} onChange={setGenre} onClose={() => setPicker('')}
        all={{ id: 'all', label: 'Mọi thể loại', icon: '🏷️', count: cnt.genreAll }} items={genreItems} />}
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
