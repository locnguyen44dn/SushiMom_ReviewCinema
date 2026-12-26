// Trang riêng cho từng phim: phim/<slug>.html, sinh lúc build (xem plugin "rap-film-pages" trong vite.config.ts).
// HTML tĩnh, đọc được không cần JS (cho Google và người xem). Bấm "Xem trong Rạp" → mở app ở ../?v=<id>.
// Phim có bài nhận xét tự viết (reviews/<slug>.md) mới được cho Google lập chỉ mục và có quảng cáo;
// trang chỉ có danh sách video thì để noindex, tránh bị coi là nội dung "mỏng".
import { buildGroups, groupKey, partLabel, subtitle, type Group } from './groups'
import { GENRES, genresOf, norm } from './filters'
import type { Video } from './App'

export const SITE = 'https://rap0512.web.app'
const ADSENSE = 'ca-pub-1974774609991483'

const COUNTRY: Record<string, [string, string]> = { han: ['🇰🇷', 'Hàn'], trung: ['🇨🇳', 'Trung'], nhat: ['🇯🇵', 'Nhật'], khac: ['🌏', 'Âu Mỹ · Khác'] }
const KIND: Record<string, string> = { nguoi: 'Người đóng', ai: 'Phim AI', hoathinh: 'Hoạt hình' }

// Slug ổn định theo khoá gom phim: "ten phim" → "ten-phim"; video lẻ (tên chung chung) → "ten-video-<id>"
const hash = (s: string) => ([...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)).toString(36)
const slugText = (s: string) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
function slugFor(key: string, name: string) {
  const single = key.startsWith('v:')
  let s = single ? slugText(name) : key.replace(/ /g, '-')
  if (s.length > 80) s = s.slice(0, 80).replace(/-[^-]*$/, '') + '-' + hash(key)
  return single ? `${s || 'video'}-${key.slice(2)}` : s
}
export const filmSlug = (v: Video) => slugFor(groupKey(v), v.name)

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const date = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' })
const thumb = (id: string, q = 'mqdefault') => `https://i.ytimg.com/vi/${id}/${q}.jpg`
const watch = (id: string) => `../?v=${encodeURIComponent(id)}`
const yt = (id: string) => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`

// Markdown rút gọn cho bài nhận xét: đoạn văn, "## tiêu đề", "- gạch đầu dòng", **đậm**, *nghiêng*, [chữ](https://link)
export function md(src: string) {
  const inline = (s: string) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/(?:[^()\s]|\([^()\s]*\))+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
  return src.replace(/\r/g, '').trim().split(/\n\s*\n/).map(b => {
    const lines = b.split('\n').map(l => l.trim())
    if (/^#{1,3}\s/.test(lines[0])) return `<h3>${inline(lines[0].replace(/^#+\s*/, ''))}</h3>` + (lines.length > 1 ? `<p>${lines.slice(1).map(inline).join('<br>')}</p>` : '')
    if (lines.every(l => /^[-*]\s/.test(l))) return `<ul>${lines.map(l => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`
    return `<p>${lines.map(inline).join('<br>')}</p>`
  }).join('\n')
}
const plain = (src: string) => src.replace(/^#+\s.*$/gm, ' ').replace(/[*_#>[\]]|\(https?:[^)]*\)/g, '').replace(/\s+/g, ' ').trim()
const cut = (s: string, n: number) => s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…'

type Ch = { id: string; name: string; url?: string }
export type FilmInfo = { slug: string; name: string; kind: string; country: string; videos: number; channels: number; first: string; latest: string; reviewed: boolean }
// Thẻ "Phim có nhận xét" ở trang chủ (dist/data/nhan-xet.json)
export type ReviewCard = { slug: string; name: string; vid: string; country: string; cam: string }
export type FilmSite = { files: { file: string; html: string }[]; sitemap: string; robots: string; films: number; reviewed: number; unmatched: string[]; list: FilmInfo[]; cards: ReviewCard[] }

const FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin /><link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Playfair+Display:wght@700;900&display=swap" rel="stylesheet" />'

function shell(o: { title: string; desc: string; path: string; img?: string; index: boolean; ads: boolean; css: string; body: string }) {
  const url = `${SITE}/${o.path}`
  return `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#050c08" />
    <title>${esc(o.title)}</title>
    <meta name="description" content="${esc(o.desc)}" />
    ${o.index ? '' : '<meta name="robots" content="noindex, follow" />\n    '}<link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" /><meta property="og:site_name" content="Rạp 0512" />
    <meta property="og:title" content="${esc(o.title)}" /><meta property="og:description" content="${esc(o.desc)}" /><meta property="og:url" content="${url}" />
    ${o.img ? `<meta property="og:image" content="${o.img}" />\n    ` : ''}<link rel="icon" href="../favicon.png" />
    ${FONTS}
    ${o.css}${o.ads ? `\n    <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE}" crossorigin="anonymous"></script>` : ''}
  </head>
  <body class="text-zinc-100">
    <header class="border-b border-white/[.06]">
      <div class="max-w-4xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
        <a href="../" class="flex items-center gap-2.5" title="Về trang chủ Rạp 0512">
          <img src="../icon-192.png" alt="" class="w-9 h-9 rounded-[10px] ring-1 ring-gold/30" />
          <span class="wm text-[26px]"><span class="rap gold-text">RẠP</span><span class="num gold-text">0512</span></span>
        </a>
        <a href="../" class="glass inline-flex items-center min-h-11 px-4 rounded-full text-sm font-medium">Xem phim</a>
      </div>
    </header>
${o.body}
    <footer class="border-t border-white/[.06]">
      <div class="max-w-4xl mx-auto px-5 py-8 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500">
        <span>© 2026 LocNguyen · Rạp 0512</span>
        <nav class="flex flex-wrap gap-x-4"><a href="../" class="py-2 hover:text-gold-soft">Trang chủ</a><a href="./" class="py-2 hover:text-gold-soft">Danh sách phim</a><a href="../gioi-thieu.html" class="py-2 hover:text-gold-soft">Giới thiệu</a><a href="../chinh-sach-quyen-rieng-tu.html" class="py-2 hover:text-gold-soft">Chính sách quyền riêng tư</a></nav>
      </div>
    </footer>
  </body>
</html>
`
}

export function buildFilmSite({ videos, channels, reviews, css }: { videos: Video[]; channels: Ch[]; reviews: Record<string, string>; css: string }): FilmSite {
  const ch = new Map(channels.map(c => [c.id, c]))
  const chName = (id: string) => ch.get(id)?.name ?? 'YouTube'
  const groups = [...buildGroups(videos).groups.values()].sort((a, b) => b.latest.localeCompare(a.latest))

  type Film = { g: Group; slug: string; head: Video; genres: string[]; review?: string }
  const used = new Set<string>()
  const films: Film[] = groups.map(g => {
    const head = g.main[0] ?? g.all[0]
    const slug = slugFor(g.key, head.name)
    const genres = [...new Set(g.main.flatMap(v => genresOf(norm(v.title))).concat(head.kind === 'hoathinh' ? ['hoathinh'] : []))]
    const rk = [slug, ...g.all.map(v => v.id)].find(k => reviews[k] != null)
    if (rk) used.add(rk)
    return { g, slug, head, genres, review: rk ? reviews[rk] : undefined }
  })
  const unmatched = Object.keys(reviews).filter(k => !used.has(k))

  const row = (g: Group, v: Video) => {
    const label = partLabel(g, v), sub = subtitle(v)
    return `<li class="flex gap-3 sm:gap-4 items-start">
          <a href="${watch(v.id)}" class="relative shrink-0 w-32 sm:w-44 aspect-video rounded-xl overflow-hidden bg-white/5 ring-1 ring-white/10" aria-label="Xem ${esc(label || v.name)}">
            <img src="${thumb(v.id)}" alt="" loading="lazy" class="w-full h-full object-cover" />
          </a>
          <div class="min-w-0 flex-1">
            ${label ? `<p class="eyebrow text-gold/80">${esc(label)}</p>` : ''}
            <a href="${watch(v.id)}" class="block mt-0.5 text-sm sm:text-base font-semibold leading-snug text-zinc-100 hover:text-gold-soft [overflow-wrap:anywhere]">${esc(v.title)}</a>
            ${sub ? `<p class="mt-1 text-xs text-zinc-400 line-clamp-2">${esc(sub)}</p>` : ''}
            <p class="mt-1 text-xs text-zinc-500">${esc(chName(v.ch))} · ${date(v.pub)} · <a href="${yt(v.id)}" target="_blank" rel="noopener" class="inline-block py-1 hover:text-gold-soft">YouTube ↗</a></p>
          </div>
        </li>`
  }

  const files = films.map(f => {
    const { g, head } = f
    const [flag, cname] = COUNTRY[head.country] ?? COUNTRY.khac
    const kind = KIND[head.kind ?? 'nguoi']
    const gl = GENRES.filter(x => f.genres.includes(x.id))
    const chs = g.chs.map(chName)
    const sub = subtitle(head)
    const related = films.filter(o => o !== f && o.head.country === head.country)
      .map(o => ({ o, s: o.genres.filter(x => f.genres.includes(x)).length * 2 + (o.review ? 1 : 0) }))
      .filter(x => x.s > 0 || !f.genres.length).sort((a, b) => b.s - a.s || b.o.g.latest.localeCompare(a.o.g.latest)).slice(0, 8).map(x => x.o)
    const n = g.main.length
    const desc = f.review ? cut(plain(f.review), 155)
      : cut(`${g.name}: ${n > 1 ? `${n} video review, tóm tắt` : 'video review, tóm tắt'} phim ${cname}${gl.length ? ` (${gl.map(x => x.label).join(', ')})` : ''} từ ${chs.join(', ')}. Xem liền mạch tại Rạp 0512.`, 160)

    const body = `
    <main class="max-w-4xl mx-auto px-5 py-8 pb-16">
      <nav class="text-xs text-zinc-500 flex flex-wrap gap-1.5" aria-label="Đường dẫn"><a href="../" class="hover:text-gold-soft">Rạp 0512</a><span>›</span><a href="./" class="hover:text-gold-soft">Phim</a><span>›</span><span class="text-zinc-400">${flag} Phim ${esc(cname)}</span></nav>

      <section class="mt-5 grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-6 items-start">
        <a href="${watch(head.id)}" class="group relative block aspect-video rounded-2xl overflow-hidden bg-white/5 ring-1 ring-white/10">
          <img src="${thumb(head.id, 'hqdefault')}" alt="${esc(g.name)}" class="w-full h-full object-cover group-hover:scale-[1.03] transition duration-500" />
          <span class="absolute inset-0 grid place-items-center bg-black/25"><span class="gold-bg w-14 h-14 rounded-full grid place-items-center text-xl shadow-lg" aria-hidden="true">▶</span></span>
        </a>
        <div class="min-w-0">
          <p class="eyebrow text-gold/80">${flag} Phim ${esc(cname)} · ${kind}</p>
          <h1 class="font-display text-3xl sm:text-4xl font-black leading-tight tracking-tight mt-2 [overflow-wrap:anywhere]">${esc(g.name)}</h1>
          ${sub ? `<p class="mt-2 text-zinc-400">${esc(sub)}</p>` : ''}
          ${gl.length ? `<ul class="mt-3 flex flex-wrap gap-1.5">${gl.map(x => `<li class="px-2.5 py-1 rounded-full bg-white/[.07] ring-1 ring-white/10 text-xs">${x.icon} ${x.label}</li>`).join('')}</ul>` : ''}
          <p class="mt-3 text-sm text-zinc-400">${n > 1 ? `${n} phần` : '1 video'} · ${chs.length > 1 ? `${chs.length} kênh` : esc(chs[0])} · cập nhật ${date(g.latest)}</p>
          <div class="mt-5 flex flex-wrap gap-2">
            <a href="${watch(head.id)}" class="gold-bg inline-flex items-center gap-2 min-h-11 px-5 rounded-xl font-bold hover:brightness-110">▶ Xem trong Rạp</a>
            <a href="${yt(head.id)}" target="_blank" rel="noopener" class="glass inline-flex items-center min-h-11 px-4 rounded-xl text-sm font-medium">Xem trên YouTube</a>
          </div>
        </div>
      </section>
${f.review ? `
      <section class="mt-10">
        <h2 class="font-display text-2xl font-black">Nhận xét của Rạp</h2>
        <div class="doc mt-2">${md(f.review)}</div>
      </section>
` : ''}
      <section class="mt-10">
        <h2 class="font-display text-2xl font-black">${n > 1 ? `Các phần review (${n})` : 'Video review'}</h2>
        <ol class="mt-4 space-y-4">
        ${g.main.map(v => row(g, v)).join('\n        ')}
        </ol>
        ${g.old.length ? `<details class="mt-5"><summary class="cursor-pointer text-sm text-zinc-400 py-2">Bản cũ (${g.old.length})</summary><ol class="mt-3 space-y-4">${g.old.map(v => row(g, v)).join('\n')}</ol></details>` : ''}
        <p class="mt-6 text-xs text-zinc-500">Kênh làm review: ${g.chs.map(id => { const c = ch.get(id); return c?.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener" class="underline hover:text-gold-soft">${esc(c.name)}</a>` : esc(chName(id)) }).join(', ')}. Video và hình thu nhỏ thuộc về kênh gốc; Rạp chỉ phát qua trình phát chính thức của YouTube.</p>
      </section>
${related.length ? `
      <section class="mt-10">
        <h2 class="font-display text-2xl font-black">Phim ${esc(cname)} cùng gu</h2>
        <ul class="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
        ${related.map(o => `<li><a href="./${o.slug}.html" class="group block">
            <span class="block aspect-video rounded-xl overflow-hidden bg-white/5 ring-1 ring-white/10"><img src="${thumb(o.head.id)}" alt="" loading="lazy" class="w-full h-full object-cover group-hover:scale-[1.05] transition duration-500" /></span>
            <span class="block mt-1.5 text-sm leading-snug line-clamp-2 group-hover:text-gold-soft">${esc(o.g.name)}</span>
          </a></li>`).join('\n        ')}
        </ul>
      </section>
` : ''}
    </main>`
    return { file: `phim/${f.slug}.html`, html: shell({ title: `${g.name} · Review phim ${cname} · Rạp 0512`, desc, path: `phim/${f.slug}.html`, img: thumb(head.id, 'hqdefault'), index: !!f.review, ads: !!f.review, css, body }) }
  })

  // Trang danh sách: phim có nhận xét lên đầu, rồi theo nước, mới cập nhật trước
  const item = (f: Film) => `<li><a href="./${f.slug}.html" class="hover:text-gold-soft">${f.review ? '<span title="Có nhận xét">⭐</span> ' : ''}${esc(f.g.name)}</a>${f.g.main.length > 1 ? ` <span class="text-zinc-500">· ${f.g.main.length} phần</span>` : ''}</li>`
  const reviewed = films.filter(f => f.review)
  const sections = Object.entries(COUNTRY).map(([k, [flag, name]]) => [flag, name, films.filter(f => f.head.country === k)] as const).filter(([, , fs]) => fs.length)
  const indexBody = `
    <main class="max-w-4xl mx-auto px-5 py-10 pb-16">
      <p class="eyebrow text-gold/80">Danh sách phim</p>
      <h1 class="font-display text-4xl sm:text-5xl font-black tracking-tight mt-2">Tất cả phim ở Rạp</h1>
      <div class="doc mt-4">
        <p>${films.length} phim đang có video review, tóm tắt từ các kênh YouTube tiếng Việt, tự cập nhật mỗi 30 phút. Bấm vào tên phim để xem các phần và mở xem ngay trong rạp.</p>
        ${reviewed.length ? `<h2>⭐ Có nhận xét của Rạp (${reviewed.length})</h2><ul class="films">${reviewed.map(item).join('')}</ul>` : ''}
        <p>${sections.map(([flag, name, fs]) => `<a href="#${slugText(name)}">${flag} ${esc(name)} (${fs.length})</a>`).join(' · ')}</p>
        ${sections.map(([flag, name, fs]) => `<h2 id="${slugText(name)}">${flag} Phim ${esc(name)} (${fs.length})</h2>\n        <ul class="films">${fs.map(item).join('\n')}</ul>`).join('\n        ')}
      </div>
    </main>`
  files.push({ file: 'phim/index.html', html: shell({ title: 'Danh sách phim · Rạp 0512', desc: `${films.length} phim Hàn, Trung, Nhật, Âu Mỹ và anime có video review, tóm tắt tiếng Việt, tự cập nhật mỗi 30 phút.`, path: 'phim/', index: true, ads: false, css, body: indexBody }) })

  const today = new Date().toISOString().slice(0, 10)
  const urls = [['', today], ['gioi-thieu.html', ''], ['chinh-sach-quyen-rieng-tu.html', ''], ['phim/', today], ...reviewed.map(f => [`phim/${f.slug}.html`, f.g.latest.slice(0, 10)])]
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([p, d]) => `  <url><loc>${SITE}/${p}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`
  const robots = `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`
  // Danh sách gọn cho scripts/pick-film.mjs (chọn phim để viết nháp nhận xét)
  const list = films.map(f => ({ slug: f.slug, name: f.g.name, kind: f.head.kind ?? 'nguoi', country: f.head.country, videos: f.g.all.length, channels: f.g.chs.length,
    first: f.g.all.map(v => v.pub).sort()[0], latest: f.g.latest, reviewed: !!f.review }))
  // Câu trích ở thẻ trang chủ: mục "Cảm nhận của Rạp", không có thì lấy đoạn mở đầu bài
  const camOf = (md: string) => {
    const sec = md.split(/^## /m).find(s => s.startsWith('Cảm nhận'))
    return cut(plain(sec ? sec.replace(/^.*\n/, '') : md.split(/^## /m)[0]), 160)
  }
  const cards = reviewed.map(f => ({ slug: f.slug, name: f.g.name, vid: f.head.id, country: f.head.country, cam: camOf(f.review!) }))
  return { files, sitemap, robots, films: films.length, reviewed: reviewed.length, unmatched, list, cards }
}
