import { LogOut, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useT } from '../../i18n/useT'
import { deleteAccount, signIn, signOut, useCloud } from '../../store/cloud'

/** Google's own mark, in the colors its sign-in guidelines ask for. */
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

export function AccountPanel({ itemClass, close }: { itemClass: string; close: () => void }) {
  const t = useT().account
  const { account, status } = useCloud()
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const run = async (action: () => Promise<unknown>, after?: () => void) => {
    setBusy(true)
    await action().catch(() => undefined)
    setBusy(false)
    after?.()
  }

  if (!account) {
    return (
      <div className="p-2">
        <h2 className="text-[16px] font-semibold">{t.title}</h2>
        <p className="mt-1.5 leading-relaxed text-soft">{t.body}</p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(signIn)}
          className="mt-3.5 flex h-[42px] w-full items-center justify-center gap-2.5 rounded-lg bg-white font-semibold text-[#1f1f1f] hover:bg-white/90 disabled:opacity-70"
        >
          <GoogleMark />
          {t.signIn}
        </button>
        <a
          href={t.privacyUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-3 block text-center text-[13px] text-soft underline underline-offset-2 hover:text-ink"
        >
          {t.privacy}
        </a>
      </div>
    )
  }

  if (confirming) {
    return (
      <div className="p-2">
        <h2 className="text-[16px] font-semibold">{t.confirmTitle}</h2>
        <p className="mt-1.5 leading-relaxed text-soft">{t.confirmBody}</p>
        <div className="mt-3.5 flex gap-2">
          <button
            type="button"
            autoFocus
            className="h-10 flex-1 rounded-lg bg-white/10 font-medium hover:bg-white/16"
            onClick={() => setConfirming(false)}
          >
            {t.keep}
          </button>
          <button
            type="button"
            disabled={busy}
            className="h-10 flex-1 rounded-lg bg-[#b3261e] font-semibold text-white hover:bg-[#c4342b] disabled:opacity-70"
            onClick={() => void run(deleteAccount, close)}
          >
            {t.remove}
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="px-2 pt-1 pb-3">
        <p className="truncate font-medium" title={account.email}>
          {account.email}
        </p>
        <p role="status" className="mt-0.5 text-[13px] text-soft">
          {t.status[status]}
        </p>
      </div>
      <div className="border-t border-line pt-3">
        <button
          type="button"
          className={itemClass}
          disabled={busy}
          onClick={() => void run(signOut, close)}
        >
          <LogOut size={16} aria-hidden />
          {t.signOut}
        </button>
        <button type="button" className={itemClass} onClick={() => setConfirming(true)}>
          <Trash2 size={16} aria-hidden />
          {t.remove}
        </button>
      </div>
    </>
  )
}
