// Gom các video của cùng một phim thành "thẻ phim".
// - Bản cộng dồn (Tập 1-4, 1-6 … Full 12 tập) của cùng kênh: chỉ giữ bản mới nhất, bản cũ cất vào "Bản cũ".
// - Phim chia nhiều phần (mỗi ngày một phần, có thể từ nhiều kênh): xếp theo thứ tự để xem lần lượt.
import { norm } from './filters'
import type { Video } from './App'
import type { St } from './store'
import ALIAS from './aliases.json'

export type Group = { key: string; name: string; main: Video[]; old: Video[]; all: Video[]; latest: string; chs: string[] }
type Span = { from?: number; to?: number; full?: boolean; part?: number }

// Tên chuyên mục chứ không phải tên phim → không gom
const GENERIC = /^(review( phim)?|tom tat phim|phim hay|phim moi|kinh di [a-z]+( [a-z]+)?)$/
const clean = (s: string) => norm(s).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

// Tên khác của cùng một phim, khai báo tay trong src/aliases.json
const ALIASES = Object.entries(ALIAS as Record<string, string | string[]>).filter(([k]) => !k.startsWith('_'))
  .flatMap(([name, xs]) => [name, ...[xs].flat()].map(x => ({ p: clean(x), key: clean(name), name })))
  .filter(a => a.p.length >= 6)
const aliasOf = (v: Video) => { const n = clean(v.name), t = clean(v.title); return ALIASES.find(a => n.includes(a.p) || t.includes(a.p)) }

// Bỏ dấu phần trong tên để gom: "P2 …", "… P6", "(Phần 2)", "【FULL】", "… Full", "Tổng hợp …"
const base = (n: string) => n.replace(/\bfull\b/g, ' ').replace(/\s+/g, ' ').trim()
  .replace(/^(p|phan)\s*\d+\s+/, '').replace(/\s+(p|phan)\s*\d+$/, '').replace(/^(tong hop|tuyen tap)\s+/, '')
export const partNo = (v: Video) => { const m = clean(v.name).match(/^(?:p|phan)\s*(\d+)\s|\s(?:p|phan)\s*(\d+)$/); return m ? +(m[1] ?? m[2]) : undefined }
const displayName = (s: string) => s.replace(/【\s*full\s*】/i, '').replace(/^\s*P\d+\s+/i, '').replace(/\s+P\d+\s*$/i, '').replace(/\s*\(?Phần\s*\d+\)?\s*$/i, '').replace(/\s+full\s*$/i, '').trim()

export const groupKey = (v: Video) => {
  const a = aliasOf(v)
  if (a) return a.key
  const n = base(clean(v.name))
  return n.length < 3 || GENERIC.test(n) ? 'v:' + v.id : n
}

const IMPLICIT = new Map<string, number>() // Phần 1 suy ra (video không đánh số trong bộ có P2, P3…)
export function span(v: Video): Span {
  const part = partNo(v) ?? IMPLICIT.get(v.id)
  if (part != null) return { part, full: false }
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
  // Bộ có đánh số phần (P2, Phần 2…) mà thiếu Phần 1 → video không đánh số, đăng sớm nhất chính là Phần 1
  const nums = vs.map(v => s(v).part).filter(x => x != null)
  if (nums.length && !nums.includes(1)) {
    const u = vs.filter(v => s(v).part == null && !s(v).full && s(v).from == null).sort((a, b) => a.pub.localeCompare(b.pub))[0]
    if (u) { IMPLICIT.set(u.id, 1); sp.set(u.id, { part: 1 }) }
  }
  // Bản cộng dồn bị thay thế: bắt đầu từ tập 1 và cùng kênh đã có bản Full hoặc bản nhiều tập hơn
  // "Tập 1" lẻ chỉ là bản cũ khi kênh làm kiểu cộng dồn (có bản Tập 1-x). Phần lẻ (P1, P2…) thành bản cũ khi cùng kênh đã có bản Full
  const isOld = (v: Video) => (s(v).from === 1 && !!s(v).to && (s(v).to! > 1 || vs.some(w => w !== v && w.ch === v.ch && s(w).from === 1 && (s(w).to ?? 0) > 1)) &&
    vs.some(w => w !== v && w.ch === v.ch && ((s(w).full && (s(w).to ?? 99) >= s(v).to!) || (s(w).from === 1 && (s(w).to ?? 0) > s(v).to!)))) ||
    (s(v).part != null && vs.some(w => w.ch === v.ch && s(w).full && s(w).from == null))
  const old = vs.filter(isOld).sort((a, b) => (s(b).to ?? s(b).part ?? 0) - (s(a).to ?? s(a).part ?? 0))
  const main = vs.filter(v => !isOld(v)).sort((a, b) => {
    const x = s(a), y = s(b)
    if (x.from != null && y.from != null) return x.from - y.from || (x.to ?? 0) - (y.to ?? 0)
    if (x.part != null && y.part != null) return x.part - y.part
    return a.pub.localeCompare(b.pub) || a.ch.localeCompare(b.ch)
  })
  const latest = vs.reduce((m, v) => v.pub > m ? v.pub : m, '')
  const name = ALIASES.find(a => a.key === key)?.name ?? displayName((main[0] ?? vs[0]).name)
  return { key, name, main, old, all: vs, latest, chs: [...new Set(vs.map(v => v.ch))] }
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
export const partLabel = (g: Group, v: Video) => {
  if (v.eps) return v.eps
  const s = span(v)
  if (s.part != null) return `Phần ${s.part}`
  if (s.from != null) return s.from === s.to ? `Tập ${s.from}` : `Tập ${s.from}-${s.to}`
  if (g.main.length > 1 && g.main.includes(v)) return `Phần ${g.main.indexOf(v) + 1}`
  return s.full && g.all.length > 1 ? 'Bản Full' : ''
}
const JUNK = /^(review|phim|ban full|full|tron bo|tom tat|tap \d|\d+$)/
export function subtitle(v: Video) {
  const n = clean(v.name)
  const t = v.title.replace(/[\[【][^\]】]*[\]】]/g, ' ') // bỏ "[Review]", "[Việt sub]", "【FULL】"….replace(/(full\s*\d+\s*)?t[ậa]p\s*\d+(\s*[-–,]\s*\d+)?(\s*t[ậa]p)?/gi, '')
  const segs = t.split(/\s*[|]\s*|\s+[–—-]\s+/).map(x => x.trim()).filter(Boolean)
  return segs.filter(x => { const c = clean(x); return c && !c.includes(n) && !n.includes(c) && !JUNK.test(c) }).join(' · ')
}
