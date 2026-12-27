import { useEffect, useRef } from 'react'
import type { Video } from './App'
import { dropFollow, toggle, type St } from './store'
import { fresh, partLabel, subtitle, target, type Group } from './groups'
import { checkThumb, isDead, pick, useDead } from './dead'
import { IBookmark, ICheck, IChevL, IChevR, ILayers, IPlay, IX } from './icons'
import { filmTitle } from './names'

export function ago(iso: string) {
  const m = (Date.now() - Date.parse(iso)) / 60000
  if (m < 60) return `${Math.max(1, Math.round(m))} phút trước`
  if (m < 1440) return `${Math.round(m / 60)} giờ trước`
  if (m < 43200) return `${Math.round(m / 1440)} ngày trước`
  return new Date(iso).toLocaleDateString('vi-VN')
}
// TV / màn hình lớn: ảnh 480px (hqdefault, cắt viền đen bằng object-cover); điện thoại: ảnh 320px cho nhẹ
const BIG = typeof window !== 'undefined' && (document.documentElement.classList.contains('tv') || matchMedia('(min-width: 1024px)').matches || devicePixelRatio >= 2.5)
export const thumb = (id: string) => `https://i.ytimg.com/vi/${id}/${BIG ? 'hqdefault' : 'mqdefault'}.jpg`
const badge = 'text-[11px] font-semibold rounded-md px-1.5 py-0.5 leading-tight'
const glassBadge = `${badge} bg-black/60 backdrop-blur-sm text-white/95`
const unit = (g: Group) => g.main.every(x => /^Tập \d+$/.test(x.eps ?? '')) ? 'tập' : 'phần'

const Bar = ({ pct }: { pct: number }) => (
  <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20"><div className="h-full bg-gold shadow-[0_0_8px_#e8c26b]" style={{ width: `${Math.min(100, pct)}%` }} /></div>
)
const PlayDot = ({ size = 'w-12 h-12' }: { size?: string }) => (
  <span className="absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition duration-300">
    <span className={`${size} rounded-full gold-bg grid place-items-center shadow-xl shadow-black/50 scale-75 group-hover:scale-100 transition duration-300`}><IPlay className="w-1/2 h-1/2 translate-x-[6%]" /></span>
  </span>
)

// Thẻ phim: 1 thẻ cho cả bộ. Có nhiều video thì thẻ xếp chồng + nút "n phần"
type CardProps = { g: Group; st: St; chName: Record<string, string>; onPlay: (v: Video) => void; onParts: (g: Group) => void; onRemove?: () => void; className?: string }
export function FilmCard(props: CardProps) {
  useDead()
  const v = pick(props.g, props.st) // cả bộ đã bị xoá trên YouTube → ẩn thẻ
  return v ? <Card {...props} v={v} /> : null
}
function Card({ g, st, chName, onPlay, onParts, onRemove, className = '', v }: CardProps & { v: Video }) {
  const multi = g.all.length > 1, parts = g.main.length
  const done = g.main.filter(x => st.watched[x.id]).length
  const touched = g.all.some(x => st.watched[x.id] || st.prog[x.id])
  const nNew = multi ? fresh(g, st) : 0
  const p = st.prog[v.id]
  const allDone = done === parts
  const saved = g.all.filter(x => st.saved[x.id])
  const save = () => saved.length ? saved.forEach(x => toggle('saved', x.id)) : toggle('saved', v.id)
  const label = partLabel(g, v)
  const ft = filmTitle(g.name)
  return (
    <article className={`group ${className}`}>
      <button onClick={() => onPlay(v)} className="block w-full text-left rounded-xl">
        <div className={`relative ${multi ? 'mt-2' : ''}`}>
          {multi && <>
            <div className="absolute inset-x-5 -top-2 h-6 rounded-t-xl bg-gold/10 border border-gold/15" />
            <div className="absolute inset-x-2.5 -top-1 h-6 rounded-t-xl bg-gold/25 border border-gold/25" />
          </>}
          <div className="skel relative aspect-video rounded-xl overflow-hidden ring-1 ring-white/10 shadow-lg shadow-black/40 transition duration-300 group-hover:ring-gold/60 group-hover:shadow-[0_14px_40px_-10px_#e8c26b55] group-hover:-translate-y-0.5">
            <img src={thumb(v.id)} alt="" loading="lazy" onLoad={checkThumb(v.id)}
              className={`w-full h-full object-cover transition duration-500 group-hover:scale-[1.06] ${allDone && touched ? 'opacity-70' : ''}`} />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-60 group-hover:opacity-90 transition" />
            <PlayDot />
            {label && <span className={`${glassBadge} absolute top-2 left-2`}>{label}</span>}
            {v.kind === 'ai' && <span className={`${badge} absolute bottom-2 left-2 bg-violet-600/90`}>AI</span>}
            {nNew > 0
              ? <span className={`${badge} absolute top-2 right-2 gold-bg shadow`}>MỚI +{nNew}</span>
              : allDone && touched && <span className={`${badge} absolute top-2 right-2 bg-emerald-600/95 inline-flex items-center gap-0.5`}><ICheck className="w-3 h-3" />Đã xem{parts > 1 ? ' hết' : ''}</span>}
            {parts > 1 && touched && !allDone && <span className={`${glassBadge} absolute bottom-2 right-2`}>{g.main.indexOf(v) + 1}/{parts}</span>}
            {parts > 1 && done > 0 ? <Bar pct={(done / parts) * 100} /> : p && !st.watched[v.id] && p.d > 0 && <Bar pct={(p.t / p.d) * 100} />}
          </div>
        </div>
        <h3 className={`mt-2.5 text-[15px] font-semibold leading-snug group-hover:text-gold-soft transition-colors ${ft.tag ? 'line-clamp-1' : 'line-clamp-2'}`} title={g.name}>{ft.title}</h3>
        {ft.tag && <p className="mt-0.5 text-[13px] text-zinc-400 leading-snug line-clamp-1">{ft.tag}</p>}
      </button>
      <div className="mt-1 flex items-center gap-1.5 text-xs text-zinc-400">
        <span className="truncate flex-1">{chName[v.ch]}{g.chs.length > 1 && ` +${g.chs.length - 1}`} · {ago(g.latest)}</span>
        {multi && (
          <button onClick={() => onParts(g)} className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-gold/10 text-gold-soft ring-1 ring-gold/25 hover:bg-gold/20 font-medium">
            <ILayers className="w-3.5 h-3.5" />{parts > 1 ? `${parts} ${unit(g)}` : `${g.all.length} bản`}
          </button>
        )}
        <button onClick={save} className={`shrink-0 p-1.5 rounded-md hover:bg-white/10 ${saved.length ? 'text-gold' : 'text-zinc-400 hover:text-white'}`}
          title={saved.length ? 'Bỏ lưu' : multi ? 'Lưu cả bộ' : 'Xem sau'} aria-pressed={!!saved.length}>
          <IBookmark className={`w-4 h-4 ${saved.length ? '[&_path]:fill-current' : ''}`} />
        </button>
        {onRemove && <button onClick={onRemove} className="shrink-0 p-1.5 rounded-md hover:bg-white/10 text-zinc-400" title="Bỏ khỏi Xem tiếp"><IX className="w-4 h-4" /></button>}
      </div>
    </article>
  )
}

// Một dòng phần phim (dùng trong bảng chọn phần và cột bên trình phát)
export function PartRow({ g, v, st, chName, on, dim, onPlay }: {
  g: Group; v: Video; st: St; chName: Record<string, string>; on: boolean; dim?: boolean; onPlay: (v: Video) => void
}) {
  const p = st.prog[v.id], w = st.watched[v.id]
  const sub = subtitle(v)
  const gone = isDead(v.id)
  return (
    <button onClick={() => onPlay(v)} aria-current={on || undefined}
      className={`group w-full flex items-center gap-3 p-2 rounded-xl text-left transition ${on ? 'bg-gold/10 ring-1 ring-gold/50' : 'hover:bg-white/5'} ${dim || gone ? 'opacity-55' : ''}`}>
      <div className="skel relative w-28 shrink-0 aspect-video rounded-lg overflow-hidden">
        <img src={thumb(v.id)} alt="" loading="lazy" onLoad={checkThumb(v.id)} className="w-full h-full object-cover" />
        {p && !w && p.d > 0 && <Bar pct={(p.t / p.d) * 100} />}
        {w && !on && <span className="absolute inset-0 grid place-items-center bg-black/55 text-emerald-400"><ICheck className="w-6 h-6" /></span>}
        {on && <span className="absolute inset-0 grid place-items-center bg-black/45 text-gold"><IPlay className="w-6 h-6" /></span>}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className={`truncate ${on ? 'text-gold-soft' : ''}`}>{partLabel(g, v) || 'Bản đầy đủ'}</span>
          {!w && !dim && Date.now() - Date.parse(v.pub) < 864e5 && <span className="text-[10px] font-bold gold-bg rounded px-1">MỚI</span>}
        </div>
        {gone ? <p className="text-[13px] text-rose-300/80">Video đã bị gỡ khỏi YouTube</p> : sub && <p className="text-[13px] text-zinc-300 leading-snug line-clamp-2">{sub}</p>}
        <p className="text-xs text-zinc-500 truncate">{chName[v.ch]} · {ago(v.pub)}</p>
      </div>
    </button>
  )
}

// Danh sách phần của một bộ phim (bottom sheet trên điện thoại)
export function PartsSheet({ g, st, chName, onPlay, onClose }: {
  g: Group; st: St; chName: Record<string, string>; onPlay: (v: Video) => void; onClose: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])
  useDead()
  const cur = pick(g, st) ?? target(g, st)
  const done = g.main.filter(x => st.watched[x.id]).length
  return (
    <div data-modal className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="panel w-full sm:max-w-lg max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="relative shrink-0 p-4 pb-3 border-b border-white/5 space-y-3 overflow-hidden">
          <img src={thumb(cur.id)} alt="" className="absolute inset-0 w-full h-full object-cover opacity-20 blur-xl scale-110 pointer-events-none" />
          <div className="relative mx-auto h-1.5 w-10 rounded-full bg-white/20 sm:hidden" />
          <div className="relative flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <p className="eyebrow text-gold/80">{g.main.length > 1 ? `${g.main.length} ${unit(g)}` : 'Bản mới nhất'}{done > 0 && ` · đã xem ${done}/${g.main.length}`}</p>
              <h2 className="font-display text-xl font-bold leading-snug line-clamp-2 mt-1">{filmTitle(g.name).title}</h2>
              <p className="text-xs text-zinc-400 mt-1 truncate">{g.chs.map(c => chName[c]).join(', ')}</p>
            </div>
            <button onClick={onClose} className="p-2 rounded-full glass" title="Đóng"><IX className="w-4 h-4" /></button>
          </div>
          {g.main.length > 1 && done > 0 && <div className="relative h-1 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-gold" style={{ width: `${done / g.main.length * 100}%` }} /></div>}
          <button onClick={() => onPlay(cur)} className="relative w-full gold-bg py-3 rounded-xl font-bold inline-flex items-center justify-center gap-2 shadow-lg shadow-black/40 hover:brightness-110">
            <IPlay className="w-4 h-4" />{st.prog[cur.id] && !st.watched[cur.id] ? 'Xem tiếp' : 'Xem'} {partLabel(g, cur)}
          </button>
        </div>
        <div className="overflow-y-auto p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] space-y-1">
          {g.main.map(v => <PartRow key={v.id} g={g} v={v} st={st} chName={chName} on={v.id === cur.id} onPlay={onPlay} />)}
          {g.old.length > 0 && <>
            <p className="px-2 pt-3 pb-1 text-xs text-zinc-500">Bản cũ (đã gộp vào bản mới nhất)</p>
            {g.old.map(v => <PartRow key={v.id} g={g} v={v} st={st} chName={chName} on={false} dim onPlay={onPlay} />)}
          </>}
        </div>
      </div>
    </div>
  )
}

// Tiêu đề kệ: chữ có chân + vạch vàng, kèm "Xem tất cả" và nút cuộn trái/phải trên máy tính
function ShelfHead({ title, sub, onMore, scroller }: { title: React.ReactNode; sub?: string; onMore?: () => void; scroller?: React.RefObject<HTMLDivElement | null> }) {
  const go = (d: number) => { const el = scroller?.current; el?.scrollBy({ left: d * el.clientWidth * 0.85, behavior: 'smooth' }) }
  const arrow = 'shelf-arrow hidden md:grid place-items-center w-8 h-8 rounded-full glass text-zinc-200'
  return (
    <div className="mb-3 flex items-end gap-3">
      <div className="min-w-0">
        <h2 className="text-[17px] sm:text-xl font-bold tracking-tight flex items-center gap-2.5 whitespace-nowrap"><span className="w-1 h-5 rounded-full gold-bg shrink-0" /><span className="truncate">{title}</span></h2>
        {sub && <p className="text-xs text-zinc-500 mt-0.5 ml-3.5 line-clamp-1">{sub}</p>}
      </div>
      <div className="ml-auto flex items-center gap-1.5 shrink-0">
        {onMore && <button onClick={onMore} className="text-sm font-medium text-gold-soft px-2.5 py-1 rounded-lg hover:bg-white/10 inline-flex items-center gap-0.5 whitespace-nowrap"><span className="sm:hidden">Tất cả</span><span className="hidden sm:inline">Xem tất cả</span><IChevR className="w-4 h-4" /></button>}
        {scroller && <><button className={arrow} onClick={() => go(-1)} aria-label="Cuộn trái" tabIndex={-1}><IChevL className="w-4 h-4" /></button>
          <button className={arrow} onClick={() => go(1)} aria-label="Cuộn phải" tabIndex={-1}><IChevR className="w-4 h-4" /></button></>}
      </div>
    </div>
  )
}
const ROW = 'shelf-fade flex gap-4 overflow-x-auto no-scrollbar -mx-4 px-4 scroll-px-4 pt-1 pb-2 snap-x'

// Hàng "Đang theo dõi": các bộ nhiều phần đang xem dở / đã lưu, bộ có phần mới lên đầu
export type Follow = { g: Group; n: number; last: number }
export function FollowRow({ items, st, onPlay, onParts }: {
  items: Follow[]; st: St; onPlay: (v: Video) => void; onParts: (g: Group) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useDead()
  items = items.filter(x => pick(x.g, st))
  if (!items.length) return null
  return (
    <section className="mb-9">
      <ShelfHead title={<span className="gold-text">Đang theo dõi</span>} sub={`${items.length} bộ Hêu đang xem dở hoặc đã lưu`} scroller={ref} />
      <div ref={ref} className={ROW}>
        {items.map(({ g, n }) => {
          const v = pick(g, st)!, parts = g.main.length
          const done = g.main.filter(x => st.watched[x.id]).length
          const label = partLabel(g, v)
          const doing = st.prog[v.id] && !st.watched[v.id]
          const status = n > 0 ? `Có ${n} ${unit(g)} mới` : doing ? `Đang xem ${label || 'dở'}` : done ? `Tiếp theo: ${label}` : 'Đã lưu · chưa xem'
          return (
            <div key={g.key} className="w-60 sm:w-72 shrink-0 snap-start group">
              <button onClick={() => onPlay(v)} className="block w-full text-left rounded-xl">
                <div className="skel relative aspect-video rounded-xl overflow-hidden ring-1 ring-gold/30 transition duration-300 group-hover:ring-gold/70 group-hover:shadow-[0_14px_40px_-10px_#e8c26b55]">
                  <img src={thumb(v.id)} alt="" loading="lazy" onLoad={checkThumb(v.id)} className="w-full h-full object-cover group-hover:scale-[1.06] transition duration-500" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                  <PlayDot size="w-11 h-11" />
                  {n > 0 && <span className={`${badge} absolute top-2 right-2 gold-bg`}>MỚI +{n}</span>}
                  <div className="absolute bottom-2.5 left-3 right-3">
                    <p className={`text-xs font-semibold truncate ${n > 0 ? 'text-gold-soft' : 'text-white/90'}`}>{status}</p>
                  </div>
                  {parts > 1 && <Bar pct={(done / parts) * 100} />}
                </div>
                <h3 className="mt-2 text-sm font-semibold truncate group-hover:text-gold-soft transition-colors">{filmTitle(g.name).title}</h3>
              </button>
              <div className="flex items-center gap-1 text-xs text-zinc-500">
                <span className="flex-1 truncate">{parts > 1 ? `Đã xem ${done}/${parts} ${unit(g)}` : 'Bản đầy đủ'}</span>
                <button onClick={() => onParts(g)} className="shrink-0 p-1.5 rounded-md hover:bg-white/10 text-zinc-300" title="Danh sách phần"><ILayers className="w-4 h-4" /></button>
                <button onClick={() => dropFollow(g.key)} className="shrink-0 p-1.5 rounded-md hover:bg-white/10" title="Bỏ theo dõi"><IX className="w-4 h-4" /></button>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

// Một kệ phim: hàng ngang có tiêu đề + "Xem tất cả"
export function Shelf({ title, sub, items, st, chName, onPlay, onParts, onMore }: {
  title: React.ReactNode; sub?: string; items: Group[]; st: St; chName: Record<string, string>; onPlay: (v: Video) => void; onParts: (g: Group) => void; onMore?: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  if (!items.length) return null
  return (
    <section className="mb-9">
      <ShelfHead title={title} sub={sub} onMore={onMore} scroller={ref} />
      <div ref={ref} className={ROW}>
        {items.map(g => <FilmCard key={g.key} className="w-64 sm:w-72 shrink-0 snap-start" g={g} st={st} chName={chName} onPlay={onPlay} onParts={onParts} />)}
      </div>
    </section>
  )
}

// Top 10: số thứ tự to viền vàng đứng cạnh ảnh phim
export function TopShelf({ title, sub, items, st, onPlay }: {
  title: React.ReactNode; sub?: string; items: { g: Group; why: string }[]; st: St; onPlay: (v: Video) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useDead()
  items = items.filter(x => pick(x.g, st)).slice(0, 10)
  if (items.length < 5) return null
  return (
    <section className="mb-9">
      <ShelfHead title={title} sub={sub} scroller={ref} />
      <div ref={ref} className={ROW}>
        {items.map(({ g, why }, i) => {
          const v = pick(g, st)!
          return (
            <button key={g.key} onClick={() => onPlay(v)} className="group shrink-0 snap-start flex items-end text-left rounded-xl">
              <span className={`rank select-none mb-7 mr-1 ${i === 9 ? 'text-[84px] sm:text-[108px] tracking-[-0.1em]' : 'text-[100px] sm:text-[128px]'}`}>{i + 1}</span>
              <div className="relative w-52 sm:w-60">
                <div className="skel relative aspect-video rounded-xl overflow-hidden ring-1 ring-white/10 shadow-lg shadow-black/50 transition duration-300 group-hover:ring-gold/60 group-hover:-translate-y-0.5">
                  <img src={thumb(v.id)} alt="" loading="lazy" onLoad={checkThumb(v.id)} className="w-full h-full object-cover group-hover:scale-[1.06] transition duration-500" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                  <PlayDot size="w-10 h-10" />
                  <span className={`${badge} absolute bottom-2 left-2 gold-bg`}>{why}</span>
                </div>
                <p className="mt-2 text-sm font-semibold line-clamp-1 group-hover:text-gold-soft transition-colors">{filmTitle(g.name).title}</p>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}

// Phim có nhận xét của Rạp: thẻ mở trang phim (bài nhận xét), kèm câu trích mục Cảm nhận
export type ReviewCard = { slug: string; name: string; vid: string; country: string; cam: string }
export function ReviewShelf({ items }: { items: ReviewCard[] }) {
  const ref = useRef<HTMLDivElement>(null)
  if (!items.length) return null
  return (
    <section className="mb-9">
      <ShelfHead title={<>⭐ Rạp nhận xét</>} sub="Bài viết riêng của Rạp: có nên xem không, xem bản review nào" onMore={() => { location.href = './phim/' }} scroller={ref} />
      <div ref={ref} className={ROW}>
        {items.map(c => (
          <a key={c.slug} href={`./phim/${c.slug}.html`} className="group w-64 sm:w-72 shrink-0 snap-start block rounded-xl">
            <div className="skel relative aspect-video rounded-xl overflow-hidden ring-1 ring-gold/30 shadow-lg shadow-black/40 transition duration-300 group-hover:ring-gold/70 group-hover:shadow-[0_14px_40px_-10px_#e8c26b55] group-hover:-translate-y-0.5">
              <img src={thumb(c.vid)} alt="" loading="lazy" onLoad={e => e.currentTarget.parentElement?.classList.remove('skel')} className="w-full h-full object-cover transition duration-500 group-hover:scale-[1.06]" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
              <span className={`${badge} absolute top-2 left-2 gold-bg shadow`}>⭐ Nhận xét</span>
            </div>
            <h3 className="mt-2.5 text-[15px] font-semibold leading-snug line-clamp-2 group-hover:text-gold-soft transition-colors">{filmTitle(c.name).title}</h3>
            {c.cam && <p className="mt-1 text-[13px] text-zinc-400 leading-snug line-clamp-3 italic">“{c.cam}”</p>}
            <p className="mt-1.5 text-xs font-medium text-gold-soft inline-flex items-center gap-0.5">Đọc nhận xét<IChevR className="w-3.5 h-3.5" /></p>
          </a>
        ))}
      </div>
    </section>
  )
}

// Khung xương lúc đang tải dữ liệu
export function ShelfSkeleton({ rows = 3 }: { rows?: number }) {
  return <>
    {Array.from({ length: rows }, (_, r) => (
      <section key={r} className="mb-9" aria-hidden="true">
        <div className="skel h-6 w-48 rounded-md mb-3" />
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="w-64 sm:w-72 shrink-0">
              <div className="skel aspect-video rounded-xl" />
              <div className="skel h-4 rounded mt-3 w-11/12" />
              <div className="skel h-3 rounded mt-2 w-1/2" />
            </div>
          ))}
        </div>
      </section>
    ))}
  </>
}
