<template>
  <div>
    <v-alert
      v-if="message"
      :type="messageIsError ? 'error' : 'success'"
      variant="tonal"
      class="mb-4"
    >
      {{ message }}
    </v-alert>
    <v-progress-linear
      v-if="loading"
      indeterminate
      color="primary"
      class="mb-4"
    />
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      class="mb-4"
    >
      {{ error }}
    </v-alert>
    <v-alert
      v-if="electionClosed"
      type="info"
      variant="tonal"
      class="mb-4"
    >
      This election is closed. Address records are read-only.
    </v-alert>
    <slot
      v-if="properties.length"
      name="after-import"
      :property-count="propertyCount"
    />
    <HomeownerAddressTable
      :properties="properties"
      :saving="saving"
      :election-code="entryCode"
      :read-only="electionClosed"
      @import="openFilePicker"
      @print="printCardsOpen = true"
      @add-address="openAddAddress"
      @edit="editProperty"
    />
    <input
      v-if="!electionClosed"
      ref="fileInput"
      hidden
      type="file"
      accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      aria-label="Choose homeowner CSV or XLSX file"
      @change="selectFile"
    />
    <AddAddressDialog
      v-if="!electionClosed"
      :model="addAddressDialogModel"
      @add-address="addProperty"
      @import="openFilePicker"
    />
    <PropertyEditDialog
      v-if="!electionClosed"
      :model="propertyEditDialogModel"
      @save="savePropertyEdit"
    />
    <HomeownerImportDialog
      v-if="!electionClosed"
      :model="homeownerImport.model"
      @apply="homeownerImport.applyImport"
    />
    <PrintHomeownerCardsDialog
      :open="printCardsOpen"
      :election-id="electionId"
      :properties="properties"
      :election-name="electionName"
      :election-description="electionDescription"
      :election-code="entryCode"
      :meeting-at="meetingAt"
      :meeting-location="meetingLocation"
      :meeting-link="meetingLink"
      :ballots="ballots"
      :voting-proxies-enabled="votingProxiesEnabled"
      :quorum-only-proxies-enabled="quorumOnlyProxiesEnabled"
      @close="printCardsOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { api, type Ballot } from '../../../../../api'
  import type {
    AddAddressDialogModel,
    HomeownerProperty,
    PropertyEditDialogModel,
  } from '../../types'
  import AddAddressDialog from './AddAddressDialog.vue'
  import HomeownerAddressTable from './HomeownerAddressTable.vue'
  import HomeownerImportDialog from './HomeownerImportDialog.vue'
  import PropertyEditDialog from './PropertyEditDialog.vue'
  import PrintHomeownerCardsDialog from './PrintHomeownerCardsDialog.vue'
  import { useHomeownerImport } from '../../useHomeownerImport'

  const props = defineProps<{ electionId: string }>()
  const emit = defineEmits<{ (event: 'homeowner-count', count: number): void }>()
  const properties = ref<HomeownerProperty[]>([])
  const entryCode = ref('')
  const electionName = ref('')
  const electionDescription = ref('')
  const meetingAt = ref<string | null>(null)
  const meetingLocation = ref<string | null>(null)
  const meetingLink = ref<string | null>(null)
  const ballots = ref<Ballot[]>([])
  const votingProxiesEnabled = ref(false)
  const quorumOnlyProxiesEnabled = ref(false)
  const electionClosed = ref(false)
  const printCardsOpen = ref(false)
  const loading = ref(false)
  const saving = ref(false)
  const error = ref('')
  const message = ref('')
  const messageIsError = ref(false)
  const addressOpen = ref(false)
  const address = ref('')
  const mailingAddress = ref('')
  const ownerName = ref('')
  const email = ref('')
  const phoneNumber = ref('')
  const propertyEditOpen = ref(false)
  const propertyEditSaving = ref(false)
  const editingProperty = ref<HomeownerProperty | null>(null)
  const editAddress = ref('')
  const editMailingAddress = ref('')
  const editOwnerName = ref('')
  const editEmails = ref('')
  const editPhoneNumbers = ref('')
  const editInGoodStanding = ref(true)
  const editPropertyError = ref('')
  const fileInput = ref<HTMLInputElement | null>(null)
  const propertyCount = computed(() => properties.value.length)
  const validAddress = computed(() => {
    const value = normalizeAddress(address.value)
    return (
      value.length > 0 &&
      value.length <= 255 &&
      !properties.value.some((property) => normalizeAddress(property.address) === value)
    )
  })
  const validAddContacts = computed(() => {
    const emailValue = email.value.trim()
    const phoneValue = phoneNumber.value.trim()
    const phoneDigits = phoneValue.replace(/\D/g, '')
    return (
      (!emailValue || (emailValue.length <= 320 && /^\S+@\S+\.\S+$/.test(emailValue))) &&
      (!phoneValue ||
        (phoneValue.length <= 64 && phoneDigits.length >= 7 && phoneDigits.length <= 15))
    )
  })
  const duplicateEditAddress = computed(() => {
    const key = normalizeAddress(editAddress.value)
    return Boolean(
      key &&
      editingProperty.value &&
      properties.value.some(
        (property) =>
          property.id !== editingProperty.value?.id && normalizeAddress(property.address) === key,
      ),
    )
  })
  const parsedEditEmails = computed(() =>
    editEmails.value
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
  )
  const parsedEditPhoneNumbers = computed(() =>
    editPhoneNumbers.value
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
  )
  const validEditContacts = computed(
    () =>
      parsedEditEmails.value.length <= 20 &&
      parsedEditEmails.value.every(
        (value) => value.length <= 320 && /^\S+@\S+\.\S+$/.test(value),
      ) &&
      parsedEditPhoneNumbers.value.length <= 20 &&
      parsedEditPhoneNumbers.value.every((value) => {
        const digits = value.replace(/\D/g, '')
        return value.length <= 64 && digits.length >= 7 && digits.length <= 15
      }),
  )
  const canSavePropertyEdit = computed(
    () =>
      Boolean(editingProperty.value) &&
      editAddress.value.trim().length > 0 &&
      editAddress.value.trim().length <= 255 &&
      editMailingAddress.value.trim().length <= 500 &&
      !duplicateEditAddress.value &&
      validEditContacts.value,
  )
  const addAddressDialogModel: AddAddressDialogModel = {
    addressOpen,
    address,
    mailingAddress,
    ownerName,
    email,
    phoneNumber,
    propertyError: messageIsError,
    propertyMessage: message,
    savingProperty: saving,
    validAddress,
    validContacts: validAddContacts,
    propertyCount,
  }
  const propertyEditDialogModel: PropertyEditDialogModel = {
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
  }
  const homeownerImport = useHomeownerImport(
    properties,
    () => props.electionId,
    async (summary) => {
      messageIsError.value = false
      message.value = `Added ${summary.imported}, updated ${summary.updated}, unchanged ${summary.unchanged}, skipped ${summary.skippedDuplicates} duplicate rows.`
      await loadProperties()
    },
  )

  watch(() => props.electionId, loadProperties, { immediate: true })

  async function loadProperties() {
    loading.value = true
    error.value = ''
    try {
      const result = await api<{
        properties: HomeownerProperty[]
        entryCode: string
        election: {
          name: string
          description: string | null
          status: string
          meeting_at: string | null
          meeting_location: string | null
          meeting_link: string | null
          proxies_enabled: number
          quorum_only_proxies_enabled: number
        }
        ballots: Ballot[]
      }>(`/elections/${props.electionId}/properties`)
      properties.value = result.properties
      emit('homeowner-count', result.properties.length)
      entryCode.value = result.entryCode || ''
      electionName.value = result.election.name || 'Homeowner election'
      electionDescription.value = result.election.description || ''
      meetingAt.value = result.election.meeting_at ?? null
      meetingLocation.value = result.election.meeting_location ?? null
      meetingLink.value = result.election.meeting_link ?? null
      ballots.value = result.ballots
      votingProxiesEnabled.value = result.election.proxies_enabled === 1
      quorumOnlyProxiesEnabled.value = result.election.quorum_only_proxies_enabled === 1
      electionClosed.value = result.election.status === 'closed'
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load property addresses.'
    } finally {
      loading.value = false
    }
  }

  function openAddAddress() {
    if (electionClosed.value) return
    address.value = ''
    mailingAddress.value = ''
    ownerName.value = ''
    email.value = ''
    phoneNumber.value = ''
    message.value = ''
    messageIsError.value = false
    addressOpen.value = true
  }
  function openFilePicker() {
    if (!electionClosed.value) fileInput.value?.click()
  }
  function selectFile(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    addressOpen.value = false
    void homeownerImport.selectFile(file)
  }
  function editProperty(property: HomeownerProperty) {
    if (electionClosed.value) return
    editingProperty.value = property
    editAddress.value = property.address
    editMailingAddress.value = property.mailing_address ?? ''
    editOwnerName.value = property.owner_name ?? ''
    editEmails.value = decodeContacts(property.emails)
    editPhoneNumbers.value = decodeContacts(property.phone_numbers)
    editInGoodStanding.value = Boolean(property.in_good_standing)
    editPropertyError.value = ''
    propertyEditOpen.value = true
  }
  async function addProperty() {
    if (electionClosed.value || !validAddress.value) return
    saving.value = true
    message.value = ''
    messageIsError.value = false
    try {
      await api(`/elections/${props.electionId}/properties`, {
        method: 'POST',
        body: JSON.stringify({
          address: address.value,
          mailingAddress: mailingAddress.value,
          ownerName: ownerName.value,
          emails: email.value.trim() ? [email.value.trim()] : [],
          phoneNumbers: phoneNumber.value.trim() ? [phoneNumber.value.trim()] : [],
        }),
      })
      addressOpen.value = false
      message.value = 'Property address added.'
      await loadProperties()
    } catch (cause) {
      messageIsError.value = true
      message.value = cause instanceof Error ? cause.message : 'Could not add this property.'
    } finally {
      saving.value = false
    }
  }
  async function savePropertyEdit() {
    const property = editingProperty.value
    if (electionClosed.value || !property || !canSavePropertyEdit.value) return
    propertyEditSaving.value = true
    editPropertyError.value = ''
    try {
      await api(`/properties/${property.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          address: editAddress.value.trim(),
          mailingAddress: editMailingAddress.value.trim(),
          ownerName: editOwnerName.value.trim(),
          emails: parsedEditEmails.value,
          phoneNumbers: parsedEditPhoneNumbers.value,
          inGoodStanding: editInGoodStanding.value,
        }),
      })
      propertyEditOpen.value = false
      messageIsError.value = false
      message.value = 'Homeowner record updated.'
      await loadProperties()
    } catch (cause) {
      editPropertyError.value =
        cause instanceof Error ? cause.message : 'Could not update this homeowner record.'
    } finally {
      propertyEditSaving.value = false
    }
  }
  function normalizeAddress(value: string) {
    return value.trim().replace(/\s+/g, ' ').toLowerCase()
  }
  function decodeContacts(value: string | null) {
    if (!value) return ''
    try {
      const contacts = JSON.parse(value) as unknown
      return Array.isArray(contacts)
        ? contacts.filter((contact): contact is string => typeof contact === 'string').join(', ')
        : value
    } catch {
      return value
    }
  }
</script>
