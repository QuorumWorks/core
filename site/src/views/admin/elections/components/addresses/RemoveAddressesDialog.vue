<template>
  <v-dialog
    v-model="removeAddressesOpen"
    max-width="500"
  >
    <v-card class="create-card pa-6">
      <div class="eyebrow">DRAFT ELECTION</div>
      <h2>Remove all addresses?</h2>
      <p class="muted mt-3">
        This removes {{ propertyCount }} addresses and all proxy assignments for this election. This
        cannot be undone.
      </p>
      <div class="d-flex justify-end ga-2 mt-5">
        <v-btn
          variant="text"
          :disabled="savingProperty"
          @click="removeAddressesOpen = false"
        >
          Cancel
        </v-btn>
        <v-btn
          color="error"
          :loading="savingProperty"
          @click="$emit('confirm')"
        >
          Remove all addresses
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
  import type { RemoveAddressesDialogModel } from '../../types'

  const props = defineProps<{ model: RemoveAddressesDialogModel }>()
  defineEmits<{ (event: 'confirm'): void }>()
  const { removeAddressesOpen, savingProperty, propertyCount } = props.model
</script>
