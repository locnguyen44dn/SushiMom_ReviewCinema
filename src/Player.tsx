import { useEffect, useRef, useState } from 'react'
import { markWatched, setProg, toggle, useStore } from './store'
import type { Video } from './App'
import { extendSleep, getSleep, mmss, setSleep, useSleep } from './sleep'

declare global { interface Window { YT: any; onYouTubeIframeAPIReady: () => void } }

let api: Promise<any> | null = null
const loadApi = () => api ??= new Promise(res => {
  if (window.YT?.Player) return res(window.YT)
  window.onYouTubeIframeAPIReady = () => res(window.YT)
  const s = document.createElement('script')
  s.src = 'https://www.youtube.com/iframe_api'
  document.head.appendChild(s)
})

export default function Player({ v, chName, onClose, onNext, nextName, parts, onPick }: {
  v: Video; chName: string; onClose: () => void; onNext?: () => void; nextName?: string; parts?: Video[]; onPick?: (v: Video) => void
}) {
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
  const btn = 'px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-medium whitespace-nowrap'

  return (
    <div data-modal className="fixed inset-0 z-50 bg-black/95 flex flex-col overflow-y-auto">
      <div className="w-full max-w-5xl mx-auto md:mt-6">
        <div className="relative aspect-video bg-black md:rounded-2xl overflow-hidden">
          <div ref={box} className="absolute inset-0" />
          {sl.end && sl.end - now <= 60000 && !slept && (
            <div className="absolute top-3 right-3 flex items-center gap-2 rounded-full bg-black/75 backdrop-blur pl-3 pr-1 py-1 text-sm shadow-lg">
              <span>🌙 Tắt sau <b className="tabular-nums text-gold-soft">{mmss(sl.end - now)}</b></span>
              <button onClick={() => extendSleep(15)} className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 font-semibold">+15 phút</button>
            </div>
          )}
          {cd != null && onNext && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center bg-black/80 backdrop-blur-sm">
              <p className="text-sm text-zinc-300">Tiếp theo sau <b className="text-gold-soft text-lg tabular-nums">{cd}</b> giây</p>
              {nextName && <p className="text-lg font-semibold max-w-xl line-clamp-2">{nextName}</p>}
              <div className="flex gap-2">
                <button autoFocus onClick={() => { setCd(null); onNext() }} className={btn + ' gold-bg'}>▶ Xem ngay</button>
                <button onClick={() => setCd(null)} className={btn}>Huỷ</button>
              </div>
            </div>
          )}
          {err && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-zinc-900">
              <p>Video này không cho phát trong app.</p>
              <a href={yt} target="_blank" rel="noreferrer" className={btn + ' gold-bg'}>Mở trên YouTube</a>
            </div>
          )}
        </div>
        <div className="p-4 space-y-3">
          <h2 className="text-lg font-semibold leading-snug">{v.name}</h2>
          <p className="text-sm text-zinc-400">{chName}{v.eps && ` · ${v.eps}`}{parts && parts.includes(v) && ` · Phần ${parts.indexOf(v) + 1}/${parts.length}`}</p>
          {parts && onPick && (
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-1" aria-label="Chọn phần">
              {parts.map((x, i) => (
                <button key={x.id} onClick={() => onPick(x)} title={`Phần ${i + 1}`}
                  className={`shrink-0 min-w-10 h-10 px-2 rounded-lg text-sm font-semibold tabular-nums ${x.id === v.id ? 'gold-bg' : st.watched[x.id] ? 'bg-emerald-900/60 text-emerald-300' : 'bg-white/10 hover:bg-white/20'}`}>
                  {st.watched[x.id] && x.id !== v.id ? '✓' : i + 1}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button className={btn} onClick={onClose}>← Quay lại</button>
            <a href={yt} target="_blank" rel="noreferrer" className={btn + ' gold-bg hover:brightness-110'}>📺 Mở YouTube / Cast lên TV</a>
            <button className={btn} onClick={() => toggle('saved', v.id)}>{st.saved[v.id] ? '★ Đã lưu' : '☆ Xem sau'}</button>
            <button className={btn} onClick={() => toggle('watched', v.id)}>{st.watched[v.id] ? '✓ Đã xem' : '○ Đánh dấu đã xem'}</button>
            <button className={btn + (sl.end || sl.ep ? ' ring-1 ring-gold/70 text-gold-soft' : '')} onClick={() => setMenu(m => !m)} aria-expanded={menu}>
              ⏰ {sl.end ? `Tắt sau ${mmss(sl.end - now)}` : sl.ep ? 'Tắt khi hết video' : 'Hẹn giờ tắt'}
            </button>
            {onNext && <button className={btn} onClick={onNext}>{parts && parts.indexOf(v) >= 0 && parts.indexOf(v) < parts.length - 1 ? 'Phần tiếp ⏭' : 'Video tiếp ⏭'}</button>}
          </div>
          {menu && (
            <div className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2">
              <p className="text-sm text-zinc-300">⏰ Hẹn giờ tắt — hết giờ phim tự nhỏ tiếng, dừng lại và tối màn hình</p>
              <div className="flex flex-wrap gap-2">
                {([['ep', '🎬 Hết video này'], [15, '15 phút'], [30, '30 phút'], [45, '45 phút'], [60, '1 giờ'], [90, '1 giờ 30']] as const).map(([k, l]) => (
                  <button key={k} onClick={() => { setSleep(k); setMenu(false) }} className={btn + (k === 'ep' && sl.ep ? ' gold-bg' : '')}>{l}</button>
                ))}
                {(sl.end || sl.ep) && <button onClick={() => { setSleep(null); setMenu(false) }} className={btn + ' text-rose-300'}>✕ Tắt hẹn giờ</button>}
              </div>
            </div>
          )}
          <p className="text-xs text-zinc-500">Mẹo: bấm "Mở YouTube / Cast" trên điện thoại, rồi bấm biểu tượng Cast trong app YouTube để chiếu lên TV Xiaomi.</p>
        </div>
      </div>
      {slept && (
        <div className="fixed inset-0 z-[60] bg-black flex flex-col items-center justify-center gap-5 p-6 text-center">
          <div className="text-6xl opacity-70">🌙</div>
          <p className="text-2xl font-semibold text-zinc-300">Ngủ ngon nha Hêu</p>
          <p className="text-sm text-zinc-500">Rạp đã dừng phim lúc {slept} · đã lưu chỗ đang xem</p>
          <div className="flex gap-2 opacity-80">
            <button autoFocus onClick={wake} className={btn}>▶ Xem tiếp</button>
            <button onClick={() => { setSlept(null); onClose() }} className={btn}>✕ Đóng phim</button>
          </div>
        </div>
      )}
    </div>
  )
}
