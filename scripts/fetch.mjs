// Lấy video mới từ RSS của các kênh trong channels.json → public/data/videos.json
// Không cần API key, không tốn quota. Dữ liệu cũ được giữ lại (RSS chỉ trả 15 video mới nhất).
import fs from 'node:fs/promises'

const CH = JSON.parse(await fs.readFile(new URL('../channels.json', import.meta.url), 'utf8'))
const OUT = new URL('../public/data/videos.json', import.meta.url)
const MAX = 1500

let old = { videos: [] }
try { old = JSON.parse(await fs.readFile(OUT, 'utf8')) } catch {}
const byId = new Map(old.videos.map(v => [v.id, v]))

const dec = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
const pick = (x, re) => (x.match(re) || [])[1]

// "[Review Phim] Tên | Tóm Tắt Phim Hàn" → { name, eps }
function clean(title) {
  const [head, ...rest] = title.split('|').map(s => s.trim())
  const name = head.replace(/^\[?\s*review phim\s*\]?\s*:?\s*/i, '').trim() || head
  const eps = rest.find(p => /(full\s*\d+\s*tập|tập\s*\d+\s*[-–]\s*\d+|trọn bộ)/i.test(p))
  return { name, eps }
}

function country(title, def) {
  const n = norm(title)
  if (/phim han\b|han quoc|kdrama/.test(n)) return 'han'
  if (/phim trung\b|trung quoc|hoa ngu|cdrama|dai loan/.test(n)) return 'trung'
  return def
}

// Shorts: youtube.com/shorts/ID trả 200; video thường bị redirect
async function isShort(id) {
  try {
    const r = await fetch(`https://www.youtube.com/shorts/${id}`, { method: 'HEAD', redirect: 'manual' })
    return r.status === 200
  } catch { return false }
}

// Phim AI hay người đóng: theo mặc định của kênh, tiêu đề/mô tả nhắc tới AI thì tính là AI
function kind(text, def) {
  return /(tao bang ai|tao boi ai|#phimai\b|#ai\b|\bai generated\b)/.test(norm(text)) ? 'ai' : (def || 'nguoi')
}

const channels = []
let added = 0
for (const c of CH) {
  try {
    const xml = await (await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${c.id}`)).text()
    const name = dec(pick(xml, /<title>(.*?)<\/title>/) || c.id)
    channels.push({ id: c.id, name, country: c.country, type: c.type })
    for (const e of xml.split('<entry>').slice(1)) {
      const id = pick(e, /<yt:videoId>(.*?)<\/yt:videoId>/)
      if (!id) continue
      const title = dec(pick(e, /<media:title>(.*?)<\/media:title>/) || '')
      if (byId.has(id)) { const o = byId.get(id); o.title = title; o.kind ??= c.type || 'nguoi'; continue }
      if (e.includes('/shorts/') || await isShort(id)) continue
      byId.set(id, { id, title, ...clean(title), ch: c.id, pub: pick(e, /<published>(.*?)<\/published>/), country: country(title, c.country), kind: kind(title + ' ' + (pick(e, /<media:description>([\s\S]*?)<\/media:description>/) || ''), c.type) })
      added++
    }
  } catch (err) {
    console.error(`Lỗi kênh ${c.id}:`, err.message)
    const prev = old.channels?.find(x => x.id === c.id)
    if (prev) channels.push(prev)
  }
}

// Áp lại nhãn quốc gia cho mọi video (kể cả video cũ) theo channels.json hiện tại
const defCountry = Object.fromEntries(CH.map(c => [c.id, c.country]))
for (const v of byId.values()) if (defCountry[v.ch]) v.country = country(v.title, defCountry[v.ch])

const videos = [...byId.values()].sort((a, b) => b.pub.localeCompare(a.pub)).slice(0, MAX)
await fs.writeFile(OUT, JSON.stringify({ updated: new Date().toISOString(), channels, videos }))
console.log(`+${added} video mới, tổng ${videos.length}`)
