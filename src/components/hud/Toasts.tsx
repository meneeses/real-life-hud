import { Star, Trophy } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { useT } from '../../i18n/useT'
import { useUiStore, type Toast } from '../../store/useUiStore'

export function Toasts() {
  const t = useT()
  const toasts = useUiStore((s) => s.toasts)
  return (
    <div role="status" aria-label={t.toast.region} className="flex flex-col items-center gap-2">
      <AnimatePresence>
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} />
        ))}
      </AnimatePresence>
    </div>
  )
}

function ToastItem({ toast }: { toast: Toast }) {
  useEffect(() => {
    const timer = setTimeout(
      () => useUiStore.getState().dismissToast(toast.id),
      toast.action ? 7000 : 4000,
    )
    return () => clearTimeout(timer)
  }, [toast])
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="glass pointer-events-auto flex max-w-[min(400px,90vw)] items-center gap-2.5 rounded-lg px-4 py-2.5"
    >
      {toast.tone === 'alert' && (
        <Star size={17} className="star-on shrink-0" strokeWidth={0} aria-hidden />
      )}
      {toast.tone === 'trophy' && (
        <Trophy size={17} className="shrink-0 text-accent" aria-hidden />
      )}
      <span className="min-w-0 break-words">{toast.text}</span>
      {toast.action && (
        <button
          type="button"
          className="shrink-0 font-semibold text-accent underline-offset-4 hover:underline"
          onClick={() => {
            toast.action!.run()
            useUiStore.getState().dismissToast(toast.id)
          }}
        >
          {toast.action.label}
        </button>
      )}
    </motion.div>
  )
}
