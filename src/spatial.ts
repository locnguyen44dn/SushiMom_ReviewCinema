// Điều hướng bằng phím mũi tên trên remote TV: nhảy tới phần tử gần nhất theo hướng bấm.
const DIRS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }

export function enableSpatialNav() {
  document.addEventListener('keydown', e => {
    const d = DIRS[e.key]
    if (!d) return
    const a = document.activeElement as HTMLElement | null
    if (a?.tagName === 'INPUT' && d[0] !== 0) return
    const scope = document.querySelector('[data-modal]') ?? document
    const els = [...scope.querySelectorAll<HTMLElement>('button, a[href], input, select')].filter(el => el.offsetParent !== null)
    if (!a || !els.includes(a)) { els[0]?.focus(); e.preventDefault(); return }
    const r = a.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2
    let best: HTMLElement | null = null, bs = Infinity
    for (const el of els) {
      if (el === a) continue
      const q = el.getBoundingClientRect()
      const dx = q.x + q.width / 2 - cx, dy = q.y + q.height / 2 - cy
      const along = dx * d[0] + dy * d[1]
      if (along <= 1) continue
      const s = along + Math.abs(dx * d[1] + dy * d[0]) * 2
      if (s < bs) { bs = s; best = el }
    }
    if (best) { e.preventDefault(); best.focus(); best.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }
  })
}
