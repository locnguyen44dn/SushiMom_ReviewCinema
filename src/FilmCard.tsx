import { useEffect, useState } from 'react'
import type { Video } from './App'
import { dropFollow, toggle, type St } from './store'
import { fresh, partLabel, subtitle, target, type Group } from './groups'

export function ago(iso: string) {
  const m = (Date.now() - Date.parse(iso)) / 60000
  if (m < 60) return `${Math.max(1, Math.round(m))} phút trước`
  if (m < 1440) return `${Math.round(m / 60)} giờ trước`
  if (m < 43200) return `${Math.round(m / 1440)} ngày trước`
  return new Date(iso).toLocaleDateString('vi-VN')
}
// TV / màn hình lớn: ảnh 480px (hqdefault, cắt viền đen bằng object-cover); điện thoại: ảnh 320px cho nhẹ
const BIG = typeof window !== 'undefined' && (document.documentElement.classList.contains('tv') || matchMedia('(min-width: 1024px)').matches || devicePixelRatio >= 2.5)
const thumb = (id: string) => `https://i.ytimg.com/vi/${id}/${BIG ? 'hqdefault' : 'mqdefault'}.jpg`
const badge = 'text-[11px] font-semibold rounded px-1.5 py-0.5'

// Thẻ phim: 1 thẻ cho cả bộ. Có nhiều video thì thẻ xếp chồng + nút "📚 n phần"
export function FilmCard({ g, st, chName, onPlay, onParts, onRemove }: {
  g: Group; st: St; chName: Record<string, string>; onPlay: (v: Video) => void; onParts: (g: Group) => void; onRemove?: () => void
}) {
  const v = target(g, st)
  const [gone, setGone] = useState('') // video đã bị xoá trên YouTube (ảnh trả về là ảnh xám 120px)
  const multi = g.all.length > 1, parts = g.main.length
  const done = g.main.filter(x => st.watched[x.id]).length
  const touched = g.all.some(x => st.watched[x.id] || st.prog[x.id])
  const nNew = multi ? fresh(g, st) : 0
  const p = st.prog[v.id]
  const allDone = done === parts
  const saved = g.all.filter(x => st.saved[x.id])
  const save = () => saved.length ? saved.forEach(x => toggle('saved', x.id)) : toggle('saved', v.id)
  const label = partLabel(g, v)
  if (gone === v.id) return null
  return (
    <article className="group">
      <button onClick={() => onPlay(v)} className="block w-full text-left rounded-xl">
        <div className={`relative ${multi ? 'mt-2' : ''}`}>
          {multi && <>
            <div className="absolute inset-x-5 -top-2.5 h-6 rounded-t-xl bg-gold/15 border border-gold/20" />
            <div className="absolute inset-x-2.5 -top-1.25 h-6 rounded-t-xl bg-gold/30 border border-gold/30" />
          </>}
          <div className="relative aspect-video rounded-xl overflow-hidden bg-zinc-800 shadow-lg shadow-black/40">
            <img src={thumb(v.id)} alt="" loading="lazy" onLoad={e => e.currentTarget.naturalWidth <= 120 && setGone(v.id)} className="w-full h-full object-cover group-hover:scale-105 transition" />
            {label && <span className={`${badge} absolute top-2 left-2 bg-black/75`}>{label}</span>}
            {v.kind === 'ai' && <span className={`${badge} absolute bottom-2 left-2 bg-violet-600/90`}>🤖 AI</span>}
            {nNew > 0
              ? <span className={`${badge} absolute top-2 right-2 gold-bg`}>MỚI +{nNew}</span>
              : allDone && touched && <span className={`${badge} absolute top-2 right-2 bg-emerald-600`}>✓ Đã xem{parts > 1 ? ' hết' : ''}</span>}
            {parts > 1 && touched && !allDone && <span className={`${badge} absolute bottom-2 right-2 bg-black/75`}>▶ {g.main.indexOf(v) + 1}/{parts}</span>}
            {parts > 1 && done > 0
              ? <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20"><div className="h-full bg-gold" style={{ width: `${(done / parts) * 100}%` }} /></div>
              : p && !st.watched[v.id] && p.d > 0 && <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20"><div className="h-full bg-gold" style={{ width: `${Math.min(100, (p.t / p.d) * 100)}%` }} /></div>}
          </div>
        </div>
        <h3 className="mt-2 text-[15px] font-medium leading-snug line-clamp-2">{g.name}</h3>
      </button>
      <div className="mt-1 flex items-center gap-2 text-xs text-zinc-400">
        <span className="truncate flex-1">{chName[v.ch]}{g.chs.length > 1 && ` +${g.chs.length - 1} kênh`} · {ago(g.latest)}</span>
        {multi && (
          <button onClick={() => onParts(g)} className="shrink-0 px-2 py-1 rounded-md bg-velvet text-gold-soft ring-1 ring-gold/30 hover:brightness-125 font-medium">
            📚 {parts > 1 ? `${parts} ${g.main.every(x => /^Tập \d+$/.test(x.eps ?? '')) ? 'tập' : 'phần'}` : `${g.all.length} bản`}
          </button>
        )}
        <button onClick={save} className="shrink-0 text-base px-1.5 rounded hover:bg-white/10" title={multi ? 'Lưu cả bộ' : 'Xem sau'}>
          {saved.length ? <span className="text-amber-400">★</span> : '☆'}
        </button>
        {onRemove && <button onClick={onRemove} className="shrink-0 px-1.5 rounded hover:bg-white/10 text-zinc-400" title="Bỏ khỏi Xem tiếp">✕</button>}
      </div>
    </article>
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
  const cur = target(g, st)
  const row = (v: Video, dim = false) => {
    const p = st.prog[v.id], w = st.watched[v.id], on = v.id === cur.id && !dim
    const sub = subtitle(v)
    return (
      <button key={v.id} onClick={() => onPlay(v)}
        className={`w-full flex items-center gap-3 p-2 rounded-xl text-left transition ${on ? 'bg-velvet ring-1 ring-gold/50' : 'hover:bg-white/5'} ${dim ? 'opacity-55' : ''}`}>
        <div className="relative w-28 shrink-0 aspect-video rounded-lg overflow-hidden bg-zinc-800">
          <img src={thumb(v.id)} alt="" loading="lazy" className="w-full h-full object-cover" />
          {p && !w && p.d > 0 && <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20"><div className="h-full bg-gold" style={{ width: `${Math.min(100, (p.t / p.d) * 100)}%` }} /></div>}
          {w && <span className="absolute inset-0 grid place-items-center bg-black/55 text-emerald-400 text-xl">✓</span>}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-sm font-semibold">
            {on && <span className="text-gold">▶</span>}
            <span className="truncate">{partLabel(g, v) || 'Bản đầy đủ'}</span>
            {!w && !dim && Date.now() - Date.parse(v.pub) < 864e5 && <span className="text-[10px] font-bold gold-bg rounded px-1">MỚI</span>}
          </div>
          {sub && <p className="text-[13px] text-zinc-300 leading-snug line-clamp-2">{sub}</p>}
          <p className="text-xs text-zinc-500 truncate">{chName[v.ch]} · {ago(v.pub)}</p>
        </div>
      </button>
    )
  }
  const done = g.main.filter(x => st.watched[x.id]).length
  return (
    <div data-modal className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full sm:max-w-lg max-h-[85vh] flex flex-col bg-[#0c1a12] border border-gold/20 rounded-t-3xl sm:rounded-2xl shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="p-4 pb-3 border-b border-white/5 space-y-2">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-white/15 sm:hidden" />
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <h2 className="text-lg font-semibold leading-snug line-clamp-2">{g.name}</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                {g.main.length > 1 ? `${g.main.length} phần` : 'Bản mới nhất'} · {g.chs.map(c => chName[c]).join(', ')}{done > 0 && ` · đã xem ${done}/${g.main.length}`}
              </p>
            </div>
            <button onClick={onClose} className="px-3 py-1.5 rounded-lg text-sm text-zinc-300 hover:bg-white/10">Đóng</button>
          </div>
          <button onClick={() => onPlay(cur)} className="w-full gold-bg py-2.5 rounded-xl font-semibold">
            ▶ {st.prog[cur.id] && !st.watched[cur.id] ? 'Xem tiếp' : 'Xem'} {partLabel(g, cur)}
          </button>
        </div>
        <div className="overflow-y-auto p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] space-y-1">
          {g.main.map(v => row(v))}
          {g.old.length > 0 && <>
            <p className="px-2 pt-3 pb-1 text-xs text-zinc-500">Bản cũ (đã gộp vào bản mới nhất)</p>
            {g.old.map(v => row(v, true))}
          </>}
        </div>
      </div>
    </div>
  )
}

// Hàng "Đang theo dõi": các bộ nhiều phần đang xem dở / đã lưu, bộ có phần mới lên đầu
export type Follow = { g: Group; n: number; last: number }
export function FollowRow({ items, st, onPlay, onParts }: {
  items: Follow[]; st: St; onPlay: (v: Video) => void; onParts: (g: Group) => void
}) {
  if (!items.length) return null
  return (
    <section className="mb-6">
      <h2 className="mb-2.5 text-base font-semibold flex items-center gap-2">
        <span className="gold-text">Đang theo dõi</span><span className="text-xs font-normal text-zinc-500">{items.length} bộ</span>
      </h2>
      <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 scroll-px-4 pb-1 snap-x">
        {items.map(({ g, n }) => {
          const v = target(g, st), parts = g.main.length
          const done = g.main.filter(x => st.watched[x.id]).length
          const label = partLabel(g, v)
          const doing = st.prog[v.id] && !st.watched[v.id]
          const status = n > 0 ? `Có ${n} phần mới` : doing ? `Đang xem ${label || 'dở'}` : done ? `Tiếp theo: ${label}` : 'Đã lưu · chưa xem'
          return (
            <div key={g.key} className="w-56 sm:w-64 shrink-0 snap-start group">
              <button onClick={() => onPlay(v)} className="block w-full text-left rounded-xl">
                <div className="relative aspect-video rounded-xl overflow-hidden bg-zinc-800 ring-1 ring-gold/25">
                  <img src={thumb(v.id)} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition" />
                  <span className="absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100 transition"><span className="w-11 h-11 rounded-full gold-bg grid place-items-center text-lg shadow-lg">▶</span></span>
                  {label && <span className={`${badge} absolute top-2 left-2 bg-black/75`}>{label}</span>}
                  {n > 0 && <span className={`${badge} absolute top-2 right-2 gold-bg`}>MỚI +{n}</span>}
                  {parts > 1 && <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20"><div className="h-full bg-gold" style={{ width: `${(done / parts) * 100}%` }} /></div>}
                </div>
                <h3 className="mt-1.5 text-sm font-medium truncate">{g.name}</h3>
              </button>
              <div className="flex items-center gap-2 text-xs">
                <span className={`truncate flex-1 ${n > 0 ? 'text-gold-soft font-medium' : 'text-zinc-400'}`}>{status}{parts > 1 && <span className="text-zinc-500"> · {done}/{parts}</span>}</span>
                <button onClick={() => onParts(g)} className="shrink-0 px-1.5 py-0.5 rounded hover:bg-white/10 text-zinc-300" title="Danh sách phần">📚</button>
                <button onClick={() => dropFollow(g.key)} className="shrink-0 px-1.5 py-0.5 rounded hover:bg-white/10 text-zinc-500" title="Bỏ theo dõi">✕</button>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

// Một kệ phim: hàng ngang có tiêu đề + "Xem tất cả"
export function Shelf({ title, items, st, chName, onPlay, onParts, onMore }: {
  title: string; items: Group[]; st: St; chName: Record<string, string>; onPlay: (v: Video) => void; onParts: (g: Group) => void; onMore?: () => void
}) {
  if (!items.length) return null
  return (
    <section className="mb-7">
      <div className="mb-2.5 flex items-baseline gap-3">
        <h2 className="text-base sm:text-lg font-semibold">{title}</h2>
        {onMore && <button onClick={onMore} className="ml-auto shrink-0 text-sm text-gold-soft px-2 py-0.5 rounded hover:bg-white/10">Xem tất cả ›</button>}
      </div>
      <div className="flex gap-4 overflow-x-auto no-scrollbar -mx-4 px-4 scroll-px-4 pb-1 snap-x">
        {items.map(g => (
          <div key={g.key} className="w-64 sm:w-72 shrink-0 snap-start">
            <FilmCard g={g} st={st} chName={chName} onPlay={onPlay} onParts={onParts} />
          </div>
        ))}
      </div>
    </section>
  )
}
