import React from 'react'
import { ShieldCheck } from 'lucide-react'

/** All-caps mono badge. "emerald" is the GUARANTEED FIT fill, "mint" is the quiet pill. */
export function StatusBadgeMono({
  children,
  tone = 'emerald',
  icon = false,
  className = '',
}: {
  children: React.ReactNode
  tone?: 'emerald' | 'mint'
  icon?: boolean
  className?: string
}) {
  const toneClass =
    tone === 'emerald'
      ? 'bg-dcp-emerald-badge text-white'
      : 'border border-dcp-emerald/20 bg-dcp-mint text-dcp-emerald'
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-dcp-mono text-[11px] font-medium uppercase leading-none tracking-[0.08em] tabular-nums ${toneClass} ${className}`}
    >
      {icon && <ShieldCheck className="h-3 w-3" aria-hidden="true" />}
      {children}
    </span>
  )
}

export default StatusBadgeMono
