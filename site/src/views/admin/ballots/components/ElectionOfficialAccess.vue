<template>
  <v-card
    variant="outlined"
    class="official-access-card pa-4 pa-md-5 mb-5"
  >
    <div class="eyebrow">ELECTION OFFICIAL</div>
    <h3 class="mt-1">Share anonymous ballot selections</h3>
    <p class="muted mt-2">
      Give this code to the neutral third party or eligible volunteer assigned to count the ballot.
      They can view the anonymous raw choices after closure; this page will not show them totals.
      Replacing the code immediately disables the previous one.
    </p>
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      class="mb-3"
    >
      {{ error }}
    </v-alert>
    <div
      v-if="code"
      class="code-row"
    >
      <strong>{{ code }}</strong>
      <v-btn
        variant="outlined"
        color="primary"
        prepend-icon="mdi-content-copy"
        @click="copyCode"
      >
        Copy code
      </v-btn>
    </div>
    <div class="d-flex justify-end mt-3">
      <v-btn
        color="primary"
        prepend-icon="mdi-key-plus"
        :loading="loading"
        @click="generateCode"
      >
        {{ code ? 'Replace official code' : 'Generate official code' }}
      </v-btn>
    </div>
    <p
      v-if="notice"
      class="muted mt-3"
      role="status"
    >
      {{ notice }}
    </p>
  </v-card>
</template>

<script setup lang="ts">
  import { ref } from 'vue'
  import { api } from '../../../../api'

  const props = defineProps<{ ballotId: string }>()
  const code = ref('')
  const error = ref('')
  const notice = ref('')
  const loading = ref(false)

  async function generateCode() {
    loading.value = true
    error.value = ''
    notice.value = ''
    try {
      const result = await api<{ code: string }>(
        `/ballots/${props.ballotId}/result-official-code`,
        { method: 'POST' },
      )
      code.value = result.code
      notice.value =
        'Share this code privately. It will not be shown again after you leave this page.'
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not generate an official code.'
    } finally {
      loading.value = false
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code.value)
      notice.value = 'Official code copied.'
    } catch {
      notice.value = 'Copy was unavailable. Select the code and copy it manually.'
    }
  }
</script>

<style scoped>
  .official-access-card {
    border-color: #dbe5dc;
  }
  .code-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    padding: 14px;
    border-radius: 10px;
    background: #f4f7f4;
  }
  .code-row strong {
    color: #315a4c;
    font-size: 20px;
    letter-spacing: 2px;
  }
</style>
