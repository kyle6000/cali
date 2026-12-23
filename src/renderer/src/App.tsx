import React, { useEffect, useState } from 'react'
import type { AppState, OutputKey } from '@shared/types'
import { ControlView } from './views/ControlView'
import { OutputView } from './views/OutputView'

function parseHashRoute(): { view: 'control' } | { view: 'output'; outputKey: OutputKey } {
  const hash = window.location.hash.replace(/^#/, '')
  if (hash === '/output/main') return { view: 'output', outputKey: 'main' }
  if (hash === '/output/stream') return { view: 'output', outputKey: 'stream' }
  if (hash === '/output/stage') return { view: 'output', outputKey: 'stage' }
  return { view: 'control' }
}

const App: React.FC = () => {
  const [route, setRoute] = useState(parseHashRoute)
  const [state, setState] = useState<AppState | null>(null)

  useEffect(() => {
    const onHash = (): void => setRoute(parseHashRoute())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    let active = true
    void window.presenterAPI.getInitialState().then((initial) => {
      if (active) setState(initial)
    })

    const offState = window.presenterAPI.onStateUpdate((nextState) => {
      setState(nextState)
    })

    const offDisplays = window.presenterAPI.onDisplaysChanged((displays) => {
      setState((prev) => (prev ? { ...prev, displays } : prev))
    })

    return () => {
      active = false
      offState()
      offDisplays()
    }
  }, [])

  if (!state) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#111113] text-[12px] text-zinc-400">
        Starting Presenter Studio…
      </div>
    )
  }

  if (route.view === 'output') {
    return <OutputView outputKey={route.outputKey} state={state} />
  }

  return <ControlView state={state} onStateChange={setState} />
}

export default App
