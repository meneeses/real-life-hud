import { Check, MapPin, Mic, Sparkles, Square, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { CATEGORIES } from '../../config/categories'
import { PLACE_KINDS } from '../../config/places'
import { formatCash, formatDay, formatTime, useT } from '../../i18n/useT'
import {
  askForPlan,
  chooseSpot,
  closeAssistant,
  confirmMission,
  confirmPlace,
  discardMission,
  discardPlace,
  editSuggestedMission,
  editSuggestedPlace,
  missionTarget,
  startOver,
  startRecording,
  stopRecording,
  useAssistant,
  type MissionCard,
  type PlaceCard,
} from '../../store/assistant'
import { signIn, useCloud } from '../../store/cloud'
import { useHudStore } from '../../store/useHudStore'
import { useSettings } from '../../store/useSettings'
import { useNow } from '../../utils/clock'
import { MAX_PLAN_TEXT } from '../../utils/plan'
import { canRecord, MAX_RECORDING_SECONDS } from '../../utils/recorder'
import { CategoryIcon } from '../CategoryIcon'
import { PlaceIcon } from '../PlaceIcon'

const quiet = 'h-9 rounded-lg border border-line px-3 font-medium hover:bg-white/8'
const confirmClass = 'cta h-9 rounded-lg px-3.5 font-semibold'

export function AssistantModal() {
  const t = useT().assistant
  const account = useCloud((s) => s.account)
  const asked = useAssistant((s) => s.places.length + s.missions.length > 0)
  const dialog = useRef<HTMLDialogElement>(null)

  // Closing before the element leaves the page gives focus back to where it was.
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby="assistant-title"
      onCancel={closeAssistant}
      onPointerDown={(e) => e.target === e.currentTarget && closeAssistant()}
      className="max-h-[calc(100dvh-24px)] w-[min(520px,calc(100vw-24px))] rounded-xl border border-[var(--glass-edge)] bg-solid p-0 shadow-2xl"
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id="assistant-title" className="hud-title text-[28px]">
            {t.title}
          </h2>
          <button
            type="button"
            aria-label={t.close}
            onClick={closeAssistant}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-soft hover:bg-white/8 hover:text-ink"
          >
            <X size={18} aria-hidden />
          </button>
        </div>
        {!account ? <SignInFirst /> : asked ? <Cards /> : <Ask />}
      </div>
    </dialog>
  )
}

function SignInFirst() {
  const t = useT()
  const [busy, setBusy] = useState(false)
  return (
    <>
      <p className="leading-relaxed text-soft">{t.assistant.signIn}</p>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true)
          // A failure is explained in a toast, which an open dialog would cover.
          void signIn().finally(closeAssistant)
        }}
        className="cta h-11 rounded-lg font-semibold disabled:opacity-70"
      >
        {t.account.signIn}
      </button>
    </>
  )
}

function Ask() {
  const t = useT()
  const { text, thinking, voice, error } = useAssistant()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void askForPlan()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <label className="block">
        <span className="mb-1.5 block font-medium">{t.assistant.ask}</span>
        <textarea
          className="field resize-none"
          rows={5}
          autoFocus
          maxLength={MAX_PLAN_TEXT}
          readOnly={thinking}
          value={text}
          placeholder={t.assistant.placeholder}
          onChange={(e) => useAssistant.setState({ text: e.target.value })}
        />
      </label>
      {canRecord() && <VoiceButton />}
      <p className="text-[13px] leading-relaxed text-soft">
        {t.assistant.notice}{' '}
        <a
          href={t.account.privacyUrl}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2 hover:text-ink"
        >
          {t.account.privacy}
        </a>
      </p>
      {error && (
        <p role="alert" className="text-alert">
          {t.assistant.errors[error]}
        </p>
      )}
      <button
        type="submit"
        disabled={thinking || voice !== 'off' || !text.trim()}
        className="cta flex h-11 items-center justify-center gap-2 rounded-lg font-semibold disabled:opacity-60"
      >
        <Sparkles size={17} aria-hidden />
        {thinking ? t.assistant.thinking : t.assistant.submit}
      </button>
    </form>
  )
}

function VoiceButton() {
  const t = useT().assistant
  const { voice, thinking } = useAssistant()
  const on = voice === 'recording'
  return (
    <button
      type="button"
      disabled={thinking || voice === 'asking' || voice === 'transcribing'}
      onClick={() => (on ? stopRecording() : void startRecording())}
      className={`flex h-11 items-center justify-center gap-2 rounded-lg border font-semibold hover:bg-white/8 disabled:opacity-60 ${on ? 'border-alert text-alert' : 'border-line'}`}
    >
      {on ? <Square size={15} fill="currentColor" aria-hidden /> : <Mic size={17} aria-hidden />}
      <span aria-live="polite">{t.voice[voice]}</span>
      {on && <Elapsed />}
    </button>
  )
}

function Elapsed() {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const start = performance.now()
    const id = setInterval(() => setSeconds(Math.floor((performance.now() - start) / 1000)), 250)
    return () => clearInterval(id)
  }, [])
  const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  return (
    <span aria-hidden className="font-normal whitespace-nowrap tabular-nums">
      {clock(Math.min(seconds, MAX_RECORDING_SECONDS))} / {clock(MAX_RECORDING_SECONDS)}
    </span>
  )
}

function Cards() {
  const t = useT().assistant
  const { places, missions } = useAssistant()
  const left = [...places, ...missions].filter((c) => c.answer === 'pending').length
  return (
    <>
      <p role="status" className="text-soft">
        {left ? t.left(left) : t.done}
      </p>
      <ul className="flex flex-col gap-2.5">
        {places.map((card) => (
          <PlaceSuggestion key={card.key} card={card} />
        ))}
        {missions.map((card) => (
          <MissionSuggestion key={card.key} card={card} />
        ))}
      </ul>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={startOver}
          className="h-11 flex-1 rounded-lg border border-line font-semibold hover:bg-white/8"
        >
          {left ? t.startOver : t.another}
        </button>
        {!left && (
          <button
            type="button"
            className="cta h-11 flex-1 rounded-lg font-semibold"
            onClick={() => {
              startOver()
              closeAssistant()
            }}
          >
            {t.finish}
          </button>
        )}
      </div>
    </>
  )
}

interface CardProps {
  title: string
  detail: ReactNode
  icon: ReactNode
  color: string
  answer: PlaceCard['answer']
  children: ReactNode
}

function Card({ title, detail, icon, color, answer, children }: CardProps) {
  const t = useT().assistant
  return (
    <li
      aria-label={title}
      style={{ '--cat': color } as CSSProperties}
      className={`rounded-lg border border-line bg-inset p-3 ${answer === 'discarded' ? 'opacity-55' : ''}`}
    >
      <div className="flex items-center gap-3">
        <span className="ring-icon size-10 shrink-0">{icon}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium break-words">{title}</p>
          <p className="mt-0.5 text-[13.5px] text-soft">{detail}</p>
        </div>
        {answer !== 'pending' && (
          <span className="flex shrink-0 items-center gap-1 text-[13px] text-soft">
            {answer === 'saved' && <Check size={15} aria-hidden />}
            {t[answer]}
          </span>
        )}
      </div>
      {answer === 'pending' && children}
    </li>
  )
}

function PlaceSuggestion({ card }: { card: PlaceCard }) {
  const t = useT()
  const { spots, chosen } = card
  const kind = t.places.kinds[card.kind]
  return (
    <Card
      title={card.name || kind}
      detail={`${t.assistant.newPlace} · ${kind}`}
      icon={<PlaceIcon kind={card.kind} size={19} />}
      color={PLACE_KINDS[card.kind].color}
      answer={card.answer}
    >
      {spots?.length ? (
        <fieldset className="mt-3">
          <legend className="mb-1.5 text-[13.5px] text-soft">
            {spots.length === 1 ? t.assistant.found : t.assistant.which}
          </legend>
          <div className="flex flex-col gap-1.5">
            {spots.map((spot) => (
              <label
                key={`${spot.name}|${spot.address}`}
                className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line px-3 py-2 has-checked:border-accent has-checked:bg-accent/12 has-focus-visible:outline-2 has-focus-visible:outline-accent"
              >
                <input
                  type="radio"
                  name={`spot-${card.key}`}
                  className="mt-1 accent-[var(--accent)]"
                  checked={chosen === spot}
                  onChange={() => chooseSpot(card.key, spot)}
                />
                <span className="min-w-0">
                  <span className="block">{spot.name}</span>
                  <span className="block text-[13px] text-soft">{spot.address}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <p role="status" className="mt-3 text-[13.5px] text-soft">
          {!spots ? t.assistant.searching : card.search ? t.assistant.notFound : t.assistant.noAddress}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {chosen && (
          <button type="button" className={confirmClass} onClick={() => confirmPlace(card)}>
            {t.assistant.confirm}
          </button>
        )}
        <button
          type="button"
          className={`${quiet} flex items-center gap-1.5`}
          onClick={() => editSuggestedPlace(card, null)}
        >
          <MapPin size={15} aria-hidden />
          {t.location.pick}
        </button>
        {chosen && (
          <button type="button" className={quiet} onClick={() => editSuggestedPlace(card, chosen)}>
            {t.assistant.edit}
          </button>
        )}
        <button type="button" className={quiet} onClick={() => discardPlace(card.key)}>
          {t.assistant.discard}
        </button>
      </div>
    </Card>
  )
}

function MissionSuggestion({ card }: { card: MissionCard }) {
  const t = useT()
  const lang = useSettings((s) => s.lang)
  const cards = useAssistant((s) => s.places)
  const saved = useHudStore((s) => s.places)
  const { draft } = card
  const time = useNow(30_000)
  const past = card.answer === 'pending' && Date.parse(draft.dueAt) < time
  const { waitingFor, location } = missionTarget(card.at, cards)
  const where = waitingFor
    ? waitingFor.name || t.places.kinds[waitingFor.kind]
    : (location.type === 'place' && saved.find((p) => p.id === location.placeId)?.name) ||
      t.form.atBase
  return (
    <Card
      title={draft.title}
      detail={
        <>
          <span className={past ? 'text-alert' : undefined}>
            {formatDay(draft.dueAt, lang)}, {formatTime(draft.dueAt)}
            {past && ` (${t.assistant.past})`}
          </span>{' '}
          · {where} · <span className="text-money">+{formatCash(draft.rewardCash)}</span>
          {draft.notes && <span className="mt-0.5 block">{draft.notes}</span>}
        </>
      }
      icon={<CategoryIcon category={draft.category} size={19} />}
      color={CATEGORIES[draft.category].color}
      answer={card.answer}
    >
      {waitingFor && (
        <p className="mt-3 text-[13.5px] text-soft">{t.assistant.placeFirst(where)}</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {!waitingFor && (
          <>
            <button type="button" className={confirmClass} onClick={() => confirmMission(card)}>
              {t.assistant.confirm}
            </button>
            <button type="button" className={quiet} onClick={() => editSuggestedMission(card)}>
              {t.assistant.edit}
            </button>
          </>
        )}
        <button type="button" className={quiet} onClick={() => discardMission(card.key)}>
          {t.assistant.discard}
        </button>
      </div>
    </Card>
  )
}
