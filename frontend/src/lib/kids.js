// StuFit Kids: what a child's account may see and do (views/kids). A kid account is a flag the
// admin sets on the server (user.kid, api/server.js POST /api/admin/user/kid). Everything else
// here is pure and tested beside it (kids.test.js).
//
// The parent builds the routines from their own account, as the kid's trainer (docs/TRAINERS.md,
// "Plans & routines: Change directly"). The kid swaps or skips an exercise on the day, within the
// kid-safe list below, so a disliked exercise never becomes an argument.
import { allExercises } from './exercises.js'
import { relatedSubstitutes, suggestedSubstitutes } from './exercise-substitutes.js'

// Equipment a 9-year-old can use at home without a spotter: their own weight, light dumbbells,
// bands, a ball, a rope. Nothing loaded on the spine, no machines, no barbells.
export const KID_EQUIPMENT = new Set([
  'body weight', 'dumbbell', 'band', 'resistance band', 'kettlebell', 'stability ball', 'medicine ball',
  'bosu ball', 'rope', 'roller', 'massage ball',
])

// Movement types that stay out even with allowed equipment.
const KID_NOT_CATEGORIES = new Set(['olympic', 'combat'])

// Names that mean a loaded or advanced movement even on body weight or dumbbells.
const KID_NOT_WORDS = /\b(weighted|pistol|handstand|muscle[- ]up|one[- ]arm push|clean|snatch|jerk|deadlift|good morning|hip thrust|turkish get)\b/i

/** Can this catalogue exercise be in a kid's workout? Custom exercises are the parent's call: yes. */
export function isKidSafe(ex) {
  if (!ex) return false
  if (ex.custom) return true
  if (!KID_EQUIPMENT.has(ex.eq)) return false
  if (KID_NOT_CATEGORIES.has(ex.cat)) return false
  if (KID_NOT_WORDS.test(ex.n || '')) return false
  return true
}

/** The kid-safe part of the library, custom exercises included. */
export function kidExercises(S) {
  return allExercises(S).filter(isKidSafe)
}

/**
 * Up to `n` exercises a kid may swap `ex` for: the catalogue's own substitutes first, then the
 * same muscle and type, all kid-safe and none already in the workout (`usedIds`).
 */
export function kidAlternatives(S, ex, usedIds = [], n = 3) {
  if (!ex) return []
  const used = new Set(usedIds)
  const pool = kidExercises(S).filter(e => e.id !== ex.id && !used.has(e.id))
  const out = []
  const add = list => { for (const e of list) if (out.length < n && !out.some(o => o.id === e.id)) out.push(e) }
  add(suggestedSubstitutes(pool, ex))
  add(relatedSubstitutes(pool, ex))
  if (out.length < n) add(pool.filter(e => e.tg === ex.tg && e.cat === ex.cat))
  if (out.length < n) add(pool.filter(e => e.bp === ex.bp && e.cat === ex.cat))
  return out.slice(0, n)
}

/** The parent PIN: four to six digits. Stored as typed in the synced state (a gate, not a secret). */
export const isPin = v => typeof v === 'string' && /^[0-9]{4,6}$/.test(v)

/** Stars: one per finished workout, ever. Simple on purpose: every workout counts the same. */
export function kidStars(S) {
  return Array.isArray(S?.workouts) ? S.workouts.length : 0
}

/** The entry a kid is on: the first with a set still to do, or null when all are done. */
export function kidCurrentIndex(active) {
  const entries = active?.entries || []
  const i = entries.findIndex(e => (e.sets || []).some(s => !s.done))
  return i < 0 ? null : i
}

/** The next set to do in an entry (index), or null. */
export function kidNextSet(entry) {
  const i = (entry?.sets || []).findIndex(s => !s.done)
  return i < 0 ? null : i
}

/** A replacement entry for a swap: the same sets to do, nothing logged, the new exercise. */
export function kidSwapEntry(entry, ex) {
  return {
    ...entry,
    id: ex.id,
    target: { ...(entry.target || {}), id: ex.id },
    sets: (entry.sets || []).map(s => ({ ...s, done: false, at: undefined })),
    swappedFrom: entry.swappedFrom || entry.id,
  }
}
