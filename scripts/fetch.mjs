// Lấy video mới từ RSS của các kênh trong channels.json → public/data/videos.json
// Không cần API key, không tốn quota. Dữ liệu cũ được giữ lại (RSS chỉ trả 15 video mới nhất).
import fs from 'node:fs/promises'

const CH = JSON.parse(await fs.readFile(new URL('../channels.json', import.meta.url), 'utf8'))
const OUT = new URL('../public/data/videos.json', import.meta.url)
const MAX = 1500

let old = { videos: [], sync: {} }
try { old = JSON.parse(await fs.readFile(OUT, 'utf8')) } catch {}
const byId = new Map(old.videos.map(v => [v.id, v]))

const dec = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
const pick = (x, re) => (x.match(re) || [])[1]

// "[Review Phim] Tên | Tóm Tắt Phim Hàn" → { name, eps }
// Tên viết IN HOA toàn bộ → Viết Hoa Chữ Cái Đầu cho dễ đọc
const tidy = n => n.length > 12 && !/[\u0334-\u0338]/.test(n) && n === n.toLocaleUpperCase('vi') && /\p{L}{3}/u.test(n)
  ? n.toLocaleLowerCase('vi').replace(/(^|[\s(“"'-])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('vi')) : n
function clean(title) { const r = clean0(title); return { ...r, name: tidy(r.name) } }
function clean0(title) {
  // Anime: "Tên Anime - Mùa 2 - Tập 08 [Việt sub]" → name "Tên Anime - Mùa 2", eps "Tập 08"
  const t0 = title.replace(/\s*[\[【(](việt ?sub|vietsub|lồng tiếng|thuyết minh)[\]】)]\s*/gi, ' ').trim()
  const ep = t0.match(/^(.+?)\s+[-–]\s+tập\s*(\d+|ova|sp|đặc biệt)\s*$/i)
  if (ep) return { name: ep[1].replace(/\s+[-–]\s+/g, ' - ').trim(), eps: `Tập ${ep[2]}` }
  const full = t0.match(/^\[\s*anime trọn bộ\s*\]\s*(.+)$/i)
  if (full) return { name: full[1].trim(), eps: 'Trọn bộ' }
  const [head, ...rest] = title.split('|').map(s => s.trim())
  // Bỏ tiền tố kênh: "【LanOct phim Nhật】", "[Review Phim]", "Review Phim Nhật -", "Japanese Movie Review -"
  let name = head.replace(/^【[^】]*】\s*/, '')
    .replace(/^\[?\s*(review phim|tóm tắt phim|(japanese )?movie review)( (nhật|hàn|trung)( bản| quốc)?)?\s*\]?\s*[:\-–—]?\s*/i, '').trim() || head
  // Vế đầu chỉ là tên chuyên mục ("Kinh Dị Nhật Bản") → lấy vế sau làm tên
  if (/^(review phim|(phim )?kinh dị( \S+){0,3})$/i.test(name.trim()) && rest.length) {
    const alt = rest.find(p => !/(full\s*\d*\s*tập|tập\s*\d|trọn bộ|review phim)/i.test(p))
    if (alt) return { name: alt, eps: rest.find(p => /(full\s*\d+\s*tập|tập\s*\d+\s*[-–]\s*\d+|trọn bộ)/i.test(p)) }
  }
  const eps = rest.find(p => /(full\s*\d+\s*tập|tập\s*\d+\s*[-–]\s*\d+|trọn bộ)/i.test(p))
  return { name, eps }
}

function country(title, def) {
  const n = norm(title)
  if (/phim han\b|han quoc|kdrama/.test(n)) return 'han'
  if (/phim trung\b|trung quoc|hoa ngu|cdrama|dai loan/.test(n)) return 'trung'
  if (/phim nhat\b|nhat ban|japan|j-?drama|xu so hoa anh dao/.test(n)) return 'nhat'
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

// YouTube đôi khi trả 503/429 cho RSS (nhất là từ IP máy chủ như GitHub Actions).
// Nguồn chính: RSS (có ngày đăng chính xác, mô tả). Thử lại 3 lần với thời gian chờ tăng dần.
// Nguồn dự phòng: trang /videos của kênh (không có Shorts; ngày đăng ước lượng từ "x giờ trước").
const sleep = ms => new Promise(r => setTimeout(r, ms))
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'

async function fromRss(id) {
  let last
  for (let i = 0; i < 3; i++) {
    if (i) await sleep(2000 * 2 ** (i - 1) + Math.random() * 1000)
    try {
      const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`, { headers: { 'accept-language': 'vi' } })
      const xml = await r.text()
      if (r.ok && xml.includes('<yt:channelId>')) {
        return xml.split('<entry>').slice(1).map(e => ({
          id: pick(e, /<yt:videoId>(.*?)<\/yt:videoId>/),
          title: dec(pick(e, /<media:title>(.*?)<\/media:title>/) || ''),
          pub: pick(e, /<published>(.*?)<\/published>/),
          desc: pick(e, /<media:description>([\s\S]*?)<\/media:description>/) || '',
          short: e.includes('/shorts/') ? true : undefined, // undefined = cần kiểm tra thêm
        })).filter(x => x.id)
      }
      last = `HTTP ${r.status}`
    } catch (e) { last = e.message }
  }
  throw new Error(`RSS ${last}`)
}

// Đọc trang kênh bằng tiếng Việt: bản tiếng Anh trả tiêu đề do YouTube tự dịch, không phải tiêu đề gốc
const UNIT = { giay: 1e3, phut: 6e4, gio: 36e5, ngay: 864e5, tuan: 6048e5, thang: 2592e6, nam: 31536e6 }
const fromAgo = t => { const m = norm(t || '').match(/(\d+)\s+(giay|phut|gio|ngay|tuan|thang|nam)\s+truoc/); return new Date(Date.now() - (m ? +m[1] * UNIT[m[2]] : 0)).toISOString() }

const page = async url => {
  const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'vi-VN,vi;q=0.9', cookie: 'SOCS=CAI; CONSENT=YES+' } })
  const html = await r.text()
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s)
  if (!r.ok || !m) throw new Error(`HTTP ${r.status}`)
  return JSON.parse(m[1])
}
const fromPage = id => videoItems(`https://www.youtube.com/channel/${id}/videos?hl=vi&gl=VN`, 30)

// Danh sách phát mới cập nhật nhất của kênh (vd mỗi bộ anime đang chiếu là 1 playlist)
async function playlistsOf(id, n) {
  const out = []
  const walk = o => {
    if (!o || typeof o !== 'object') return
    const l = o.lockupViewModel
    if (l?.contentType === 'LOCKUP_CONTENT_TYPE_PLAYLIST') return void out.push({ id: l.contentId, title: l.metadata?.lockupMetadataViewModel?.title?.content ?? '' })
    if (o.gridPlaylistRenderer) return void out.push({ id: o.gridPlaylistRenderer.playlistId, title: o.gridPlaylistRenderer.title?.simpleText ?? '' })
    for (const k in o) walk(o[k])
  }
  walk(await page(`https://www.youtube.com/channel/${id}/playlists?hl=vi&gl=VN`))
  return out.slice(0, n)
}

async function videoItems(url, max) {
  const data = await page(url)
  const items = []
  const walk = o => {
    if (!o || typeof o !== 'object') return
    const v = o.videoRenderer // cấu trúc cũ
    if (v?.videoId) {
      items.push({ id: v.videoId, title: v.title?.runs?.map(x => x.text).join('') ?? v.title?.simpleText ?? '', pub: fromAgo(v.publishedTimeText?.simpleText), desc: '', short: false })
      return
    }
    const l = o.lockupViewModel // cấu trúc mới (2025+)
    if (l?.contentId && l.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO') {
      const md = l.metadata?.lockupMetadataViewModel
      const parts = (md?.metadata?.contentMetadataViewModel?.metadataRows ?? []).flatMap(r => r.metadataParts ?? [])
      const when = parts.map(x => x.accessibilityLabel || x.text?.content || '').find(t => /trước/.test(t))
      items.push({ id: l.contentId, title: md?.title?.content ?? '', pub: fromAgo(when), desc: '', short: false })
      return
    }
    for (const k in o) walk(o[k])
  }
  walk(data)
  if (!items.length) throw new Error('trang không có video')
  return items.slice(0, max)
}

const sync = old.sync ?? {} // lần cuối nạp playlist của từng kênh
const channels = []
const failed = [], usedPage = []
let added = 0
for (const c of CH) {
  const name = c.name || c.id // tên kênh luôn lấy từ channels.json, không phụ thuộc phản hồi của YouTube
  channels.push({ id: c.id, name, country: c.country, type: c.type })
  const skip = c.skip ? new RegExp(c.skip, 'i') : null // video không lấy của kênh này (vd clip "Khoảnh khắc nổi bật")
  if (channels.length > 1) await sleep(1200)
  let items, page = false
  // Chạy tay: PAGE=<channelId,...> node scripts/fetch.mjs → đọc thêm trang kênh (30 video) để nạp sẵn video cũ hơn RSS
  if (process.env.PAGE?.split(',').includes(c.id)) try { const p = await fromPage(c.id); for (const it of p) if (!byId.has(it.id) && !skip?.test(it.title)) byId.set(it.id, { id: it.id, title: it.title, ...clean(it.title), ch: c.id, pub: it.pub, country: country(it.title, c.country), kind: c.type || 'nguoi' }) } catch {}
  try { items = await fromRss(c.id) } catch (e1) {
    try { items = await fromPage(c.id); usedPage.push(name); page = true } catch (e2) {
      console.log(`::warning::Không lấy được video kênh ${name}: ${e1.message}; ${e2.message}`)
      failed.push(name)
      continue
    }
  }
  for (const it of items) {
    if (skip?.test(it.title)) continue
    if (byId.has(it.id)) { const o = byId.get(it.id); if (it.title && !page && it.title !== o.title) Object.assign(o, { title: it.title, ...clean(it.title) }); o.kind ??= c.type || 'nguoi'; continue }
    if (it.short ?? await isShort(it.id)) continue
    byId.set(it.id, { id: it.id, title: it.title, ...clean(it.title), ch: c.id, pub: it.pub, country: country(it.title, c.country), kind: kind(it.title + ' ' + it.desc, c.type) })
    added++
  }
}

// Nạp tập cũ từ playlist (kênh có "playlists": N trong channels.json), tối đa 1 lần / 20 giờ mỗi kênh
let fromPl = 0
for (const c of CH.filter(c => c.playlists)) {
  if (Date.now() - Date.parse(sync[c.id] ?? 0) < 20 * 36e5) continue
  const skip = c.skip ? new RegExp(c.skip, 'i') : null
  try {
    for (const pl of await playlistsOf(c.id, c.playlists)) {
      await sleep(1500)
      try {
        for (const it of await videoItems(`https://www.youtube.com/playlist?list=${pl.id}&hl=vi&gl=VN`, 80)) {
          if (byId.has(it.id) || skip?.test(it.title)) continue
          byId.set(it.id, { id: it.id, title: it.title, ...clean(it.title), ch: c.id, pub: it.pub, country: country(it.title, c.country), kind: c.type || 'nguoi' })
          fromPl++
        }
      } catch (e) { console.log(`::warning::Playlist ${pl.title}: ${e.message}`) }
    }
    // Bộ còn thiếu tập (playlist không có / không nằm trong N playlist mới nhất) → tìm theo tên trên YouTube
    const eps = {}
    for (const v of byId.values()) { const n = v.ch === c.id && +(v.eps?.match(/^Tập (\d+)$/)?.[1] ?? 0); if (n) (eps[v.name] ??= new Set()).add(n) }
    const gaps = Object.entries(eps).filter(([, s]) => s.size < Math.max(...s)).slice(0, 8)
    for (const [name] of gaps) {
      await sleep(1500)
      try {
        const found = []
        const walk = o => {
          if (!o || typeof o !== 'object') return
          const v = o.videoRenderer
          if (v?.videoId) return void (v.ownerText?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId === c.id && found.push({ id: v.videoId, title: v.title?.runs?.map(x => x.text).join('') ?? '', pub: fromAgo(v.publishedTimeText?.simpleText) }))
          for (const k in o) walk(o[k])
        }
        walk(await page(`https://www.youtube.com/results?search_query=${encodeURIComponent(name + ' Tập')}&hl=vi&gl=VN`))
        for (const it of found) {
          const cl = clean(it.title)
          if (byId.has(it.id) || skip?.test(it.title) || cl.name !== name || !/^Tập \d+$/.test(cl.eps ?? '')) continue
          byId.set(it.id, { id: it.id, title: it.title, ...cl, ch: c.id, pub: it.pub, country: country(it.title, c.country), kind: c.type || 'nguoi' })
          fromPl++
        }
      } catch (e) { console.log(`::warning::Tìm tập cũ ${name}: ${e.message}`) }
    }
    sync[c.id] = new Date().toISOString()
  } catch (e) { console.log(`::warning::Không đọc được playlist kênh ${c.name}: ${e.message}`) }
}
if (fromPl) console.log(`+${fromPl} video từ playlist`)

// Sửa tiêu đề bị YouTube dịch sang tiếng Anh (do bản cũ đọc trang kênh bằng tiếng Anh): lấy tiêu đề gốc qua oEmbed
const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i
let fixed = 0
for (const v of [...byId.values()].filter(v => !VI.test(v.title) && !v.ok).slice(0, 60)) {
  try {
    const j = await (await fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${v.id}`)).json()
    if (j.title && j.title !== v.title) { Object.assign(v, { title: j.title, ...clean(j.title) }); fixed++ }
    v.ok = 1
  } catch {}
  await sleep(300)
}
if (fixed) console.log(`Sửa ${fixed} tiêu đề bị dịch sang tiếng Anh`)

// Dọn video khớp quy tắc "skip" của kênh (khi quy tắc được bổ sung sau)
const skipOf = Object.fromEntries(CH.filter(c => c.skip).map(c => [c.id, new RegExp(c.skip, 'i')]))
for (const [id, v] of byId) if (skipOf[v.ch]?.test(v.title)) byId.delete(id)

// Dọn video đã bị xoá / chuyển riêng tư (ảnh thumbnail trả 404). Kiểm tra xoay vòng, mỗi video tối đa 2 ngày/lần.
// Chạy tay CHECK_ALL=1 để kiểm tra toàn bộ.
const today = Math.floor(Date.now() / 864e5)
const due = [...byId.values()].filter(v => Date.now() - Date.parse(v.pub) > 6 * 36e5 && (v.c ?? 0) <= today - 2)
  .sort((a, b) => b.pub.localeCompare(a.pub)).slice(0, process.env.CHECK_ALL ? 5000 : 100)
let gone = 0
for (let i = 0; i < due.length; i += 10) {
  await Promise.all(due.slice(i, i + 10).map(async v => {
    try {
      const r = await fetch(`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`, { method: 'HEAD' })
      if (r.status === 404) { byId.delete(v.id); gone++ } else if (r.ok) v.c = today
    } catch {}
  }))
}
if (gone) console.log(`Bỏ ${gone} video đã bị xoá/ẩn trên YouTube`)

// Áp lại nhãn quốc gia cho mọi video (kể cả video cũ) theo channels.json hiện tại
const defCountry = Object.fromEntries(CH.map(c => [c.id, c.country]))
for (const v of byId.values()) { Object.assign(v, clean(v.title)); if (defCountry[v.ch]) v.country = country(v.title, defCountry[v.ch]) }

const videos = [...byId.values()].sort((a, b) => b.pub.localeCompare(a.pub)).slice(0, MAX)
// Không có gì thay đổi thì giữ nguyên giờ cập nhật cũ → file không đổi, lượt chạy theo lịch khỏi commit/deploy
const same = JSON.stringify({ channels, videos, sync }) === JSON.stringify({ channels: old.channels, videos: old.videos, sync: old.sync })
await fs.writeFile(OUT, JSON.stringify({ updated: same && old.updated ? old.updated : new Date().toISOString(), channels, videos, sync }))
console.log(`+${added} video mới, tổng ${videos.length}`
  + (usedPage.length ? ` · ${usedPage.length} kênh lấy từ trang kênh (RSS lỗi): ${usedPage.join(', ')}` : '')
  + (failed.length ? ` · lỗi ${failed.length} kênh: ${failed.join(', ')}` : ' · đủ tất cả kênh'))
