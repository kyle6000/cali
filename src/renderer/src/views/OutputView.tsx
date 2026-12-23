import React, { useEffect, useState } from 'react'
import type { AppState, IdentifyPayload, LiveState, OutputKey } from '@shared/types'
import { SlideStage } from '../components/SlideStage'

interface OutputViewProps {
  outputKey: OutputKey
  state: AppState
}

/**
 * Clean, zero-chrome live output view for #/output/main, #/output/stream, and #/output/stage.
 * Honors per-output `frozen` state by holding the last un-frozen liveState frame.
 */
export const OutputView: React.FC<OutputViewProps> = ({ outputKey, state }) => {
  const isFrozen = state.outputs[outputKey].frozen
  const [displayedLiveState, setDisplayedLiveState] = useState<LiveState>(state.liveState)
  const [identify, setIdentify] = useState<IdentifyPayload | null>(null)

  useEffect(() => {
    if (!isFrozen) {
      setDisplayedLiveState(state.liveState)
    }
  }, [state.liveState, isFrozen])

  useEffect(() => {
    const dispose = window.presenterAPI.onIdentifyToggle((payload) => {
      if (payload.outputKey === outputKey) {
        setIdentify(payload.active ? payload : null)
      }
    })
    return dispose
  }, [outputKey])

  const isTransparentStream =
    outputKey === 'stream' && displayedLiveState.streamBgMode === 'transparent'

  useEffect(() => {
    document.body.style.background = isTransparentStream
      ? 'transparent'
      : outputKey === 'stream' && displayedLiveState.streamBgMode === 'chroma'
        ? '#00FF00'
        : '#000000'
  }, [isTransparentStream, outputKey, displayedLiveState.streamBgMode])

  return (
    <div
      className={`h-screen w-screen overflow-hidden ${isTransparentStream ? 'bg-transparent' : 'bg-black'}`}
    >
      <SlideStage mode={outputKey} liveState={displayedLiveState} identify={identify} />
    </div>
  )
}
