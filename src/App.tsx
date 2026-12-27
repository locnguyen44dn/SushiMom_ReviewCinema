import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Player from './Player'
import Greeting from './Greeting'
import Hero, { type Slide } from './Hero'
import { greeting, isBirthday } from './chao'
import { IBookmark, ICheckCircle, IClock, IHome, ILayers, ISearch, IShuffle, IUser, IX, IChevD, IChevL } from './icons'
import Wrapped, { WrappedBanner, wrappedAuto, wrappedOpen } from './Wrapped'
import Picker, { type Item } from './Picker'
import { DonateButton } from './Shop'
import { GENRES, genresOf, norm } from './filters'
import { FilmCard, FollowRow, ReviewShelf, Shelf, ShelfSkeleton, TopShelf, ago, type Follow, type ReviewCard } from './FilmCard'
import FilmDetail from './FilmDetail'
import { filmSlug } from './film-pages'
import { buildGroups, fresh, partLabel, single, target, type Group } from './groups'
import { pick as alive } from './dead'
import Search from './Search'
import { clearProg, login, logout, useAuth, useStore, warmUp } from './store'

export type Video = { id: string; title: string; name: string; eps?: string; ch: string; pub: string; country: 'han' | 'trung' | 'nhat' | 'khac'; kind?: 'nguoi' | 'ai' | 'hoathinh' }
type Row = Video & { k: 'nguoi' | 'ai' | 'hoathinh'; s: string; g: string[] }
type Data = { updated: string; channels: { id: string; name: string; country?: string; type?: string }[]; videos: Video[] }
type Tab = 'new' | 'cont' | 'saved' | 'watched'
// TẠM ẨN PHIM AI: bỏ video Phim AI và kênh Phim AI khỏi dữ liệu hiển thị
const hideAi = (d: Data): Data => ({ ...d, videos: d.videos.filter(v => v.kind !== 'ai'), channels: d.channels.filter(c => c.type !== 'ai') })

// TẠM ẨN PHIM AI: nhà chỉ xem phim người đóng (và hoạt hình). Dữ liệu vẫn tải đủ, chỉ lọc bỏ lúc hiển thị.
// Muốn hiện lại: bỏ .then(hideAi) ở chỗ fetch, bỏ comment các dòng ghi "TẠM ẨN PHIM AI" trong file này,
// và bỏ lọc AI trong vite.config.ts (trang phim, trang Giới thiệu).
const KINDS = [['nguoi', '🎬', 'Người đóng'], /* TẠM ẨN PHIM AI: ['ai', '🤖', 'Phim AI'], */ ['hoathinh', '🎨', 'Hoạt hình']] as const
const COUNTRIES = [['han', '🇰🇷', 'Hàn'], ['trung', '🇨🇳', 'Trung'], ['nhat', '🇯🇵', 'Nhật'], ['khac', '🌏', 'Khác']] as const
const FLAG: Record<string, string> = { han: '🇰🇷', trung: '🇨🇳', nhat: '🇯🇵', khac: '🌏' }
const SORTS = [['new', 'Mới nhất'], ['old', 'Cũ nhất'], ['channel', 'Theo kênh'], ['random', 'Ngẫu nhiên']] as const
const TABS = [['new', 'Trang chủ', IHome], ['cont', 'Xem tiếp', IClock], ['saved', 'Xem sau', IBookmark], ['watched', 'Đã xem', ICheckCircle]] as const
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
  useEffect(() => { if (kind === 'ai') setKind('all') }, [kind]) // TẠM ẨN PHIM AI: ai từng lưu bộ lọc Phim AI thì trả về Tất cả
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
  const [scrolled, setScrolled] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const headRef = useRef<HTMLElement>(null)
  const st = useStore()
  const auth = useAuth()

  useEffect(() => {
    const t0 = Date.now()
    const hideSplash = () => setTimeout(() => document.getElementById('splash')?.classList.add('hide'), Math.max(0, 1100 - (Date.now() - t0)))
    fetch('./data/videos.json', { cache: 'no-cache' }).then(r => r.json()).then(hideAi).then(setData).catch(() => setError(true)).finally(hideSplash)
  }, [])
  // Phim có nhận xét của Rạp (file sinh lúc build; chạy dev thì không có → bỏ qua mục này)
  const [reviewCards, setReviewCards] = useState<ReviewCard[]>([])
  useEffect(() => { fetch('./data/nhan-xet.json').then(r => r.ok ? r.json() : []).then(setReviewCards).catch(() => {}) }, [])

  // Nút Back của điện thoại / remote TV đóng player
  useEffect(() => {
    const onPop = () => setPlaying(null)
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [])
  const open = (v: Video) => { if (!playing) history.pushState({ p: 1 }, ''); setPlaying(v) }

  // Link từ trang phim: ./?v=<id> → mở thẳng video đó (bỏ ?v khỏi địa chỉ để Back về trang chủ)
  useEffect(() => {
    if (!data) return
    const u = new URL(location.href), id = u.searchParams.get('v')
    if (!id) return
    u.searchParams.delete('v'); history.replaceState(null, '', u.pathname + u.search + u.hash)
    const v = data.videos.find(x => x.id === id)
    if (v) open(v)
  }, [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => history.back()

  // Cuộn xuống thì ẩn thanh trên cho rộng chỗ xem, cuộn lên thì hiện lại (không áp dụng trên TV)
  useEffect(() => {
    if (tv) { const on = () => setScrolled(scrollY > 40); addEventListener('scroll', on, { passive: true }); return () => removeEventListener('scroll', on) }
    let last = scrollY
    const on = () => {
      const y = scrollY, d = y - last
      setScrolled(y > 40)
      if (y < 80) setHideBar(false)
      else if (Math.abs(d) > 10) setHideBar(d > 0)
      else return
      last = y
    }
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [tv])

  const chName = useMemo(() => Object.fromEntries((data?.channels ?? []).map(c => [c.id, c.name])), [data])
  const chTotal = useMemo(() => { const m: Record<string, number> = {}; for (const v of data?.videos ?? []) m[v.ch] = (m[v.ch] ?? 0) + 1; return m }, [data])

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
  // Bấm thẻ phim: mở bảng thông tin (TV: phát luôn cho đỡ bấm remote)
  const openCard = (v: Video) => tv ? open(v) : setSheet(groupOf(v))

  const filtered = kind !== 'all' || country !== 'all' || genre !== 'all' || ch !== 'all' || !!q.trim()
  const clearAll = () => { setKind('all'); setCountry('all'); setGenre('all'); setCh('all'); setQ('') }

  // Trang chủ dạng kệ phim (khi không lọc/tìm). "Xem tất cả" → chuyển sang lưới với bộ lọc tương ứng
  const [grid, setGrid] = useState(false)
  const shelfMode = tab === 'new' && !filtered && !grid
  const goto = (f: () => void) => { clearAll(); f(); scrollTo({ top: 0 }) }
  const rowOf = useMemo(() => new Map(rows.map(r => [r.id, r])), [rows])
  const all = useMemo(() => [...G.groups.values()].sort((a, b) => b.latest.localeCompare(a.latest)), [G])
  const head = (g: Group) => rowOf.get((g.main[0] ?? g.all[0]).id)!
  const shelves = useMemo(() => {
    if (!data) return []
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
      // TẠM ẨN PHIM AI: { id: 'ai', title: '🤖 Phim AI hôm nay', items: pick(r => isK(r, 'ai')), more: () => goto(() => setKind('ai')) },
      { id: 'kinhdi', title: '👻 Kinh dị', items: pick(r => r.g.includes('kinhdi') && !isK(r, 'ai')), more: () => goto(() => setGenre('kinhdi')) },
      { id: 'khac', title: '🌏 Âu Mỹ & nước khác', items: pick(r => r.country === 'khac' && isK(r, 'nguoi')), more: () => goto(() => { setCountry('khac'); setKind('nguoi') }) },
    ]
  }, [data, rowOf, all, st])

  // Top 10 đang hot (14 ngày qua, không tính phim AI): nhiều kênh cùng review + ra tập mới trong tuần + bộ dài tập.
  // Giới hạn mỗi loại / mỗi kênh để danh sách đa dạng
  const top10 = useMemo(() => {
    const now = Date.now(), week = now - 7 * 864e5, two = now - 14 * 864e5
    const xs = all.filter(g => head(g).k !== 'ai' && Date.parse(g.latest) > two).map(g => {
      const n = g.all.filter(v => Date.parse(v.pub) > week).length
      return { g, sc: g.chs.length * 3 + Math.min(g.main.length, 10) + n * 2, why: n > 1 ? `+${n} tập tuần này` : g.chs.length > 1 ? `${g.chs.length} kênh review` : g.main.length > 1 ? `${g.main.length} phần` : 'Mới lên rạp' }
    }).filter(x => x.sc >= 5).sort((a, b) => b.sc - a.sc || b.g.latest.localeCompare(a.g.latest))
    const per: Record<string, number> = {}, out: typeof xs = []
    for (const x of xs) {
      const h = head(x.g), kk = 'k' + h.k, ck = 'c' + h.ch
      if ((per[kk] ?? 0) >= 4 || (per[ck] ?? 0) >= 3) continue
      per[kk] = (per[kk] ?? 0) + 1; per[ck] = (per[ck] ?? 0) + 1
      out.push(x); if (out.length === 10) break
    }
    return out
  }, [all, rowOf])

  // Banner lớn: phim đang xem dở → 2 phim gợi ý → phim mới của từng nước (không lấy phim AI)
  const GL = useMemo(() => Object.fromEntries(GENRES.map(g => [g.id, g.label])), [])
  const slides = useMemo<Slide[]>(() => {
    if (!data) return []
    const out: Slide[] = [], used = new Set<string>()
    const add = (g: Group, tag: string) => {
      if (used.has(g.key) || out.length >= 9) return
      used.add(g.key)
      out.push({ g, v: target(g, st), tag, genres: head(g).g.map(x => GL[x]).filter(Boolean) })
    }
    if (cont) add(groupOf(cont), 'Đang xem dở')
    for (const g of shelves[0]?.items.slice(0, 2) ?? []) add(g, 'Gợi ý cho Hêu')
    const fresh = all.filter(g => head(g).k !== 'ai')
    for (const c of ['han', 'trung', 'nhat', 'khac', 'han', 'trung', 'nhat', 'han', 'trung']) { const g = fresh.find(g => head(g).country === c && !used.has(g.key)); if (g) add(g, 'Mới lên rạp') }
    return out
  }, [data, cont, shelves, all, rowOf, st])

  // Bảng thông tin phim: nước/loại/thể loại, bài nhận xét của Rạp, phim tương tự
  const reviewBySlug = useMemo(() => new Map(reviewCards.map(c => [c.slug, c])), [reviewCards])
  const closeSheet = useCallback(() => setSheet(null), [])
  const sheetInfo = useMemo(() => {
    const r = sheet && rowOf.get((sheet.main[0] ?? sheet.all[0]).id)
    return r ? { country: r.country, kind: r.k, genres: r.g.map(x => GL[x]).filter(Boolean) } : undefined
  }, [sheet, rowOf, GL])
  const sheetRelated = useMemo(() => {
    const r = sheet && rowOf.get((sheet.main[0] ?? sheet.all[0]).id)
    if (!r) return []
    const now = Date.now()
    return all.filter(g => g.key !== sheet.key && !g.main.every(v => st.watched[v.id]))
      .map(g => { const h = head(g); return { g, sc: h.g.filter(x => r.g.includes(x)).length * 2 + +(h.country === r.country) * 1.5 + +(h.k === r.k) + +(h.ch === r.ch) * 0.5 - (now - Date.parse(g.latest)) / 864e5 * 0.05 } })
      .sort((a, b) => b.sc - a.sc).slice(0, 6).map(x => x.g)
  }, [sheet?.key, all, rowOf])

  // Có thể Hêu thích (bên cạnh trình phát): cùng thể loại / kênh / nước, chưa xem hết
  const related = useMemo(() => {
    const r = playing && rowOf.get(playing.id)
    if (!r) return []
    const mine = G.keyOf[r.id], now = Date.now()
    return all.filter(g => g.key !== mine && !g.main.every(v => st.watched[v.id]))
      .map(g => { const h = head(g); return { g, sc: h.g.filter(x => r.g.includes(x)).length * 2 + +(h.ch === r.ch) * 1.5 + +(h.country === r.country) + +(h.k === r.k) - (now - Date.parse(g.latest)) / 864e5 * 0.05 } })
      .sort((a, b) => b.sc - a.sc).slice(0, 12).map(x => x.g)
  }, [playing?.id, all, rowOf, G])

  // Số trên các tab
  const counts = useMemo(() => {
    const ok = (id: string) => rowOf.has(id)
    return { cont: Object.keys(st.prog).filter(id => !st.watched[id] && ok(id)).length, saved: Object.keys(st.saved).filter(ok).length, watched: 0, new: 0 } as Record<Tab, number>
  }, [st, rowOf])
  const goTab = (k: Tab) => { if (k === 'new' && tab === 'new') { clearAll(); setGrid(false) } setTab(k); scrollTo({ top: 0 }) }
  const goHome = () => { setTab('new'); clearAll(); setGrid(false); setSearchOpen(false); scrollTo({ top: 0 }) }
  const genreOf = GENRES.find(g => g.id === genre)
  const tags = [
    kind !== 'all' && KINDS.find(k => k[0] === kind)?.slice(1).join(' '),
    country !== 'all' && COUNTRIES.find(c => c[0] === country)?.slice(1).join(' '),
    genreOf && `${genreOf.icon} ${genreOf.label}`,
    ch !== 'all' && `📺 ${chName[ch] ?? 'Kênh'}`,
    q.trim() && `“${q.trim()}”`,
  ].filter(Boolean) as string[]

  const chip = (on: boolean, n?: number) => `shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm whitespace-nowrap border transition ${on ? 'gold-bg border-transparent font-semibold shadow-md shadow-black/30' : 'border-white/10 bg-white/[.04] text-zinc-300 hover:bg-white/10 hover:text-white'}${n === 0 && !on ? ' opacity-40' : ''}`
  const num = (n = 0) => <span className="text-[11px] tabular-nums opacity-60">{n}</span>
  const sep = <span className="w-px bg-white/10 mx-0.5 shrink-0" />

  const chItems: Item[] = (data?.channels ?? []).map(c => ({ id: c.id, label: c.name, icon: FLAG[c.country ?? ''] ?? '🎬', count: cnt.ch[c.id] ?? 0, sub: c.type === 'ai' ? '🤖 Phim AI' : c.type === 'hoathinh' ? '🎨 Hoạt hình' : undefined }))
  const genreItems: Item[] = GENRES.map(g => ({ ...g, count: cnt.genre[g.id] ?? 0 }))

  // Ô khám phá nhanh ở trang chủ
  const nOf = (f: (r: Row) => boolean) => rows.reduce((a, r) => a + +f(r), 0)
  const tiles = data ? [
    { k: 'han', icon: '🇰🇷', label: 'Phim Hàn', tint: 'from-rose-500/30', n: nOf(r => r.country === 'han' && r.k === 'nguoi'), go: () => goto(() => { setCountry('han'); setKind('nguoi') }) },
    { k: 'trung', icon: '🇨🇳', label: 'Phim Trung', tint: 'from-red-600/30', n: nOf(r => r.country === 'trung' && r.k === 'nguoi'), go: () => goto(() => { setCountry('trung'); setKind('nguoi') }) },
    { k: 'nhat', icon: '🇯🇵', label: 'Phim Nhật', tint: 'from-pink-400/25', n: nOf(r => r.country === 'nhat' && r.k === 'nguoi'), go: () => goto(() => { setCountry('nhat'); setKind('nguoi') }) },
    { k: 'khac', icon: '🌏', label: 'Âu Mỹ', tint: 'from-sky-500/25', n: nOf(r => r.country === 'khac' && r.k === 'nguoi'), go: () => goto(() => { setCountry('khac'); setKind('nguoi') }) },
    { k: 'anime', icon: '🎨', label: 'Anime', tint: 'from-fuchsia-500/25', n: nOf(r => r.k === 'hoathinh'), go: () => goto(() => setKind('hoathinh')) },
    // TẠM ẨN PHIM AI: { k: 'ai', icon: '🤖', label: 'Phim AI', tint: 'from-violet-500/30', n: nOf(r => r.k === 'ai'), go: () => goto(() => setKind('ai')) },
    { k: 'genre', icon: '🏷️', label: 'Thể loại', tint: 'from-amber-500/25', sub: `${GENRES.length} gu phim`, go: () => setPicker('genre') },
    { k: 'ch', icon: '📺', label: 'Kênh', tint: 'from-emerald-500/30', sub: `${data.channels.length} kênh review`, go: () => setPicker('ch') },
  ] : []

  const g0 = greeting()
  const title = tab !== 'new' ? TABS.find(t => t[0] === tab)![1] : filtered ? (q.trim() ? 'Kết quả tìm kiếm' : 'Khám phá') : 'Tất cả phim mới'
  // Ô tìm kiếm có gợi ý (src/Search.tsx)
  const searchBox = (cls: string, auto = false) => (
    <Search className={cls} autoFocus={auto} q={q} setQ={setQ} groups={all} hot={top10.map(x => x.g)}
      chName={chName} chCount={chTotal} genres={GENRES}
      onPlay={g => { setSearchOpen(false); open(alive(g, st) ?? target(g, st)) }}
      onGenre={id => { setSearchOpen(false); goto(() => setGenre(id)) }}
      onChannel={id => { setSearchOpen(false); goto(() => setCh(id)) }}
      onClose={() => setSearchOpen(false)} />
  )
  const solid = scrolled || !shelfMode || searchOpen

  return (
    <div className="min-h-screen flex flex-col">
      <header ref={headRef} style={{ top: hideBar ? -((headRef.current?.offsetHeight ?? 200) + 2) : 0 }}
        className={`sticky z-30 border-b bg-no-repeat transition-[top,background-color,border-color] duration-300 ${solid ? 'bg-night/85 backdrop-blur-xl border-white/[.06]' : 'bg-gradient-to-b from-black/60 to-transparent border-transparent'}`}>
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-3 md:gap-8">
          {searchOpen ? <>
            {searchBox('flex-1', true)}
            <button onClick={() => { setQ(''); setSearchOpen(false) }} className="px-2 py-2 text-sm text-gold-soft">Huỷ</button>
          </> : <>
            <button onClick={goHome} className="flex items-center gap-2.5 shrink-0 rounded-xl" title="Rạp 0512 · Phòng chiếu riêng của Hêu">
              <img src="./icon-192.png" alt="" className="w-9 h-9 rounded-[10px] shadow-lg shadow-black/40 ring-1 ring-gold/30" />
              <span className="wm text-[26px]"><span className="rap gold-text">RẠP</span><span className="num gold-text">0512</span></span>
            </button>
            <nav className="hidden md:flex tv:flex items-center gap-1" aria-label="Mục chính">
              {TABS.map(([k, label]) => (
                <button key={k} onClick={() => goTab(k)} aria-current={tab === k ? 'page' : undefined}
                  className={`relative px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition ${tab === k ? 'text-gold-soft' : 'text-zinc-300 hover:text-white'}`}>
                  {label}{counts[k] > 0 && <span className="ml-1.5 text-[10px] tabular-nums px-1.5 py-px rounded-full bg-white/10 text-zinc-300">{counts[k]}</span>}
                  {tab === k && <span className="absolute left-3 right-3 -bottom-0.5 h-0.5 rounded-full gold-bg" />}
                </button>
              ))}
            </nav>
            <div className="flex-1" />
            {searchBox('hidden md:block tv:block w-64 lg:w-80')}
            <button onClick={() => setSearchOpen(true)} className="md:hidden tv:hidden p-2.5 rounded-full hover:bg-white/10" aria-label="Tìm phim"><ISearch /></button>
            <button onClick={() => setShowSync(true)} className={`relative p-2 rounded-full transition ${auth.status === 'ok' ? 'ring-1 ring-gold/60 text-gold-soft' : 'hover:bg-white/10'}`} title="Tài khoản · đồng bộ">
              <IUser />{auth.status === 'denied' && <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-400" />}
            </button>
          </>}
        </div>
        {!shelfMode && (
          // Một hàng lọc duy nhất: bấm để chọn, bấm lại để bỏ chọn
          <div className="max-w-7xl mx-auto pb-3">
            <div className="flex gap-2 overflow-x-auto no-scrollbar px-4">
              {KINDS.map(([k, i, label]) => (
                <button key={k} className={chip(kind === k, cnt.kind[k])} onClick={() => setKind(kind === k ? 'all' : k)}>{i} {label} {num(cnt.kind[k])}</button>
              ))}
              {sep}
              {COUNTRIES.map(([k, i, label]) => (
                <button key={k} className={chip(country === k, cnt.country[k])} onClick={() => setCountry(country === k ? 'all' : k)}>{i} {label} {num(cnt.country[k])}</button>
              ))}
              {sep}
              <button className={chip(genre !== 'all') + ' max-w-[60vw]'} onClick={() => setPicker('genre')}>
                <span className="truncate">{genreOf ? `${genreOf.icon} ${genreOf.label}` : '🏷️ Thể loại'}</span><IChevD className="w-3.5 h-3.5 opacity-70" />
              </button>
              <button className={chip(ch !== 'all') + ' max-w-[60vw]'} onClick={() => setPicker('ch')}>
                <span className="truncate">📺 {ch === 'all' ? 'Kênh' : chName[ch] ?? 'Kênh'}</span><IChevD className="w-3.5 h-3.5 opacity-70" />
              </button>
              {sep}
              <button className={chip(grouped)} onClick={() => setGrp(grouped ? '0' : '1')} title="Gom các video cùng một phim thành một thẻ"><ILayers className="w-4 h-4" />Gom theo phim</button>
              {tab === 'new' && <>
                <label className="relative inline-flex shrink-0" title="Sắp xếp">
                  <select value={sort} onChange={e => { setSort(e.target.value); setGrid(true) }} aria-label="Sắp xếp"
                    className={chip(sort !== 'new') + ' appearance-none pr-8 cursor-pointer outline-none [&_option]:bg-white [&_option]:text-black'}>
                    {SORTS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                  </select>
                  <IChevD className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 opacity-70" />
                </label>
                {sort === 'random' && <button className={chip(false) + ' px-2.5'} onClick={() => setSeed(s => s + 1)} title="Xáo lại"><IShuffle className="w-4 h-4" /></button>}
              </>}
            </div>
          </div>
        )}
      </header>

      {data && shelfMode && slides.length > 0 && <Hero slides={slides} st={st} chName={chName} eyebrow={`${g0.emoji} ${g0.title}`} onPlay={open} onParts={setSheet} />}

      <main className={`flex-1 w-full max-w-7xl mx-auto px-4 ${shelfMode ? '' : 'pt-6'} pb-28 md:pb-12`}>
        {data && tab === 'new' && !filtered && isBirthday() && <Greeting cont={cont} onOpen={open} />}
        {data && tab === 'new' && !filtered && wrappedOpen() && <WrappedBanner onOpen={() => setWrap(true)} />}

        {/* Tiêu đề trang (lưới) */}
        {data && !shelfMode && (
          <div className="mb-6 flex flex-wrap items-end gap-x-4 gap-y-2">
            <div className="min-w-0">
              {tab === 'new' && grid && !filtered && (
                <button onClick={() => { setGrid(false); scrollTo({ top: 0 }) }} className="mb-1 -ml-1 inline-flex items-center gap-0.5 text-sm text-gold-soft hover:underline"><IChevL className="w-4 h-4" />Trang chủ</button>
              )}
              <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight">{title}</h1>
              <p className="mt-1.5 text-sm text-zinc-400">
                <b className="text-gold-soft tabular-nums">{items.length}</b> phim{grouped && items.length !== list.length && <span className="text-zinc-500"> · {list.length} video</span>}
              </p>
            </div>
            {filtered && <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
              {tags.map(t => <span key={t} className="px-2.5 py-1 rounded-full bg-white/[.06] border border-white/10 text-zinc-300 text-xs truncate max-w-[70vw]">{t}</span>)}
              <button onClick={clearAll} className="px-3 py-1 rounded-full text-xs font-medium text-gold-soft hover:bg-white/10 inline-flex items-center gap-1"><IX className="w-3.5 h-3.5" />Xoá lọc</button>
            </div>}
          </div>
        )}

        {error && <div className="text-center py-24 space-y-3"><p className="text-4xl">🎞️</p><p className="text-zinc-300">Không tải được dữ liệu.</p><button onClick={() => location.reload()} className="px-5 py-2.5 rounded-xl gold-bg font-semibold">Tải lại trang</button></div>}
        {!data && !error && <div className="pt-6"><div className="skel aspect-[16/10] md:aspect-[21/8] rounded-2xl mb-10" /><ShelfSkeleton /></div>}
        {data && list.length === 0 && (
          <div className="text-center py-20 space-y-4">
            <p className="text-5xl">{filtered ? '🔍' : tab === 'cont' ? '⏯️' : tab === 'saved' ? '🔖' : tab === 'watched' ? '🎟️' : '🎞️'}</p>
            <p className="text-zinc-300 font-medium">{filtered ? 'Không có phim nào khớp bộ lọc này.' : tab === 'cont' ? 'Chưa có phim nào đang xem dở.' : tab === 'saved' ? 'Chưa lưu phim nào.' : tab === 'watched' ? 'Chưa xem xong phim nào.' : 'Chưa có phim.'}</p>
            <p className="text-sm text-zinc-500">{filtered ? 'Thử bỏ bớt bộ lọc hoặc tìm từ khác nhé.' : tab === 'saved' ? 'Bấm biểu tượng 🔖 trên thẻ phim để lưu xem sau.' : 'Ghé trang chủ chọn một phim thôi.'}</p>
            {filtered ? <button onClick={clearAll} className="px-5 py-2.5 rounded-xl gold-bg font-semibold">Xoá lọc</button>
              : tab !== 'new' && <button onClick={goHome} className="px-5 py-2.5 rounded-xl gold-bg font-semibold">Về trang chủ</button>}
          </div>
        )}

        {data && shelfMode && <>
          <section className="mb-10" aria-label="Khám phá">
            <div className="flex lg:grid lg:grid-cols-7 gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 lg:mx-0 lg:px-0 py-1">
              {tiles.map(t => (
                <button key={t.k} onClick={t.go}
                  className={`group relative shrink-0 w-36 lg:w-auto h-[88px] rounded-2xl overflow-hidden text-left px-3.5 py-3 flex flex-col justify-end ring-1 ring-white/10 bg-gradient-to-br ${t.tint} to-white/[.02] hover:ring-gold/50 hover:-translate-y-0.5 transition duration-300`}>
                  <span className="absolute -right-2 -top-1 text-[44px] leading-none rotate-12 opacity-90 group-hover:scale-110 group-hover:rotate-6 transition duration-300">{t.icon}</span>
                  <b className="relative text-[15px] font-bold">{t.label}</b>
                  <span className="relative text-[11px] text-zinc-400">{t.n != null ? `${t.n} video` : t.sub}</span>
                </button>
              ))}
            </div>
          </section>
          <FollowRow items={follow} st={st} onPlay={open} onParts={setSheet} />
          {shelves.slice(0, 1).map(sh => <Shelf key={sh.id} title={sh.title} sub="Chọn theo gu phim Hêu hay xem" items={sh.items} st={st} chName={chName} onPlay={openCard} onParts={setSheet} />)}
          {!tv && <ReviewShelf items={reviewCards} />}
          <TopShelf title={<>🔥 Top 10 đang hot</>} sub="Nhiều kênh cùng review, ra tập mới đều trong 2 tuần qua" items={top10} st={st} onPlay={openCard} />
          {shelves.slice(1).map(sh => <Shelf key={sh.id} title={sh.title} items={sh.items} st={st} chName={chName} onPlay={openCard} onParts={setSheet} onMore={sh.more} />)}
          <div className="text-center mt-4">
            <button onClick={() => { setGrid(true); scrollTo({ top: 0 }) }} className="glass inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold">Xem tất cả phim mới nhất</button>
          </div>
        </>}

        {!shelfMode && <div className={`grid gap-x-5 gap-y-8 ${tv ? 'grid-cols-4' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'}`}>
          {items.slice(0, limit).map(g => <FilmCard key={g.key} g={g} st={st} chName={chName} onPlay={tab === 'cont' ? open : openCard} onParts={setSheet}
            onRemove={tab === 'cont' ? () => clearProg(g.all.map(v => v.id)) : undefined} />)}
        </div>}
        {!shelfMode && items.length > limit && (
          <div className="text-center mt-10">
            <button onClick={() => setLimit(l => l + 48)} className="glass px-6 py-3 rounded-xl font-semibold">Xem thêm {Math.min(48, items.length - limit)} phim</button>
          </div>
        )}
      </main>

      {data && (
        <footer className="border-t border-white/[.06] pb-24 md:pb-0">
          <div className="bulbs opacity-50" />
          <div className="max-w-7xl mx-auto px-4 py-8 flex flex-col md:flex-row items-center gap-4 md:justify-between text-xs text-zinc-500 text-center md:text-left">
            <div className="flex items-center gap-3">
              <img src="./icon-192.png" alt="" className="w-10 h-10 rounded-xl opacity-90" />
              <div>
                <span className="wm text-xl"><span className="rap gold-text">RẠP</span><span className="num gold-text">0512</span></span>
                <p className="mt-1 text-zinc-500">Phòng chiếu riêng của Hêu</p>
              </div>
            </div>
            <DonateButton className="tv:hidden" />
            <p className="md:text-right leading-relaxed">Cập nhật {ago(data.updated)} · {data.videos.length} video từ {data.channels.length} kênh<br />Video thuộc về các kênh YouTube tương ứng<br />
              <a href="./phim/" className="inline-block py-2 hover:text-gold-soft">Danh sách phim</a> · <a href="./gioi-thieu.html" className="inline-block py-2 hover:text-gold-soft">Giới thiệu</a> · <a href="./chinh-sach-quyen-rieng-tu.html" className="inline-block py-2 hover:text-gold-soft">Chính sách quyền riêng tư</a></p>
          </div>
        </footer>
      )}

      {/* Thanh tab dưới đáy (điện thoại) */}
      <nav className="md:hidden tv:hidden fixed bottom-0 inset-x-0 z-30 bg-night/90 backdrop-blur-xl border-t border-white/[.06] pb-[env(safe-area-inset-bottom)]" aria-label="Mục chính">
        <div className="grid grid-cols-4">
          {TABS.map(([k, label, Icon]) => (
            <button key={k} onClick={() => goTab(k)} aria-current={tab === k ? 'page' : undefined}
              className={`relative flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-medium transition ${tab === k ? 'text-gold-soft' : 'text-zinc-500'}`}>
              {tab === k && <span className="absolute top-0 w-8 h-0.5 rounded-full gold-bg" />}
              <span className="relative"><Icon className={`w-6 h-6 ${tab === k && k !== 'watched' ? '[&_path]:fill-gold/20' : ''}`} />
                {counts[k] > 0 && <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-gold text-night text-[10px] font-bold grid place-items-center tabular-nums">{counts[k] > 99 ? '99+' : counts[k]}</span>}
              </span>
              {label}
            </button>
          ))}
        </div>
      </nav>

      {playing && <Player v={playing} chName={chName} onClose={close} onNext={next} g={pg && pg.all.length > 1 ? pg : null}
        nextName={nextVid && (pg && pg.main.includes(nextVid) ? `${partLabel(pg, nextVid)} · ${pg.name}` : nextVid.name)}
        related={related} onPick={setPlaying} />}
      {sheet && <FilmDetail g={sheet} st={st} chName={chName} info={sheetInfo} review={reviewBySlug.get(filmSlug(sheet.main[0] ?? sheet.all[0]))}
        related={sheetRelated} onPlay={playFromSheet} onOpen={setSheet} onClose={closeSheet} />}
      {wrap && data && <Wrapped rows={rows} st={st} groups={G} chName={chName} onClose={() => setWrap(false)} />}
      {showSync && <SyncDialog onClose={() => setShowSync(false)} />}
      {picker === 'ch' && <Picker title="Chọn kênh" value={ch} onChange={x => { setCh(x); scrollTo({ top: 0 }) }} onClose={() => setPicker('')} sortByCount
        all={{ id: 'all', label: 'Mọi kênh', icon: '📺', count: cnt.chAll }} items={chItems} />}
      {picker === 'genre' && <Picker title="Chọn thể loại" value={genre} onChange={x => { setGenre(x); scrollTo({ top: 0 }) }} onClose={() => setPicker('')}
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
  const inp = 'w-full bg-white/[.06] border border-white/10 rounded-xl px-3.5 py-3 outline-none focus:border-gold/60 focus:bg-white/10 transition'
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg('')
    const err = await login(email, pw)
    setBusy(false)
    if (err) setMsg(err); else onClose()
  }
  return (
    <div data-modal className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="panel w-full max-w-md rounded-2xl p-6 space-y-4" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-3">
          <img src="./icon-192.png" alt="" className="w-11 h-11 rounded-xl" />
          <div><p className="eyebrow text-gold/80">Tài khoản</p><h2 className="text-lg font-bold">Đồng bộ điện thoại · TV · Mac</h2></div>
        </div>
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
