import { useEffect, useMemo, useState } from 'react'
import type { Video } from './App'

type Ch = { id: string; name: string; country?: string; type?: string }
const FLAG: Record<string, string> = { han: '🇰🇷', trung: '🇨🇳', khac: '🌏' }
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()

// Danh sách chọn kênh: mở từ nút "Kênh ▾", hiện số video từng kênh theo bộ lọc đang chọn
export default function ChannelPicker({ channels, videos, value, onChange, onClose }: {
  channels: Ch[]; videos: Video[]; value: string; onChange: (id: string) => void; onClose: () => void
}) {
  const [q, setQ] = useState('')
  const count = useMemo(() => {
    const m: Record<string, number> = {}
    for (const v of videos) m[v.ch] = (m[v.ch] ?? 0) + 1
    return m
  }, [videos])
  const list = useMemo(() => {
    const nq = norm(q.trim())
    return channels
      .filter(c => !nq || norm(c.name).includes(nq))
      .sort((a, b) => (count[b.id] ?? 0) - (count[a.id] ?? 0) || a.name.localeCompare(b.name, 'vi'))
  }, [channels, count, q])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])

  const pick = (id: string) => { onChange(id); onClose() }
  const row = (on: boolean) => `w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-left transition ${on ? 'bg-velvet ring-1 ring-gold/50' : 'hover:bg-white/5'}`

  return (
    <div data-modal className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full sm:max-w-md max-h-[80vh] flex flex-col bg-[#0c1a12] border border-gold/20 rounded-t-3xl sm:rounded-2xl shadow-2xl"
        onClick={e => e.stopPropagation()}>
        <div className="p-4 pb-3 space-y-3 border-b border-white/5">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-white/15 sm:hidden" />
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Chọn kênh</h2>
            <button onClick={onClose} className="px-3 py-1.5 rounded-lg text-sm text-zinc-300 hover:bg-white/10">Đóng</button>
          </div>
          {channels.length > 8 && (
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm kênh…"
              className="w-full bg-white/10 rounded-xl px-3 py-2 text-sm outline-none focus:bg-white/15" />
          )}
        </div>
        <div className="overflow-y-auto p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {!q && (
            <button className={row(value === 'all')} onClick={() => pick('all')}>
              <span className="text-xl w-7 text-center">📺</span>
              <span className="flex-1 font-medium">Mọi kênh</span>
              <span className="text-xs text-zinc-400">{videos.length}</span>
              {value === 'all' && <span className="text-gold">✓</span>}
            </button>
          )}
          {list.map(c => {
            const n = count[c.id] ?? 0
            return (
              <button key={c.id} className={row(value === c.id) + (n ? '' : ' opacity-45')} onClick={() => pick(c.id)}>
                <span className="text-xl w-7 text-center">{FLAG[c.country ?? ''] ?? '🎬'}</span>
                <span className="flex-1 min-w-0">
                  <span className="block truncate font-medium">{c.name}</span>
                  {c.type === 'ai' && <span className="text-[11px] text-violet-300">🤖 Phim AI</span>}
                </span>
                <span className="text-xs text-zinc-400">{n}</span>
                {value === c.id && <span className="text-gold">✓</span>}
              </button>
            )
          })}
          {list.length === 0 && <p className="text-center text-sm text-zinc-500 py-6">Không có kênh nào khớp.</p>}
        </div>
      </div>
    </div>
  )
}
