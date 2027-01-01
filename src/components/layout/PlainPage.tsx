import type { ReactNode } from 'react'

/** A page outside the app, for somebody who is not signed in: the name, and one
 *  narrow column. */
export function PlainPage({ under, children }: { under: string; children: ReactNode }) {
  return (
    <div className="min-h-svh flex flex-col items-center justify-center px-4 py-8 bg-paper">
      <div className="w-full max-w-[340px] flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <p className="text-[15px] font-bold tracking-[0.14em] text-ink">TEKIŌ</p>
          <p className="text-xs text-ink-2 leading-[1.4]">{under}</p>
        </div>
        {children}
      </div>
    </div>
  )
}
