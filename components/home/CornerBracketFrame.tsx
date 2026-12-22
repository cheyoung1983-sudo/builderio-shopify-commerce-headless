import React from 'react'

type Tone = 'light' | 'dark' | 'photo'

const TONE_CLASS: Record<Tone, string> = {
  light: 'border-dcp-ink/20',
  dark: 'border-dcp-emerald-bright/40',
  photo: 'border-white/40',
}

/** 1px hairline corner registration brackets (12px legs). Decorative only. */
export function CornerBracketFrame({
  tone = 'light',
  className = '',
}: {
  tone?: Tone
  className?: string
}) {
  const edge = `absolute h-3 w-3 ${TONE_CLASS[tone]}`
  return (
    <div aria-hidden="true" className={`dcp-bracket-draw pointer-events-none absolute inset-6 ${className}`}>
      <span className={`${edge} left-0 top-0 border-l border-t`} />
      <span className={`${edge} right-0 top-0 border-r border-t`} />
      <span className={`${edge} bottom-0 left-0 border-b border-l`} />
      <span className={`${edge} bottom-0 right-0 border-b border-r`} />
    </div>
  )
}

export default CornerBracketFrame
