import type { ComponentProps } from 'react'

interface ButtonProps extends ComponentProps<'button'> {
  /** `primary` is the one action that the screen is for. */
  variant?: 'primary' | 'secondary'
}

/** The button of the whole app, always large enough for a finger. */
export function Button({ variant = 'secondary', className = '', ...props }: ButtonProps) {
  const colors =
    variant === 'primary'
      ? 'bg-pine text-on-pine hover:underline'
      : 'border border-control text-ink hover:bg-bar'
  return (
    <button
      type="button"
      className={`min-h-11 rounded px-5 font-bold underline-offset-4 ${colors} ${className}`}
      {...props}
    />
  )
}
