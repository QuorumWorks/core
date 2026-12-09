<template>
  <v-app>
    <v-app-bar
      flat
      color="surface"
      class="border-b"
    >
      <v-container class="d-flex align-center py-0">
        <slot name="brand">
          <RouterLink
            to="/"
            class="brand d-flex align-center text-decoration-none"
            aria-label="QuorumWorks home"
          >
            <img
              class="brand-wordmark"
              src="/quorumworks-wordmark.svg"
              alt="QuorumWorks"
              width="230"
              height="48"
            />
          </RouterLink>
        </slot>
        <v-spacer />
        <slot name="navigation">
          <v-btn
            to="/"
            variant="text"
            color="primary"
            class="mr-2"
          >
            Elections
          </v-btn>
          <v-btn
            to="/admin"
            variant="outlined"
            class="mr-2"
            color="primary"
            size="small"
            prepend-icon="mdi-view-dashboard-outline"
          >
            Admin dashboard
          </v-btn>
          <v-btn
            icon="mdi-help-circle-outline"
            href="/docs/"
            variant="text"
            aria-label="Documentation"
            title="Documentation"
          />
        </slot>
      </v-container>
    </v-app-bar>
    <v-main>
      <slot> <RouterView /></slot>
    </v-main>
    <slot name="footer">
      <footer class="site-footer">
        <v-container class="footer-content">
          <div class="footer-description">
            <a
              href="https://github.com/QuorumWorks/quorum-works-core"
              aria-label="QuorumWorks on GitHub"
            >
              <v-icon color="purple">mdi-github</v-icon>
            </a>
            <span>Open-source tools for clear, fair community decisions.</span>
          </div>
          <div
            class="build-stamp"
            aria-label="Application build information"
          >

            App {{ buildInfo.version }} | Backend {{ buildInfo.serverVersion }} | Server git
            <a
              v-if="commitUrl(buildInfo.serverGitHash)"
              :href="commitUrl(buildInfo.serverGitHash)"
              target="_blank"
              rel="noopener"
            >
              {{ buildInfo.serverGitHash }}
            </a>
            <span v-else>{{ buildInfo.serverGitHash }}</span> | Frontend
            {{ buildInfo.frontendVersion }} | Frontend git
            <a
              v-if="commitUrl(buildInfo.frontendGitHash)"
              :href="commitUrl(buildInfo.frontendGitHash)"
              target="_blank"
              rel="noopener"
            >
              {{ buildInfo.frontendGitHash }}
            </a>
            <span v-else>{{ buildInfo.frontendGitHash }}</span>
          </div>
        </v-container>
      </footer>
    </slot>
  </v-app>
</template>

<script setup lang="ts">
  import { onMounted } from 'vue'
  import { RouterLink, RouterView } from 'vue-router'
  import { buildInfo, refreshBuildInfo } from './buildInfo'

  onMounted(() => {
    void refreshBuildInfo()
  })

  function commitUrl(hash: string) {
    return /^[\da-f]{7,40}$/i.test(hash)
      ? `https://github.com/QuorumWorks/quorum-works-core/commit/${hash}`
      : undefined
  }
</script>

<style>
  @import './style.css';
</style>
