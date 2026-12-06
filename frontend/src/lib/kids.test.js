import { describe, it, expect } from 'vitest'
import { isKidSafe, kidExercises, kidAlternatives, isPin, kidStars, kidCurrentIndex, kidNextSet, kidSwapEntry } from './kids.js'
import { EXIDX } from './exercises.js'

const S = { workouts: [], customEx: [] }

describe('isKidSafe', () => {
  it('allows body weight, dumbbells and bands', () => {
    expect(isKidSafe({ id: 'a', n: 'push-up', eq: 'body weight', cat: 'calisthenics' })).toBe(true)
    expect(isKidSafe({ id: 'b', n: 'dumbbell curl', eq: 'dumbbell', cat: 'strength' })).toBe(true)
    expect(isKidSafe({ id: 'c', n: 'band pull apart', eq: 'band', cat: 'strength' })).toBe(true)
  })
  it('keeps barbells, machines and loaded movements out', () => {
    expect(isKidSafe({ id: 'd', n: 'barbell squat', eq: 'barbell', cat: 'strength' })).toBe(false)
    expect(isKidSafe({ id: 'e', n: 'leg press', eq: 'leverage machine', cat: 'strength' })).toBe(false)
    expect(isKidSafe({ id: 'f', n: 'dumbbell clean', eq: 'dumbbell', cat: 'strength' })).toBe(false)
    expect(isKidSafe({ id: 'g', n: 'weighted pull-up', eq: 'weighted', cat: 'strength' })).toBe(false)
    expect(isKidSafe({ id: 'h', n: 'dumbbell snatch', eq: 'dumbbell', cat: 'olympic' })).toBe(false)
  })
  it('leaves a custom exercise to the parent', () => {
    expect(isKidSafe({ id: 'u1', n: 'bear crawl', custom: true })).toBe(true)
  })
  it('the real catalogue: the bench press is out, a push-up is in', () => {
    expect(isKidSafe(EXIDX['0025'])).toBe(false)
    const pushUp = kidExercises(S).find(e => e.n === 'push-up')
    expect(pushUp).toBeTruthy()
  })
})

describe('kidAlternatives', () => {
  it('offers three kid-safe exercises for the same muscle, none already in the workout', () => {
    const pushUp = kidExercises(S).find(e => e.n === 'push-up')
    const alts = kidAlternatives(S, pushUp, ['0025'])
    expect(alts.length).toBe(3)
    for (const a of alts) {
      expect(isKidSafe(a)).toBe(true)
      expect(a.id).not.toBe(pushUp.id)
    }
    const used = kidAlternatives(S, pushUp, alts.map(a => a.id))
    expect(used.some(a => alts.some(b => b.id === a.id))).toBe(false)
  })
  it('nothing for nothing', () => {
    expect(kidAlternatives(S, null)).toEqual([])
  })
})

describe('the parent PIN and stars', () => {
  it('a PIN is four to six digits', () => {
    expect(isPin('1234')).toBe(true)
    expect(isPin('123456')).toBe(true)
    expect(isPin('123')).toBe(false)
    expect(isPin('12a4')).toBe(false)
    expect(isPin(1234)).toBe(false)
  })
  it('one star per workout', () => {
    expect(kidStars({ workouts: [{}, {}, {}] })).toBe(3)
    expect(kidStars({})).toBe(0)
  })
})

describe('the workout walk', () => {
  const active = { entries: [
    { id: 'a', sets: [{ done: true }, { done: true }] },
    { id: 'b', sets: [{ done: true }, { done: false }, { done: false }] },
    { id: 'c', sets: [{ done: false }] },
  ] }
  it('finds the exercise and the set to do', () => {
    expect(kidCurrentIndex(active)).toBe(1)
    expect(kidNextSet(active.entries[1])).toBe(1)
    expect(kidNextSet(active.entries[0])).toBe(null)
    expect(kidCurrentIndex({ entries: [{ id: 'a', sets: [{ done: true }] }] })).toBe(null)
  })
  it('a swap keeps the sets to do and remembers what it replaced', () => {
    const e = { id: 'b', rid: 'r1', target: { id: 'b', sets: 2, reps: 10 }, sets: [{ done: true, at: 5, r: 10 }, { done: false, r: 10 }] }
    const s = kidSwapEntry(e, { id: 'z' })
    expect(s.id).toBe('z')
    expect(s.rid).toBe('r1')
    expect(s.target.id).toBe('z')
    expect(s.sets.map(x => x.done)).toEqual([false, false])
    expect(s.swappedFrom).toBe('b')
    expect(kidSwapEntry(s, { id: 'y' }).swappedFrom).toBe('b')
  })
})
