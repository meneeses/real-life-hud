import { MapPin } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { PLACE_KIND_IDS, PLACE_KINDS } from '../../config/places'
import { useT } from '../../i18n/useT'
import { setBase, sound } from '../../store/game'
import { useHudStore } from '../../store/useHudStore'
import { useUiStore, type PlaceEditor } from '../../store/useUiStore'
import { PlaceIcon } from '../PlaceIcon'

export function PlaceModal({ editor }: { editor: PlaceEditor }) {
  const t = useT()
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(editor.draft)

  // Closing before the element leaves the page gives focus back to where it was.
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  const close = () => useUiStore.getState().set({ placeEditor: null })
  const pickOnMap = () =>
    useUiStore.getState().set({ placeEditor: { ...editor, draft }, picking: 'place' })

  function submit(e: FormEvent) {
    e.preventDefault()
    const { kind, location } = draft
    if (!location) return
    // Most places need no name of their own: "Gym" will do.
    const data = { kind, location, name: draft.name.trim() || t.places.kinds[kind] }
    const { addPlace, updatePlace, player } = useHudStore.getState()
    close()
    sound('click')
    let id = editor.placeId
    if (id) updatePlace(id, data)
    else id = addPlace(data).id
    // Until the player sets a base it is only a guess from the time zone; home is a better one.
    if (kind === 'home' && player.baseSource === 'timezone') setBase(location, 'manual')
    useUiStore.getState().selectPlace(id)
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="place-title"
      onCancel={close}
      onPointerDown={(e) => e.target === e.currentTarget && close()}
      className="max-h-[calc(100dvh-24px)] w-[min(420px,calc(100vw-24px))] rounded-xl border border-[var(--glass-edge)] bg-solid p-0 shadow-2xl"
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-4 p-5">
        <h2 id="place-title" className="hud-title text-[28px]">
          {editor.placeId ? t.places.edit : t.places.create}
        </h2>
        <fieldset>
          <legend className="mb-1.5 font-medium">{t.places.kind}</legend>
          <div className="grid grid-cols-3 gap-1.5">
            {PLACE_KIND_IDS.map((kind) => (
              <label
                key={kind}
                style={{ '--cat': PLACE_KINDS[kind].color } as CSSProperties}
                className="flex flex-col items-center gap-1.5 rounded-lg border border-transparent py-2 text-[13px] text-soft hover:bg-white/5 has-checked:border-[var(--cat)] has-checked:bg-white/5 has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-accent"
              >
                <input
                  type="radio"
                  name="kind"
                  className="sr-only"
                  checked={draft.kind === kind}
                  onChange={() => setDraft({ ...draft, kind })}
                />
                <span className="ring-icon size-10 rounded-[11px]!">
                  <PlaceIcon kind={kind} size={19} />
                </span>
                {t.places.kinds[kind]}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block">
          <span className="mb-1.5 block font-medium">{t.places.name}</span>
          <input
            className="field"
            maxLength={40}
            value={draft.name}
            placeholder={t.places.kinds[draft.kind]}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </label>
        <button
          type="button"
          onClick={pickOnMap}
          className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-line px-2 text-soft hover:text-ink"
        >
          <MapPin size={16} aria-hidden />
          {t.form.move}
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={close}
            className="h-11 flex-1 rounded-lg border border-line font-semibold hover:bg-white/8"
          >
            {t.form.cancel}
          </button>
          <button type="submit" className="cta h-11 flex-[2] rounded-lg font-semibold">
            {editor.placeId ? t.form.save : t.places.save}
          </button>
        </div>
      </form>
    </dialog>
  )
}
