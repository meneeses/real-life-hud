import { Lock } from 'lucide-react'
import { useT } from '../../i18n/useT'
import { ViewPanel } from './ViewPanel'

function Badge() {
  const t = useT()
  return <span className="rounded-md bg-white/10 px-2.5 py-1 text-[13px] text-ink/85">{t.soon.badge}</span>
}

export function AchievementsView() {
  const t = useT()
  return (
    <ViewPanel title={t.soon.achievementsTitle} action={<Badge />}>
      <p className="mb-4 max-w-[60ch] leading-relaxed text-soft">{t.soon.achievementsBody}</p>
      <ul className="flex flex-col gap-2">
        {t.soon.trophies.map(([name, how]) => (
          <li key={name} className="flex items-center gap-3 rounded-lg border border-line bg-inset p-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full border border-dashed border-soft/60 text-soft">
              <Lock size={17} aria-hidden />
            </span>
            <span>
              <span className="block font-medium">{name}</span>
              <span className="block text-[13px] text-soft">{how}</span>
            </span>
          </li>
        ))}
      </ul>
    </ViewPanel>
  )
}

export function StatsView() {
  const t = useT()
  return (
    <ViewPanel title={t.soon.statsTitle} action={<Badge />}>
      <p className="max-w-[60ch] leading-relaxed text-soft">{t.soon.statsBody}</p>
      <ul className="mt-3 list-disc pl-5 leading-loose">
        {t.soon.stats.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </ViewPanel>
  )
}
