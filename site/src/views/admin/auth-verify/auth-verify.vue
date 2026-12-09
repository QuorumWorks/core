<template>
  <v-container class="page-wrap py-16">
    <v-card class="auth-card pa-8 mx-auto text-center">
      <v-progress-circular
        v-if="loading"
        indeterminate
        color="primary"
      />
      <template v-else>
        <v-icon
          :color="error ? 'error' : 'success'"
          size="40"
        >
          {{ error ? 'mdi-alert-circle-outline' : 'mdi-check-circle-outline' }}
        </v-icon>
        <h1>{{ error ? 'Link could not be used' : 'You’re signed in' }}</h1>
        <p class="muted">
          {{
            error
              ? `${error} You can also sign in with the code in your email.`
              : 'Taking you to the admin dashboard…'
          }}
        </p>
        <v-btn
          v-if="error"
          to="/admin/sign-in"
          color="primary"
        >
          Return to sign in
        </v-btn>
      </template>
    </v-card>
  </v-container>
</template>

<script setup lang="ts">
  import { onMounted, ref } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { api } from '../../../api'
  const route = useRoute()
  const router = useRouter()
  const loading = ref(true)
  const error = ref('')
  onMounted(async () => {
    try {
      const token = typeof route.query.token === 'string' ? route.query.token : ''
      await api('/auth/verify', { method: 'POST', body: JSON.stringify({ token }) })
      await router.replace('/admin')
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'The sign-in link is invalid or expired.'
    } finally {
      loading.value = false
    }
  })
</script>

<style scoped>
  .auth-card {
    max-width: 480px;
    border: 1px solid #e2e8e1;
    border-radius: 16px !important;
  }
  .auth-card h1 {
    margin: 12px 0;
    font-family: 'Playfair Display', serif;
    color: #263932;
  }
</style>
