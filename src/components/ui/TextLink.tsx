import type { ButtonHTMLAttributes } from 'react'

/** Ação secundária, em texto sublinhado. */
export function TextLink({ className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...rest} className={`py-1 text-sm font-bold underline ${className || 'text-paper/85'}`} />
}
