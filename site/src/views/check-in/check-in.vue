<template>
  <v-container class="page-wrap py-9 py-md-12 check-in-page">
    <v-btn
      to="/"
      prepend-icon="mdi-arrow-left"
      variant="text"
      color="primary"
      class="mb-5"
    >
      Election home
    </v-btn>
    <template v-if="checkInEnabled === true">
      <div class="eyebrow">HOMEOWNER CHECK-IN</div>
      <h1>Check in a homeowner</h1>
      <p class="muted mb-6">
        Search the property address, confirm the homeowner’s details, then record one check-in for
        that address.
      </p>

      <v-card
        variant="outlined"
        class="pa-5"
      >
        <template v-if="!codeVerified">
          <v-text-field
            v-model="helperName"
            label="Your name"
            autocomplete="name"
            maxlength="120"
          />
          <v-text-field
            v-model="code"
            label="Check-in helper code"
            placeholder="1234-5678"
            autocomplete="off"
            inputmode="text"
            maxlength="9"
            @update:model-value="formatHelperCode"
          />
          <v-btn
            color="primary"
            prepend-icon="mdi-account-arrow-right-outline"
            :disabled="!helperName.trim() || !/^C\d{3}-\d{4}$/.test(code)"
            :loading="checkingCode"
            @click="verifyCode"
          >
            Start check-in
          </v-btn>
        </template>
        <template v-else>
          <div class="check-in-overview mb-5">
            <div>
              <div class="eyebrow">ELECTION CHECK-IN</div>
              <strong class="check-in-count">
                {{ quorum ? `${quorum.representedCount} of ${quorum.eligibleCount}` : '—' }}
                quorum-eligible addresses represented
              </strong>
            </div>
            <v-chip
              v-if="helperName.trim()"
              color="success"
              variant="tonal"
              prepend-icon="mdi-account-check-outline"
            >

              Checking in as {{ helperName }}
            </v-chip>
            <v-chip
              v-if="proxySubmittedCount"
              color="info"
              variant="tonal"
            >
              {{ proxySubmittedCount }} homeowners represented by proxy

</v-chip>
            <v-chip
              v-if="quorum"
              :color="quorum.reached ? 'success' : 'warning'"
              variant="tonal"
            >
              {{
                quorum.reached
                  ? 'Quorum reached'
                  : `Need ${Math.max(0, quorum.requiredCount - quorum.representedCount)} more for quorum`
              }}
            </v-chip>
          </div>
          <v-progress-linear
            v-if="quorum"
            :model-value="
              quorum.eligibleCount ? (quorum.representedCount / quorum.eligibleCount) * 100 : 0
            "
            color="success"
            height="10"
            rounded
            class="mb-5"
          />
          <v-progress-linear
            v-else
            indeterminate
            color="success"
            height="10"
            rounded
            class="mb-5"
          />
          <v-text-field
            v-model="helperName"
            label="Your name (shown in the check-in list)"
            autocomplete="name"
            maxlength="120"
          />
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
            :disabled="!codeVerified"
            clearable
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
            v-if="searchError"
            type="error"
            variant="tonal"
            class="mt-3"
          >
            {{ searchError }}
          </v-alert>
          <v-progress-linear
            v-if="loadingStatus"
            indeterminate
            color="primary"
            class="my-4"
          />
          <div class="checked-in-list mt-5">
            <div class="d-flex align-center justify-space-between ga-3 mb-2">
              <div>
                <div class="eyebrow">CHECKED-IN HOMEOWNERS</div>
                <h2>Attendance</h2>
              </div>
              <v-btn
                icon="mdi-refresh"
                variant="text"
                aria-label="Refresh check-in list"
                :loading="loadingStatus"
                @click="loadCheckins"
              />
            </div>
            <div
              v-if="!entries.length && !loadingStatus"
              class="empty-check-ins"
            >
              No homeowners checked in yet.
            </div>
            <v-table
              v-else-if="entries.length"
              density="comfortable"
              class="check-in-table"
            >
              <thead>
                <tr>
                  <th>Homeowner</th>
                  <th>Property</th>
                  <th>Participation</th>
                  <th>Check-in / proxy</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="entry in entries"
                  :key="entry.propertyId"
                >
                  <td>{{ entry.ownerName || 'Name not on file' }}</td>
                  <td>{{ entry.address }}</td>
                  <td class="participation-chips">
                    <v-chip
                      v-if="entry.source === 'check-in' || entry.source === 'both'"
                      size="small"
                      color="success"
                      variant="tonal"
                    >
                      Checked in
                    </v-chip>
                    <v-chip
                      v-if="entry.source === 'proxy' || entry.source === 'both'"
                      size="small"
                      color="info"
                      variant="tonal"
                    >
                      Proxy submitted
                    </v-chip>
                  </td>
                  <td>
                    <div v-if="entry.helperName">By {{ entry.helperName }}</div>
                    <div v-if="entry.proxyScope">Proxy: {{ proxyDestination(entry) }}</div>
                  </td>
                  <td>
                    <div v-if="entry.helperName">
                      Check-in: {{ formatDateTime(entry.checkedInAt) }}
                    </div>
                    <div v-if="entry.proxySubmittedAt">
                      Proxy: {{ formatDateTime(entry.proxySubmittedAt) }}
                    </div>
                  </td>
                </tr>
              </tbody>
            </v-table>
          </div>
        </template>
        <v-alert
          v-if="error"
          type="error"
          variant="tonal"
          class="mt-4"
        >
          {{ error }}
        </v-alert>
        <v-alert
          v-if="success"
          type="success"
          variant="tonal"
          class="mt-4"
        >
          {{ success }}
        </v-alert>
      </v-card>

      <v-dialog
        v-model="confirmOpen"
        max-width="520"
        persistent
      >
        <v-card class="pa-5">
          <div class="eyebrow">CONFIRM HOMEOWNER</div>
          <h2 class="mt-1">{{ selectedProperty?.address }}</h2>
          <p class="muted mt-2">
            Check the homeowner’s details with them before counting this address.
          </p>
          <v-list
            density="compact"
            class="mb-4"
          >
            <v-list-item
              title="Name"
              :subtitle="selectedProperty?.owner_name || 'Not on file'"
            />
            <v-list-item
              title="Email"
              :subtitle="formatContacts(selectedProperty?.emails)"
            />
            <v-list-item
              title="Phone"
              :subtitle="formatContacts(selectedProperty?.phone_numbers)"
            />
          </v-list>
          <v-alert
            v-if="selectedProperty?.checkedIn"
            type="warning"
            variant="tonal"
            class="mb-4"
          >
            This address has already been checked in and cannot count twice.
          </v-alert>
          <v-alert
            v-if="confirmError"
            type="error"
            variant="tonal"
            class="mb-4"
          >
            {{ confirmError }}
          </v-alert>
          <div class="d-flex justify-end ga-2">
            <v-btn
              variant="text"
              :disabled="submitting"
              @click="confirmOpen = false"
            >
              Cancel
            </v-btn>
            <v-btn
              color="primary"
              :disabled="!selectedProperty || selectedProperty.checkedIn || !helperName.trim()"
              :loading="submitting"
              @click="confirmCheckIn"
            >
              Confirm check-in
            </v-btn>
          </div>
        </v-card>
      </v-dialog>
    </template>
    <v-progress-linear
      v-else-if="checkInEnabled === null"
      indeterminate
      color="primary"
      class="my-6"
    />
    <v-alert
      v-else
      type="info"
      class="my-6"
    >
      {{
        checkInSettingsError ||
        'Check-in is disabled for this election. Contact the election administrator if you need help.'
      }}
    </v-alert>
  </v-container>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { useRoute } from 'vue-router'
  import { api } from '../../api'
  import { formatCheckInCode } from '../home/entryCode.mjs'
  import {
    readCheckInCode,
    readCheckInHelperName,
    clearCheckInHelperName,
    storeCheckInCode,
    storeCheckInHelperName,
  } from './helperSession'

  type CheckInProperty = {
    id: string
    address: string
    owner_name: string | null
    emails: string | null
    phone_numbers: string | null
    checkedIn: boolean
  }
  type CheckInEntry = {
    propertyId: string
    address: string
    ownerName: string | null
    helperName: string | null
    checkedInAt: string
    proxySubmittedAt: string | null
    proxyAddress: string | null
    proxyScope: 'voting' | 'quorum_only' | null
    isPresident: number
    source: 'check-in' | 'proxy' | 'both'
  }
  const route = useRoute()
  const electionId = computed(() => String(route.params.id))
  const code = ref(readCheckInCode(electionId.value))
  const helperName = ref(readCheckInHelperName(electionId.value))
  const checkInEnabled = ref<boolean | null>(null)
  const checkInSettingsError = ref('')
  const codeVerified = ref(false)
  const checkingCode = ref(false)
  const query = ref('')
  const matches = ref<CheckInProperty[]>([])
  const selectedProperty = ref<CheckInProperty | null>(null)
  const searching = ref(false)
  const submitting = ref(false)
  const confirmOpen = ref(false)
  const error = ref('')
  const searchError = ref('')
  const confirmError = ref('')
  const success = ref('')
  const loadingStatus = ref(false)
  const proxySubmittedCount = ref(0)
  const quorum = ref<{
    homeownerCount: number
    eligibleCount: number
    representedCount: number
    requiredCount: number
    reached: boolean
  } | null>(null)
  const entries = ref<CheckInEntry[]>([])
  let searchTimer: ReturnType<typeof setTimeout> | undefined
  let electionRequestVersion = 0

  watch(
    electionId,
    (id) => {
      electionRequestVersion += 1
      code.value = readCheckInCode(id)
      helperName.value = readCheckInHelperName(id)
      checkInEnabled.value = null
      checkInSettingsError.value = ''
      codeVerified.value = false
      checkingCode.value = false
      query.value = ''
      matches.value = []
      selectedProperty.value = null
      searching.value = false
      submitting.value = false
      confirmOpen.value = false
      error.value = ''
      searchError.value = ''
      confirmError.value = ''
      success.value = ''
      loadingStatus.value = false
      proxySubmittedCount.value = 0
      quorum.value = null
      entries.value = []
      if (searchTimer) clearTimeout(searchTimer)
      void loadCheckInSettings(id, electionRequestVersion)
    },
    { immediate: true },
  )

  async function loadCheckInSettings(id: string, requestVersion: number) {
    checkInEnabled.value = null
    checkInSettingsError.value = ''
    try {
      const result = await api<{ election: { check_in_enabled: number } }>(
        `/public/elections/${id}/check-in/settings`,
      )
      if (id !== electionId.value || requestVersion !== electionRequestVersion) return
      checkInEnabled.value = result.election.check_in_enabled === 1
    } catch (cause) {
      if (id !== electionId.value || requestVersion !== electionRequestVersion) return
      checkInSettingsError.value =
        cause instanceof Error ? cause.message : 'Could not load check-in settings.'
      checkInEnabled.value = false
    }
  }

  async function verifyCode() {
    const id = electionId.value
    const submittedCode = code.value
    const requestVersion = electionRequestVersion
    checkingCode.value = true
    error.value = ''
    try {
      await api<{ valid: boolean }>(`/public/elections/${id}/check-in/verify`, {
        method: 'POST',
        body: JSON.stringify({ code: submittedCode }),
      })
      if (id !== electionId.value || requestVersion !== electionRequestVersion) return
      codeVerified.value = true
      storeCheckInCode(id, submittedCode)
      storeCheckInHelperName(id, helperName.value.trim())
      await loadCheckins(id, submittedCode, requestVersion)
    } catch (cause) {
      if (id !== electionId.value || requestVersion !== electionRequestVersion) return
      error.value = cause instanceof Error ? cause.message : 'Could not verify the helper code.'
    } finally {
      if (id === electionId.value && requestVersion === electionRequestVersion)
        checkingCode.value = false
    }
  }

  async function loadCheckins(
    id = electionId.value,
    submittedCode = code.value,
    requestVersion = electionRequestVersion,
  ) {
    loadingStatus.value = true
    searchError.value = ''
    try {
      const result = await api<{
        proxySubmittedCount: number
        entries: CheckInEntry[]
        quorum: NonNullable<typeof quorum.value>
      }>(`/public/elections/${id}/check-in/status`, {
        method: 'POST',
        body: JSON.stringify({ code: submittedCode }),
      })
      if (id !== electionId.value || requestVersion !== electionRequestVersion) return
      proxySubmittedCount.value = result.proxySubmittedCount
      quorum.value = result.quorum
      entries.value = result.entries
    } catch (cause) {
      if (id !== electionId.value || requestVersion !== electionRequestVersion) return
      searchError.value = cause instanceof Error ? cause.message : 'Could not load check-in status.'
      quorum.value = null
      entries.value = []
      codeVerified.value = false
    } finally {
      if (id === electionId.value && requestVersion === electionRequestVersion)
        loadingStatus.value = false
    }
  }

  function formatHelperCode(value: string | null) {
    code.value = formatCheckInCode(value)
  }

  watch(query, (value) => {
    if (searchTimer) clearTimeout(searchTimer)
    if (!codeVerified.value || !value || value.trim().length < 2) {
      matches.value = []
      return
    }
    searchTimer = setTimeout(() => void searchAddresses(value), 250)
  })

  function loadSuggestions() {
    if (codeVerified.value && !query.value) void searchAddresses('')
  }

  async function searchAddresses(value: string) {
    const id = electionId.value
    const submittedCode = code.value
    const requestVersion = electionRequestVersion
    searching.value = true
    searchError.value = ''
    try {
      const result = await api<{ properties: CheckInProperty[] }>(
        `/public/elections/${id}/check-in/search`,
        {
          method: 'POST',
          body: JSON.stringify({ code: submittedCode, query: value }),
        },
      )
      if (id !== electionId.value || requestVersion !== electionRequestVersion) return
      matches.value = result.properties
    } catch (cause) {
      if (id !== electionId.value || requestVersion !== electionRequestVersion) return
      searchError.value = cause instanceof Error ? cause.message : 'Could not search addresses.'
      if (searchError.value.toLowerCase().includes('code is invalid')) codeVerified.value = false
    } finally {
      if (id === electionId.value && requestVersion === electionRequestVersion)
        searching.value = false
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
    const id = electionId.value
    const submittedCode = code.value
    const submittedProperty = selectedProperty.value
    const submittedHelper = helperName.value.trim()
    const requestVersion = electionRequestVersion
    submitting.value = true
    confirmError.value = ''
    try {
      await api(`/public/elections/${id}/check-in`, {
        method: 'POST',
        body: JSON.stringify({
          code: submittedCode,
          propertyId: submittedProperty.id,
          helperName: submittedHelper,
        }),
      })
      if (id !== electionId.value || requestVersion !== electionRequestVersion) return
      helperName.value = ''
      clearCheckInHelperName(id)
      submittedProperty.checkedIn = true
      const match = matches.value.find((item) => item.id === submittedProperty.id)
      if (match) match.checkedIn = true
      confirmOpen.value = false
      success.value = `${submittedProperty.address} checked in successfully.`
      query.value = ''
      await loadCheckins(id, submittedCode, requestVersion)
    } catch (cause) {
      if (id !== electionId.value || requestVersion !== electionRequestVersion) return
      confirmError.value =
        cause instanceof Error ? cause.message : 'Could not check in this address.'
      if (confirmError.value.toLowerCase().includes('already been checked in')) {
        submittedProperty.checkedIn = true
        const match = matches.value.find((item) => item.id === submittedProperty.id)
        if (match) match.checkedIn = true
        await loadCheckins(id, submittedCode, requestVersion)
      }
    } finally {
      if (id === electionId.value && requestVersion === electionRequestVersion)
        submitting.value = false
    }
  }

  function formatContacts(value: string | null | undefined) {
    if (!value) return 'Not on file'
    try {
      const contacts = JSON.parse(value) as unknown
      return Array.isArray(contacts) && contacts.length ? contacts.join(', ') : 'Not on file'
    } catch {
      return value
    }
  }

  function formatDateTime(value: string) {
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString()
  }

  function proxyDestination(entry: CheckInEntry) {
    if (entry.proxyScope === 'quorum_only') return 'Quorum only'
    if (entry.isPresident) return 'HOA president'
    return entry.proxyAddress || 'No recipient'
  }
</script>

<style scoped>
  .check-in-page {
    max-width: 820px;
  }
  .check-in-page h1 {
    font-size: clamp(2rem, 5vw, 3rem);
  }
  .check-in-overview {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .check-in-count {
    display: block;
    margin-top: 4px;
    color: #304238;
    font-size: 1.2rem;
  }
  .checked-in-list h2 {
    margin-top: 2px;
    color: #304238;
    font-family: 'Playfair Display', serif;
    font-size: 23px;
  }
  .check-in-table {
    border: 1px solid #e2e8e1;
    border-radius: 10px;
  }
  .participation-chips {
    min-width: 150px;
  }
  .empty-check-ins {
    padding: 22px 16px;
    border: 1px dashed #cdd8cc;
    border-radius: 10px;
    color: #5f7065;
    text-align: center;
  }
  @media (max-width: 600px) {
    .check-in-table :deep(th),
    .check-in-table :deep(td) {
      padding-inline: 8px;
      white-space: normal;
    }
  }
</style>
