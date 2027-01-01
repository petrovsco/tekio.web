import { useEffect, useState } from 'react'
import { ChangeEmail, DeleteAccount } from './account/AccountSheets'
import { endDevice, endOtherDevices, loadAccount, type Account } from '../../lib/auth'
import { useAppStore } from '../../store/app'
import { fmtDate } from '../../lib/utils'
import { Card, SecTitle } from '../ui/Card'
import { Btn } from '../ui/Button'

// My account (RFC 0119): the address that signs in, every device signed in to
// it, and the end of it all. A device ended here is refused on its next request.

type Device = Account['devices'][number]

/** The moment's day where the person is; en-CA writes it as YYYY-MM-DD. */
const day = (at: string) => fmtDate(new Date(at).toLocaleDateString('en-CA'), { midSentence: true })

export function AccountTab() {
  const [account, setAccount] = useState<Account | null>(null)
  const [failed, setFailed] = useState(false)
  /** The device being signed out, 'others' for all of them. */
  const [ending, setEnding] = useState<string | null>(null)
  const [open, setOpen] = useState<'email' | 'delete' | null>(null)
  const setToast = useAppStore(s => s.setToast)

  const load = () => loadAccount().then(setAccount, () => setFailed(true))
  useEffect(() => { void load() }, [])

  const end = async (which: string, call: () => Promise<void>, ok: string) => {
    setEnding(which)
    try {
      await call()
      await load()
      setToast(ok)
    } catch {
      setToast('Could not sign it out. Check your connection and try again.')
    } finally {
      setEnding(null)
    }
  }

  if (!account) {
    return failed
      ? (
        <div className="text-ink">
          <p className="text-xs leading-[1.4] text-ink-2">Your account could not be read from the server.</p>
          <Btn small onClick={() => { setFailed(false); void load() }} className="mt-2">Try again</Btn>
        </div>
      )
      : null
  }

  const devices = [...account.devices].sort((a, b) => Number(b.thisOne) - Number(a.thisOne))
  const others = devices.length - 1

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <SecTitle>Email</SecTitle>
        <p className="text-xs font-semibold text-ink break-words">{account.email}</p>
        <p className="text-xs text-ink-2 mt-1 mb-2.5 leading-[1.4]">Your sign-in codes go here.</p>
        <Btn small variant="secondary" onClick={() => setOpen('email')}>Change email</Btn>
      </Card>

      <div>
        <SecTitle>Signed-in devices</SecTitle>
        <div className="flex flex-col gap-1.5">
          {devices.map(d => (
            <DeviceRow
              key={d.id}
              device={d}
              busy={ending !== null}
              onEnd={() => end(d.id, () => endDevice(d.id), 'Signed out there.')}
            />
          ))}
        </div>
        {others > 0 && (
          <>
            <p className="text-xs text-ink-2 my-2.5 leading-[1.4]">
              Something you do not know? Sign it out. Nobody gets back in without a new code from your email.
            </p>
            {others > 1 && (
              <Btn
                variant="secondary"
                disabled={ending !== null}
                onClick={() => end('others', endOtherDevices, 'Signed out everywhere else.')}
              >
                {ending === 'others' ? 'Signing out…' : 'Sign out all other devices'}
              </Btn>
            )}
          </>
        )}
      </div>

      <div>
        <SecTitle>Delete account</SecTitle>
        <p className="text-xs text-ink-2 mb-2.5 leading-[1.4]">Your account and everything you logged, at once and for good.</p>
        <Btn small variant="secondary" onClick={() => setOpen('delete')}>Delete account</Btn>
      </div>

      {open === 'email' && (
        <ChangeEmail
          email={account.email}
          onClose={() => setOpen(null)}
          onChanged={() => {
            setOpen(null)
            setToast('Email changed. Your other devices were signed out.')
            void load()
          }}
        />
      )}
      {open === 'delete' && <DeleteAccount email={account.email} onClose={() => setOpen(null)} />}
    </div>
  )
}

function DeviceRow({ device, busy, onEnd }: { device: Device; busy: boolean; onEnd: () => void }) {
  return (
    <div className="bg-white border border-line rounded-[3px] px-2.5 py-2 flex items-center justify-between gap-2.5">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink break-words">{device.name}</p>
        <p className="text-[11px] text-ink-2 leading-[1.4]">
          {[
            device.place,
            `signed in ${day(device.signedInAt)}`,
            !device.thisOne && `last used ${day(device.lastSeenAt)}`,
          ].filter(Boolean).join(' · ')}
        </p>
      </div>
      {device.thisOne
        ? <span className="text-[11px] text-ink-3 shrink-0">This device</span>
        : <Btn small variant="secondary" disabled={busy} onClick={onEnd} className="shrink-0" aria-label={`Sign out ${device.name}`}>Sign out</Btn>}
    </div>
  )
}
