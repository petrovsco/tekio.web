import { Btn } from './Button'

/** Said where a view belongs when it could not be read, with a way to ask
 *  again: never an empty record in its place. */
export function ReadFailed({ what, onRetry, className }: { what: string; onRetry: () => void; className?: string }) {
  return (
    <div className={className}>
      <p className="text-xs leading-[1.4] text-ink-2">{what} could not be read from the server.</p>
      <Btn small onClick={onRetry} className="mt-2">Try again</Btn>
    </div>
  )
}
