<template>
  <v-dialog
    :model-value="open"
    max-width="480"
    persistent
    @update:model-value="!$event && emit('cancel')"
  >
    <v-card class="pa-5 pa-md-7">
      <div class="eyebrow">OPEN ELECTION</div>
      <h2 class="mt-2">Open voter access?</h2>
      <p class="muted mt-3">
        Homeowners will be able to access this election. Ballots stay in draft until you open each
        one from the Ballots tab. Proxy assignments are managed by election administrators.
      </p>
      <div class="d-flex justify-end ga-2 mt-5">
        <v-btn
          variant="text"
          :disabled="loading"
          @click="emit('cancel')"
        >
          Keep in draft
        </v-btn>
        <v-btn
          color="primary"
          :loading="loading"
          @click="emit('confirm')"
        >
          Open election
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
