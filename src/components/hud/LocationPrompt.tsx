import { LocateFixed, X } from 'lucide-react'
import { useT } from '../../i18n/useT'
import { useSettings } from '../../store/useSettings'
import { useUiStore } from '../../store/useUiStore'
import { useLocate } from './useLocate'

export function LocationPrompt() {
  const t = useT()
  const { locating, locateBase } = useLocate()
  return (
    <section className="panel relative rounded-xl p-5" aria-labelledby="location-title">
      <button
        type="button"
        className="icon-btn absolute top-2.5 right-2.5"
        aria-label={t.location.later}
        title={t.location.later}
        onClick={() => useSettings.getState().set({ locationPromptDismissed: true })}
      >
        <X size={17} />
      </button>
      <p className="mb-3 pr-7 leading-relaxed max-lg:hidden">{t.location.about}</p>
      <h2 id="location-title" className="text-[17px] font-semibold max-lg:pr-7">
        {t.location.title}
      </h2>
      <p className="mt-1.5 leading-relaxed text-soft">{t.location.body}</p>
      <button
        type="button"
        disabled={locating}
        onClick={locateBase}
        className="cta mt-4 flex h-[42px] w-full items-center justify-center gap-2 rounded-lg font-semibold disabled:opacity-70"
      >
        <LocateFixed size={17} aria-hidden />
        {locating ? t.location.locating : t.location.use}
      </button>
      <button
        type="button"
        onClick={() => useUiStore.getState().set({ picking: 'base' })}
        className="mt-2 h-10 w-full rounded-lg font-medium text-soft hover:bg-white/8 hover:text-ink"
      >
        {t.location.pick}
      </button>
    </section>
  )
}
