// Pháo giấy vàng / xanh / hồng cho chế độ sinh nhật. Tự dọn sau ~5 giây.
const COLORS = ['#e8c26b', '#f3d68a', '#fff3c4', '#1f8a57', '#7cc46a', '#f0789a', '#ffffff']

export function confetti(count = 170) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const c = document.createElement('canvas')
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:90'
  document.body.appendChild(c)
  const dpr = Math.min(2, devicePixelRatio || 1)
  const W = (c.width = innerWidth * dpr), H = (c.height = innerHeight * dpr)
  const ctx = c.getContext('2d')!
  const ps = Array.from({ length: count }, (_, i) => {
    const left = i % 2 === 0
    return {
      x: left ? 0 : W, y: H * (.55 + Math.random() * .25),
      vx: (left ? 1 : -1) * (6 + Math.random() * 10) * dpr, vy: -(14 + Math.random() * 14) * dpr,
      w: (6 + Math.random() * 6) * dpr, h: (9 + Math.random() * 8) * dpr,
      r: Math.random() * 6, vr: (Math.random() - .5) * .35, color: COLORS[i % COLORS.length], round: Math.random() < .3,
    }
  })
  const t0 = performance.now()
  const step = (t: number) => {
    const age = t - t0
    ctx.clearRect(0, 0, W, H)
    ctx.globalAlpha = age > 4000 ? Math.max(0, 1 - (age - 4000) / 1000) : 1
    for (const p of ps) {
      p.vy += .45 * dpr; p.vx *= .985; p.vy *= .985
      p.x += p.vx; p.y += p.vy; p.r += p.vr
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.color
      if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, 7); ctx.fill() }
      else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)) + 2)
      ctx.restore()
    }
    if (age < 5000) requestAnimationFrame(step); else c.remove()
  }
  requestAnimationFrame(step)
}
