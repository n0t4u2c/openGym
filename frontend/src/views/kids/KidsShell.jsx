// StuFit Kids: the whole app for a child's account (user.kid, set by an admin). Three screens,
// big buttons, no numbers to type: today's workout, the walk through it, the star at the end.
// The parent's PIN (S.kidsPin, set here the first time) opens the full app for this sitting;
// the bar at the top brings the kids view back. The rules are in lib/kids.js.
import { useEffect, useRef, useState } from 'react'
import { Routes, Route, useNavigate } from 'react-router-dom'
import { useStore } from '../../store/useStore.js'
import { useUI } from '../../store/useUI.js'
import { t } from '../../lib/i18n.js'
import { exerciseNameFor } from '../../lib/i18n.js'
import { effectiveRoutines, modeOf } from '../../lib/history.js'
import { todayISO } from '../../lib/format.js'
import { streakInfo } from '../../lib/streak.js'
import { allExercises } from '../../lib/exercises.js'
import { kidAlternatives, kidStars, kidCurrentIndex, kidNextSet, kidSwapEntry, isPin } from '../../lib/kids.js'
import { beginWorkout, finishWorkoutNow } from '../../sheets.jsx'
import Media from '../../components/Media.jsx'
import BrandLogo from '../../components/BrandLogo.jsx'
import Icon from '../../components/Icon.jsx'
import { glyphOf } from '../../lib/glyphs.js'
import './kids.css'

const S = () => useStore.getState().S
const update = (fn, push) => useStore.getState().update(fn, push)

export default function KidsShell({ location }) {
  return (
    <Routes location={location}>
      <Route path="/workout" element={<KidsWorkout />} />
      <Route path="/done" element={<KidsDone />} />
      <Route path="*" element={<KidsHome />} />
    </Routes>
  )
}

/** The bar a parent sees over the full app while the kids view is unlocked. */
export function KidsBar() {
  const navigate = useNavigate()
  const back = () => { useUI.getState().setKidsUnlocked(false); navigate('/home') }
  return (
    <div className="k-bar" role="status">
      <span>{t('Grown-up view')}</span>
      <button className="k-bar-btn" onClick={back}>{t('Back to the kids view')}</button>
    </div>
  )
}

function KidsHome() {
  const { S: st, user } = useStore()
  const navigate = useNavigate()
  const [gate, setGate] = useState(false)
  const today = effectiveRoutines(st, todayISO()).filter(r => r.ex?.length)
  const all = (st.routines || []).filter(r => r.ex?.length)
  const list = today.length ? today : all
  const stars = kidStars(st)
  const weeks = streakInfo(st).current
  const start = r => { beginWorkout([r.id], null); navigate('/workout') }
  const resume = () => navigate('/workout')
  return (
    <div className="k-page">
      <div className="k-head">
        <BrandLogo kids size={30} className="k-brand" />
        <h1 className="k-title">{t('Hi {0}', user?.name || '')}!</h1>
        <div className="k-stats">
          <span className="k-stat"><span className="k-star" aria-hidden="true">★</span> {t('Stars: {0}', stars)}</span>
          {weeks > 0 && <span className="k-stat">🔥 {t('Weeks in a row: {0}', weeks)}</span>}
        </div>
      </div>
      {st.active ? (
        <button className="k-big k-go" onClick={resume}>{t('Keep going!')}</button>
      ) : list.length ? (
        <>
          <div className="k-sub">{today.length ? t('Today’s workout') : t('Pick a workout')}</div>
          {list.map(r => (
            <button key={r.id} className="k-big k-go" onClick={() => start(r)}>
              <span className="k-emoji" aria-hidden="true"><Icon name={glyphOf(r.emoji)} /></span>
              <span>{r.name}</span>
              <span className="k-go-sub">{t('Let’s go!')}</span>
            </button>
          ))}
        </>
      ) : (
        <div className="k-empty">{t('No workouts yet. Ask a grown-up to make one.')}</div>
      )}
      <button className="k-grownups" onClick={() => setGate(true)}>{t('Grown-ups')}</button>
      {gate && <PinGate close={() => setGate(false)} />}
    </div>
  )
}

function PinGate({ close }) {
  const navigate = useNavigate()
  const saved = useStore(s => s.S.kidsPin)
  const [v, setV] = useState('')
  const [wrong, setWrong] = useState(false)
  const ref = useRef(null)
  useEffect(() => { ref.current?.focus() }, [])
  const setting = !isPin(saved)
  const submit = e => {
    e.preventDefault()
    if (!isPin(v)) { setWrong(true); return }
    if (setting) update(s => { s.kidsPin = v })
    else if (v !== saved) { setWrong(true); setV(''); return }
    useUI.getState().setKidsUnlocked(true)
    close()
    navigate('/home')
  }
  return (
    <div className="k-gate" role="dialog" aria-modal="true">
      <form className="k-gate-card" onSubmit={submit}>
        <div className="k-gate-title">{setting ? t('Set a grown-up PIN (4 to 6 digits)') : t('Enter the grown-up PIN')}</div>
        <input ref={ref} className="k-pin" type="password" inputMode="numeric" pattern="[0-9]*" maxLength={6} value={v}
          onChange={e => { setV(e.target.value.replace(/\D/g, '')); setWrong(false) }} aria-label={t('PIN')} />
        {wrong && <div className="k-wrong">{t('That PIN is not right')}</div>}
        <div className="k-gate-row">
          <button type="button" className="k-btn k-btn-plain" onClick={close}>{t('Cancel')}</button>
          <button type="submit" className="k-btn">{t('OK')}</button>
        </div>
      </form>
    </div>
  )
}

function KidsWorkout() {
  const st = useStore(s => s.S)
  const navigate = useNavigate()
  const A = st.active
  const [rest, setRest] = useState(null)      // seconds left between sets
  const [clock, setClock] = useState(null)    // seconds left in a timed set
  const [swapping, setSwapping] = useState(false)
  const [stopping, setStopping] = useState(false)
  useEffect(() => { if (!A) navigate('/home') }, [A, navigate])
  // One ticking timer for both countdowns.
  useEffect(() => {
    if (rest === null && clock === null) return
    const id = setInterval(() => {
      setRest(r => (r === null ? null : r > 1 ? r - 1 : null))
      setClock(c => (c === null ? null : c > 1 ? c - 1 : 0))
    }, 1000)
    return () => clearInterval(id)
  }, [rest !== null, clock !== null]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!A) return null
  const idx = kidCurrentIndex(A)
  const total = A.entries.length
  if (idx === null) return <FinishNow navigate={navigate} />
  const entry = A.entries[idx]
  const ex = allExercises(st).find(e => e.id === entry.id) || { id: entry.id, n: entry.id }
  const i = kidNextSet(entry)
  const set = entry.sets[i]
  const mode = modeOf(entry.target || {})
  const timed = mode === 'time'
  const reps = set?.r ?? entry.target?.reps ?? 10
  const secs = set?.sec ?? entry.target?.sec ?? 30
  const restSec = Math.min(Math.max(Number(entry.target?.rest) || Number(st.restSec) || 45, 15), 60)
  const finishSet = () => {
    let more = false
    update(s => {
      const e = s.active.entries[idx]
      e.sets[i].done = true
      e.sets[i].at = Date.now()
      if (timed) e.sets[i].sec = secs
      more = e.sets.some(x => !x.done)
    }, true)
    setClock(null)
    if (more) setRest(restSec)
  }
  if (clock === 0) { finishSet() }
  const swap = alt => {
    update(s => { s.active.entries[idx] = kidSwapEntry(s.active.entries[idx], alt) }, true)
    setSwapping(false)
  }
  const skip = () => {
    update(s => {
      const e = s.active.entries[idx]
      const kept = e.sets.filter(x => x.done)
      if (kept.length) e.sets = kept
      else s.active.entries.splice(idx, 1)
      ;(s.active.kidsSkipped ||= []).push(e.id)
    }, true)
    setSwapping(false)
    setRest(null); setClock(null)
    if (A.entries.length <= 1 && !entry.sets.some(x => x.done)) { update(s => { s.active = null }, true); navigate('/home') }
  }
  const stop = () => { update(s => { s.active = null }, true); navigate('/home') }
  const name = exerciseNameFor(ex)
  return (
    <div className="k-page k-work">
      <div className="k-progress">{t('Exercise {0} of {1}', idx + 1, total)}</div>
      <h1 className="k-exname">{name}</h1>
      <div className="k-media"><Media ex={ex} compact /></div>
      {rest !== null ? (
        <div className="k-rest">
          <div className="k-rest-n">{rest}</div>
          <div className="k-sub">{t('Rest')}</div>
          <button className="k-btn k-btn-plain" onClick={() => setRest(null)}>{t('Skip rest')}</button>
        </div>
      ) : (
        <>
          <div className="k-set">{t('Set {0} of {1}', i + 1, entry.sets.length)}</div>
          <div className="k-target">{timed ? t('{0} seconds', clock ?? secs) : t('{0} reps', reps)}</div>
          {timed && clock === null
            ? <button className="k-big k-go" onClick={() => setClock(secs)}>{t('Start the clock')}</button>
            : <button className="k-big k-go" onClick={finishSet}>{t('Done!')}</button>}
          <div className="k-row">
            <button className="k-btn k-btn-plain" onClick={() => setSwapping(true)}>{t('Swap')}</button>
            <button className="k-btn k-btn-plain" onClick={skip}>{t('Skip this one')}</button>
          </div>
        </>
      )}
      <button className="k-grownups" onClick={() => setStopping(true)}>{t('Stop and go home')}</button>
      {swapping && (
        <div className="k-gate" role="dialog" aria-modal="true">
          <div className="k-gate-card">
            <div className="k-gate-title">{t('Pick a different exercise')}</div>
            {kidAlternatives(st, ex, A.entries.map(e => e.id)).map(alt => (
              <button key={alt.id} className="k-alt" onClick={() => swap(alt)}>
                <span className="k-alt-media"><Media ex={alt} compact /></span>
                <span>{exerciseNameFor(alt)}</span>
              </button>
            ))}
            <button className="k-btn k-btn-plain" onClick={() => setSwapping(false)}>{t('Keep this one')}</button>
          </div>
        </div>
      )}
      {stopping && (
        <div className="k-gate" role="dialog" aria-modal="true">
          <div className="k-gate-card">
            <div className="k-gate-title">{t('Stop this workout? It won’t count.')}</div>
            <div className="k-gate-row">
              <button className="k-btn k-btn-plain" onClick={() => setStopping(false)}>{t('Keep going!')}</button>
              <button className="k-btn" onClick={stop}>{t('Stop and go home')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Every set is done: save it the way the full app does (history, streak, the parent's view),
// close the grown-up summary it opens, and show the star instead.
function FinishNow({ navigate }) {
  useEffect(() => {
    finishWorkoutNow()
    useUI.getState().closeAll()
    navigate('/done', { replace: true })
  }, [navigate])
  return null
}

function KidsDone() {
  const st = useStore(s => s.S)
  const navigate = useNavigate()
  return (
    <div className="k-page k-done">
      <div className="k-star-big" aria-hidden="true">★</div>
      <BrandLogo kids size={24} className="k-brand" />
      <h1 className="k-title">{t('Finished!')}</h1>
      <div className="k-sub">{t('You earned a star!')}</div>
      <div className="k-stats"><span className="k-stat">{t('Stars: {0}', kidStars(st))}</span></div>
      <button className="k-big k-go" onClick={() => navigate('/home')}>{t('Back home')}</button>
    </div>
  )
}
