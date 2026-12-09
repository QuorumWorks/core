<template>
  <v-dialog
    v-model="ballotOpen"
    max-width="480"
  >
    <v-card class="create-card pa-6">
      <div class="d-flex align-start">
        <div>
          <div class="eyebrow">BALLOT SETUP</div>
          <h2>Add a ballot</h2>
        </div>
        <v-spacer />
        <v-btn
          icon="mdi-close"
          variant="text"
          aria-label="Close"
          @click="ballotOpen = false"
        />
      </div>
      <p class="muted mt-2 mb-5">Ballots can open and close independently within this election.</p>
      <v-text-field
        v-model="ballotName"
        label="Ballot name"
        placeholder="Board of Directors"
        variant="outlined"
        autofocus
      />
      <v-alert
        v-if="ballotError"
        type="error"
        variant="tonal"
        class="mb-4"
      >
        {{ ballotError }}
      </v-alert>
      <div class="d-flex justify-end ga-2">
        <v-btn
          variant="text"
          @click="ballotOpen = false"
        >
          Cancel
        </v-btn>
        <v-btn
          color="primary"
          :loading="savingBallot"
          :disabled="!validBallotName"
          @click="$emit('create')"
        >
          Add ballot
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
  import type { AddBallotDialogModel } from '../../types'

  const props = defineProps<{ model: AddBallotDialogModel }>()
  defineEmits<{ (event: 'create'): void }>()
  const { ballotOpen, ballotName, savingBallot, ballotError, validBallotName } = props.model
</script>
