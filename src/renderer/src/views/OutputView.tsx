import React, { useEffect, useState } from 'react'
import type { AppState, IdentifyPayload, LiveState, OutputKey } from '@shared/types'
import { NextMediaPreloader, SlideStage } from '../components/SlideStage'

interface OutputViewProps {
  outputKey: OutputKey
  state: AppState
}

/**
 * Clean, zero-chrome live output view for #/output/main, #/output/stream, and #/output/stage.
 * Emergency blackout cuts instantaneously at 0ms to pure solid #000000 (overriding frozen, chroma,
 * transparency, transitions, and stage clock/messages).
 */
export const OutputView: React.FC<OutputViewProps> = ({ outputKey, state }) => {
  const isFrozen = state.outputs[outputKey].frozen
  const isBlackout = state.outputs[outputKey].blackout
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
    !isBlackout && outputKey === 'stream' && displayedLiveState.streamBgMode === 'transparent'

  useEffect(() => {
    document.body.style.background = isBlackout
      ? '#000000'
      : isTransparentStream
        ? 'transparent'
        : outputKey === 'stream' && displayedLiveState.streamBgMode === 'chroma'
          ? '#00FF00'
          : '#000000'
  }, [isBlackout, isTransparentStream, outputKey, displayedLiveState.streamBgMode])

  if (isBlackout) {
    return <div className="h-screen w-screen overflow-hidden bg-black" />
  }

  const isAudioLeader =
    outputKey === 'main' && !state.outputs.main.hidden && !state.outputs.main.blackout

  return (
    <div
      className={`h-screen w-screen overflow-hidden ${isTransparentStream ? 'bg-transparent' : 'bg-black'}`}
    >
      <SlideStage
        mode={outputKey}
        liveState={displayedLiveState}
        identify={identify}
        blackout={false}
        isAudioLeader={isAudioLeader}
      />
      {outputKey !== 'stage' && (
        <NextMediaPreloader
          nextBackgroundLayer={displayedLiveState.nextSlidePreview?.backgroundLayer}
          nextImageData={displayedLiveState.nextSlidePreview?.imageData}
        />
      )}
    </div>
  )
}
