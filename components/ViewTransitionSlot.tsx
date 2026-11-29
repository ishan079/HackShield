import React, { ViewTransition } from 'react'

export function ViewTransitionSlot({
  children,
  name,
}: {
  children: React.ReactNode
  name?: string
}) {
  return (
    <ViewTransition
      name={name}
      enter={{
        'nav-forward': 'nav-forward',
        'nav-back': 'nav-back',
        default: 'none',
      }}
      exit={{
        'nav-forward': 'nav-forward',
        'nav-back': 'nav-back',
        default: 'none',
      }}
      default="none"
    >
      {children}
    </ViewTransition>
  )
}
