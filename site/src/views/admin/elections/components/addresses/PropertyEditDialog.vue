<template>
  <v-dialog
    v-model="propertyEditOpen"
    max-width="560"
    persistent
  >
    <v-card class="create-card pa-5 pa-md-7">
      <div class="d-flex align-start">
        <div>
          <div class="eyebrow">HOMEOWNER RECORD</div>
          <h2>Edit property</h2>
        </div>
        <v-spacer />
        <v-btn
          icon="mdi-close"
          variant="text"
          aria-label="Close property editor"
          :disabled="propertyEditSaving"
          @click="propertyEditOpen = false"
        />
      </div>
      <v-text-field
        v-model="editAddress"
        label="Property address"
        variant="outlined"
        class="mt-5"
      />
      <v-text-field
        v-model="editMailingAddress"
        label="Mailing address (optional)"
        placeholder="Leave blank if same as property address"
        variant="outlined"
        maxlength="500"
      />
      <v-text-field
        v-model="editOwnerName"
        label="Homeowner name (optional)"
        variant="outlined"
      />
      <v-textarea
        v-model="editEmails"
        label="Email addresses (comma-separated)"
        rows="2"
        variant="outlined"
      />
      <v-textarea
        v-model="editPhoneNumbers"
        label="Phone numbers (comma-separated)"
        rows="2"
        variant="outlined"
      />
      <v-switch
        v-model="editInGoodStanding"
        color="success"
        label="In good standing and eligible to vote"
        hide-details
        class="mb-4"
      />
      <v-alert
        v-if="editPropertyError"
        type="error"
        variant="tonal"
        class="mb-4"
      >
        {{ editPropertyError }}
      </v-alert>
      <v-alert
        v-else-if="duplicateEditAddress"
        type="error"
        variant="tonal"
        class="mb-4"
      >
        Another property already uses this address.
      </v-alert>
      <v-alert
        v-else-if="!validEditContacts"
        type="error"
        variant="tonal"
        class="mb-4"
      >
        Enter up to 20 valid email addresses and phone numbers. Separate each value with a comma.
      </v-alert>
      <div class="d-flex justify-end ga-2">
        <v-btn
          variant="text"
          :disabled="propertyEditSaving"
          @click="propertyEditOpen = false"
        >
          Cancel
        </v-btn>
        <v-btn
          color="primary"
          :loading="propertyEditSaving"
          :disabled="!canSavePropertyEdit"
          @click="$emit('save')"
        >
          Save changes
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
  import type { PropertyEditDialogModel } from '../../types'

  const props = defineProps<{ model: PropertyEditDialogModel }>()
  defineEmits<{ (event: 'save'): void }>()
  const {
    propertyEditOpen,
    propertyEditSaving,
    editAddress,
    editMailingAddress,
    editOwnerName,
    editEmails,
    editPhoneNumbers,
    editInGoodStanding,
    editPropertyError,
    duplicateEditAddress,
    validEditContacts,
    canSavePropertyEdit,
  } = props.model
</script>
