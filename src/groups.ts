// Gom các video của cùng một phim thành "thẻ phim".
// - Bản cộng dồn (Tập 1-4, 1-6 … Full 12 tập) của cùng kênh: chỉ giữ bản mới nhất, bản cũ cất vào "Bản cũ".
// - Phim chia nhiều phần (mỗi ngày một phần, có thể từ nhiều kênh): xếp theo thứ tự để xem lần lượt.
import { norm } from './filters'
import type { Video } from './App'
import type { St } from './store'

export type Group = { key: string; name: string; main: Video[]; old: Video[]; all: Video[]; latest: string; chs: string[] }
type Span = { from?: number; to?: number; full?: boolean }

// Tên chuyên mục chứ không phải tên phim → không gom
const GENERIC = /^(review( phim)?|tom tat phim|phim hay|phim moi|kinh di [a-z]+( [a-z]+)?)$/
const clean = (s: string) => norm(s).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
export const groupKey = (v: Video) => { const n = clean(v.name); return n.length < 3 || GENERIC.test(n) ? 'v:' + v.id : n }

export function span(v: Video): Span {
  const t = norm(`${v.eps ?? ''} ${v.title}`)
  let m = t.match(/(?:full|tron bo)\s*(\d+)\s*tap/)
  if (m) return { from: 1, to: +m[1], full: true }
  m = t.match(/tap\s*(\d+)\s*(?:-|–|,|den)\s*(\d+)/)
  if (m) return { from: +m[1], to: +m[2] }
  m = t.match(/\btap\s*(\d+)\b/)
  if (m) return { from: +m[1], to: +m[1] }
  return /\b(ban full|full|tron bo)\b/.test(t) ? { full: true } : {}
}

function build(key: string, vs: Video[]): Group {
  const sp = new Map(vs.map(v => [v.id, span(v)]))
  const s = (v: Video) => sp.get(v.id)!
  // Bản cộng dồn bị thay thế: bắt đầu từ tập 1 và cùng kênh đã có bản Full hoặc bản nhiều tập hơn
  const isOld = (v: Video) => s(v).from === 1 && !!s(v).to &&
    vs.some(w => w !== v && w.ch === v.ch && ((s(w).full && (s(w).to ?? 99) >= s(v).to!) || (s(w).from === 1 && (s(w).to ?? 0) > s(v).to!)))
  const old = vs.filter(isOld).sort((a, b) => (s(b).to ?? 0) - (s(a).to ?? 0))
  const main = vs.filter(v => !isOld(v)).sort((a, b) => {
    const x = s(a), y = s(b)
    if (x.from != null && y.from != null) return x.from - y.from || (x.to ?? 0) - (y.to ?? 0)
    return a.pub.localeCompare(b.pub) || a.ch.localeCompare(b.ch)
  })
  const latest = vs.reduce((m, v) => v.pub > m ? v.pub : m, '')
  return { key, name: (main[0] ?? vs[0]).name, main, old, all: vs, latest, chs: [...new Set(vs.map(v => v.ch))] }
}

export function buildGroups(videos: Video[]) {
  const by = new Map<string, Video[]>(), keyOf: Record<string, string> = {}
  for (const v of videos) { const k = groupKey(v); keyOf[v.id] = k; (by.get(k) ?? by.set(k, []).get(k)!).push(v) }
  const groups = new Map<string, Group>()
  for (const [k, vs] of by) groups.set(k, build(k, vs))
  return { groups, keyOf }
}

export const single = (v: Video): Group => ({ key: 'v:' + v.id, name: v.name, main: [v], old: [], all: [v], latest: v.pub, chs: [v.ch] })

// Bấm vào thẻ thì phát video nào: phần đang xem dở → phần đầu tiên chưa xem → bản mới nhất
export function target(g: Group, st: St): Video {
  const doing = g.main.filter(v => st.prog[v.id] && !st.watched[v.id]).sort((a, b) => st.prog[b.id].at - st.prog[a.id].at)[0]
  if (doing) return doing
  const touched = g.main.some(v => st.watched[v.id] || st.prog[v.id])
  if (!touched) return g.main[0]
  return g.main.find(v => !st.watched[v.id]) ?? g.main[g.main.length - 1]
}

// Số phần mới ra sau lần cuối xem bộ này
export function fresh(g: Group, st: St) {
  const last = Math.max(0, ...g.all.map(v => Math.max(st.watched[v.id] ?? 0, st.prog[v.id]?.at ?? 0)))
  return last ? g.main.filter(v => !st.watched[v.id] && Date.parse(v.pub) > last).length : 0
}

// Nhãn ngắn cho từng phần, và phụ đề (bỏ tên phim + chữ chung chung trong tiêu đề)
export const partLabel = (g: Group, v: Video) => v.eps || (g.main.length > 1 && g.main.includes(v) ? `Phần ${g.main.indexOf(v) + 1}` : '')
const JUNK = /^(review|phim|ban full|full|tron bo|tom tat|tap \d|\d+$)/
export function subtitle(v: Video) {
  const n = clean(v.name)
  const t = v.title.replace(/^\[[^\]]*\]\s*/, '').replace(/(full\s*\d+\s*)?t[ậa]p\s*\d+(\s*[-–,]\s*\d+)?(\s*t[ậa]p)?/gi, '')
  const segs = t.split(/\s*[|]\s*|\s+[–—-]\s+/).map(x => x.trim()).filter(Boolean)
  return segs.filter(x => { const c = clean(x); return c && !c.includes(n) && !n.includes(c) && !JUNK.test(c) }).join(' · ')
}
