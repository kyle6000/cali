import type { PresenterAPI } from '../shared/types'

declare global {
  interface Window {
    presenterAPI: PresenterAPI
  }
}
