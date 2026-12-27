import { useEffect, useRef, useState } from 'react'
import type { Video } from './App'
import { toggle, type St } from './store'
import { partLabel, subtitle, type Group } from './groups'
import { ago } from './FilmCard'
import { markDead } from './dead'
import { IBookmark, IChevL, IChevR, ILayers, IPlay } from './icons'
import { filmTitle } from './names'

export type Slide = { g: Group; v: Video; tag: string; genres: string[] }
const FLAG: Record<string, string> = { han: '🇰🇷 Hàn Quốc', trung: '🇨🇳 Trung Quốc', nhat: '🇯🇵 Nhật Bản', khac: '🌏 Âu Mỹ & khác' }
const DUR = 8000
const big = (id: string) => `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`
const mid = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`

// Video đã bị xoá trên YouTube trả về ảnh xám 120px → thử tải ảnh nhỏ trước để loại khỏi banner
const probed = new Map<string, Promise<boolean>>()
const probe = (id: string) => {
  if (!probed.has(id)) probed.set(id, new Promise(res => {
    const im = new Image()
    im.onload = () => { if (im.naturalWidth <= 120) markDead(id); res(im.naturalWidth > 120) }
    im.onerror = () => res(false)
    im.src = `https://i.ytimg.com/vi/${id}/mqdefault.jpg`
  }))
  return probed.get(id)!
}
function useAlive(all: Slide[], max = 6) {
  const [ok, setOk] = useState<Record<string, boolean>>({})
  const [ready, setReady] = useState(false)
  const ids = all.map(s => s.v.id).join()
  useEffect(() => {
    let dead = false
    const t = setTimeout(() => setReady(true), 2500)
    Promise.all(all.map(s => probe(s.v.id).then(b => { if (!dead) setOk(o => o[s.v.id] === b ? o : { ...o, [s.v.id]: b }); return b }))).then(() => !dead && setReady(true))
    return () => { dead = true; clearTimeout(t) }
  }, [ids])
  return ready ? all.filter(s => ok[s.v.id] !== false).slice(0, max) : null
}

// Ảnh nền lớn: thử bản 1280px, video không có thì lùi về 480px
function Backdrop({ id, className }: { id: string; className: string }) {
  const [src, setSrc] = useState(() => big(id))
  useEffect(() => setSrc(big(id)), [id])
  const fallback = () => src !== mid(id) && setSrc(mid(id))
  return <img src={src} alt="" className={className} onError={fallback} onLoad={e => e.currentTarget.naturalWidth <= 120 && fallback()} />
}

// Banner lớn đầu trang chủ: tự chuyển phim mỗi 8 giây, dừng khi rê chuột / đang chọn bằng remote
export default function Hero({ slides: cands, st, chName, eyebrow, onPlay, onParts }: {
  slides: Slide[]; st: St; chName: Record<string, string>; eyebrow: string; onPlay: (v: Video) => void; onParts: (g: Group) => void
}) {
  const slides = useAlive(cands) ?? []
  const [i, setI] = useState(0)
  const [hold, setHold] = useState(false)
  const box = useRef<HTMLElement>(null)
  const n = slides.length
  const cur = slides[Math.min(i, n - 1)]
  const go = (d: number) => setI(x => (x + d + n) % n)

  useEffect(() => {
    if (hold || n < 2) return
    const t = setTimeout(() => { if (!document.hidden) go(1) }, DUR)
    return () => clearTimeout(t)
  }, [i, hold, n])

  // Vuốt ngang trên điện thoại để chuyển phim
  const touch = useRef<number | null>(null)
  if (!cur) return <div className="skel h-[62vh] md:h-[min(80vh,760px)] mb-10" style={{ marginTop: 'calc(-4rem - env(safe-area-inset-top))' }} />
  const { g, v } = cur
  const parts = g.main.length
  const doing = st.prog[v.id] && !st.watched[v.id]
  const pct = doing && st.prog[v.id].d > 0 ? st.prog[v.id].t / st.prog[v.id].d * 100 : 0
  const label = partLabel(g, v)
  const saved = g.all.some(x => st.saved[x.id])
  const save = () => saved ? g.all.filter(x => st.saved[x.id]).forEach(x => toggle('saved', x.id)) : toggle('saved', v.id)
  const sub = subtitle(v)
  const ft = filmTitle(g.name)
  // Tên dài thì chữ nhỏ lại, tránh tràn 3 dòng rồi bị cắt
  const size = ft.title.length > 60 ? 'text-[24px] sm:text-4xl lg:text-[44px]' : ft.title.length > 34 ? 'text-[27px] sm:text-[42px] lg:text-[52px]' : 'text-[32px] sm:text-5xl lg:text-6xl'
  const glassBtn = 'glass shrink-0 inline-flex items-center justify-center gap-2 px-3.5 sm:px-5 py-3 rounded-xl text-sm font-semibold transition'

  return (
    <section ref={box} aria-roledescription="carousel" aria-label="Phim nổi bật"
      className="relative mb-8 md:mb-10 md:h-[min(80vh,760px)] md:min-h-[520px]"
      style={{ marginTop: 'calc(-4rem - env(safe-area-inset-top))' }}
      onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)} onBlur={e => !box.current?.contains(e.relatedTarget as Node) && setHold(false)}
      onTouchStart={e => { touch.current = e.touches[0].clientX }}
      onTouchEnd={e => { if (touch.current == null) return; const dx = e.changedTouches[0].clientX - touch.current; touch.current = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1) }}>

      {/* Nền: ảnh mờ toả sáng phủ cả khung + ảnh nét ở bên phải (máy tính) / phía trên (điện thoại) */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <img key={'b' + v.id} src={mid(v.id)} alt="" className="absolute inset-0 w-full h-full object-cover scale-125 blur-3xl opacity-35 animate-[fadeIn_1s_ease]" />
        <div className="absolute inset-0 bg-gradient-to-b from-night/30 via-night/60 to-night" />
      </div>
      <div className="relative md:absolute md:inset-y-0 md:right-0 md:w-[74%] aspect-[16/10] md:aspect-auto overflow-hidden pointer-events-none
        [mask-image:linear-gradient(180deg,#000_55%,transparent)] md:[mask-image:linear-gradient(90deg,transparent,#000_42%,#000_88%,transparent),linear-gradient(180deg,#000_70%,transparent)] md:[mask-composite:intersect] md:[-webkit-mask-composite:source-in]"
        aria-hidden="true">
        {slides.map((s, k) => (
          // scale: cắt bớt dải chữ mà kênh in sẵn ở mép trên/dưới ảnh YouTube (hay đè lên thanh menu)
          <Backdrop key={s.v.id} id={s.v.id} className={`absolute inset-0 w-full h-full object-cover scale-[1.18] transition-opacity duration-1000 ${k === i ? 'opacity-100' : 'opacity-0'}`} />
        ))}
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-night/95 via-night/60 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-night/80 to-transparent md:hidden" />
      </div>

      {/* Nội dung */}
      <div className="relative md:absolute md:inset-0 max-w-7xl mx-auto px-4 md:flex md:items-end md:pb-16 -mt-24 md:mt-0">
        <div key={v.id} className="hero-in max-w-2xl space-y-3.5">
          <p className="eyebrow text-gold-soft/90 flex items-center gap-2"><span className="w-6 h-px bg-gold/70" />{cur.tag}</p>
          <h2 className={`font-display ${size} leading-[1.12] font-black tracking-tight line-clamp-3 drop-shadow-[0_4px_24px_#000a]`}>{ft.title}</h2>
          {ft.tag && <p className="text-sm sm:text-base text-zinc-200/90 font-medium line-clamp-2 max-w-xl -mt-1">{ft.tag}</p>}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-zinc-300">
            <span>{FLAG[v.country]}</span><span className="text-zinc-600">•</span>
            <span className="truncate max-w-[14rem]">{chName[v.ch]}</span><span className="text-zinc-600">•</span>
            <span>{ago(g.latest)}</span>
            {parts > 1 && <><span className="text-zinc-600">•</span><span className="text-gold-soft font-semibold">{parts} phần</span></>}
            {cur.genres.slice(0, 2).map(x => <span key={x} className="px-2 py-0.5 rounded-md border border-white/15 text-xs text-zinc-300">{x}</span>)}
          </div>
          {!ft.tag && sub.length > 14 && <p className="text-sm sm:text-[15px] text-zinc-300/90 leading-relaxed line-clamp-2 max-w-xl">{sub}</p>}
          {doing && pct > 0 && (
            <div className="flex items-center gap-3 max-w-sm">
              <div className="flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden"><div className="h-full bg-gold shadow-[0_0_10px_#e8c26b]" style={{ width: `${pct}%` }} /></div>
              <span className="text-xs text-zinc-400 tabular-nums">{Math.round(pct)}%</span>
            </div>
          )}
          <div className="flex gap-2.5 pt-1.5">
            <button onClick={() => onPlay(v)} className="gold-bg flex-1 sm:flex-none min-w-0 justify-center whitespace-nowrap inline-flex items-center gap-2 pl-5 pr-6 py-3 rounded-xl text-[15px] font-bold shadow-xl shadow-black/40 hover:brightness-110 transition">
              <IPlay className="w-5 h-5 shrink-0" /><span className="truncate">{doing ? 'Xem tiếp' : 'Xem ngay'}{label && parts > 1 ? ` · ${label}` : ''}</span>
            </button>
            <button onClick={save} className={glassBtn + (saved ? ' text-gold-soft' : '')} aria-pressed={saved}>
              <IBookmark className={`w-4.5 h-4.5 ${saved ? '[&_path]:fill-current' : ''}`} /><span className="hidden min-[400px]:inline">{saved ? 'Đã lưu' : 'Xem sau'}</span>
            </button>
            {g.all.length > 1 && <button onClick={() => onParts(g)} className={glassBtn}><ILayers className="w-4.5 h-4.5" /><span className="hidden sm:inline">{parts > 1 ? 'Các phần' : `${g.all.length} bản`}</span></button>}
          </div>
        </div>
      </div>

      {/* Chọn phim: dải ảnh nhỏ (máy tính), chấm (điện thoại) */}
      {n > 1 && <>
        <div className="hidden xl:flex absolute right-4 xl:right-[max(1rem,calc((100vw-80rem)/2+1rem))] bottom-16 items-center gap-2">
          <button onClick={() => go(-1)} className="shelf-arrow w-9 h-9 grid place-items-center rounded-full glass" aria-label="Phim trước"><IChevL className="w-4 h-4" /></button>
          {slides.map((s, k) => (
            <button key={s.v.id} onClick={() => setI(k)} aria-label={s.g.name} aria-current={k === i || undefined}
              className={`relative w-20 2xl:w-24 aspect-video rounded-lg overflow-hidden ring-2 transition duration-300 ${k === i ? 'ring-gold scale-105 shadow-lg shadow-black/60' : 'ring-white/10 opacity-55 hover:opacity-100'}`}>
              <img src={mid(s.v.id)} alt="" loading="lazy" className="w-full h-full object-cover" />
              {k === i && !hold && <span key={i} className="hero-bar absolute bottom-0 inset-x-0 h-0.5 bg-gold" style={{ ['--dur' as string]: `${DUR}ms` }} />}
            </button>
          ))}
          <button onClick={() => go(1)} className="shelf-arrow w-9 h-9 grid place-items-center rounded-full glass" aria-label="Phim sau"><IChevR className="w-4 h-4" /></button>
        </div>
        <div className="xl:hidden relative md:absolute md:right-6 md:bottom-8 flex justify-center gap-1.5 mt-5 md:mt-0">
          {slides.map((s, k) => <button key={s.v.id} onClick={() => setI(k)} aria-label={s.g.name}
            className={`h-1.5 rounded-full transition-all ${k === i ? 'w-6 bg-gold' : 'w-1.5 bg-white/25'}`} />)}
        </div>
      </>}
      <p className="md:hidden relative mt-4 px-4 text-center text-[13px] text-zinc-400">{eyebrow}</p>
      <p className="hidden md:block absolute left-0 right-0 top-[calc(4rem+env(safe-area-inset-top)+1rem)] max-w-7xl mx-auto px-4 text-sm text-zinc-300/80 pointer-events-none">{eyebrow}</p>
    </section>
  )
}
