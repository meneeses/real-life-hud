import { Crosshair, MapPin } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { CategoryIcon } from '../CategoryIcon'
import { CATEGORIES, CATEGORY_IDS, REWARDS, type RewardSize } from '../../config/categories'
import { PLACE_KINDS } from '../../config/places'
import { useT } from '../../i18n/useT'
import { runTick, sound } from '../../store/game'
import { useHudStore } from '../../store/useHudStore'
import { useUiStore, type Editor } from '../../store/useUiStore'
import type { MissionDraft } from '../../types/hud'
import { PlaceIcon } from '../PlaceIcon'

/** ISO timestamp to the value of a datetime-local input, in local time. */
function toInput(iso: string) {
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

const SIZES = Object.keys(REWARDS) as RewardSize[]

export function NewMissionModal({ editor }: { editor: Editor }) {
  const t = useT()
  const places = useHudStore((s) => s.places)
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(editor.draft)
  const [due, setDue] = useState(() => toInput(editor.draft.dueAt))
  const [submitted, setSubmitted] = useState(false)
  const patch = (p: Partial<MissionDraft>) => setDraft((d) => ({ ...d, ...p }))

  // Closing before the element leaves the page gives focus back to where it was.
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  const titleError = submitted && !draft.title.trim()
  const dueError = submitted && !due
  const size = SIZES.find(
    (s) => REWARDS[s].cash === draft.rewardCash && REWARDS[s].xp === draft.rewardXp,
  )

  const close = () => useUiStore.getState().set({ editor: null })
  const current = (): MissionDraft => ({
    ...draft,
    dueAt: due ? new Date(due).toISOString() : draft.dueAt,
  })
  const pickOnMap = () =>
    useUiStore.getState().set({ editor: { ...editor, draft: current() }, picking: 'mission' })

  function submit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (!draft.title.trim() || !due) return
    const data: MissionDraft = {
      ...current(),
      title: draft.title.trim(),
      notes: draft.notes?.trim() || undefined,
    }
    const { addMission, updateMission } = useHudStore.getState()
    const ui = useUiStore.getState()
    close()
    sound('click')
    if (editor.missionId) {
      updateMission(editor.missionId, data)
      ui.select(editor.missionId)
    } else {
      const mission = addMission(data)
      if (editor.onSaved) editor.onSaved(mission.id)
      else {
        ui.toast({ tone: 'info', text: t.toast.added(mission.title) })
        ui.select(mission.id)
      }
    }
    runTick()
  }

  const chip =
    'flex min-h-10 items-center justify-center gap-2 rounded-lg border border-line px-2 text-center text-soft has-checked:border-accent has-checked:bg-accent/12 has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-accent'

  return (
    <dialog
      ref={dialog}
      aria-labelledby="form-title"
      onCancel={close}
      onPointerDown={(e) => e.target === e.currentTarget && close()}
      className="max-h-[calc(100dvh-24px)] w-[min(480px,calc(100vw-24px))] rounded-xl border border-[var(--glass-edge)] bg-solid p-0 shadow-2xl"
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-4 p-5">
        <h2 id="form-title" className="hud-title text-[28px]">
          {editor.missionId ? t.form.edit : t.form.create}
        </h2>

        <label className="block">
          <span className="mb-1.5 block font-medium">{t.form.title}</span>
          <input
            className="field"
            maxLength={80}
            value={draft.title}
            placeholder={t.form.titlePlaceholder}
            aria-invalid={titleError}
            aria-describedby={titleError ? 'title-error' : undefined}
            onChange={(e) => patch({ title: e.target.value })}
          />
          {titleError && (
            <span id="title-error" className="mt-1 block text-[13px] text-alert">
              {t.form.titleRequired}
            </span>
          )}
        </label>

        <fieldset>
          <legend className="mb-1.5 font-medium">{t.form.category}</legend>
          <div className="grid grid-cols-5 gap-1.5">
            {CATEGORY_IDS.map((id) => {
              const { color } = CATEGORIES[id]
              return (
                <label
                  key={id}
                  style={{ '--cat': color } as CSSProperties}
                  className="flex flex-col items-center gap-1.5 rounded-lg border border-transparent py-2 text-[12.5px] text-soft hover:bg-white/5 has-checked:border-[var(--cat)] has-checked:bg-white/5 has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-accent"
                >
                  <input
                    type="radio"
                    name="category"
                    className="sr-only"
                    checked={draft.category === id}
                    onChange={() => patch({ category: id })}
                  />
                  <span className="ring-icon size-9">
                    <CategoryIcon category={id} size={18} />
                  </span>
                  {t.categories[id]}
                </label>
              )
            })}
          </div>
        </fieldset>

        <label className="block">
          <span className="mb-1.5 block font-medium">{t.form.due}</span>
          <input
            type="datetime-local"
            className="field"
            value={due}
            aria-invalid={dueError}
            aria-describedby={dueError ? 'due-error' : undefined}
            onChange={(e) => setDue(e.target.value)}
          />
          {dueError && (
            <span id="due-error" className="mt-1 block text-[13px] text-alert">
              {t.form.dueRequired}
            </span>
          )}
        </label>

        <fieldset>
          <legend className="mb-1.5 font-medium">{t.form.size}</legend>
          <div className="grid grid-cols-3 gap-1.5">
            {SIZES.map((s) => (
              <label key={s} className={chip}>
                <input
                  type="radio"
                  name="size"
                  className="sr-only"
                  checked={size === s}
                  onChange={() => patch({ rewardCash: REWARDS[s].cash, rewardXp: REWARDS[s].xp })}
                />
                {t.form.sizes[s]}
                <span className="text-[13px] text-money">${REWARDS[s].cash}</span>
              </label>
            ))}
          </div>
          <label className="mt-2.5 flex items-center gap-2.5">
            <input
              type="checkbox"
              className="size-4 accent-[var(--accent)]"
              checked={Boolean(draft.wantedRelief)}
              onChange={(e) => patch({ wantedRelief: e.target.checked ? 1 : undefined })}
            />
            {t.form.relief}
          </label>
        </fieldset>

        <fieldset>
          <legend className="mb-1.5 font-medium">{t.form.location}</legend>
          <div className="grid grid-cols-2 gap-1.5">
            <label className={chip}>
              <input
                type="radio"
                name="place"
                className="sr-only"
                checked={draft.location.type === 'base'}
                onChange={() => patch({ location: { type: 'base' } })}
              />
              <Crosshair size={16} aria-hidden />
              {t.form.atBase}
            </label>
            {places.map((place) => (
              <label key={place.id} className={chip}>
                <input
                  type="radio"
                  name="place"
                  className="sr-only"
                  checked={draft.location.type === 'place' && draft.location.placeId === place.id}
                  onChange={() => patch({ location: { type: 'place', placeId: place.id } })}
                />
                <span className="shrink-0" style={{ color: PLACE_KINDS[place.kind].color }}>
                  <PlaceIcon kind={place.kind} size={16} />
                </span>
                <span className="truncate">{place.name}</span>
              </label>
            ))}
            <button
              type="button"
              aria-pressed={draft.location.type === 'geo'}
              onClick={pickOnMap}
              className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-line px-2 text-soft hover:text-ink aria-pressed:border-accent aria-pressed:bg-accent/12 aria-pressed:text-ink"
            >
              <MapPin size={16} aria-hidden />
              {draft.location.type === 'geo' ? t.form.move : t.form.onMap}
            </button>
          </div>
        </fieldset>

        <label className="block">
          <span className="mb-1.5 block font-medium">{t.form.notes}</span>
          <textarea
            className="field resize-none"
            rows={2}
            maxLength={500}
            value={draft.notes ?? ''}
            onChange={(e) => patch({ notes: e.target.value })}
          />
        </label>

        <div className="sticky bottom-0 -mx-5 -mb-5 flex gap-2 bg-solid px-5 pt-3 pb-5">
          <button
            type="button"
            onClick={close}
            className="h-11 flex-1 rounded-lg border border-line font-semibold hover:bg-white/8"
          >
            {t.form.cancel}
          </button>
          <button type="submit" className="cta h-11 flex-[2] rounded-lg font-semibold">
            {editor.missionId ? t.form.save : t.form.add}
          </button>
        </div>
      </form>
    </dialog>
  )
}
