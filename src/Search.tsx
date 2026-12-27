// Ô tìm kiếm có gợi ý ngay khi gõ: phim khớp nhất (có ảnh), thể loại, kênh; khi ô trống thì hiện
// tìm gần đây + phim đang hot. Gõ không dấu vẫn tìm được ("lieu trai" → Liêu Trai).
// Enter (không chọn gợi ý) = xem toàn bộ kết quả trong lưới bên dưới như trước.
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { norm } from './filters'
import { filmTitle } from './names'
import { thumb } from './FilmCard'
import type { Group } from './groups'
import { IClock, ISearch, IX } from './icons'

export type SearchProps = {
  q: string; setQ: (s: string) => void
  groups: Group[]; hot: Group[]
  chName: Record<string, string>; chCount: Record<string, number>
  genres: { id: string; icon: string; label: string }[]
  onPlay: (g: Group) => void; onGenre: (id: string) => void; onChannel: (id: string) => void
  onClose?: () => void
  className?: string; autoFocus?: boolean
}

const RKEY = 'pce-recent'
const loadRecent = (): string[] => { try { return JSON.parse(localStorage.getItem(RKEY) || '[]') } catch { return [] } }
const saveRecent = (s: string) => {
  const t = s.trim(); if (t.length < 2) return
  try { localStorage.setItem(RKEY, JSON.stringify([t, ...loadRecent().filter(x => norm(x) !== norm(t))].slice(0, 6))) } catch {}
}

// Tô đậm phần khớp. norm() đổi từng ký tự thành đúng 1 ký tự (sau NFC) nên vị trí khớp trên chuỗi
// bỏ dấu dùng lại được cho chuỗi gốc; ký tự nào không như vậy thì thôi không tô.
function Mark({ text, words }: { text: string; words: string[] }) {
  const chars = [...text.normalize('NFC')]
  const n = chars.map(c => norm(c))
  if (!words.length || n.some(c => c.length !== 1)) return <>{text}</>
  const s = n.join(''), on = new Array(chars.length).fill(false)
  for (const w of words) for (let i = s.indexOf(w); i >= 0; i = s.indexOf(w, i + 1)) for (let k = i; k < i + w.length; k++) on[k] = true
  const out: React.ReactNode[] = []
  for (let i = 0; i < chars.length;) {
    let j = i; while (j < chars.length && on[j] === on[i]) j++
    const part = chars.slice(i, j).join('')
    out.push(on[i] ? <b key={i} className="text-gold-soft font-semibold">{part}</b> : part)
    i = j
  }
  return <>{out}</>
}

export default function Search(p: SearchProps) {
  const [focus, setFocus] = useState(false)
  const [act, setAct] = useState(-1)
  const [recent, setRecent] = useState(loadRecent)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()

  // Chỉ mục tìm kiếm cho từng phim: tên hiển thị + tên gốc + tiêu đề vài video + tên kênh (đã bỏ dấu)
  const index = useMemo(() => p.groups.map(g => {
    const t = filmTitle(g.name)
    const title = norm(t.title)
    const s = [title, norm(g.name), ...g.main.slice(0, 6).map(v => norm(v.title)), ...g.chs.map(c => norm(p.chName[c] ?? ''))].join(' ')
    return { g, t, title, s }
  }), [p.groups, p.chName])

  const nq = norm(p.q.trim()).replace(/\s+/g, ' ')
  const words = nq ? nq.split(' ') : []

  const films = useMemo(() => {
    if (!words.length) return []
    const now = Date.now()
    return index.filter(x => words.every(w => x.s.includes(w))).map(x => {
      let sc = 0
      if (x.title.startsWith(nq)) sc += 100
      else if (x.title.includes(nq)) sc += 60
      for (const w of words) { if (new RegExp(`(^|\\s)${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(x.title)) sc += 12; else if (x.title.includes(w)) sc += 6 }
      sc += Math.min(x.g.main.length, 10) * 0.5 + x.g.chs.length * 2 - (now - Date.parse(x.g.latest)) / 864e5 * 0.05
      return { ...x, sc }
    }).sort((a, b) => b.sc - a.sc).slice(0, 7)
  }, [index, nq])

  const genres = useMemo(() => words.length ? p.genres.filter(g => words.every(w => norm(g.label).includes(w))).slice(0, 3) : [], [nq, p.genres])
  const chans = useMemo(() => words.length ? Object.entries(p.chName).filter(([, n]) => words.every(w => norm(n).includes(w))).slice(0, 3) : [], [nq, p.chName])

  // Danh sách mục để chọn bằng phím ↑↓ (đúng thứ tự hiển thị)
  type It = { key: string; run: () => void }
  const items: It[] = []
  const done = (label?: string) => { if (label) saveRecent(label); setRecent(loadRecent()); setFocus(false); setAct(-1); input.current?.blur() }
  if (!words.length) {
    recent.forEach(r => items.push({ key: 'r' + r, run: () => { p.setQ(r); input.current?.focus() } }))
    p.hot.slice(0, 5).forEach(g => items.push({ key: 'h' + g.key, run: () => { done(); p.onPlay(g) } }))
  } else {
    genres.forEach(g => items.push({ key: 'g' + g.id, run: () => { done(); p.setQ(''); p.onGenre(g.id) } }))
    chans.forEach(([id, n]) => items.push({ key: 'c' + id, run: () => { done(n); p.setQ(''); p.onChannel(id) } }))
    films.forEach(x => items.push({ key: 'f' + x.g.key, run: () => { done(p.q); p.onPlay(x.g) } }))
  }
  const idx = (key: string) => items.findIndex(i => i.key === key)
  useEffect(() => setAct(-1), [nq])

  const open = focus && (items.length > 0 || words.length > 0) // đang gõ mà không khớp gì vẫn mở để báo "không thấy"
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && open) { e.preventDefault(); setAct(a => (a + 1) % items.length) }
    else if (e.key === 'ArrowUp' && open) { e.preventDefault(); setAct(a => (a <= 0 ? items.length : a) - 1) }
    else if (e.key === 'Enter') { e.preventDefault(); if (open && act >= 0) items[act].run(); else done(p.q) }
    else if (e.key === 'Escape') { if (open) setFocus(false); else { p.setQ(''); p.onClose?.() } }
  }
  // Giữ mục đang chọn trong tầm nhìn khi bấm ↑↓
  useEffect(() => { if (act >= 0) box.current?.querySelector(`[data-i="${act}"]`)?.scrollIntoView({ block: 'nearest' }) }, [act])

  const row = (key: string, base: string) => {
    const i = idx(key)
    return {
      'data-i': i, id: `${listId}-${i}`, role: 'option', 'aria-selected': act === i,
      onMouseEnter: () => setAct(i), onMouseDown: (e: React.MouseEvent) => e.preventDefault(), onClick: () => items[i].run(),
      className: `${base} ${act === i ? 'bg-white/10' : ''}`,
    }
  }
  const head = (t: string) => <p className="px-3 pt-3 pb-1.5 eyebrow text-zinc-500">{t}</p>
  const filmRow = (g: Group, k: string, t: { title: string; tag?: string }) => (
    <button key={k} {...row(k, 'w-full flex items-center gap-3 px-2 py-1.5 rounded-xl text-left transition')}>
      <span className="skel relative w-24 shrink-0 aspect-video rounded-lg overflow-hidden ring-1 ring-white/10">
        <img src={thumb((g.main[0] ?? g.all[0]).id)} alt="" loading="lazy" onLoad={e => e.currentTarget.parentElement?.classList.remove('skel')} className="w-full h-full object-cover" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold leading-snug line-clamp-2"><Mark text={t.title} words={words} /></span>
        <span className="block text-xs text-zinc-500 truncate mt-0.5">
          {p.chName[g.chs[0]] ?? ''}{g.chs.length > 1 ? ` +${g.chs.length - 1}` : ''}{g.main.length > 1 ? ` · ${g.main.length} phần` : ''}
        </span>
      </span>
    </button>
  )

  return (
    <div ref={box} className={`relative ${p.className ?? ''}`}
      onFocus={() => setFocus(true)}
      // Đóng trễ một nhịp: trên iPhone bấm vào gợi ý làm ô nhập mất focus trước khi kịp nhận cú bấm
      onBlur={() => setTimeout(() => { if (!box.current?.contains(document.activeElement)) setFocus(false) }, 150)}>
      <ISearch className="absolute left-3.5 top-[1.3rem] -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
      <input ref={input} value={p.q} onChange={e => { p.setQ(e.target.value); setFocus(true) }} placeholder="Tìm phim, tên kênh, thể loại…"
        autoFocus={p.autoFocus} enterKeyHint="search" aria-label="Tìm phim" role="combobox" aria-expanded={open} aria-controls={listId}
        aria-activedescendant={act >= 0 ? `${listId}-${act}` : undefined} autoComplete="off" spellCheck={false} onKeyDown={onKey}
        className="w-full bg-white/[.07] border border-white/10 rounded-full pl-10 pr-9 py-2.5 text-base md:text-sm outline-none focus:bg-white/10 focus:border-gold/50 placeholder:text-zinc-500 transition" />
      {p.q && <button onMouseDown={e => e.preventDefault()} onClick={() => { p.setQ(''); input.current?.focus() }}
        className="absolute right-1.5 top-[1.3rem] -translate-y-1/2 p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10" title="Xoá"><IX className="w-4 h-4" /></button>}

      {open && (
        <div id={listId} role="listbox" aria-label="Gợi ý tìm kiếm"
          className="panel absolute z-40 left-0 right-0 md:left-auto md:w-[26rem] mt-2 max-h-[min(70vh,34rem)] overflow-y-auto overscroll-contain rounded-2xl p-1.5 shadow-2xl shadow-black/60 ring-1 ring-white/10 animate-[fadeIn_.15s_ease]">
          {!words.length ? <>
            {recent.length > 0 && <>
              <div className="flex items-center justify-between pr-2">{head('Tìm gần đây')}
                <button onMouseDown={e => e.preventDefault()} onClick={() => { try { localStorage.removeItem(RKEY) } catch {} setRecent([]) }} className="text-xs text-zinc-500 hover:text-zinc-300 pt-2">Xoá</button>
              </div>
              {recent.map(r => <button key={'r' + r} {...row('r' + r, 'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-sm text-zinc-200 transition')}><IClock className="w-4 h-4 text-zinc-500 shrink-0" /><span className="truncate">{r}</span></button>)}
            </>}
            {p.hot.length > 0 && <>{head('🔥 Đang hot')}{p.hot.slice(0, 5).map(g => filmRow(g, 'h' + g.key, filmTitle(g.name)))}</>}
          </> : <>
            {(genres.length > 0 || chans.length > 0) && <div className="flex flex-wrap gap-1.5 px-2 pt-2 pb-1">
              {genres.map(g => <button key={'g' + g.id} {...row('g' + g.id, 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border border-white/10 bg-white/[.04] transition')}><span>{g.icon}</span>{g.label}</button>)}
              {chans.map(([id, n]) => <button key={'c' + id} {...row('c' + id, 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border border-white/10 bg-white/[.04] transition')}><span>📺</span>{n}<span className="text-[11px] text-zinc-500 tabular-nums">{p.chCount[id] ?? 0}</span></button>)}
            </div>}
            {films.length > 0 ? <>{head(`Phim (${films.length}${films.length === 7 ? '+' : ''})`)}{films.map(x => filmRow(x.g, 'f' + x.g.key, x.t))}</>
              : !genres.length && !chans.length && <p className="px-3 py-6 text-center text-sm text-zinc-400">Không thấy phim nào khớp “{p.q.trim()}”.<br /><span className="text-zinc-500">Thử bỏ bớt chữ hoặc gõ tên khác.</span></p>}
            <p className="px-3 py-2 text-[11px] text-zinc-500 border-t border-white/5 mt-1 hidden md:block">↑↓ chọn · Enter mở phim, hoặc xem mọi kết quả nếu chưa chọn · Esc đóng</p>
          </>}
        </div>
      )}
    </div>
  )
}
