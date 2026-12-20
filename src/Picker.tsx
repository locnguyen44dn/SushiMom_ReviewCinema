import { useEffect, useMemo, useState } from 'react'
import { norm } from './filters'

export type Item = { id: string; label: string; icon: string; count: number; sub?: string }

// Hộp chọn dùng chung (kênh, thể loại): bottom sheet trên điện thoại, hộp giữa màn hình trên máy tính/TV
export default function Picker({ title, all, items, value, onChange, onClose, sortByCount }: {
  title: string; all: Item; items: Item[]; value: string; onChange: (id: string) => void; onClose: () => void; sortByCount?: boolean
}) {
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const nq = norm(q.trim())
    const xs = items.filter(c => !nq || norm(c.label).includes(nq))
    return sortByCount ? xs.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'vi')) : xs
  }, [items, q, sortByCount])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])

  const pick = (id: string) => { onChange(id); onClose() }
  const row = (on: boolean) => `w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-left transition ${on ? 'bg-velvet ring-1 ring-gold/50' : 'hover:bg-white/5'}`
  const line = (it: Item) => (
    <button key={it.id} className={row(value === it.id) + (it.count ? '' : ' opacity-45')} onClick={() => pick(it.id)}>
      <span className="text-xl w-7 text-center">{it.icon}</span>
      <span className="flex-1 min-w-0">
        <span className="block truncate font-medium">{it.label}</span>
        {it.sub && <span className="text-[11px] text-violet-300">{it.sub}</span>}
      </span>
      <span className="text-xs text-zinc-400">{it.count}</span>
      {value === it.id && <span className="text-gold">✓</span>}
    </button>
  )

  return (
    <div data-modal className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full sm:max-w-md max-h-[80vh] flex flex-col bg-[#0c1a12] border border-gold/20 rounded-t-3xl sm:rounded-2xl shadow-2xl"
        onClick={e => e.stopPropagation()}>
        <div className="p-4 pb-3 space-y-3 border-b border-white/5">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-white/15 sm:hidden" />
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{title}</h2>
            <button onClick={onClose} className="px-3 py-1.5 rounded-lg text-sm text-zinc-300 hover:bg-white/10">Đóng</button>
          </div>
          {items.length > 10 && (
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm…"
              className="w-full bg-white/10 rounded-xl px-3 py-2 text-sm outline-none focus:bg-white/15" />
          )}
        </div>
        <div className="overflow-y-auto p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {!q && line(all)}
          {list.map(line)}
          {list.length === 0 && <p className="text-center text-sm text-zinc-500 py-6">Không có mục nào khớp.</p>}
        </div>
      </div>
    </div>
  )
}
