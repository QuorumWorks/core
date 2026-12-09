<template>
  <v-dialog
    :model-value="open"
    max-width="460"
    persistent
    @update:model-value="!$event && emit('close')"
  >
    <v-card class="pa-6">
      <div class="eyebrow">REMOVE PROXY</div>
      <h2 class="mt-2">Delete this proxy assignment?</h2>
      <p class="muted mt-3 mb-6">
        The owner at <strong>{{ address }}</strong> will need to choose a new proxy if they still
        want to delegate their vote.
      </p>
      <div class="d-flex justify-end ga-2">
        <v-btn
          variant="text"
          :disabled="loading"
          @click="emit('close')"
        >
          Keep assignment
        </v-btn>
        <v-btn
          color="error"
          prepend-icon="mdi-delete-outline"
          :loading="loading"
          @click="emit('confirm')"
        >
          Delete proxy
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
  defineProps<{ open: boolean; address: string; loading: boolean }>()
  const emit = defineEmits<{ (event: 'close'): void; (event: 'confirm'): void }>()
</script>
