import { useEffect, useRef, useState } from 'react'
import { markWatched, setProg, toggle, useStore } from './store'
import type { Video } from './App'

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

  useEffect(() => {
    let dead = false, iv: ReturnType<typeof setInterval> | undefined
    setErr(false)
    setCd(null)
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
          onStateChange: (e: any) => { if (e.data === 0) { markWatched(v.id); if (nextRef.current) setCd(8) } },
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

  const t = Math.floor(player.current?.getCurrentTime?.() ?? start)
  const yt = `https://www.youtube.com/watch?v=${v.id}${t > 5 ? `&t=${t}s` : ''}`
  const btn = 'px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-medium whitespace-nowrap'

  return (
    <div data-modal className="fixed inset-0 z-50 bg-black/95 flex flex-col overflow-y-auto">
      <div className="w-full max-w-5xl mx-auto md:mt-6">
        <div className="relative aspect-video bg-black md:rounded-2xl overflow-hidden">
          <div ref={box} className="absolute inset-0" />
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
            {onNext && <button className={btn} onClick={onNext}>{parts && parts.indexOf(v) >= 0 && parts.indexOf(v) < parts.length - 1 ? 'Phần tiếp ⏭' : 'Video tiếp ⏭'}</button>}
          </div>
          <p className="text-xs text-zinc-500">Mẹo: bấm "Mở YouTube / Cast" trên điện thoại, rồi bấm biểu tượng Cast trong app YouTube để chiếu lên TV Xiaomi.</p>
        </div>
      </div>
    </div>
  )
}
