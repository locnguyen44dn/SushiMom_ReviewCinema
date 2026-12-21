// Hẹn giờ tắt: giữ qua các video (tự phát tiếp vẫn đếm), mất khi tải lại trang.
import { useSyncExternalStore } from 'react'

export type Sleep = { end: number | null; ep: boolean } // ep = dừng khi hết video đang xem
let s: Sleep = { end: null, ep: false }
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())

export const useSleep = () => useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb) } }, () => s)
export const getSleep = () => s

export function setSleep(v: number | 'ep' | null) {
  s = v === null ? { end: null, ep: false } : v === 'ep' ? { end: null, ep: true } : { end: Date.now() + v * 60000, ep: false }
  emit()
}
export function extendSleep(min: number) {
  s = { end: Math.max(s.end ?? 0, Date.now()) + min * 60000, ep: false }
  emit()
}
export const mmss = (ms: number) => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` }
