import { useEffect, useState, lazy, Suspense, type ComponentType } from 'react'
import { useAppStore } from './store/app'
import { AppShell } from './components/layout/AppShell'
import { HomeTab } from './components/tabs/home/HomeTab'
import { HomeSkeleton } from './components/tabs/HomeSkeleton'
import { dismissSplash } from './lib/splash'
import { setScreen } from './lib/errorReport'
import { whileReloading } from './lib/staleChunk'
import { Refused } from './lib/api'
import { onOtherTab, onSignedOut } from './lib/session'

// T3 — on demand (design-system tier table, roadmap 018 unit 5). Everything
// reached by an explicit destination change is a lazy chunk with no prefetch;
// Home is the only tab in the initial chunk, because it is the whole
// five-second answer. This is what keeps Recharts and dnd-kit out of T1.
const AdaptationsTab = lazy(() => import('./components/tabs/AdaptationsTab').then(whileReloading).then(m => ({ default: m.AdaptationsTab })))
const WeightsTab = lazy(() => import('./components/tabs/weights/WeightsTab').then(whileReloading).then(m => ({ default: m.WeightsTab })))
const CardioTab = lazy(() => import('./components/tabs/CardioTab').then(whileReloading).then(m => ({ default: m.CardioTab })))
const MobilityTab = lazy(() => import('./components/tabs/MobilityTab').then(whileReloading).then(m => ({ default: m.MobilityTab })))
const AccountTab = lazy(() => import('./components/tabs/AccountTab').then(whileReloading).then(m => ({ default: m.AccountTab })))
const ProfileTab = lazy(() => import('./components/tabs/ProfileTab').then(whileReloading).then(m => ({ default: m.ProfileTab })))
const SettingsTab = lazy(() => import('./components/tabs/SettingsTab').then(whileReloading).then(m => ({ default: m.SettingsTab })))
// Only a signed-out start ever draws it (RFC 0119).
const SignIn = lazy(() => import('./components/layout/SignIn').then(whileReloading).then(m => ({ default: m.SignIn })))

// Two addresses that somebody opens without the app: from an email, and from
// Google Play. They ask for nobody's rows (RFC 0119).
const PAGES: Partial<Record<string, ComponentType>> = {
  '/undo': lazy(() => import('./components/pages/UndoPage').then(whileReloading).then(m => ({ default: m.UndoPage }))),
  '/delete-account': lazy(() => import('./components/pages/DeleteAccountPage').then(whileReloading).then(m => ({ default: m.DeleteAccountPage }))),
}

// Body Weight and Donations folded onto Home 2026-08-31 (doctrine §5,
// roadmap 014): capture and correction moved into the T2 sheets, the
// destinations went. Habits, shelved by the same ledger, was deleted 2026-09-05
// (roadmap 035), and Water, folded with them, was deleted 2026-10-04 (RFC 0089)
// — three sections, one slot of R1 headroom.
type DrawerTab = 'Weights' | 'Cardio' | 'Mobility'
type Tab = 'Home' | 'Adaptations' | 'Account' | 'Profile' | 'Settings' | DrawerTab

function TabContent(
  { tab, setTab, focusMuscle }: { tab: Tab; setTab: (t: string, muscle?: string) => void; focusMuscle: string | null },
) {
  switch (tab) {
    case 'Home': return <HomeTab setTab={setTab} />
    case 'Adaptations': return <AdaptationsTab setTab={setTab} initialMuscle={focusMuscle} />
    case 'Weights': return <WeightsTab />
    case 'Cardio': return <CardioTab />
    case 'Mobility': return <MobilityTab />
    case 'Account': return <AccountTab />
    case 'Profile': return <ProfileTab focus={focusMuscle} />
    case 'Settings': return <SettingsTab />
    // Recovery, Donations and Body Weight have no tab — they are reads and
    // captures on Home — and Habits and Water have none because they are
    // deleted. Fall
    // back to Home so a stray section-config row left over in the DB can never
    // render a blank screen.
    default: return <HomeTab setTab={setTab} />
  }
}

export default function App() {
  const Page = PAGES[window.location.pathname]
  return Page ? <Suspense fallback={null}><SplashOut /><Page /></Suspense> : <Tekio />
}

function Tekio() {
  const [tab, setTab] = useState<Tab>('Home')
  // What a destination change carries with it: one muscle, so a gap tapped on
  // Home opens Adaptations already on that muscle (roadmap 064) instead of on
  // the tab's default; or a Profile card, so the readiness sheet's link opens
  // Profile on its method card (RFC 0092). Cleared by any navigation that omits it,
  // so the drawer and the bottom nav always land on the plain tab.
  const [focusMuscle, setFocusMuscle] = useState<string | null>(null)
  const loading = useAppStore(s => s.loading)
  const started = useAppStore(s => s.started)
  const bootstrap = useAppStore(s => s.bootstrap)
  const [signedOut, setSignedOut] = useState(false)

  useEffect(() => {
    // Where the emailed link of Supabase Auth kept its keys, until 2.2.
    try { localStorage.removeItem('tekio-auth') } catch { /* nothing kept, then */ }
    // The rows are asked for at once: only the API can tell whether somebody
    // is signed in here (RFC 0119). A no before they have come is a signed-out
    // start. A no after that is a session that ended, so the page starts again
    // clean, and no one's rows stay in memory behind the sign-in screen.
    const again = () => window.location.reload()
    const offs = [
      onSignedOut(() => { if (useAppStore.getState().started) again(); else setSignedOut(true) }),
      onOtherTab(again),
    ]
    bootstrap().catch(e => {
      // The sign-in's no is on the screen already; anything else is a fault.
      if (!(e instanceof Refused)) throw e
    })
    return () => offs.forEach(off => off())
  }, [])
  // Not before the rows: nothing may stand in the first paint's way.
  useEffect(() => {
    if (started) void import('./lib/auth').then(whileReloading).then(a => a.keepSession())
  }, [started])
  useEffect(() => { if (!loading && !signedOut) dismissSplash() }, [loading, signedOut])

  if (signedOut) {
    return (
      <Suspense fallback={null}>
        <SplashOut />
        <SignIn />
      </Suspense>
    )
  }

  const go = (t: string, muscle?: string) => {
    setScreen(t)
    setFocusMuscle(muscle ?? null)
    setTab(t as Tab)
  }

  return (
    <AppShell tab={tab} setTab={go}>
      {loading ? (
        <HomeSkeleton />
      ) : (
        // No router (roadmap 023). Navigation is `tab` state and always has
        // been: the single `path="*"` route this replaced rendered the same
        // thing for every address, and nothing ever called a navigation API.
        // React Router was 37 kB on first paint doing nothing. Real web
        // addresses — a link that opens on Adaptations, back between tabs —
        // would bring it back; that is ten lines here, not a rewrite.
        <Suspense fallback={<HomeSkeleton />}>
          <TabContent tab={tab} setTab={go} focusMuscle={focusMuscle} />
        </Suspense>
      )}
    </AppShell>
  )
}

/** The splash stays up until the screen beside this one is there to be drawn. */
function SplashOut() {
  useEffect(() => { dismissSplash() }, [])
  return null
}
