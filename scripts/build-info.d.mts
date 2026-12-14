export type BuildInfo = Readonly<{
  version: string
  serverVersion: string
  frontendVersion: string
  coreGitHash: string
  serverGitHash: string
  frontendGitHash: string
}>

export const projectRoot: string
export function resolveBuildInfo(root?: string, env?: Record<string, string | undefined>): BuildInfo
export function writeApiBuildInfo(
  root?: string,
  env?: Record<string, string | undefined>,
): BuildInfo
