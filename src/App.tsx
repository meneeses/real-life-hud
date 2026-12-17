import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { lazy, Suspense, useEffect } from 'react'
import { AssistantModal } from './components/hud/AssistantModal'
import { DemoControls } from './components/hud/DemoControls'
import { LocationPrompt } from './components/hud/LocationPrompt'
import { MissionCompleteOverlay } from './components/hud/MissionCompleteOverlay'
import { MissionDetailCard } from './components/hud/MissionDetailCard'
import { MissionSidebar } from './components/hud/MissionSidebar'
import { NewMissionModal } from './components/hud/NewMissionModal'
import { PlaceCard } from './components/hud/PlaceCard'
import { PlaceModal } from './components/hud/PlaceModal'
import { StatusCluster } from './components/hud/StatusCluster'
import { Toasts } from './components/hud/Toasts'
import { BottomTabs, TopNavBar } from './components/hud/TopNavBar'
import { AchievementsView } from './components/views/AchievementsView'
import { MissionsView } from './components/views/MissionsView'
import { StatsView } from './components/views/StatsView'
import { LOCALES, useT } from './i18n/useT'
import { useAssistant } from './store/assistant'
import { cancelPicking } from './store/editor'
import { useHudStore } from './store/useHudStore'
import { useSettings } from './store/useSettings'
import { useUiStore } from './store/useUiStore'
import { useGameLoop, useShortcuts } from './useGame'

const MainMap = lazy(() => import('./components/map/MainMap'))
const MinimapRadar = lazy(() => import('./components/map/MinimapRadar'))

const slide = (x: number) => ({
  initial: { opacity: 0, x },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x },
  transition: { duration: 0.2, ease: 'easeOut' as const },
})

export default function App() {
  const t = useT()
  const { theme, lang, locationPromptDismissed } = useSettings()
  const { view, hudHidden, editor, placeEditor, picking, celebration, demo, farView } = useUiStore()
  const { selectedId, selectedPlaceId } = useUiStore()
  const selected = useHudStore((s) =>
    s.missions.find((m) => m.id === selectedId && m.status !== 'completed'),
  )
  const place = useHudStore((s) => s.places.find((p) => p.id === selectedPlaceId))
  const baseSource = useHudStore((s) => s.player.baseSource)
  const assistantOpen = useAssistant((s) => s.open)
  useGameLoop()
  useShortcuts()

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.lang = LOCALES[lang]
    document.title = t.brand
  }, [theme, lang, t])

  const onMap = view === 'map'
  const panels = !hudHidden && !picking
  // A phone has no room for the globe next to the panels.
  const makeRoom = farView ? 'max-lg:hidden' : ''
  const askLocation = baseSource === 'timezone' && !locationPromptDismissed && !demo

  return (
    <MotionConfig reducedMotion="user">
      <main className="relative h-dvh overflow-hidden">
        <h1 className="sr-only">{t.brand}</h1>
        <Suspense fallback={<div className="map-fallback absolute inset-0" />}>
          <MainMap />
        </Suspense>

        {/* HUD layer: only panels take clicks, the map gets the rest. */}
        <div className="hud-layer absolute inset-0 z-10">
          <div className="absolute top-3 right-3 left-3 z-20 lg:top-7 lg:right-auto lg:left-7">
            <TopNavBar />
          </div>

          <div className="absolute top-[72px] right-4 lg:top-[39px] lg:right-7">
            <StatusCluster />
          </div>

          <AnimatePresence>
            {panels && onMap && (
              <motion.div
                key="today"
                {...slide(-24)}
                className={`absolute inset-x-3 bottom-[90px] flex max-h-[40dvh] flex-col justify-end lg:inset-x-auto lg:top-[115px] lg:bottom-[211px] lg:left-7 lg:max-h-none lg:w-[335px] lg:justify-start ${selected || place ? 'max-lg:hidden' : makeRoom}`}
              >
                <MissionSidebar />
              </motion.div>
            )}
            {panels && !onMap && (
              <motion.div
                key="view"
                {...slide(-24)}
                className="absolute inset-x-3 top-[204px] bottom-[90px] flex flex-col lg:top-[115px] lg:right-auto lg:bottom-7 lg:left-7 lg:w-[688px]"
              >
                {view === 'missions' && <MissionsView />}
                {view === 'achievements' && <AchievementsView />}
                {view === 'stats' && <StatsView />}
              </motion.div>
            )}
            {panels && onMap && selected && (
              <motion.div
                key="detail"
                {...slide(24)}
                className={`absolute inset-x-3 bottom-[90px] lg:inset-x-auto lg:right-7 lg:bottom-7 lg:w-[334px] ${makeRoom}`}
              >
                <MissionDetailCard mission={selected} />
              </motion.div>
            )}
            {panels && onMap && !selected && place && (
              <motion.div
                key="place"
                {...slide(24)}
                className={`absolute inset-x-3 bottom-[90px] lg:inset-x-auto lg:right-7 lg:bottom-7 lg:w-[334px] ${makeRoom}`}
              >
                <PlaceCard place={place} />
              </motion.div>
            )}
            {panels && onMap && !selected && !place && askLocation && (
              <motion.div
                key="location"
                {...slide(24)}
                className={`absolute inset-x-3 top-[206px] lg:inset-x-auto lg:top-auto lg:right-7 lg:bottom-7 lg:w-[334px] ${makeRoom}`}
              >
                <LocationPrompt />
              </motion.div>
            )}
          </AnimatePresence>

          {onMap && (
            <div className="absolute bottom-7 left-7 hidden lg:block">
              <Suspense fallback={null}>
                <MinimapRadar />
              </Suspense>
            </div>
          )}

          <div className="absolute inset-x-3 bottom-3 lg:hidden">
            <BottomTabs />
          </div>

          <div className="absolute inset-x-0 top-[204px] z-30 flex flex-col items-center gap-2 lg:top-[108px]">
            {picking && (
              <div className="glass flex items-center gap-4 rounded-lg py-2 pr-2 pl-4 font-medium">
                {t.pick[picking]}
                <button
                  type="button"
                  className="h-8 rounded-md bg-white/10 px-3 hover:bg-white/16"
                  onClick={cancelPicking}
                >
                  {t.pick.cancel}
                </button>
              </div>
            )}
            <Toasts />
          </div>

          {demo && !picking && (
            <div className={`absolute top-[72px] left-3 lg:top-auto lg:bottom-9 ${onMap ? 'lg:left-1/2 lg:-translate-x-1/2' : 'lg:right-7 lg:left-auto'}`}>
              <DemoControls />
            </div>
          )}

          <p className="absolute bottom-[72px] left-1/2 flex -translate-x-1/2 gap-1.5 text-[11px] whitespace-nowrap text-soft/85 max-[359px]:gap-1 max-[359px]:text-[10px] lg:bottom-2">
            <a href="https://openfreemap.org" target="_blank" rel="noreferrer">
              OpenFreeMap
            </a>
            <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">
              © OpenMapTiles
            </a>
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              © OpenStreetMap
            </a>
            <a href={t.account.privacyUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">
              {t.account.privacyShort}
            </a>
          </p>
        </div>

        {/* Steps aside while a suggestion is edited or placed on the map. */}
        {assistantOpen && !demo && !editor && !placeEditor && !picking && <AssistantModal />}
        {editor && !picking && <NewMissionModal editor={editor} />}
        {placeEditor?.draft.location && !picking && <PlaceModal editor={placeEditor} />}
        <AnimatePresence>
          {celebration && <MissionCompleteOverlay key="passed" result={celebration} />}
        </AnimatePresence>
      </main>
    </MotionConfig>
  )
}
