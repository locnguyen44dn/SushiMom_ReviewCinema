import { useMemo, useState } from 'react'
import type { Video } from './App'
import { genresOf, norm } from './filters'
import { DONATE, SHOP, type ShopItem } from './shop-config'
import { IX } from './icons'

const demo = new URLSearchParams(location.search).has('shopdemo')
const search = (q: string) => `https://shopee.vn/search?keyword=${encodeURIComponent(q)}`
// Chỉ để xem bố cục khi chưa điền cấu hình (?shopdemo): link tìm kiếm thường, không phải link tiếp thị
const DEMO: ShopItem[] = [
  { name: 'Bỏng ngô caramel', url: search('bỏng ngô caramel'), emoji: '🍿', price: '45.000đ' },
  { name: 'Mì cay Hàn Quốc', url: search('mì cay hàn quốc'), emoji: '🍜', for: ['han'] },
  { name: 'Snack rong biển', url: search('snack rong biển'), emoji: '🍙', for: ['han', 'nhat'] },
  { name: 'Trà sữa đóng chai', url: search('trà sữa'), emoji: '🧋', for: ['trung'] },
  { name: 'Đèn ngủ cảm ứng', url: search('đèn ngủ cảm ứng'), emoji: '💡', for: ['kinhdi'] },
  { name: 'Chăn lông mềm', url: search('chăn lông'), emoji: '🛋️' },
]
const items = SHOP.items.length ? SHOP.items : demo ? DEMO : []
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)

// Chọn món hợp với phim: khớp từ khoá > khớp nước / thể loại > món chung; xoay vòng theo video cho đỡ nhàm
function picks(v: Video) {
  const t = norm(v.title + ' ' + v.name), tags = new Set([v.country, ...genresOf(t), ...(v.kind === 'hoathinh' ? ['hoathinh'] : [])])
  const h = hash(v.id)
  return items.map((x, i) => {
    const kw = x.keywords?.some(k => t.includes(norm(k))) ? 10 : 0
    const tag = x.for?.length ? (x.for.some(f => tags.has(f)) ? 3 : -1) : 1
    return { x, sc: kw + tag + ((h + i * 7) % items.length) / items.length / 10 }
  }).filter(r => r.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, SHOP.max).map(r => r.x)
}

export function ShopPicks({ v }: { v: Video }) {
  const list = useMemo(() => picks(v), [v.id])
  if (!list.length) return null
  return (
    <section className="tv:hidden panel rounded-2xl p-4" aria-label="Gợi ý mua sắm">
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <h3 className="font-bold flex items-center gap-2.5"><span className="w-1 h-4 rounded-full gold-bg" />{SHOP.title}</h3>
        <span className="text-[10px] text-zinc-500 shrink-0">Link tiếp thị liên kết Shopee</span>
      </div>
      <div className="grid sm:grid-cols-2 gap-2">
        {list.map(x => (
          <a key={x.url + x.name} href={x.url} target="_blank" rel="sponsored noopener noreferrer"
            className="group flex items-center gap-3 p-2 rounded-xl bg-white/[.04] ring-1 ring-white/10 hover:ring-gold/50 hover:bg-white/[.07] transition">
            <div className="w-16 h-16 shrink-0 rounded-lg bg-white/[.05] grid place-items-center overflow-hidden">
              {x.img ? <img src={x.img} alt="" loading="lazy" referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                : <span className="text-3xl group-hover:scale-110 transition duration-300">{x.emoji ?? '🛍️'}</span>}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium leading-snug line-clamp-2 group-hover:text-gold-soft transition-colors">{x.name}</p>
              <p className="mt-1 text-xs text-zinc-400">{x.price ?? 'Xem trên Shopee'}</p>
            </div>
            <span className="shrink-0 pr-1 text-xs font-semibold text-[#ff7a59]">Mua ›</span>
          </a>
        ))}
      </div>
      {demo && !SHOP.items.length && <p className="mt-3 text-xs text-amber-400/80">Đang xem thử: điền link của bạn vào src/shop-config.ts</p>}
    </section>
  )
}

const hasDonate = !!(DONATE.qrImage || (DONATE.bank && DONATE.account))

export function DonateButton({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false)
  if (!hasDonate && !demo) return null
  return <>
    <button onClick={() => setOpen(true)} className={`glass inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium text-zinc-200 hover:text-gold-soft ${className}`}>🧋 {DONATE.label}</button>
    {open && <DonateDialog onClose={() => setOpen(false)} />}
  </>
}

function DonateDialog({ onClose }: { onClose: () => void }) {
  const [amt, setAmt] = useState(0)
  const [copied, setCopied] = useState(false)
  const qr = DONATE.qrImage || (hasDonate
    ? `https://img.vietqr.io/image/${DONATE.bank}-${DONATE.account}-compact2.png?` + new URLSearchParams({ ...(amt ? { amount: String(amt) } : {}), addInfo: DONATE.note, accountName: DONATE.holder })
    : '')
  const copy = () => navigator.clipboard?.writeText(DONATE.account).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) })
  const chip = (on: boolean) => `px-3.5 py-2 rounded-xl text-sm font-medium transition ${on ? 'gold-bg font-semibold' : 'bg-white/[.07] ring-1 ring-white/10 hover:bg-white/15'}`
  return (
    <div data-modal className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="panel relative w-full max-w-sm rounded-2xl p-6 space-y-4 text-center" onClick={e => e.stopPropagation()}>
        <button onClick={onClose} className="absolute top-3 right-3 p-2 rounded-full text-zinc-400 hover:text-white hover:bg-white/10" aria-label="Đóng"><IX className="w-4 h-4" /></button>
        <div>
          <p className="eyebrow text-gold/80">Ủng hộ Rạp 0512</p>
          <h2 className="mt-1 text-lg font-bold">{DONATE.label} 🧋</h2>
          <p className="mt-1 text-sm text-zinc-400">Quét mã bằng app ngân hàng bất kỳ. Cảm ơn bạn đã giúp rạp chạy tiếp!</p>
        </div>
        <div className="mx-auto w-60 aspect-square rounded-2xl bg-white p-2 grid place-items-center">
          {qr ? <img src={qr} alt="Mã QR chuyển khoản" className="w-full h-full object-contain" />
            : <p className="text-sm text-zinc-500 px-4">Chưa có tài khoản. Điền DONATE trong src/shop-config.ts</p>}
        </div>
        {!DONATE.qrImage && hasDonate && DONATE.amounts.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2">
            <button className={chip(amt === 0)} onClick={() => setAmt(0)}>Tuỳ bạn</button>
            {DONATE.amounts.map(a => <button key={a} className={chip(amt === a)} onClick={() => setAmt(a)}>{a / 1000}k</button>)}
          </div>
        )}
        {DONATE.account && (
          <div className="rounded-xl bg-white/[.05] ring-1 ring-white/10 p-3 text-sm space-y-0.5">
            {DONATE.bankName && <p className="text-zinc-400">{DONATE.bankName}</p>}
            <p className="font-bold tabular-nums tracking-wide">{DONATE.account}
              <button onClick={copy} className="ml-2 text-xs font-medium text-gold-soft hover:underline">{copied ? 'Đã chép ✓' : 'Chép'}</button></p>
            {DONATE.holder && <p className="text-zinc-300">{DONATE.holder}</p>}
          </div>
        )}
      </div>
    </div>
  )
}
