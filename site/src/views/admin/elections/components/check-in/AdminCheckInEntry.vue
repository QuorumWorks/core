<template>
  <v-card
    variant="outlined"
    class="entry-card mt-5 pa-5"
  >
    <div class="eyebrow">CHECK IN A HOMEOWNER</div>
    <h3 class="mt-1">Find a property</h3>
    <p class="muted">
      Search by address, confirm the homeowner’s details, and record one check-in.
    </p>
    <v-autocomplete
      v-model="selectedProperty"
      v-model:search="query"
      :items="matches"
      item-title="address"
      item-value="id"
      return-object
      label="Search property address"
      placeholder="Start typing an address"
      no-filter
      :loading="searching"
      clearable
      hide-details="auto"
      no-data-text="No eligible addresses match this search"
      @focus="loadSuggestions"
      @update:model-value="selectProperty"
    >
      <template #item="{ props: itemProps, item }">
        <v-list-item
          v-bind="itemProps"
          :title="item.raw.address"
          :subtitle="item.raw.owner_name || 'Homeowner name not on file'"
        >
          <template #append>
            <v-chip
              v-if="item.raw.checkedIn"
              color="success"
              size="small"
              variant="tonal"
            >
              Checked in
            </v-chip>
          </template>
        </v-list-item>
      </template>
    </v-autocomplete>
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      class="mt-4"
    >
      {{ error }}
    </v-alert>
    <CheckInConfirmDialog
      :open="confirmOpen"
      :property="selectedProperty"
      :loading="saving"
      :error="confirmError"
      @cancel="confirmOpen = false"
      @confirm="confirmCheckIn"
    />
  </v-card>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { api } from '../../../../../api'
  import CheckInConfirmDialog, { type CheckInProperty } from './CheckInConfirmDialog.vue'

  const props = defineProps<{ electionId: string }>()
  const emit = defineEmits<{ (event: 'checked-in'): void }>()
  const query = ref('')
  const matches = ref<CheckInProperty[]>([])
  const selectedProperty = ref<CheckInProperty | null>(null)
  const searching = ref(false)
  const saving = ref(false)
  const confirmOpen = ref(false)
  const error = ref('')
  const confirmError = ref('')
  let searchTimer: ReturnType<typeof setTimeout> | undefined
  let searchSequence = 0

  watch(
    () => props.electionId,
    () => {
      searchSequence++
      if (searchTimer) clearTimeout(searchTimer)
      matches.value = []
      query.value = ''
      selectedProperty.value = null
      confirmOpen.value = false
      searching.value = false
    },
  )
  watch(query, (value) => {
    if (searchTimer) clearTimeout(searchTimer)
    if (!value || value.trim().length < 2) {
      matches.value = []
      return
    }
    searchTimer = setTimeout(() => void searchAddresses(value), 250)
  })

  function loadSuggestions() {
    if (!query.value) void searchAddresses('')
  }

  async function searchAddresses(value: string) {
    const electionId = props.electionId
    const sequence = ++searchSequence
    searching.value = true
    error.value = ''
    try {
      const response = await api<{ properties: CheckInProperty[] }>(
        `/elections/${electionId}/check-in/search`,
        {
          method: 'POST',
          body: JSON.stringify({ query: value }),
        },
      )
      if (sequence !== searchSequence || electionId !== props.electionId) return
      matches.value = response.properties.filter((property) => property.election_id === electionId)
    } catch (cause) {
      if (sequence !== searchSequence || electionId !== props.electionId) return
      error.value = cause instanceof Error ? cause.message : 'Could not search addresses.'
    } finally {
      if (sequence === searchSequence) searching.value = false
    }
  }

  function selectProperty(property: CheckInProperty | null) {
    if (!property) return
    selectedProperty.value = property
    confirmError.value = ''
    confirmOpen.value = true
  }

  async function confirmCheckIn() {
    if (!selectedProperty.value || selectedProperty.value.checkedIn) return
    saving.value = true
    confirmError.value = ''
    try {
      await api(`/elections/${props.electionId}/check-in`, {
        method: 'POST',
        body: JSON.stringify({ propertyId: selectedProperty.value.id }),
      })
      confirmOpen.value = false
      selectedProperty.value.checkedIn = true
      const match = matches.value.find((item) => item.id === selectedProperty.value?.id)
      if (match) match.checkedIn = true
      query.value = ''
      emit('checked-in')
    } catch (cause) {
      confirmError.value =
        cause instanceof Error ? cause.message : 'Could not check in this address.'
      if (confirmError.value.toLowerCase().includes('already been checked in')) {
        selectedProperty.value.checkedIn = true
        const match = matches.value.find((item) => item.id === selectedProperty.value?.id)
        if (match) match.checkedIn = true
        emit('checked-in')
      }
    } finally {
      saving.value = false
    }
  }
</script>

<style scoped>
  .entry-card {
    background: #fff;
    border-color: #dce6dc;
    border-radius: 14px;
  }
</style>
