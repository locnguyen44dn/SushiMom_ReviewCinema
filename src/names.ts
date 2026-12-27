// Tên phim để HIỂN THỊ (thẻ phim, banner, trình phát). Chỉ đổi chữ trên giao diện:
// tên gốc (v.name / g.name) vẫn dùng cho tìm kiếm, gom nhóm và địa chỉ trang phim, không được đổi.
//
//  "Trẻ mà KHÔNG TIẾT KIỆM là SỐNG KHÔNG ĐÚNG? — LOVE IN THE BIG CITY (2024)"
//     → title "Love in the Big City (2024)", tag "Trẻ mà KHÔNG TIẾT KIỆM là SỐNG KHÔNG ĐÚNG?"
//  "Bị coi là rác rưởi, nữ sinh đội sổ đỗ trường danh giá - Review phim hay" → bỏ đuôi "- Review phim hay"
//  "[Bản Lồng Tiếng] One-Punch Man S3" → title "One-Punch Man S3", tag "Bản lồng tiếng"

const SMALL = new Set(['a', 'an', 'the', 'of', 'in', 'on', 'at', 'to', 'and', 'or', 'for', 'with', 'by', 'from', 'vs'])
const ROMAN = /^(i{1,3}|iv|v|vi{0,3}|ix|x)$/i

function titleCase(s: string) {
  let first = true
  return s.split(/(\s+)/).map(w => {
    if (/^\s+$/.test(w) || !w) return w
    const lower = w.toLowerCase()
    let out: string
    if (/\./.test(w) || /\d/.test(w) || ROMAN.test(w)) out = w.toUpperCase() // E.T., S2, 1917, III
    else if (!first && SMALL.has(lower)) out = lower
    else out = lower.replace(/(^|[-(])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
    first = /[:!?]$/.test(w) // sau dấu ":", "!", "?" viết hoa lại
    return out
  }).join('')
}

const cache = new Map<string, { title: string; tag?: string }>()

export function filmTitle(name: string): { title: string; tag?: string } {
  const hit = cache.get(name)
  if (hit) return hit
  // Bỏ ký tự gạch/nhoè kiểu "C̶U̴Ộ̵N̴" (không phải dấu tiếng Việt)
  let s = name.normalize('NFD').replace(/[\u0327\u0334-\u0338]/g, '').normalize('NFC').replace(/\s+/g, ' ').trim()
  let tag: string | undefined
  s = s.replace(/\s*[-–]\s*Review phim hay\s*$/i, '')
  const tags: string[] = []
  for (let br; (br = s.match(/^\[([^\]]+)\]\s*/)); s = s.slice(br[0].length)) tags.push(br[1].charAt(0) + br[1].slice(1).toLowerCase())
  if (tags.length) tag = tags.join(' · ')
  s = s.replace(/\s*\[Việt sub\]\s*$/i, '')
  // "Câu dẫn — TÊN PHIM (năm)": tên phim lên làm tiêu đề, câu dẫn thành dòng phụ
  const m = s.match(/^(.{6,}?)\s+[—–]\s+(.+?)\s*\((\d{4})\)\s*$/)
  if (m) {
    const raw = m[2].replace(/^Review\s+/i, '')
    const film = raw === raw.toUpperCase() ? titleCase(raw) : raw
    s = `${film} (${m[3]})`
    tag = m[1]
  }
  const r = { title: s || name, tag }
  cache.set(name, r)
  return r
}
