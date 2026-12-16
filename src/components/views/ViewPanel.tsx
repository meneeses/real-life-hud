import type { ReactNode } from 'react'

interface Props {
  title: string
  action?: ReactNode
  children: ReactNode
}

export function ViewPanel({ title, action, children }: Props) {
  return (
    <section className="panel flex max-h-full min-h-0 flex-col rounded-xl" aria-labelledby="view-title">
      <header className="flex h-[63px] shrink-0 items-center justify-between gap-3 border-b border-white/7 px-[17px]">
        <h2 id="view-title" className="hud-title text-[25px]">
          {title}
        </h2>
        {action}
      </header>
      <div className="min-h-0 overflow-y-auto p-[17px]">{children}</div>
    </section>
  )
}
