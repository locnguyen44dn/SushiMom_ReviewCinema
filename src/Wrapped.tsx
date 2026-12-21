// Rạp 0512 Wrapped: tổng kết năm dạng "story" (chạm trái/phải, ◀ ▶ trên remote, tự chuyển sau 7 giây)
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Video } from './App'
import type { St } from './store'
import type { Group } from './groups'
import { GENRES } from './filters'
import { confetti } from './confetti'
import { WRAPPED } from './wrapped-config'

type Row = Video & { g: string[] }
const q = new URLSearchParams(location.search)

const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', hourCycle: 'h23' })
function vn(ms: number) {
  const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map(x => [x.type, x.value]))
  return { y: +p.year, day: `${p.year}-${p.month}-${p.day}`, h: +p.hour % 24 }
}
const dayLabel = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  const wd = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('vi-VN', { weekday: 'long', timeZone: 'UTC' })
  return `${wd[0].toUpperCase() + wd.slice(1)}, ${d}/${m}`
}

// Banner chỉ hiện trong khoảng ngày cấu hình (hoặc khi xem thử bằng ?wrapped)
export const wrappedOpen = () => {
  const today = vn(Date.now()).day
  return q.has('wrapped') || (today >= WRAPPED.from && today <= WRAPPED.to)
}
export const wrappedAuto = () => q.has('wrapped')

const TITLE: Record<string, [string, string]> = {
  tinhcam: ['Nữ hoàng ngôn tình', 'Chuyện tình nào cũng làm tim Hêu rung rinh'],
  tongtai: ['Phu nhân tổng tài', 'Hào môn, tập đoàn, CEO lạnh lùng — Hêu cân hết'],
  cotrang: ['Hoàng hậu cổ trang', 'Cung đấu, tiên hiệp, vương gia… Hêu thuộc làu'],
  xuyen: ['Nữ chính xuyên không', 'Trọng sinh mấy kiếp cũng không làm khó được Hêu'],
  giadinh: ['Chuyên gia gia đấu', 'Mẹ chồng nàng dâu, tiểu tam chính thất — Hêu xem là biết'],
  hanhdong: ['Thám tử Hêu', 'Phá án, truy lùng, báo thù — đoán hung thủ trước cả phim'],
  kinhdi: ['Nữ hiệp gan dạ', 'Phim ma đêm khuya mà Hêu vẫn bình tĩnh (chắc vậy 👀)'],
  hocduong: ['Hoa khôi học đường', 'Thanh xuân vườn trường chưa bao giờ hết hot'],
  sinhton: ['Cao thủ đấu trí', 'Trò chơi sinh tử nào Hêu cũng đoán được nước đi'],
  sieunang: ['Nữ siêu anh hùng', 'Siêu năng lực, đa vũ trụ — Hêu mê thế giới viễn tưởng'],
  nucuong: ['Nữ cường vả mặt', 'Không ai bắt nạt được nữ chính — cũng như Hêu'],
  tamly: ['Nhà tâm lý học', 'Hêu thích những câu chuyện chạm tới lòng người'],
  hoathinh: ['Fan cứng anime', 'Thế giới hoạt hình Nhật có thêm một khán giả ruột'],
}
const SLOT: [number, number, string, string, string][] = [
  [5, 10, '🌅', 'Chim sớm', 'Hêu hay vào rạp từ sáng sớm — ngày mới bắt đầu bằng phim'],
  [10, 13, '🍱', 'Hội nghỉ trưa', 'Giờ nghỉ trưa là giờ vàng của Hêu ở rạp'],
  [13, 17, '🧋', 'Hội trà chiều', 'Chiều chiều một tập review, thêm ly trà sữa là chuẩn'],
  [17, 22, '🌙', 'Khách suất tối', 'Tối đến là Rạp 0512 sáng đèn đón chị Hêu'],
  [22, 29, '🦉', 'Cú đêm', 'Rạp đông khách nhất lúc khuya… nhớ ngủ sớm nha Hêu'],
]
const FLAGS: [string, string, string][] = [['han', '🇰🇷', 'Phim Hàn'], ['trung', '🇨🇳', 'Phim Trung'], ['nhat', '🇯🇵', 'Phim Nhật'], ['khac', '🌏', 'Nước khác']]

const top = <T,>(m: Map<T, number>) => [...m].sort((a, b) => b[1] - a[1])
const inc = <T,>(m: Map<T, number>, k: T, n = 1) => m.set(k, (m.get(k) ?? 0) + n)

type Groups = { groups: Map<string, Group>; keyOf: Record<string, string> }
function useStats(rows: Row[], st: St, G: Groups, chName: Record<string, string>) {
  return useMemo(() => {
    const byId = new Map(rows.map(r => [r.id, r]))
    // Mỗi video đã xem (hoặc xem dở trên 1 phút) là 1 "lượt vào rạp"
    const ev: { id: string; at: number; v?: Row; min: number }[] = []
    for (const id of new Set([...Object.keys(st.watched), ...Object.keys(st.prog)])) {
      const w = st.watched[id], p = st.prog[id]
      if (!w && !(p && p.t >= 60)) continue
      const at = w || p.at
      if (vn(at).y !== WRAPPED.year) continue
      ev.push({ id, at, v: byId.get(id), min: w ? (p?.d > 60 ? p.d / 60 : 15) : p.t / 60 })
    }
    ev.sort((a, b) => a.at - b.at)
    const series = new Map<string, number>(), genre = new Map<string, number>(), country = new Map<string, number>()
    const ch = new Map<string, number>(), days = new Map<string, number>(), hours = Array(24).fill(0) as number[]
    for (const e of ev) {
      const t = vn(e.at)
      inc(days, t.day); hours[t.h]++
      if (!e.v) continue
      inc(series, G.keyOf[e.id] ?? e.id)
      for (const g of e.v.g) inc(genre, g)
      inc(country, e.v.country); inc(ch, e.v.ch)
    }
    const minutes = Math.round(ev.reduce((s, e) => s + e.min, 0))
    const [sKey, sN] = top(series)[0] ?? []
    const sGroup = sKey ? G.groups.get(sKey) : undefined
    const sVid = sGroup?.all.find(v => st.watched[v.id] || st.prog[v.id]) ?? sGroup?.all[0]
    const slotCount = SLOT.map(([a, b]) => hours.reduce((s, n, h) => s + ((h >= a && h < b) || (h + 24 >= a && h + 24 < b) ? n : 0), 0))
    const slot = SLOT[slotCount.indexOf(Math.max(...slotCount))]
    const [cId, cN] = top(ch)[0] ?? []
    const [bDay, bN] = top(days)[0] ?? []
    return {
      count: ev.length, minutes, first: ev[0], dayCount: days.size,
      seriesCount: series.size, sGroup, sN: sN ?? 0, sVid,
      genres: top(genre).slice(0, 3), genreTotal: ev.filter(e => e.v?.g.length).length,
      country: top(country), countryTotal: [...country.values()].reduce((a, b) => a + b, 0),
      ch: cId ? { name: chName[cId] ?? 'Kênh YouTube', n: cN! } : null,
      hours, slot, best: bDay ? { day: bDay, n: bN! } : null,
    }
  }, [rows, st, G, chName])
}

// Số chạy từ 0 lên khi slide hiện ra
function Num({ n, dur = 1100 }: { n: number; dur?: number }) {
  const [v, setV] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches ? n : 0)
  useEffect(() => {
    if (v === n) return
    const t0 = Date.now()
    const iv = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / dur)
      setV(Math.round(n * (1 - (1 - k) ** 3)))
      if (k >= 1) clearInterval(iv)
    }, 40)
    return () => clearInterval(iv)
  }, [n]) // eslint-disable-line react-hooks/exhaustive-deps
  return <span className="tabular-nums">{v.toLocaleString('vi-VN')}</span>
}

const Kicker = ({ children }: { children: ReactNode }) => <p className="wup text-sm md:text-base uppercase tracking-[.2em] text-gold-soft/80 font-semibold">{children}</p>
const Big = ({ children, d = 1 }: { children: ReactNode; d?: number }) => <div className={`wup wd${d} text-6xl md:text-7xl font-extrabold gold-text leading-none py-1`}>{children}</div>
const Line = ({ children, d = 2, className = '' }: { children: ReactNode; d?: number; className?: string }) => <p className={`wup wd${d} text-lg md:text-xl text-emerald-50/90 leading-relaxed ${className}`}>{children}</p>
const Bar = ({ icon, label, pct, d }: { icon: string; label: string; pct: number; d: number }) => (
  <div className={`wup wd${d} w-full`}>
    <div className="flex justify-between text-base mb-1.5"><span>{icon} {label}</span><b className="text-gold-soft tabular-nums">{Math.round(pct)}%</b></div>
    <div className="h-3 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full gold-bg wgrow" style={{ width: `${Math.max(4, pct)}%` }} /></div>
  </div>
)

const BG = [
  'radial-gradient(ellipse at 50% 0%, #1f8a5788, transparent 60%), linear-gradient(180deg, #06231a, #0b3624 50%, #0f5134)',
  'radial-gradient(ellipse at 100% 0%, #a7792b66, transparent 55%), linear-gradient(160deg, #0b3624, #0f5134 60%, #1f8a57)',
  'radial-gradient(ellipse at 0% 100%, #f0789a44, transparent 55%), linear-gradient(200deg, #06231a, #0f5134 55%, #3b2d0f)',
  'radial-gradient(ellipse at 80% 90%, #e8c26b44, transparent 55%), linear-gradient(170deg, #0f5134, #0b3624 50%, #06231a)',
]

export default function Wrapped({ rows, st, groups, chName, onClose }: {
  rows: Row[]; st: St; groups: Groups; chName: Record<string, string>; onClose: () => void
}) {
  const s = useStats(rows, st, groups, chName)
  const Y = WRAPPED.year
  const hrs = Math.floor(s.minutes / 60), mins = s.minutes % 60

  const slides: ReactNode[] = [
    <>
      <img src="./icon-512.png" alt="" className="wup w-40 h-40 md:w-48 md:h-48 rounded-[2rem] shadow-2xl shadow-black/50 wfloat" />
      <Kicker>Rạp 0512 Wrapped</Kicker>
      <Big>{Y}</Big>
      <Line>Một năm ở rạp của chị Hêu 🍿</Line>
      <p className="wup wd3 text-sm text-emerald-100/50 pt-6">Chạm để xem tiếp ›</p>
    </>,
    <>
      <Kicker>Ngày khai trương</Kicker>
      <Big>{WRAPPED.opened.slice(0, 5)}</Big>
      <Line>Rạp 0512 chính thức mở cửa — và vị khách VIP đầu tiên là <b className="text-gold-soft">Hêu</b>.</Line>
      {s.first?.v
        ? <Line d={3} className="text-base">Bộ phim mở hàng: <b className="text-white">“{s.first.v.name}”</b></Line>
        : <Line d={3} className="text-base">Rạp mới khai trương, những suất chiếu đầu tiên đang chờ Hêu 🎬</Line>}
    </>,
  ]
  if (s.count) slides.push(<>
    <Kicker>Năm nay Hêu đã xem</Kicker>
    <Big><Num n={s.count} /></Big>
    <Line>video review trong <b className="text-gold-soft">{s.dayCount}</b> ngày ghé rạp</Line>
    <div className="wup wd3 mt-4 rounded-2xl bg-black/25 border border-white/10 px-6 py-4">
      <div className="text-4xl font-bold text-white">{hrs > 0 && <><Num n={hrs} /> giờ </>}<Num n={mins} /> phút</div>
      <p className="text-emerald-100/70 mt-1">≈ {Math.max(1, Math.round(s.minutes / 20))} bịch bắp của bé Popcorn 🍿</p>
    </div>
  </>)
  if (s.sGroup) slides.push(<>
    <Kicker>Bộ phim Hêu “cày” nhiều nhất</Kicker>
    {s.sVid && <img src={`https://i.ytimg.com/vi/${s.sVid.id}/hqdefault.jpg`} alt="" className="wup wd1 w-full max-w-sm aspect-video object-cover rounded-2xl shadow-2xl shadow-black/50 border border-gold/30" />}
    <h2 className="wup wd2 text-2xl md:text-3xl font-bold text-white leading-snug line-clamp-3">{s.sGroup.name}</h2>
    <Line d={3}>{s.sN > 1 ? <>Xem liền <b className="text-gold-soft">{s.sN}</b> phần/tập</> : 'Xem một mạch không rời mắt'}{s.seriesCount > 1 && <> · cùng <b className="text-gold-soft">{s.seriesCount - 1}</b> bộ khác</>}</Line>
  </>)
  if (s.genres.length) {
    const [gid] = s.genres[0], [title, sub] = TITLE[gid] ?? ['Mọt phim chính hiệu', 'Thể loại nào Hêu cũng cân']
    slides.push(<>
      <Kicker>Danh hiệu năm {Y}</Kicker>
      <div className="wup wd1 text-6xl">{GENRES.find(g => g.id === gid)?.icon ?? '🎬'}</div>
      <h2 className="wup wd1 text-4xl md:text-5xl font-extrabold gold-text leading-tight">{title}</h2>
      <Line>{sub}</Line>
      <div className="w-full max-w-sm space-y-3 pt-3">
        {s.genres.map(([id, n], i) => { const G = GENRES.find(g => g.id === id); return <Bar key={id} d={3 + i} icon={G?.icon ?? '🎬'} label={G?.label ?? id} pct={n / Math.max(1, s.genreTotal) * 100} /> })}
      </div>
    </>)
  }
  if (s.countryTotal >= 2) {
    const [cid] = s.country[0], fl = FLAGS.find(f => f[0] === cid)!
    slides.push(<>
      <Kicker>Hêu đi du lịch qua màn ảnh</Kicker>
      <div className="wup wd1 text-7xl">{fl[1]}</div>
      <h2 className="wup wd1 text-3xl md:text-4xl font-bold text-white">{fl[2]} là chân ái</h2>
      <div className="w-full max-w-sm space-y-3 pt-3">
        {s.country.map(([c, n], i) => { const f = FLAGS.find(x => x[0] === c)!; return <Bar key={c} d={2 + i} icon={f[1]} label={f[2]} pct={n / s.countryTotal * 100} /> })}
      </div>
    </>)
  }
  if (s.ch) slides.push(<>
    <Kicker>Kênh ruột của Hêu</Kicker>
    <div className="wup wd1 text-6xl">📺</div>
    <h2 className="wup wd1 text-3xl md:text-4xl font-extrabold gold-text leading-tight">{s.ch.name}</h2>
    <Line><b className="text-gold-soft">{s.ch.n}</b> video — kênh này nên gửi thiệp cảm ơn Hêu 💌</Line>
  </>)
  if (s.count >= 3) slides.push(<>
    <Kicker>Giờ vàng ở rạp</Kicker>
    <div className="wup wd1 text-7xl">{s.slot[2]}</div>
    <h2 className="wup wd1 text-4xl md:text-5xl font-extrabold gold-text">{s.slot[3]}</h2>
    <Line>{s.slot[4]}</Line>
    <div className="wup wd3 w-full max-w-sm pt-4">
      <div className="flex items-end gap-[3px] h-24">
        {s.hours.map((n, h) => <div key={h} className={`flex-1 rounded-t ${n ? 'gold-bg' : 'bg-white/10'}`} style={{ height: `${Math.max(4, n / Math.max(...s.hours) * 100)}%` }} />)}
      </div>
      <div className="flex justify-between text-xs text-emerald-100/50 mt-1"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>23h</span></div>
    </div>
  </>)
  if (s.best && s.dayCount >= 2) slides.push(<>
    <Kicker>Ngày “cày” phim nhiều nhất</Kicker>
    <div className="wup wd1 text-6xl">🔥</div>
    <h2 className="wup wd1 text-3xl md:text-4xl font-bold text-white">{dayLabel(s.best.day)}</h2>
    <Big d={2}><Num n={s.best.n} /></Big>
    <Line d={3}>video trong một ngày — bé Popcorn nổ bắp không kịp!</Line>
  </>)
  slides.push(<>
    <Kicker>Thư gửi chị Hêu</Kicker>
    <div className="wup wd1 w-full max-w-md text-left rounded-2xl bg-[#fffaf0] text-[#3b2d0f] p-6 shadow-2xl shadow-black/50 space-y-3 font-medium leading-relaxed border-4 border-gold/60">
      {WRAPPED.letter.map((p, i) => <p key={i}>{p}</p>)}
      <p className="text-right italic text-[#0f5134] font-semibold">{WRAPPED.sign}</p>
    </div>
    <Line d={2} className="text-base">Hẹn Hêu ở <b className="gold-text">Rạp 0512 năm {Y + 1}</b> 🎟️</Line>
  </>)

  const last = slides.length - 1
  const [i, setI] = useState(() => Math.min(last, Math.max(0, +(q.get('wrapped') || 0))))
  const [paused, setPaused] = useState(false)
  const go = (d: number) => setI(x => Math.max(0, Math.min(last, x + d)))

  // Back trên điện thoại / remote đóng Wrapped
  useEffect(() => {
    history.pushState({ w: 1 }, '')
    const onPop = () => onClose()
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => history.back()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); i === last ? setI(0) : go(1) }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1) }
      else if ((e.key === 'Enter' || e.key === ' ') && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); go(1) }
      else if (e.key === 'Escape') close()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })
  useEffect(() => { if (i === last) { const t = setTimeout(() => confetti(220), 500); return () => clearTimeout(t) } }, [i, last])

  // Giữ tay để dừng, chạm nhanh bên trái/phải để lùi/tới
  let down = 0
  const onDown = () => { down = Date.now(); setPaused(true) }
  const onUp = (e: React.PointerEvent) => {
    setPaused(false)
    if (Date.now() - down > 300 || (e.target as HTMLElement).closest('button')) return
    const r = e.currentTarget.getBoundingClientRect()
    go(e.clientX - r.left < r.width / 3 ? -1 : 1)
  }

  return (
    <div className="fixed inset-0 z-[80] bg-black flex items-center justify-center select-none" role="dialog" aria-label={`Rạp 0512 Wrapped ${Y}`}>
      <div className="relative w-full h-full sm:h-[94vh] sm:w-auto sm:aspect-[9/16] sm:rounded-3xl overflow-hidden shadow-2xl"
        style={{ background: BG[i % BG.length] }} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => setPaused(false)}>
        <div className="absolute top-0 inset-x-0 z-10 flex gap-1 p-3 pt-[max(.75rem,env(safe-area-inset-top))]">
          {slides.map((_, k) => (
            <div key={k} className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden">
              {k < i && <div className="h-full w-full bg-gold-soft" />}
              {k === i && <div key={i} className="h-full bg-gold-soft" onAnimationEnd={() => i < last && go(1)}
                style={{ animation: i < last ? 'wfill 7s linear forwards' : 'none', width: i < last ? undefined : '100%', animationPlayState: paused ? 'paused' : 'running' }} />}
            </div>
          ))}
        </div>
        <div className="absolute top-5 inset-x-0 z-10 flex items-center justify-between px-4 pt-[env(safe-area-inset-top)]">
          <span className="text-xs text-white/60 font-semibold tracking-wide">🍿 Rạp 0512 · Wrapped {Y}</span>
          <button onClick={close} aria-label="Đóng" className="w-10 h-10 rounded-full bg-black/30 hover:bg-black/50 text-xl">✕</button>
        </div>
        <div key={i} className="absolute inset-0 flex flex-col items-center justify-center text-center gap-4 px-7 pt-16 pb-24">
          {slides[i]}
        </div>
        {i === last && (
          <div className="absolute bottom-0 inset-x-0 z-10 flex justify-center gap-3 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <button onClick={() => setI(0)} className="px-5 py-3 rounded-xl bg-white/15 hover:bg-white/25 font-semibold">↺ Xem lại</button>
            <button autoFocus onClick={close} className="px-5 py-3 rounded-xl gold-bg font-semibold shadow-lg shadow-black/40">🎬 Vào rạp xem phim</button>
          </div>
        )}
      </div>
    </div>
  )
}

// Banner mời mở quà trên trang chủ
export function WrappedBanner({ onOpen }: { onOpen: () => void }) {
  return (
    <button onClick={onOpen} className="w-full mb-5 rounded-2xl p-4 md:p-5 flex items-center gap-4 text-left border border-gold/50 shadow-xl shadow-black/40 hover:brightness-110 transition"
      style={{ background: 'radial-gradient(ellipse at 90% 0%, #f0789a44, transparent 55%), linear-gradient(120deg, #0b3624, #0f5134 50%, #a7792b)' }}>
      <span className="text-4xl md:text-5xl wfloat">🎁</span>
      <span className="min-w-0 flex-1">
        <b className="block text-lg md:text-xl gold-text">Rạp 0512 Wrapped {WRAPPED.year}</b>
        <span className="block text-sm text-emerald-50/80">Quà cuối năm dành riêng cho chị Hêu — mở xem một năm ở rạp nhé!</span>
      </span>
      <span className="gold-bg shrink-0 px-4 py-2.5 rounded-xl text-sm font-semibold">Mở quà ›</span>
    </button>
  )
}
