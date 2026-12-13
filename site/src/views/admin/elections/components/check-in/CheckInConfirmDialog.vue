<template>
  <v-dialog
    :model-value="open"
    max-width="520"
    persistent
    @update:model-value="!$event && emit('cancel')"
  >
    <v-card class="pa-5">
      <div class="eyebrow">CONFIRM HOMEOWNER</div>
      <h2 class="mt-1">{{ property?.address }}</h2>
      <p class="muted mt-2">Confirm the homeowner’s details before counting this address.</p>
      <v-list
        density="compact"
        class="mb-4"
      >
        <v-list-item
          title="Name"
          :subtitle="property?.owner_name || 'Not on file'"
        />
        <v-list-item
          title="Email"
          :subtitle="formatContacts(property?.emails)"
        />
        <v-list-item
          title="Phone"
          :subtitle="formatContacts(property?.phone_numbers)"
        />
      </v-list>
      <v-alert
        v-if="property?.checkedIn"
        type="warning"
        variant="tonal"
        class="mb-4"
      >
        This address has already been checked in and cannot count twice.
      </v-alert>
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        class="mb-4"
      >
        {{ error }}
      </v-alert>
      <div class="d-flex justify-end ga-2">
        <v-btn
          variant="text"
          :disabled="loading"
          @click="emit('cancel')"
        >
          Cancel
        </v-btn>
        <v-btn
          color="primary"
          :disabled="!property || property.checkedIn"
          :loading="loading"
          @click="emit('confirm')"
        >
          Confirm check-in
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
  export type CheckInProperty = {
    id: string
    election_id: string
    address: string
    owner_name: string | null
    emails: string | null
    phone_numbers: string | null
    checkedIn: boolean
  }

  defineProps<{
    open: boolean
    property: CheckInProperty | null
    loading: boolean
    error: string
  }>()
  const emit = defineEmits<{ (event: 'cancel'): void; (event: 'confirm'): void }>()

  function formatContacts(value: string | null | undefined) {
    if (!value) return 'Not on file'
    try {
      const contacts = JSON.parse(value) as unknown
      return Array.isArray(contacts) && contacts.length ? contacts.join(', ') : 'Not on file'
    } catch {
      return value
    }
  }
</script>
