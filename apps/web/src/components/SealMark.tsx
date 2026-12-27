export function SealMark({ className = "" }: { className?: string }) {
  return <svg viewBox="0 0 40 40" width="40" height="40" className={className} aria-hidden="true" fill="none">
    <path d="M20 2 37 12v16L20 38 3 28V12L20 2Z" fill="currentColor"/>
    <path d="m10 14 10 6 10-6M10 26l10-6 10 6M20 9v4m0 14v4" stroke="var(--seal-mark-cut,#ffffff)" strokeWidth="2.5" strokeLinecap="square" strokeLinejoin="round"/>
  </svg>;
}
