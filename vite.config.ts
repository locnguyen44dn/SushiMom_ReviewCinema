import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { buildFilmSite } from './src/film-pages'

const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const FLAG: Record<string, string> = { han: '🇰🇷', trung: '🇨🇳', nhat: '🇯🇵', khac: '🌏' }

// Trang Giới thiệu: điền danh sách kênh từ channels.json lúc build, để luôn khớp và đọc được không cần JS
const channels = (): Plugin => ({
  name: 'rap-channels',
  transformIndexHtml(html) {
    if (!html.includes('<!--KENH-->')) return html
    const list = (JSON.parse(readFileSync('channels.json', 'utf8')) as { name: string; url?: string; country?: string; type?: string }[])
      .filter(c => c.type !== 'ai') // TẠM ẨN PHIM AI: không liệt kê kênh Phim AI
    return html
      .replace('<!--SO_KENH-->', String(list.length))
      .replace('<!--KENH-->', list.map(c => `<li><span aria-hidden="true">${FLAG[c.country ?? ''] ?? '🎬'}</span> ${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.name)}</a>` : esc(c.name)}</li>`).join('\n          '))
  },
})

// Trang riêng cho từng phim + danh sách phim + sitemap.xml, robots.txt. Bài nhận xét tự viết: reviews/<slug hoặc id video>.md
const filmPages = (): Plugin => ({
  name: 'rap-film-pages',
  apply: 'build',
  writeBundle(opts) {
    const dir = opts.dir ?? 'dist'
    // Dùng đúng file CSS đã build của trang Giới thiệu
    const css = (readFileSync(join(dir, 'gioi-thieu.html'), 'utf8').match(/<link rel="stylesheet"[^>]*>/g) ?? []).map(t => t.replace(/href="\.\//, 'href="../')).join('\n    ')
    const reviews: Record<string, string> = {}
    if (existsSync('reviews')) for (const f of readdirSync('reviews')) if (/^[^_.].*\.md$/.test(f)) {
      const text = readFileSync(join('reviews', f), 'utf8')
      if (text.includes('[[CẦN BỔ SUNG')) { this.warn(`reviews/${f} còn mục [[CẦN BỔ SUNG]] chưa điền → chưa đăng`); continue }
      reviews[f.slice(0, -3)] = text
    }
    const data = JSON.parse(readFileSync('public/data/videos.json', 'utf8'))
    // TẠM ẨN PHIM AI: không làm trang cho Phim AI. Muốn hiện lại: dùng data.videos
    const site = buildFilmSite({ videos: data.videos.filter((v: { kind?: string }) => v.kind !== 'ai'), channels: JSON.parse(readFileSync('channels.json', 'utf8')), reviews, css })
    mkdirSync(join(dir, 'phim'), { recursive: true })
    for (const f of site.files) writeFileSync(join(dir, f.file), f.html)
    writeFileSync(join(dir, 'sitemap.xml'), site.sitemap)
    writeFileSync(join(dir, 'robots.txt'), site.robots)
    // Mục "Phim có nhận xét" ở trang chủ đọc file này
    mkdirSync(join(dir, 'data'), { recursive: true })
    writeFileSync(join(dir, 'data', 'nhan-xet.json'), JSON.stringify(site.cards))
    // Không nằm trong dist (không đăng lên web): chỉ để scripts/pick-film.mjs đọc
    mkdirSync('node_modules/.cache', { recursive: true })
    writeFileSync('node_modules/.cache/rap0512-films.json', JSON.stringify(site.list))
    this.info(`${site.films} trang phim (${site.reviewed} có nhận xét)`)
    for (const k of site.unmatched) this.warn(`reviews/${k}.md không khớp phim nào (đặt tên theo slug trong link phim/<slug>.html hoặc id video)`)
  },
})

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), channels(), filmPages()],
  build: { rolldownOptions: { input: { main: 'index.html', about: 'gioi-thieu.html', privacy: 'chinh-sach-quyen-rieng-tu.html' } } },
})
