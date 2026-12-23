// Thông tin một phim để viết / thẩm định nhận xét: node scripts/film-info.mjs <slug | id video>
// Đọc trang đã build dist/phim/<slug>.html (tự build nếu chưa có), rồi lấy mô tả + độ dài từng video trên YouTube.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { execSync } from 'node:child_process'

const arg = process.argv[2]
if (!arg) { console.error('Cách dùng: node scripts/film-info.mjs <slug | id video>'); process.exit(1) }
if (!existsSync('dist/phim')) execSync('npx vite build', { stdio: 'ignore' })

let slug = arg.replace(/^.*phim\//, '').replace(/\.html$/, '')
if (!existsSync(`dist/phim/${slug}.html`)) {
  const hit = readdirSync('dist/phim').find(f => f !== 'index.html' && readFileSync(`dist/phim/${f}`, 'utf8').includes(`?v=${arg}"`))
  if (!hit) { console.error(`Không tìm thấy phim "${arg}" (thử chạy lại npx vite build nếu dữ liệu mới).`); process.exit(1) }
  slug = hit.slice(0, -5)
}
const html = readFileSync(`dist/phim/${slug}.html`, 'utf8')
const un = s => s.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/\s+/g, ' ').trim()
const one = re => { const m = html.match(re); return m ? un(m[1]) : '' }

const main = html.slice(html.indexOf('<ol'), html.indexOf('</section>', html.indexOf('<ol')))
const videos = [...main.matchAll(/<li class="flex gap-3[\s\S]*?<\/li>/g)].map(([li]) => ({
  id: li.match(/\?v=([\w-]+)/)[1],
  phan: (li.match(/<p class="eyebrow[^>]*>([\s\S]*?)<\/p>/) || [])[1] ? un(li.match(/<p class="eyebrow[^>]*>([\s\S]*?)<\/p>/)[1]) : '',
  tieuDe: un(li.match(/<a href="[^"]*" class="block[^>]*>([\s\S]*?)<\/a>/)[1]),
  kenhNgay: un(li.match(/<p class="mt-1 text-xs text-zinc-500">([\s\S]*?) · <a/)[1]),
  banCu: /<details/.test(main.slice(0, main.indexOf(li))),
}))

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
async function yt(id) {
  try {
    const h = await (await fetch(`https://www.youtube.com/watch?v=${id}`, { headers: { 'user-agent': UA, 'accept-language': 'vi' } })).text()
    const d = h.match(/"shortDescription":("(?:[^"\\]|\\.)*")/), l = h.match(/"lengthSeconds":"(\d+)"/)
    return { moTa: d ? JSON.parse(d[1]) : '(không lấy được)', phut: l ? Math.round(+l[1] / 60) : null }
  } catch { return { moTa: '(không lấy được)', phut: null } }
}
const MAX = 6 // phim nhiều tập: chỉ lấy mô tả vài phần đầu
for (const [i, v] of videos.entries()) Object.assign(v, i < MAX ? await yt(v.id) : {})

console.log(`# ${one(/<h1[^>]*>([\s\S]*?)<\/h1>/)}
slug: ${slug}
file nhận xét: reviews/${slug}.md   (nháp: reviews/_nhap/${slug}.md)
trang: https://rap0512.web.app/phim/${slug}.html
nhãn: ${one(/<p class="eyebrow text-gold\/80">([\s\S]*?)<\/p>/)}
tên phụ (thường là tên gốc): ${one(/<h1[\s\S]*?<\/h1>\s*<p class="mt-2 text-zinc-400">([\s\S]*?)<\/p>/) || '(không có)'}
thể loại (rạp tự đoán theo từ khoá): ${[...html.matchAll(/<li class="px-2\.5[^>]*>([\s\S]*?)<\/li>/g)].map(m => un(m[1])).join(', ') || '(không có)'}
đã có nhận xét: ${existsSync(`reviews/${slug}.md`) ? 'CÓ' : 'chưa'}
`)
for (const v of videos) console.log(`## ${v.banCu ? '[bản cũ] ' : ''}${v.phan || 'Video'} · ${v.id}${v.phut ? ` · ${v.phut} phút` : ''}
${v.tieuDe}
${v.kenhNgay} · https://www.youtube.com/watch?v=${v.id}
${v.moTa ? `\n${v.moTa.trim()}\n` : ''}`)
