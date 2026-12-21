import type { ButtonHTMLAttributes } from 'react'
import { Spinner } from '@/components/ui'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<Variant, string> = {
  primary: 'btn btn-sun',
  secondary: 'btn btn-paper',
  ghost: 'btn btn-ghost',
  danger: 'btn btn-coral',
}

export function Button({
  variant = 'primary',
  loading,
  className = '',
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  return (
    <button {...rest} disabled={disabled || loading} className={`${VARIANTS[variant]} ${className}`}>
      {loading && <Spinner small />}
      {children}
    </button>
  )
}
