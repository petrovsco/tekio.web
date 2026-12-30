// The anatomical figure's geometry, as the web draws it. The paths are the
// API's own (bodyMap.json, written beside the types by `npm run api:types`), so
// the zones a view names are the zones drawn here, and every client draws the
// same silhouette. GapMap (Home and the Adaptations drill-down, roadmap 031)
// owns the rendering.
import data from '../../../api/bodyMap.json'

export interface Zone {
  /** The muscle this zone is named after. */
  muscle: string
  /** Drawn on both sides of the body, or once as a centered shape. */
  mirrored: boolean
  d: string
}

type Figure = 'front' | 'back'

export const BODY_MAP = data as {
  /** Left half of the outline, closed along the centre seam; drawn twice (as
   *  is and through `mirror`) so the silhouette stays symmetric. */
  half: string
  mirror: { translateX: number; scaleX: number }
  head: { cx: number; cy: number; r: number }
  absLines: string
  /** Zones in paint order, deeper muscles first. */
  front: Zone[]
  back: Zone[]
  /** Where each figure sits in the map: its offset, and one scale for both. */
  figures: Record<Figure, { x: number; y: number }> & { scale: number }
  /** Callout anchor per muscle, in the figure's own space. */
  anchors: Record<string, { fig: Figure; x: number; y: number }>
}

export const HALF = BODY_MAP.half

export const MIRROR = `translate(${BODY_MAP.mirror.translateX},0) scale(${BODY_MAP.mirror.scaleX},1)`

/** Rectus abdominis segment detail (front only). */
export const ABS_LINES = BODY_MAP.absLines

export const FRONT_ZONES = BODY_MAP.front
export const BACK_ZONES = BODY_MAP.back
