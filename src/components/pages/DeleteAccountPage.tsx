import { PlainPage } from '../layout/PlainPage'
import { SecTitle } from '../ui/Card'

// RFC 0119 — how an account is deleted, for somebody who no longer has the app.
// Google Play asks for this address, and shows it beside the app.

const TEXT = 'text-xs text-ink-2 leading-[1.5]'

export function DeleteAccountPage() {
  return (
    <PlainPage under="Delete your account">
      <div>
        <SecTitle>How</SecTitle>
        <ol className={`${TEXT} list-decimal pl-4 flex flex-col gap-1`}>
          <li><a href="/" className="font-semibold text-ink underline">Open Tekiō</a> here or in the app, and sign in with your email.</li>
          <li>Press More, then My account.</li>
          <li>Press Delete account. If we ask whether it is you, use your passkey, or type the code we send to your email.</li>
        </ol>
      </div>
      <div>
        <SecTitle>What is deleted</SecTitle>
        <p className={TEXT}>
          Your email address, your passkeys, your profile, and everything you logged or synced: training, sleep, body weight, readiness,
          sauna, cold, donations and plans. It happens at once, and cannot be taken back. Export your data in Settings
          first if you want a copy.
        </p>
      </div>
      <div>
        <SecTitle>What is kept</SecTitle>
        <p className={TEXT}>Reports of errors in the app. They describe a fault, and nothing in them says whose it was.</p>
      </div>
    </PlainPage>
  )
}
