// Bộ icon nét mảnh dùng cho khung giao diện (nội dung phim vẫn dùng emoji cho vui mắt)
type P = { className?: string; fill?: boolean }
const S = ({ className = 'w-5 h-5', fill, children }: P & { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" className={className} fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
export const IPlay = (p: P) => <S {...p} fill><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" stroke="none" /></S>
export const ISearch = (p: P) => <S {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></S>
export const IHome = (p: P) => <S {...p}><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /></S>
export const IClock = (p: P) => <S {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></S>
export const IBookmark = (p: P) => <S {...p}><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z" /></S>
export const ICheck = (p: P) => <S {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></S>
export const ICheckCircle = (p: P) => <S {...p}><circle cx="12" cy="12" r="9" /><path d="m8 12.5 3 3 5-6" /></S>
export const IUser = (p: P) => <S {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></S>
export const IX = (p: P) => <S {...p}><path d="M6 6l12 12M18 6 6 18" /></S>
export const IChevL = (p: P) => <S {...p}><path d="m15 5-7 7 7 7" /></S>
export const IChevR = (p: P) => <S {...p}><path d="m9 5 7 7-7 7" /></S>
export const IChevD = (p: P) => <S {...p}><path d="m6 9 6 6 6-6" /></S>
export const ILayers = (p: P) => <S {...p}><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 13 9 5 9-5" /></S>
export const IGrid = (p: P) => <S {...p}><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></S>
export const IShuffle = (p: P) => <S {...p}><path d="M16 4h4v4M4 20 20 4M20 16v4h-4M15 15l5 5M4 4l5 5" /></S>
export const ICast = (p: P) => <S {...p}><path d="M3 17a4 4 0 0 1 4 4M3 13a8 8 0 0 1 8 8M3 9V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5" /></S>
export const IMoon = (p: P) => <S {...p}><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></S>
export const INext = (p: P) => <S {...p}><path d="M5 5v14l10-7zM19 5v14" /></S>
export const IBack = (p: P) => <S {...p}><path d="M19 12H5M11 6l-6 6 6 6" /></S>
export const IFilter = (p: P) => <S {...p}><path d="M4 6h16M7 12h10M10 18h4" /></S>
export const IInfo = (p: P) => <S {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.5v.5" /></S>
export const IStar = (p: P) => <S {...p}><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></S>
