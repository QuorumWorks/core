<template>
  <v-dialog
    :model-value="open"
    max-width="460"
    persistent
    @update:model-value="!$event && emit('close')"
  >
    <v-card class="pa-6">
      <div class="eyebrow">PROXY ASSIGNMENT</div>
      <h2 class="mt-2">Revoke your proxy?</h2>
      <p class="muted mt-3 mb-6">
        {{ proxyDescription }} will no longer be able to vote on your behalf. You can assign a new
        proxy before the election opens.
      </p>
      <div class="d-flex justify-end ga-2">
        <v-btn
          variant="text"
          :disabled="loading"
          @click="emit('close')"
        >
          Keep proxy
        </v-btn>
        <v-btn
          color="error"
          prepend-icon="mdi-account-off-outline"
          :loading="loading"
          @click="emit('confirm')"
        >
          Revoke proxy
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
  defineProps<{ open: boolean; proxyDescription: string; loading: boolean }>()
  const emit = defineEmits<{ (event: 'close'): void; (event: 'confirm'): void }>()
</script>
