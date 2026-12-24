// Gợi ý phim nên viết nháp nhận xét: node scripts/pick-film.mjs [số ngày, mặc định 7] [số gợi ý, mặc định 20]
// Lấy phim có video mới trong N ngày gần đây, chưa có nhận xét hay bản nháp, không phải "Phim AI",
// không nằm trong reviews/_bo-qua.txt; xếp theo số kênh review, rồi số video (tính tối đa 3, để bộ đăng đủ tập không lấn phim lẻ), rồi độ mới.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { execSync } from 'node:child_process'

const days = +(process.argv[2] ?? 7), top = +(process.argv[3] ?? 20)
const CACHE = 'node_modules/.cache/rap0512-films.json'
if (!existsSync(CACHE)) execSync('npx vite build', { stdio: 'ignore' })
const films = JSON.parse(readFileSync(CACHE, 'utf8'))

const md = d => existsSync(d) ? readdirSync(d).filter(f => f.endsWith('.md')).map(f => f.slice(0, -3)) : []
const skip = existsSync('reviews/_bo-qua.txt')
  ? readFileSync('reviews/_bo-qua.txt', 'utf8').split('\n').map(l => l.replace(/#.*/, '').trim()).filter(Boolean) : []
const done = new Set([...md('reviews'), ...md('reviews/_nhap'), ...skip])
const since = new Date(Date.now() - days * 864e5).toISOString()

const picks = films
  .filter(f => !f.reviewed && f.kind !== 'ai' && !done.has(f.slug) && f.latest >= since)
  .sort((a, b) => b.channels - a.channels || Math.min(b.videos, 3) - Math.min(a.videos, 3) || b.latest.localeCompare(a.latest))
  .slice(0, top)

const KIND = { nguoi: 'người đóng', hoathinh: 'hoạt hình' }
for (const f of picks) console.log(`${f.slug}\t${f.channels} kênh · ${f.videos} video · ${KIND[f.kind] ?? f.kind} · ${f.country} · mới nhất ${f.latest.slice(0, 10)}\t${f.name}`)
if (!picks.length) console.log('(không có phim nào phù hợp)')
