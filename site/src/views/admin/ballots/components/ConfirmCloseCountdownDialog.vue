<template>
  <v-dialog
    :model-value="open"
    max-width="480"
    persistent
    @update:model-value="!$event && emit('cancel')"
  >
    <v-card class="pa-5 pa-md-7">
      <div class="eyebrow">VOTE CLOSING</div>
      <h2 class="mt-2">{{ title }}</h2>
      <p class="muted mt-3">
        {{ description }}
      </p>
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        density="compact"
        class="mt-4"
      >
        {{ error }}
      </v-alert>
      <div class="d-flex justify-end ga-2 mt-5">
        <v-btn
          variant="text"
          :disabled="loading"
          @click="emit('cancel')"
        >
          {{ cancelLabel }}
        </v-btn>
        <v-btn
          :color="action === 'cancel' ? 'primary' : 'error'"
          :loading="loading"
          @click="emit('confirm')"
        >
          {{ confirmLabel }}
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
  import { computed } from 'vue'

  const props = defineProps<{
    open: boolean
    action: 'start' | 'reset' | 'cancel'
    loading: boolean
    error: string
  }>()
  const emit = defineEmits<{ (event: 'cancel'): void; (event: 'confirm'): void }>()
  const title = computed(
    () =>
      ({
        start: 'Start the 5-minute close countdown?',
        reset: 'Reset the close timer?',
        cancel: 'Cancel the close timer?',
      })[props.action],
  )
  const description = computed(
    () =>
      ({
        start:
          'Voting stays open for five more minutes. Voters will see the countdown on their ballot page.',
        reset:
          'This restarts the countdown at five minutes, giving voters more time before the ballot closes.',
        cancel:
          'This removes the automatic close deadline. Voting stays open until an admin closes it again.',
      })[props.action],
  )
  const confirmLabel = computed(
    () =>
      ({ start: 'Start countdown', reset: 'Reset timer', cancel: 'Cancel timer' })[props.action],
  )
  const cancelLabel = computed(() =>
    props.action === 'cancel' ? 'Keep countdown' : 'Keep voting open',
  )
</script>

<style scoped>
  h2 {
    color: #304238;
    font-family: 'Playfair Display', serif;
    font-size: 23px;
  }
</style>
