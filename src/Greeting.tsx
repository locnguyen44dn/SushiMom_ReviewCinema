import { useEffect, useState } from 'react'
import type { Video } from './App'
import { confetti } from './confetti'
import { greeting, isBirthday } from './chao'

// Lời chào theo giờ (hoặc thiệp sinh nhật ngày 5/12) ở đầu trang chủ
export default function Greeting({ cont, onOpen }: { cont: Video | null; onOpen: (v: Video) => void }) {
  const bday = isBirthday()
  const [g, setG] = useState(greeting)

  useEffect(() => {
    const iv = setInterval(() => setG(greeting()), 5 * 60 * 1000) // để app mở qua giờ khác vẫn đổi câu
    return () => clearInterval(iv)
  }, [])

  useEffect(() => {
    if (!bday || sessionStorage.getItem('pce-bday-fired')) return
    sessionStorage.setItem('pce-bday-fired', '1')
    const t = setTimeout(() => confetti(), 1300) // sau màn hình chào
    return () => clearTimeout(t)
  }, [bday])

  const resume = cont && (
    <button onClick={() => onOpen(cont)} className="gold-bg shrink-0 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap shadow-lg shadow-black/30">▶ Xem tiếp</button>
  )

  if (bday) return (
    <section className="mb-6 rounded-2xl p-5 md:p-6 relative overflow-hidden border border-gold/40 shadow-xl shadow-black/40"
      style={{ background: 'radial-gradient(ellipse at 85% 0%, #f0789a55, transparent 55%), linear-gradient(135deg, #0b3624, #0f5134 45%, #1f8a57 75%, #a7792b)' }}>
      <div className="flex items-start gap-4">
        <img src="./icon-192.png" alt="" className="w-20 h-20 md:w-24 md:h-24 rounded-2xl shadow-lg shadow-black/40 shrink-0" />
        <div className="min-w-0 space-y-2">
          <h2 className="text-2xl md:text-3xl font-bold">🎂 <span className="gold-text">Chúc mừng sinh nhật Trang!</span></h2>
          <p className="text-[15px] text-emerald-50/90 leading-relaxed">
            Hôm nay Rạp 0512 bao trọn cho Hêu. Chúc Hêu tuổi mới luôn xinh, luôn vui, và có thật nhiều phim hay để xem 💛
          </p>
          <p className="text-sm text-gold-soft/90 italic">— Chồng &amp; bé Sushi 💕</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button onClick={() => confetti()} className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/15 hover:bg-white/25">🎉 Bắn pháo giấy</button>
            {resume}
          </div>
        </div>
      </div>
    </section>
  )

  return (
    <section className="mb-5 rounded-2xl px-4 py-3.5 md:px-5 flex items-center gap-3.5 border border-gold/15"
      style={{ background: 'linear-gradient(90deg, #0f513499, #0f513422 70%, transparent)' }}>
      <span className="text-3xl leading-none">{g.emoji}</span>
      <div className="min-w-0 flex-1">
        <h2 className="text-lg md:text-xl font-semibold leading-snug">{g.title}</h2>
        <p className="text-sm text-zinc-400 truncate">{cont ? <>Đang xem dở: <span className="text-zinc-200">{cont.name}</span></> : g.sub}</p>
      </div>
      {resume}
    </section>
  )
}
