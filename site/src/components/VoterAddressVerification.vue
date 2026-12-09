<template>
  <v-card
    variant="outlined"
    class="address-verification-card pa-4 pa-md-5"
  >
    <div class="eyebrow">VERIFY YOUR ADDRESS</div>
    <h3 class="mt-1">Confirm the contact information on file</h3>
    <p class="muted mt-2">
      Enter an email address or phone number already listed for {{ propertyAddress }}. It will be
      checked against the election records.
    </p>
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      class="mb-3"
    >
      {{ error }}
    </v-alert>
    <v-alert
      v-if="verified"
      type="success"
      variant="tonal"
      class="mb-3"
    >
      Address verified. You can now submit votes for this address and its voting proxies.
    </v-alert>
    <div class="verification-controls">
      <v-text-field
        v-model.trim="contact"
        label="Email address or phone number"
        autocomplete="off"
        variant="outlined"
        :disabled="loading || verified"
        @keyup.enter="verify"
      />
      <v-btn
        color="primary"
        prepend-icon="mdi-shield-check-outline"
        :loading="loading"
        :disabled="!contact || verified"
        @click="verify"
      >
        Verify address
      </v-btn>
    </div>
  </v-card>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { api } from '../api'

  const props = defineProps<{ electionId: string; propertyId: string; propertyAddress: string }>()
  const emit = defineEmits<{ verified: [value: { token: string; expiresAt: string }] }>()
  const contact = ref('')
  const error = ref('')
  const loading = ref(false)
  const verified = ref(false)

  watch(
    () => props.propertyId,
    () => {
      contact.value = ''
      error.value = ''
      verified.value = false
    },
  )

  async function verify() {
    if (!contact.value || loading.value || verified.value) return
    loading.value = true
    error.value = ''
    try {
      const result = await api<{ token: string; expiresAt: string }>(
        `/public/elections/${props.electionId}/address-verification`,
        {
          method: 'POST',
          body: JSON.stringify({ propertyId: props.propertyId, contact: contact.value }),
        },
      )
      verified.value = true
      contact.value = ''
      emit('verified', result)
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not verify this address.'
    } finally {
      loading.value = false
    }
  }
</script>

<style scoped>
  .address-verification-card {
    margin-bottom: 18px;
    border-color: #dbe5dc;
  }
  .verification-controls {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    margin-top: 12px;
  }
  .verification-controls .v-input {
    flex: 1;
  }
  @media (max-width: 600px) {
    .verification-controls {
      flex-direction: column;
    }
  }
</style>
