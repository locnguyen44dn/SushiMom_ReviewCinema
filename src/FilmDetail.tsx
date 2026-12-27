// Bảng thông tin phim: mở khi bấm vào thẻ phim (trên TV thì thẻ vẫn phát ngay).
// Ảnh lớn, tên, nước/loại/thể loại, kênh review, nút Xem/Xem tiếp, Xem sau, bài nhận xét của Rạp (nếu có),
// danh sách các phần, và phim tương tự. Thay cho bảng "các phần" cũ.
import { useEffect, useRef, useState } from 'react'
import type { Video } from './App'
import { toggle, type St } from './store'
import { partLabel, subtitle, target, type Group } from './groups'
import { pick, useDead } from './dead'
import { PartRow, ago, thumb, type ReviewCard } from './FilmCard'
import { filmTitle } from './names'
import { filmSlug } from './film-pages'
import { IBookmark, IChevR, IPlay, IStar, IX } from './icons'

export type DetailInfo = { country: string; kind: string; genres: string[] }
const FLAG: Record<string, string> = { han: '🇰🇷 Hàn Quốc', trung: '🇨🇳 Trung Quốc', nhat: '🇯🇵 Nhật Bản', khac: '🌏 Âu Mỹ & khác' }
const KIND: Record<string, string> = { nguoi: 'Phim người đóng', hoathinh: 'Hoạt hình', ai: 'Phim AI' }
const big = (id: string) => `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`
const mid = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`

function Cover({ id }: { id: string }) {
  const [src, setSrc] = useState(() => big(id))
  useEffect(() => setSrc(big(id)), [id])
  const fallback = () => src !== mid(id) && setSrc(mid(id))
  return <img src={src} alt="" onError={fallback} onLoad={e => { e.currentTarget.parentElement?.classList.remove('skel'); if (e.currentTarget.naturalWidth <= 120) fallback() }}
    className="w-full h-full object-cover scale-[1.12]" />
}

export default function FilmDetail({ g, st, chName, info, review, related, onPlay, onOpen, onClose }: {
  g: Group; st: St; chName: Record<string, string>; info?: DetailInfo; review?: ReviewCard; related: Group[]
  onPlay: (v: Video) => void; onOpen: (g: Group) => void; onClose: () => void
}) {
  useDead()
  const box = useRef<HTMLDivElement>(null)
  const playBtn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', onKey)
    // Khoá cuộn trang phía sau, đặt focus vào nút Xem (bàn phím / remote bấm Enter là xem)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    playBtn.current?.focus({ preventScroll: true })
    return () => { removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])
  // Chuyển sang phim tương tự: cuộn lên đầu bảng
  useEffect(() => { box.current?.scrollTo({ top: 0 }); playBtn.current?.focus({ preventScroll: true }) }, [g.key])

  const cur = pick(g, st) ?? target(g, st)
  const head = g.main[0] ?? g.all[0]
  const ft = filmTitle(g.name)
  const parts = g.main.length
  const done = g.main.filter(x => st.watched[x.id]).length
  const doing = st.prog[cur.id] && !st.watched[cur.id]
  const label = partLabel(g, cur)
  const saved = g.all.some(x => st.saved[x.id])
  const save = () => saved ? g.all.filter(x => st.saved[x.id]).forEach(x => toggle('saved', x.id)) : toggle('saved', cur.id)
  const sub = subtitle(head)
  const page = `./phim/${filmSlug(head)}.html`
  const unit = g.main.every(x => /^Tập \d+$/.test(x.eps ?? '')) ? 'tập' : 'phần'
  const btn = 'shrink-0 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold transition'

  return (
    <div data-modal className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-6 animate-[fadeIn_.2s_ease]" onClick={onClose}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={ft.title} onClick={e => e.stopPropagation()}
        className="panel relative w-full sm:max-w-3xl max-h-[92vh] sm:max-h-[90vh] overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-2xl pb-[max(1rem,env(safe-area-inset-bottom))] sheet-up">

        {/* Ảnh lớn + tên phim */}
        <div className="relative">
          <div className="skel aspect-video sm:aspect-[21/9] overflow-hidden">
            <Cover id={cur.id} />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b1711] via-[#0b1711]/40 to-transparent" />
          <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/50 to-transparent" />
          <div className="absolute top-2 inset-x-0 mx-auto h-1.5 w-10 rounded-full bg-white/40 sm:hidden" />
          <button onClick={onClose} className="absolute top-3 right-3 p-2.5 rounded-full glass" aria-label="Đóng"><IX className="w-4 h-4" /></button>
          <div className="absolute bottom-0 inset-x-0 px-5 sm:px-7 pb-3">
            {review && <span className="inline-flex items-center gap-1 text-[11px] font-bold rounded-md px-1.5 py-0.5 gold-bg mb-2">⭐ Rạp đã nhận xét</span>}
            <h2 className="font-display text-[26px] sm:text-4xl font-black leading-[1.12] tracking-tight drop-shadow-[0_4px_20px_#000]">{ft.title}</h2>
          </div>
        </div>

        {/* relative: nằm trên khối ảnh, để dấu của chữ in hoa (Ô, À, Ủ…) không bị ảnh đè mất */}
        <div className="relative px-5 sm:px-7 space-y-4">
          {ft.tag && <p className="text-[15px] text-zinc-200/90 leading-normal pt-0.5">{ft.tag}</p>}

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px] text-zinc-300">
            {info && <><span>{FLAG[info.country] ?? FLAG.khac}</span><span className="text-zinc-600">•</span><span>{KIND[info.kind] ?? KIND.nguoi}</span><span className="text-zinc-600">•</span></>}
            {parts > 1 && <><span className="text-gold-soft font-semibold">{parts} {unit}</span><span className="text-zinc-600">•</span></>}
            <span>Cập nhật {ago(g.latest)}</span>
            {info?.genres.slice(0, 3).map(x => <span key={x} className="px-2 py-0.5 rounded-md border border-white/15 text-xs">{x}</span>)}
          </div>

          {parts > 1 && done > 0 && (
            <div className="flex items-center gap-3">
              <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-gold shadow-[0_0_8px_#e8c26b]" style={{ width: `${done / parts * 100}%` }} /></div>
              <span className="text-xs text-zinc-400 tabular-nums">Đã xem {done}/{parts}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button ref={playBtn} onClick={() => onPlay(cur)} className={`${btn} gold-bg flex-1 sm:flex-none sm:min-w-44 text-[15px] font-bold shadow-xl shadow-black/40 hover:brightness-110`}>
              <IPlay className="w-5 h-5" />{doing ? 'Xem tiếp' : done === parts && done > 0 ? 'Xem lại' : 'Xem'}{label && parts > 1 ? ` · ${label}` : ''}
            </button>
            <button onClick={save} aria-pressed={saved} className={`${btn} glass ${saved ? 'text-gold-soft' : ''}`}>
              <IBookmark className={`w-4.5 h-4.5 ${saved ? '[&_path]:fill-current' : ''}`} />{saved ? 'Đã lưu' : 'Xem sau'}
            </button>
            <a href={page} className={`${btn} glass tv:hidden`}>
              {review ? <><IStar className="w-4.5 h-4.5 text-gold-soft" />Đọc nhận xét</> : <>Trang phim<IChevR className="w-4 h-4" /></>}
            </a>
          </div>

          {review?.cam && (
            <a href={page} className="block rounded-xl p-4 bg-gold/[.06] ring-1 ring-gold/20 hover:ring-gold/40 transition tv:hidden">
              <p className="eyebrow text-gold/80">Cảm nhận của Rạp</p>
              <p className="mt-1.5 text-[15px] italic text-zinc-200 leading-relaxed">“{review.cam}”</p>
              <p className="mt-2 text-xs font-medium text-gold-soft inline-flex items-center gap-0.5">Đọc cả bài nhận xét<IChevR className="w-3.5 h-3.5" /></p>
            </a>
          )}

          {sub.length > 14 && !ft.tag && <p className="text-sm text-zinc-400 leading-relaxed">{sub}</p>}
          <p className="text-xs text-zinc-500">Review bởi: <span className="text-zinc-300">{g.chs.map(c => chName[c]).filter(Boolean).join(', ')}</span></p>

          {g.all.length > 1 && (
            <section>
              <h3 className="text-base font-bold mb-2 flex items-center gap-2"><span className="w-1 h-4 rounded-full gold-bg" />{parts > 1 ? `Các ${unit}` : 'Các bản'}</h3>
              <div className="-mx-2 space-y-1">
                {g.main.map(v => <PartRow key={v.id} g={g} v={v} st={st} chName={chName} on={v.id === cur.id} onPlay={onPlay} />)}
                {g.old.length > 0 && <>
                  <p className="px-2 pt-3 pb-1 text-xs text-zinc-500">Bản cũ (đã gộp vào bản mới nhất)</p>
                  {g.old.map(v => <PartRow key={v.id} g={g} v={v} st={st} chName={chName} on={false} dim onPlay={onPlay} />)}
                </>}
              </div>
            </section>
          )}

          {related.length > 0 && (
            <section className="pt-1">
              <h3 className="text-base font-bold mb-3 flex items-center gap-2"><span className="w-1 h-4 rounded-full gold-bg" />Phim tương tự</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-4">
                {related.slice(0, 6).map(r => {
                  const v = pick(r, st) ?? target(r, st)
                  return (
                    <button key={r.key} onClick={() => onOpen(r)} className="group text-left rounded-xl">
                      <div className="skel aspect-video rounded-lg overflow-hidden ring-1 ring-white/10 group-hover:ring-gold/50 transition">
                        <img src={thumb(v.id)} alt="" loading="lazy" onLoad={e => e.currentTarget.parentElement?.classList.remove('skel')} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                      </div>
                      <p className="mt-1.5 text-[13px] font-semibold leading-snug line-clamp-2 group-hover:text-gold-soft transition-colors">{filmTitle(r.name).title}</p>
                    </button>
                  )
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
