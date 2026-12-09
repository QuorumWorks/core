<template>
  <v-dialog
    v-model="addressOpen"
    max-width="760"
  >
    <v-card class="create-card pa-5 pa-md-7">
      <div class="d-flex align-start">
        <div>
          <div class="eyebrow">HOMEOWNER LIST</div>
          <h2>Add property address</h2>
        </div>
        <v-spacer />
        <v-btn
          icon="mdi-close"
          variant="text"
          aria-label="Close address dialog"
          :disabled="savingProperty"
          @click="addressOpen = false"
        />
      </div>
      <v-text-field
        v-model="address"
        label="Property address"
        placeholder="12 Cedar Lane"
        variant="outlined"
        autofocus
        class="mt-5"
        @keyup.enter="$emit('add-address')"
      />
      <v-text-field
        v-model="mailingAddress"
        label="Mailing address (optional)"
        placeholder="Leave blank if same as property address"
        variant="outlined"
        maxlength="500"
      />
      <v-text-field
        v-model="ownerName"
        label="Homeowner name (optional)"
        variant="outlined"
      />
      <v-text-field
        v-model="email"
        label="Email (optional)"
        type="email"
        autocomplete="email"
        variant="outlined"
      />
      <v-text-field
        v-model="phoneNumber"
        label="Phone (optional)"
        type="tel"
        autocomplete="tel"
        variant="outlined"
      />
      <v-alert
        v-if="propertyError && propertyMessage"
        type="error"
        variant="tonal"
        class="mb-4"
      >
        {{ propertyMessage }}
      </v-alert>
      <v-alert
        v-if="!validContacts"
        type="error"
        variant="tonal"
        class="mb-4"
      >
        Enter a valid email address and phone number, or leave either field blank.
      </v-alert>
      <div class="d-flex align-center ga-2">
        <v-btn
          color="primary"
          variant="outlined"
          prepend-icon="mdi-file-upload-outline"
          :disabled="savingProperty"
          @click="$emit('import')"
        >
          {{ propertyCount ? 'Update from CSV/XLSX' : 'Import from CSV/XLSX' }}
        </v-btn>
        <v-spacer />
        <v-btn
          variant="text"
          :disabled="savingProperty"
          @click="addressOpen = false"
        >
          Cancel
        </v-btn>
        <v-btn
          color="primary"
          :loading="savingProperty"
          :disabled="!validAddress || !validContacts"
          @click="$emit('add-address')"
        >
          Add homeowner
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
  import type { AddAddressDialogModel } from '../../types'

  const props = defineProps<{ model: AddAddressDialogModel }>()
  defineEmits<{ (event: 'add-address'): void; (event: 'import'): void }>()
  const {
    addressOpen,
    address,
    mailingAddress,
    ownerName,
    email,
    phoneNumber,
    propertyError,
    propertyMessage,
    savingProperty,
    validAddress,
    validContacts,
    propertyCount,
  } = props.model
</script>
