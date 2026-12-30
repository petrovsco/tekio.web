import { useEffect, useRef, useState } from 'react'
import type { ProfileView } from '../../../types'
import { usePrefs } from '../../../store/prefs'
import { Card, SecTitle } from '../../ui/Card'
import { ReadFailed } from '../../ui/ReadFailed'

// How readiness is measured (RFC 0092): one choice of three, best first. The
// default is the best method the person has data for, which is not a taste
// switch (doctrine P4) — the choice is about which device they own. Home's
// readiness sheet links here, so the card can be opened directly.

const READINESS_CARD_ID = 'readiness-method'

function Pill({ tone, children }: { tone: 'ink' | 'signal' | 'plain'; children: string }) {
  const cls = tone === 'ink'
    ? 'bg-ink text-white border-ink'
    : tone === 'signal' ? 'text-signal border-signal' : 'text-ink-3 border-line'
  return (
    <span className={`text-[9px] font-bold tracking-[0.1em] uppercase px-[5px] py-[2px] rounded-[2px] border whitespace-nowrap ${cls}`}>
      {children}
    </span>
  )
}

/** The words are the API's (RFC 0118); the picked radio follows the tap, not
 *  the answer to it. */
export function ReadinessMethodCard({ focus, read, failed, onRetry }: {
  focus: boolean
  read: ProfileView['readiness'] | null
  failed: boolean
  onRetry: () => void
}) {
  const { readinessMethod, setReadinessMethod } = usePrefs()
  const [howTo, setHowTo] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const drawn = read !== null
  useEffect(() => {
    if (focus && drawn) ref.current?.scrollIntoView({ block: 'start' })
  }, [focus, drawn])

  return (
    <div ref={ref} id={READINESS_CARD_ID} className="scroll-mt-16">
      <Card>
        <SecTitle>Readiness</SecTitle>
        {failed && <ReadFailed what="Your readiness method" onRetry={onRetry} />}
        {read && <p className="text-xs text-ink-2 mb-2.5 leading-[1.4]">{read.status}</p>}
        <div role="radiogroup" aria-label="Readiness method" className="flex flex-col gap-1.5">
          {read?.methods.map(({ method, label, needs, chosen, tag }) => {
            const on = readinessMethod ? readinessMethod === method : chosen
            return (
              <div key={method}>
                <button
                  role="radio"
                  aria-checked={on}
                  onClick={() => setReadinessMethod(method)}
                  className={`w-full text-left grid grid-cols-[14px_1fr_auto] gap-x-2 gap-y-0.5 items-start px-2.5 py-2 rounded-[3px] border cursor-pointer ${on ? 'border-ink' : 'border-line'}`}
                >
                  <span
                    aria-hidden
                    className={`w-3 h-3 mt-0.5 rounded-full border-[1.5px] flex items-center justify-center ${on ? 'border-ink' : 'border-ink-4'}`}
                  >
                    {on && <span className="w-1.5 h-1.5 rounded-full bg-ink" />}
                  </span>
                  <span className="text-xs font-semibold">{label}</span>
                  <Pill tone={tag.tone}>{tag.text}</Pill>
                  <span className="col-start-2 col-span-2 text-[11px] leading-[1.4] text-ink-2">{needs}</span>
                </button>
                {on && method === 'overnight_hrv' && read.connect && (
                  <div className="mt-1 border border-line rounded-[3px] px-2.5 py-2 bg-paper text-[11px] leading-[1.45]">
                    {read.connect.text}
                    {read.connect.sources.map(src => (
                      <div key={src.name} className="flex justify-between gap-2 border-t border-hairline pt-1 mt-1 text-ink-2">
                        <span>{src.name}</span><span className="shrink-0">{src.state}</span>
                      </div>
                    ))}
                    <button
                      onClick={() => setHowTo(v => !v)}
                      aria-expanded={howTo}
                      className="mt-1.5 text-[11px] font-semibold border border-ink rounded-[3px] px-2.5 py-1 bg-white cursor-pointer"
                    >
                      {read.connect.title}
                    </button>
                    {howTo && (
                      <p className="mt-1.5 text-ink-2">{read.connect.how}</p>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
        {readinessMethod && (
          <button
            onClick={() => setReadinessMethod(null)}
            className="mt-2 text-[11px] text-ink-2 underline cursor-pointer"
          >
            Use the best method I have data for
          </button>
        )}
      </Card>
    </div>
  )
}
