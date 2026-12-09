<template>
  <v-dialog
    :model-value="open"
    max-width="480"
    persistent
    @update:model-value="!$event && emit('cancel')"
  >
    <v-card class="pa-5 pa-md-7">
      <div class="eyebrow">CLOSE ELECTION</div>
      <h2 class="mt-2">Close this election?</h2>
      <p class="muted mt-3">
        You can close an election while it is pending, open, or completed, but every ballot must
        already be closed. Closing the election prevents voter access.
      </p>
      <div class="d-flex justify-end ga-2 mt-5">
        <v-btn
          variant="text"
          :disabled="loading"
          @click="emit('cancel')"
        >
          Keep election open
        </v-btn>
        <v-btn
          color="error"
          :loading="loading"
          @click="emit('confirm')"
        >
          Close election
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
  defineProps<{ open: boolean; loading: boolean }>()
  const emit = defineEmits<{ (event: 'cancel'): void; (event: 'confirm'): void }>()
</script>

<style scoped>
  h2 {
    color: #304238;
    font-family: 'Playfair Display', serif;
    font-size: 23px;
  }
</style>
