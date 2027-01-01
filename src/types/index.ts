// Every type the app uses, by name. What the API answers and takes comes from
// its own description (../api/schema.ts, generated); a name the description
// does not give is read off the place it stands in. The app adds only what
// never leaves the screen.
import type { components, paths } from '../api/schema'

type Schemas = components['schemas']
type Ask<P extends keyof paths> = paths[P] extends { post: { requestBody: { content: { 'application/json': infer B } } } } ? B : never
type Query<P extends keyof paths> = paths[P] extends { get: { parameters: { query: infer Q } } } ? Q : never

// ─── What is logged and planned ──────────────────────────────────────────────

export type LiftSet = Schemas['LiftSet']
export type WeightEntry = Schemas['WeightEntry']
export type PlannedExercise = Schemas['PlannedExercise']
export type CardioEntry = Schemas['CardioEntry']
export type CardioType = CardioEntry['type']
export type CardioFormat = NonNullable<CardioEntry['format']>
export type SportEntry = Schemas['SportEntry']
export type MatchResult = NonNullable<SportEntry['result']>
export type PlannedSession = Schemas['PlannedSession']
export type PlannedKind = PlannedSession['kind']
export type SessionPlanPatch = Omit<PlannedSession, 'id' | 'plannedBy' | 'loggedAs'>
export type MobilityEntry = Schemas['MobilityEntry']
export type MobilityExercise = MobilityEntry['exercises'][number]
export type SleepEntry = Schemas['SleepEntry']
export type SleepQuality = NonNullable<SleepEntry['quality']>
export type ReadinessInput = Schemas['ReadinessInput']
export type CheckInAnswers = Schemas['CheckInAnswers']
export type DonationEntry = Schemas['DonationEntry']
export type HealthConsent = Schemas['HealthConsent']
export type BodyweightEntry = Schemas['BodyweightEntry']

/** A single sauna bout; the table a row came from is what tells the two apart,
 *  and these names are what the store, the edit modal and the db layer read. */
export type SaunaEntry = Schemas['ExposureBout']

/** A single cold-exposure / plunge bout. */
export type ColdEntry = Schemas['ExposureBout']

// ─── What the opening load brings beside them ────────────────────────────────

type StartRows = Schemas['StartRows']
export type ExerciseAlias = Schemas['ExerciseAlias']
export type SectionConfig = Schemas['Section']
export type AdaptationTargetMap = StartRows['adaptationTargets']
export type Adaptation = StartRows['exerciseAdaptations'][string]
export type WeekStartDay = Schemas['UserProfile']['weekStartDay']
export type HrMaxSource = NonNullable<Schemas['UserProfile']['hrMaxSource']>
export type ReadinessMethod = NonNullable<Schemas['UserProfile']['readinessMethod']>
export type ProfilePatch = Schemas['ProfilePatch']
export type SyncRun = Schemas['SyncRun']

// ─── The views the screens draw (RFC 0118) ───────────────────────────────────

export type HomeView = Schemas['HomeView']
export type QualityTile = Schemas['QualityTile']
export type MapCallout = Schemas['MapCallout']
export type ZoneFill = Schemas['ZoneFill']
export type Gauge = Schemas['Gauge']

export type AdaptationsView = Schemas['AdaptationsView']
export type MuscleQuality = keyof AdaptationsView['maps']
export type QualityMap = Schemas['QualityMap']
export type SpectrumBand = Schemas['SpectrumBand']
export type WholeBodyQuality = SpectrumBand['key']
export type HowToTrain = Schemas['HowToTrain']

export type ReadinessView = Schemas['ReadinessView']
export type ReadinessTrend = Schemas['ReadinessTrend']
export type TrendDay = ReadinessTrend['days'][number]

export type MuscleView = Schemas['MuscleView']
export type MuscleStanding = MuscleView['verdict']['standing']
export type MuscleDimension = Schemas['MuscleDimension']
export type MuscleWeek = Schemas['MuscleWeek']
export type QualitySessionRow = Schemas['QualitySessionRow']

export type CardioView = Schemas['CardioView']
export type CardioSessionRow = Schemas['CardioSessionRow']
export type CardioProgressView = Schemas['CardioProgressView']
export type CardioPoint = Schemas['CardioPoint']
export type CardioLens = Query<'/api/view/cardio/progress'>['lens']
export type TimeFrame = Schemas['CardioFrame']['frame']

export type MobilityView = Schemas['MobilityView']
export type ProfileView = Schemas['ProfileView']
export type WeekView = Schemas['WeekView']

export type WeightsView = Schemas['WeightsView']
export type LiftsView = Schemas['LiftsView']
export type LiftName = Schemas['LiftName']
export type MovementArea = Schemas['MovementArea']
export type PatternKey = MovementArea['choices'][number]['pattern']
export type LiftView = Schemas['LiftView']
export type LiftFill = Schemas['LiftFill']
export type FillFrom = LiftFill['from']
export type LiftRun = Schemas['LiftRun']
export type MuscleLiftsView = Schemas['MuscleLiftsView']
export type FinishLift = Ask<'/api/view/finish'>['lifts'][number]
export type FinishView = Schemas['FinishView']
export type OneRepMaxView = NonNullable<Schemas['OneRepMax']>

// ─── The app's own ───────────────────────────────────────────────────────────

interface SportTypeInfo {
  name: string
  hasCompetitor: boolean
  hasTeammate: boolean
}

/** What a brand-new sport needs beyond its name — the rest of {@link SportTypeInfo}. */
export type NewSportFlags = Omit<SportTypeInfo, 'name'>

export interface AppState {
  weights: WeightEntry[]
  bodyweight: BodyweightEntry[]
  cardio: CardioEntry[]
  mobility: MobilityEntry[]
  sports: SportEntry[]
  sportTypes: SportTypeInfo[]
  donations: DonationEntry[]
  sleep: SleepEntry[]
  sauna: SaunaEntry[]
  cold: ColdEntry[]
  muscleGroups: StartRows['muscleGroups']
  exerciseMuscles: StartRows['exerciseMuscles']
}

export type EditModalTarget =
  | { type: 'weight'; record: WeightEntry }
  | { type: 'weight-superset'; record: WeightEntry[] }
  | { type: 'bodyweight'; record: BodyweightEntry }
  | { type: 'cardio'; record: CardioEntry }
  | { type: 'mobility'; record: MobilityEntry }
  | { type: 'sport'; record: SportEntry }
  | { type: 'donation'; record: DonationEntry }
  | { type: 'sleep'; record: SleepEntry }
  | { type: 'sauna'; record: SaunaEntry }
  | { type: 'cold'; record: ColdEntry }
