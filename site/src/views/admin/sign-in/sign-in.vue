<template>
  <v-container class="page-wrap py-12">
    <v-card class="auth-card pa-6 pa-md-9 mx-auto">
      <div class="eyebrow">ELECTION TEAM</div>
      <h1>Admin sign in</h1>
      <p class="muted mb-6">
        We’ll email a one-time sign-in link and code to an authorized election admin or
        representative.
      </p>
      <v-text-field
        v-model="email"
        label="Email address"
        type="email"
        autocomplete="email"
        variant="outlined"
        @keyup.enter="submit"
      />
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        class="mb-4"
      >
        {{ error }}
      </v-alert>
      <v-alert
        v-if="sent"
        type="success"
        variant="tonal"
        class="mb-4"
      >
        If this address is authorized, a sign-in link and code are on their way.
      </v-alert>
      <v-btn
        color="primary"
        block
        size="large"
        :loading="loading"
        :disabled="!validEmail"
        class="my-1"
        @click="submit"
      >
        Email me a sign-in link and code
      </v-btn>
      <template v-if="sent || code">
        <v-divider class="my-6" />
        <h2 class="text-h6 mb-2">Or enter your email code</h2>
        <v-text-field
          v-model="code"
          label="Email code"
          inputmode="text"
          autocomplete="one-time-code"
          maxlength="9"
          placeholder="1234-5678"
          variant="outlined"
          @update:model-value="formatCode"
          @keyup.enter="verifyCode"
        />
        <v-btn
          color="secondary"
          block
          size="large"
          :loading="verifying"
          :disabled="!validEmail || !validCode"
          @click="verifyCode"
        >
          Sign in with code
        </v-btn>
      </template>
    </v-card>
  </v-container>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { api } from '../../../api'
  import { formatLoginCode } from '../../home/entryCode.mjs'
  const route = useRoute()
  const router = useRouter()
  const email = ref('')
  const code = ref(sessionStorage.getItem('qw.pending-login-code') ?? '')
  sessionStorage.removeItem('qw.pending-login-code')
  const error = ref('')
  const sent = ref(false)
  const loading = ref(false)
  const verifying = ref(false)
  const validEmail = computed(() => /^\S+@\S+\.\S+$/.test(email.value.trim()))
  const validCode = computed(() => /^L\d{3}-\d{4}$/.test(code.value))
  function formatCode(value: string | null) {
    code.value = formatLoginCode(value)
  }
  async function submit() {
    if (!validEmail.value) return
    error.value = ''
    sent.value = false
    loading.value = true
    try {
      await api('/auth/request', { method: 'POST', body: JSON.stringify({ email: email.value }) })
      sent.value = true
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Could not send sign-in link.'
    } finally {
      loading.value = false
    }
  }

  async function verifyCode() {
    if (!validEmail.value || !validCode.value) return
    error.value = ''
    verifying.value = true
    try {
      await api('/auth/verify', {
        method: 'POST',
        body: JSON.stringify({ email: email.value, code: code.value }),
      })
      const destination =
        typeof route.query.redirect === 'string' &&
        route.query.redirect.startsWith('/admin/elections/')
          ? route.query.redirect
          : '/admin'
      await router.replace(destination)
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'That code is invalid or expired.'
    } finally {
      verifying.value = false
    }
  }
</script>

<style scoped>
  .auth-card {
    max-width: 480px;
    border: 1px solid #e2e8e1;
    border-radius: 16px !important;
  }
  .auth-card h1 {
    margin: 8px 0;
    font-family: 'Playfair Display', serif;
    color: #263932;
  }
</style>
