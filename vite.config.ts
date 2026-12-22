import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const FLAG: Record<string, string> = { han: '🇰🇷', trung: '🇨🇳', nhat: '🇯🇵', khac: '🌏' }

// Trang Giới thiệu: điền danh sách kênh từ channels.json lúc build, để luôn khớp và đọc được không cần JS
const channels = (): Plugin => ({
  name: 'rap-channels',
  transformIndexHtml(html) {
    if (!html.includes('<!--KENH-->')) return html
    const list = JSON.parse(readFileSync('channels.json', 'utf8')) as { name: string; url?: string; country?: string }[]
    return html
      .replace('<!--SO_KENH-->', String(list.length))
      .replace('<!--KENH-->', list.map(c => `<li><span aria-hidden="true">${FLAG[c.country ?? ''] ?? '🎬'}</span> ${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.name)}</a>` : esc(c.name)}</li>`).join('\n          '))
  },
})

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), channels()],
  build: { rolldownOptions: { input: { main: 'index.html', about: 'gioi-thieu.html', privacy: 'chinh-sach-quyen-rieng-tu.html' } } },
})
