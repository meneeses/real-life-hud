import { Star } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect } from 'react'
import { formatCash, useT } from '../../i18n/useT'
import { useUiStore } from '../../store/useUiStore'
import type { CompletionResult } from '../../utils/wantedEngine'

const VISIBLE_MS = 2200
const close = () => useUiStore.getState().set({ celebration: null })

const gain = (i: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: 0.38 + i * 0.13, duration: 0.3 },
})

export function MissionCompleteOverlay({ result }: { result: CompletionResult }) {
  const t = useT()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      close()
    }
    const timer = setTimeout(close, VISIBLE_MS)
    window.addEventListener('keydown', onKey, true)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [result])

  return (
    <motion.div
      data-testid="passed"
      className="fixed inset-0 z-50 grid cursor-pointer place-items-center bg-black/55"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      onClick={close}
    >
      <motion.div
        className="w-full bg-gradient-to-r from-transparent via-black/75 to-transparent px-4 py-9 text-center"
        initial={{ scaleY: 0.4 }}
        animate={{ scaleY: 1 }}
        transition={{ type: 'spring', stiffness: 340, damping: 26 }}
      >
        <div role="status">
          <motion.p
            className="hud-title bg-[image:var(--cta)] bg-clip-text pb-1 text-[clamp(52px,11vw,124px)] text-transparent"
            initial={{ scale: 1.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 21 }}
          >
            {t.passed.title}
          </motion.p>
          <p className="mt-1 text-[19px] font-medium break-words">{result.mission.title}</p>
          <div className="hud-title mt-5 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-[32px]">
            <motion.span {...gain(0)} className="text-money">
              +{formatCash(result.cash)}
            </motion.span>
            <motion.span {...gain(1)} className="text-accent">
              +{result.xp} XP
            </motion.span>
            {result.starsRemoved > 0 && (
              <motion.span {...gain(2)} className="flex items-center gap-2 text-alert">
                -{result.starsRemoved}
                <Star size={25} fill="currentColor" strokeWidth={0} aria-hidden />
                {t.passed.wanted}
              </motion.span>
            )}
          </div>
        </div>
        <p className="mt-6 text-[13px] text-soft">{t.passed.close}</p>
      </motion.div>
    </motion.div>
  )
}
