import { ref } from 'vue'
import { api } from './api'

export type BuildInfo = {
  version: string
  serverVersion: string
  frontendVersion: string
  serverGitHash: string
  frontendGitHash: string
}

declare const __QUORUMWORKS_BUILD_INFO__: BuildInfo

export const buildInfo = ref<BuildInfo>({ ...__QUORUMWORKS_BUILD_INFO__ })

let refreshPromise: Promise<void> | undefined

export function refreshBuildInfo() {
  refreshPromise ??= api<BuildInfo>('/build-info')
    .then((current) => {
      buildInfo.value = {
        version: current.version,
        serverVersion: current.serverVersion,
        frontendVersion: buildInfo.value.frontendVersion,
        serverGitHash: current.serverGitHash,
        frontendGitHash: buildInfo.value.frontendGitHash,
      }
    })
    .catch(() => undefined)
  return refreshPromise
}
