// Video đã bị xoá / để riêng tư trên YouTube: ảnh thu nhỏ trả về ảnh xám 120px.
// Ghi nhớ lại để mọi chỗ (thẻ phim, banner, Top 10, gợi ý…) bỏ qua, chọn phần khác còn xem được.
import { useSyncExternalStore, type SyntheticEvent } from 'react'
import { target, type Group } from './groups'
import type { St } from './store'
import type { Video } from './App'

const KEY = 'pce-dead'
const dead = new Set<string>((() => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') as string[] } catch { return [] } })())
const subs = new Set<() => void>()
let ver = 0

export const isDead = (id: string) => dead.has(id)
export function markDead(id: string) {
  if (dead.has(id)) return
  dead.add(id); ver++
  try { localStorage.setItem(KEY, JSON.stringify([...dead].slice(-500))) } catch {}
  subs.forEach(f => f())
}
export const useDead = () => useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb) } }, () => ver)
export const checkThumb = (id: string) => (e: SyntheticEvent<HTMLImageElement>) => {
  const im = e.currentTarget
  im.parentElement?.classList.remove('skel') // ảnh đã hiện: tắt hiệu ứng đang tải
  if (im.naturalWidth <= 120) markDead(id)
}

// Như target() nhưng bỏ qua video đã chết; cả bộ đều chết thì trả về undefined (ẩn thẻ)
export function pick(g: Group, st: St): Video | undefined {
  const v = target(g, st)
  if (!dead.has(v.id)) return v
  return g.main.find(x => !dead.has(x.id) && !st.watched[x.id]) ?? g.main.find(x => !dead.has(x.id)) ?? g.all.find(x => !dead.has(x.id))
}
