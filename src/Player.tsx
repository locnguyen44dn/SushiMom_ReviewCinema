import { useEffect, useRef, useState } from 'react'
import { markWatched, setProg, toggle, useStore } from './store'
import type { Video } from './App'
import { extendSleep, getSleep, mmss, setSleep, useSleep } from './sleep'
import { partLabel, type Group } from './groups'
import { checkThumb, pick, useDead } from './dead'
import { PartRow, ago, thumb } from './FilmCard'
import { ShopPicks } from './Shop'
import { filmSlug } from './film-pages'
import { filmTitle } from './names'
import { IBack, IBookmark, ICast, ICheck, ICheckCircle, IMoon, INext, IPlay } from './icons'

declare global { interface Window { YT: any; onYouTubeIframeAPIReady: () => void } }

let api: Promise<any> | null = null
const loadApi = () => api ??= new Promise(res => {
  if (window.YT?.Player) return res(window.YT)
  window.onYouTubeIframeAPIReady = () => res(window.YT)
  const s = document.createElement('script')
  s.src = 'https://www.youtube.com/iframe_api'
  document.head.appendChild(s)
})

export default function Player({ v, chName: chMap, onClose, onNext, nextName, g, related = [], onPick }: {
  v: Video; chName: Record<string, string>; onClose: () => void; onNext?: () => void; nextName?: string; g?: Group | null; related?: Group[]; onPick: (v: Video) => void
}) {
  const chName = chMap[v.ch]
  useDead()
  const parts = g && g.main.length > 1 ? g.main : undefined
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }) }, [v.id])
  const box = useRef<HTMLDivElement>(null)
  const player = useRef<any>(null)
  const st = useStore()
  const [err, setErr] = useState(false)
  const [cd, setCd] = useState<number | null>(null) // đếm ngược trước khi phát video tiếp theo
  const start = st.prog[v.id] && !st.watched[v.id] ? Math.max(0, st.prog[v.id].t - 3) : 0
  const nextRef = useRef(onNext)
  nextRef.current = onNext
  const sl = useSleep()
  const [now, setNow] = useState(Date.now)
  const [menu, setMenu] = useState(false)
  const [slept, setSlept] = useState<string | null>(null) // giờ đã dừng phim (màn hình tối)
  const vol0 = useRef<number | null>(null)
  // Hết giờ: dừng phim, lưu tiến độ, tắt tự phát tiếp, làm tối màn hình
  const sleepNow = () => {
    const p = player.current
    try {
      p?.pauseVideo?.()
      if (p?.getCurrentTime) setProg(v.id, p.getCurrentTime(), p.getDuration())
      if (vol0.current != null) { const vv = vol0.current; setTimeout(() => { try { p?.setVolume?.(vv) } catch {} }, 800) }
    } catch {}
    vol0.current = null
    setCd(null); setMenu(false); setSleep(null)
    setSlept(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }))
  }
  const sleepRef = useRef(sleepNow)
  sleepRef.current = sleepNow

  useEffect(() => {
    let dead = false, iv: ReturnType<typeof setInterval> | undefined
    setErr(false)
    setCd(null)
    setSlept(null)
    const sg = getSleep()
    if (sg.end && sg.end <= Date.now()) setSleep(null) // hẹn giờ đã hết lúc ngoài trình phát: bỏ, không dừng video vừa mở
    const el = document.createElement('div')
    box.current!.appendChild(el)
    // Xem được ≥ 90% coi như đã xem (video review thường có đoạn kết/quảng cáo cuối)
    const save = () => { const p = player.current; if (!p?.getCurrentTime) return; const t = p.getCurrentTime(), d = p.getDuration(); setProg(v.id, t, d); if (d > 0 && t / d >= 0.9) markWatched(v.id) }
    loadApi().then(YT => {
      if (dead) return
      player.current = new YT.Player(el, {
        videoId: v.id, width: '100%', height: '100%',
        playerVars: { autoplay: 1, start, rel: 0, playsinline: 1 },
        events: {
          onStateChange: (e: any) => { if (e.data === 0) { markWatched(v.id); if (getSleep().ep) sleepRef.current(); else if (nextRef.current) setCd(8) } },
          onError: () => setErr(true),
        },
      })
      iv = setInterval(() => { if (player.current?.getPlayerState?.() === 1) save() }, 10000)
    })
    return () => {
      dead = true
      clearInterval(iv)
      try { save(); player.current?.destroy() } catch {}
      player.current = null
      if (box.current) box.current.innerHTML = ''
    }
  }, [v.id])

  useEffect(() => {
    if (cd == null) return
    if (cd <= 0) { setCd(null); nextRef.current?.(); return }
    const id = setTimeout(() => setCd(c => (c == null ? c : c - 1)), 1000)
    return () => clearTimeout(id)
  }, [cd])

  // Đếm ngược hẹn giờ; 20 giây cuối nhỏ tiếng dần
  useEffect(() => {
    if (!sl.end) return
    const tick = () => {
      const n = Date.now(), left = sl.end! - n
      setNow(n)
      const p = player.current
      if (left <= 0) return sleepRef.current()
      if (left <= 20000 && p?.getPlayerState?.() === 1) {
        try { if (vol0.current == null) vol0.current = p.getVolume?.() ?? 100; p.setVolume(Math.round(vol0.current! * left / 20000)) } catch {}
      } else if (left > 20000 && vol0.current != null) { try { p?.setVolume?.(vol0.current) } catch {} vol0.current = null }
    }
    tick()
    const iv = setInterval(tick, 1000)
    return () => clearInterval(iv)
  }, [sl.end])

  const wake = () => {
    setSlept(null)
    const p = player.current
    if (p?.getPlayerState?.() === 0 && nextRef.current) nextRef.current()
    else p?.playVideo?.()
  }

  const t = Math.floor(player.current?.getCurrentTime?.() ?? start)
  const yt = `https://www.youtube.com/watch?v=${v.id}${t > 5 ? `&t=${t}s` : ''}`
  const btn = 'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl glass text-sm font-medium whitespace-nowrap transition'
  const pi = parts ? parts.indexOf(v) : -1
  const done = parts ? parts.filter(x => st.watched[x.id]).length : 0

  return (
    <div data-modal ref={scroller} className="fixed inset-0 z-50 bg-night overflow-y-auto overscroll-contain">
      {/* Ánh sáng hắt ra từ màn chiếu */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <img key={v.id} src={thumb(v.id)} alt="" className="absolute -top-[10%] left-1/2 -translate-x-1/2 w-[130%] max-w-none h-[80vh] object-cover blur-[90px] opacity-40 saturate-150 animate-[fadeIn_1.2s_ease]" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-night/70 to-night" />
      </div>

      <div className="relative max-w-[1400px] mx-auto md:px-6 pt-[env(safe-area-inset-top)] md:pt-4 pb-12">
        <div className="hidden md:flex items-center gap-3 mb-4">
          <button onClick={onClose} className="glass inline-flex items-center gap-2 pl-3 pr-4 py-2 rounded-full text-sm font-medium"><IBack className="w-4 h-4" />Quay lại</button>
          <span className="eyebrow text-gold/70">Đang chiếu · Rạp 0512</span>
        </div>

        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-7">
          <div className="min-w-0">
            <div className="relative aspect-video bg-black md:rounded-2xl overflow-hidden md:ring-1 md:ring-gold/20 shadow-[0_30px_120px_-30px_#e8c26b40]">
              <div ref={box} className="absolute inset-0" />
              {sl.end && sl.end - now <= 60000 && !slept && (
                <div className="absolute top-3 right-3 flex items-center gap-2 rounded-full bg-black/75 backdrop-blur pl-3 pr-1 py-1 text-sm shadow-lg">
                  <span className="inline-flex items-center gap-1.5"><IMoon className="w-4 h-4" />Tắt sau <b className="tabular-nums text-gold-soft">{mmss(sl.end - now)}</b></span>
                  <button onClick={() => extendSleep(15)} className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 font-semibold">+15 phút</button>
                </div>
              )}
              {cd != null && onNext && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center bg-black/80 backdrop-blur-sm">
                  <p className="eyebrow text-zinc-400">Tiếp theo sau <b className="text-gold-soft text-base tabular-nums">{cd}</b> giây</p>
                  {nextName && <p className="font-display text-xl md:text-2xl font-bold max-w-xl line-clamp-2">{nextName}</p>}
                  <div className="flex gap-2">
                    <button autoFocus onClick={() => { setCd(null); onNext() }} className="gold-bg inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold"><IPlay className="w-4 h-4" />Xem ngay</button>
                    <button onClick={() => setCd(null)} className={btn}>Huỷ</button>
                  </div>
                </div>
              )}
              {err && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-zinc-950">
                  <p className="text-4xl">🎞️</p>
                  <p>Video này không cho phát trong app.</p>
                  <a href={yt} target="_blank" rel="noreferrer" className="gold-bg inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold">Mở trên YouTube</a>
                </div>
              )}
            </div>

            <div className="px-4 md:px-0 pt-5 space-y-4">
              <div>
                {(parts && pi >= 0 || v.eps) && <p className="eyebrow text-gold/80 mb-1.5">{parts && pi >= 0 ? `${g ? partLabel(g, v) : `Phần ${pi + 1}`} · ${pi + 1}/${parts.length}` : v.eps}</p>}
                <h2 className="font-display text-2xl md:text-3xl font-black leading-tight tracking-tight">{filmTitle(g?.name ?? v.name).title}</h2>
                {filmTitle(g?.name ?? v.name).tag && <p className="mt-1 text-sm text-zinc-300/90">{filmTitle(g?.name ?? v.name).tag}</p>}
                <p className="mt-1.5 text-sm text-zinc-400">{chName} · {ago(v.pub)}<span className="tv:hidden"> · <a href={`./phim/${filmSlug(v)}.html`} className="inline-block py-1 text-gold-soft/90 hover:text-gold-soft">Trang phim ›</a></span></p>
              </div>
              {parts && (
                <div className="lg:hidden flex gap-1.5 overflow-x-auto no-scrollbar py-1" aria-label="Chọn phần">
                  {parts.map((x, i) => (
                    <button key={x.id} onClick={() => onPick(x)} title={`Phần ${i + 1}`}
                      className={`shrink-0 min-w-10 h-10 px-2 rounded-lg text-sm font-semibold tabular-nums transition ${x.id === v.id ? 'gold-bg' : st.watched[x.id] ? 'bg-emerald-900/50 text-emerald-300 ring-1 ring-emerald-500/30' : 'bg-white/[.07] ring-1 ring-white/10 hover:bg-white/15'}`}>
                      {st.watched[x.id] && x.id !== v.id ? <ICheck className="w-4 h-4 mx-auto" /> : i + 1}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap">
                <button className={btn + ' md:hidden'} onClick={onClose}><IBack className="w-4 h-4" />Quay lại</button>
                {onNext && <button className="gold-bg inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap hover:brightness-110" onClick={onNext}><INext className="w-4 h-4" />{parts && pi >= 0 && pi < parts.length - 1 ? 'Phần tiếp' : 'Video tiếp'}</button>}
                <a href={yt} target="_blank" rel="noreferrer" className={btn}><ICast className="w-4 h-4" />YouTube / Cast lên TV</a>
                <button className={btn + (st.saved[v.id] ? ' text-gold-soft' : '')} onClick={() => toggle('saved', v.id)} aria-pressed={!!st.saved[v.id]}>
                  <IBookmark className={`w-4 h-4 ${st.saved[v.id] ? '[&_path]:fill-current' : ''}`} />{st.saved[v.id] ? 'Đã lưu' : 'Xem sau'}
                </button>
                <button className={btn + (st.watched[v.id] ? ' text-emerald-300' : '')} onClick={() => toggle('watched', v.id)} aria-pressed={!!st.watched[v.id]}>
                  <ICheckCircle className="w-4 h-4" />{st.watched[v.id] ? 'Đã xem' : 'Đánh dấu đã xem'}
                </button>
                <button className={btn + (sl.end || sl.ep ? ' ring-1 ring-gold/70 text-gold-soft' : '')} onClick={() => setMenu(m => !m)} aria-expanded={menu}>
                  <IMoon className="w-4 h-4" />{sl.end ? `Tắt sau ${mmss(sl.end - now)}` : sl.ep ? 'Tắt khi hết video' : 'Hẹn giờ tắt'}
                </button>
              </div>
              {menu && (
                <div className="panel rounded-2xl p-4 space-y-3">
                  <p className="text-sm text-zinc-300">Hẹn giờ tắt — hết giờ phim tự nhỏ tiếng, dừng lại và tối màn hình</p>
                  <div className="flex flex-wrap gap-2">
                    {([['ep', '🎬 Hết video này'], [15, '15 phút'], [30, '30 phút'], [45, '45 phút'], [60, '1 giờ'], [90, '1 giờ 30']] as const).map(([k, l]) => (
                      <button key={k} onClick={() => { setSleep(k); setMenu(false) }} className={k === 'ep' && sl.ep ? 'gold-bg px-4 py-2.5 rounded-xl text-sm font-semibold' : btn}>{l}</button>
                    ))}
                    {(sl.end || sl.ep) && <button onClick={() => { setSleep(null); setMenu(false) }} className={btn + ' text-rose-300'}>Tắt hẹn giờ</button>}
                  </div>
                </div>
              )}
              <p className="text-xs text-zinc-500 leading-relaxed">Mẹo: bấm "YouTube / Cast lên TV" trên điện thoại, rồi bấm biểu tượng Cast trong app YouTube để chiếu lên TV Xiaomi.</p>
              <ShopPicks v={v} />
            </div>
          </div>

          <aside className="px-4 md:px-0 mt-8 lg:mt-0 space-y-7 min-w-0">
            {parts && g && (
              <section className="panel rounded-2xl overflow-hidden">
                <div className="px-4 pt-4 pb-3 border-b border-white/5">
                  <h3 className="font-bold">Danh sách phần</h3>
                  <p className="text-xs text-zinc-500 mt-0.5">{parts.length} phần · đã xem {done}/{parts.length}</p>
                  <div className="mt-2.5 h-1 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-gold" style={{ width: `${done / parts.length * 100}%` }} /></div>
                </div>
                <div className="max-h-[52vh] overflow-y-auto p-2 space-y-1">
                  {parts.map(x => <PartRow key={x.id} g={g} v={x} st={st} chName={chMap} on={x.id === v.id} onPlay={onPick} />)}
                </div>
              </section>
            )}
            {related.length > 0 && (
              <section>
                <h3 className="mb-3 font-bold flex items-center gap-2.5"><span className="w-1 h-4 rounded-full gold-bg" />Có thể Hêu thích</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                  {related.map(rg => { const x = pick(rg, st); return x && <RelatedRow key={rg.key} g={rg} v={x} ch={chMap} onPick={onPick} /> })}
                </div>
              </section>
            )}
          </aside>
        </div>
      </div>

      {slept && (
        <div className="fixed inset-0 z-[60] bg-black flex flex-col items-center justify-center gap-5 p-6 text-center">
          <IMoon className="w-14 h-14 text-gold/60" />
          <p className="font-display text-3xl font-bold text-zinc-300">Ngủ ngon nha Hêu</p>
          <p className="text-sm text-zinc-500">Rạp đã dừng phim lúc {slept} · đã lưu chỗ đang xem</p>
          <div className="flex gap-2 opacity-80">
            <button autoFocus onClick={wake} className={btn}><IPlay className="w-4 h-4" />Xem tiếp</button>
            <button onClick={() => { setSlept(null); onClose() }} className={btn}>Đóng phim</button>
          </div>
        </div>
      )}
    </div>
  )
}

// Một phim gợi ý ở cột bên; video đã bị xoá trên YouTube (ảnh xám 120px) thì ẩn đi
function RelatedRow({ g, v, ch, onPick }: { g: Group; v: Video; ch: Record<string, string>; onPick: (v: Video) => void }) {
  return (
    <button onClick={() => onPick(v)} className="group min-w-0 flex gap-3 p-1.5 rounded-xl text-left hover:bg-white/5 transition">
      <div className="skel relative w-36 shrink-0 aspect-video rounded-lg overflow-hidden ring-1 ring-white/10 group-hover:ring-gold/50 transition">
        <img src={thumb(v.id)} alt="" loading="lazy" onLoad={checkThumb(v.id)} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
        {g.main.length > 1 && <span className="absolute bottom-1 right-1 text-[10px] font-semibold rounded bg-black/70 px-1">{g.main.length} phần</span>}
      </div>
      <div className="min-w-0 py-0.5">
        <p className="text-sm font-semibold leading-snug line-clamp-2 group-hover:text-gold-soft transition-colors">{filmTitle(g.name).title}</p>
        <p className="mt-1 text-xs text-zinc-500 truncate">{ch[v.ch]} · {ago(g.latest)}</p>
      </div>
    </button>
  )
}
