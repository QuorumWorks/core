import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'
import { resolveBuildInfo } from '../scripts/build-info.mjs'

export default defineConfig(({ command }) => {
  const buildInfo = resolveBuildInfo()
  if (
    command === 'build' &&
    (buildInfo.serverGitHash === 'unknown' || buildInfo.frontendGitHash === 'unknown')
  ) {
    throw new Error(
      'Git metadata is required for a production site build. Build from a Git checkout or set SERVER_GIT_SHA and FRONTEND_GIT_SHA.',
    )
  }
  return {
    define: {
      __QUORUMWORKS_BUILD_INFO__: JSON.stringify(buildInfo),
    },
    plugins: [vue(), vuetify({ autoImport: true })],
    server: {
      proxy: {
        '/api': {
          target: process.env.VITE_API_TARGET ?? 'http://localhost:8789',
          configure(proxy) {
            proxy.on('error', (error, request, response) => {
              const requestId = crypto.randomUUID()
              const route = request.url?.split('?')[0]?.split('/').slice(0, 3).join('/') ?? '/api'
              const errorCode = (error as NodeJS.ErrnoException).code
              console.error(
                JSON.stringify({
                  timestamp: new Date().toISOString(),
                  level: 'error',
                  event: 'api_proxy_error',
                  requestId,
                  method: request.method,
                  route,
                  errorName: error.name,
                  ...(errorCode ? { errorCode } : {}),
                }),
              )

              if ('writeHead' in response && !response.headersSent) {
                const body = JSON.stringify({
                  error: 'api_unavailable',
                  message: 'The API could not be reached. Check that the API server is running.',
                  requestId,
                })
                response.writeHead(502, {
                  'content-type': 'application/json; charset=utf-8',
                  'content-length': Buffer.byteLength(body),
                  'x-request-id': requestId,
                })
                response.end(body)
              } else if ('destroy' in response) {
                response.destroy(error)
              }
            })
          },
        },
      },
    },
  }
})
