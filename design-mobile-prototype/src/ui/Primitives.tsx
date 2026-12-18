import type { ReactNode } from 'react'

export function PhoneViewport({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-[100dvh] w-full flex justify-center bg-zinc-300/80">
      <div className="w-full max-w-[430px] min-h-[100dvh] bg-ink-50 shadow-2xl shadow-ink-900/10 relative flex flex-col">
        {children}
      </div>
    </div>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl bg-white p-4 shadow-soft border border-ink-100/80 ${className}`}>{children}</div>
  )
}

export function Badge({ children, variant = 'neutral' }: { children: ReactNode; variant?: 'neutral' | 'premium' | 'alert' }) {
  const styles =
    variant === 'premium'
      ? 'bg-amber-50 text-amber-800 border-amber-200/80'
      : variant === 'alert'
        ? 'bg-rose-50 text-rose-800 border-rose-200/80'
        : 'bg-ink-100 text-ink-600 border-ink-200/60'
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${styles}`}>
      {children}
    </span>
  )
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="text-[11px] font-semibold uppercase tracking-widest text-ink-400 mb-2">{children}</p>
}

export function Money({ amount, muted }: { amount: string; muted?: boolean }) {
  return <span className={`font-semibold tabular-nums tracking-tight ${muted ? 'text-ink-400' : 'text-ink-900'}`}>{amount}</span>
}
