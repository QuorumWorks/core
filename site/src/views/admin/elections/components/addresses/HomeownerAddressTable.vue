<template>
  <div class="property-table">
    <div class="address-toolbar">
      <v-text-field
        v-model="filter"
        label="Filter addresses"
        placeholder="Search addresses or contacts"
        prepend-inner-icon="mdi-magnify"
        variant="outlined"
        density="compact"
        clearable
        hide-details
      />
      <div class="address-toolbar-actions">
        <v-btn
          v-if="properties.length"
          variant="outlined"
          color="primary"
          prepend-icon="mdi-printer-outline"
          @click="$emit('print')"
        >
          Print voter cards
        </v-btn>
        <v-btn
          v-if="!readOnly && !properties.length"
          color="primary"
          variant="outlined"
          prepend-icon="mdi-file-upload-outline"
          @click="$emit('import')"
        >
          Import list
        </v-btn>
      </div>
    </div>
    <div
      v-if="!properties.length"
      class="muted py-4"
    >
      No property addresses have been added.
    </div>
    <div
      v-else-if="!sortedFilteredProperties.length"
      class="muted py-4"
    >
      No addresses match these filters.
    </div>
    <v-table
      v-else
      class="homeowner-table"
      density="comfortable"
    >
      <thead>
        <tr>
          <th>
            <button
              class="table-header-sort"
              type="button"
              @click="setSort('address')"
            >

              Property address
              <v-icon
                :icon="sortIcon('address')"
                size="small"
              />
            </button>
          </th>
          <th v-if="hasMailingAddresses">
            <button
              class="table-header-sort"
              type="button"
              @click="setSort('mailing')"
            >

              Mailing address
              <v-icon
                :icon="sortIcon('mailing')"
                size="small"
              />
            </button>
          </th>
          <th>
            <button
              class="table-header-sort"
              type="button"
              @click="setSort('code')"
            >

              Homeowner entry code
              <v-icon
                :icon="sortIcon('code')"
                size="small"
              />
            </button>
          </th>
          <th>
            <button
              class="table-header-sort"
              type="button"
              @click="setSort('email')"
            >

              Email addresses
              <v-icon
                :icon="sortIcon('email')"
                size="small"
              />
            </button>
          </th>
          <th>
            <button
              class="table-header-sort"
              type="button"
              @click="setSort('phone')"
            >

              Phone numbers
              <v-icon
                :icon="sortIcon('phone')"
                size="small"
              />
            </button>
          </th>
          <th>
            <button
              class="table-header-sort"
              type="button"
              @click="setSort('status')"
            >

              Voting status
              <v-icon
                :icon="sortIcon('status')"
                size="small"
              />
            </button>
          </th>
          <th
            v-if="!readOnly"
            class="text-end"
          >
            Actions
          </th>
        </tr>
        <tr class="header-filters">
          <th>
            <v-text-field
              v-model="columnFilters.address"
              aria-label="Filter by property address"
              placeholder="Filter address"
              density="compact"
              variant="outlined"
              clearable
              hide-details
            />
          </th>
          <th v-if="hasMailingAddresses">
            <v-text-field
              v-model="columnFilters.mailing"
              aria-label="Filter by mailing address"
              placeholder="Filter mailing"
              density="compact"
              variant="outlined"
              clearable
              hide-details
            />
          </th>
          <th>
            <v-text-field
              v-model="columnFilters.code"
              aria-label="Filter by entry code"
              placeholder="Filter code"
              density="compact"
              variant="outlined"
              clearable
              hide-details
            />
          </th>
          <th>
            <v-text-field
              v-model="columnFilters.email"
              aria-label="Filter by email"
              placeholder="Filter email"
              density="compact"
              variant="outlined"
              clearable
              hide-details
            />
          </th>
          <th>
            <v-text-field
              v-model="columnFilters.phone"
              aria-label="Filter by phone number"
              placeholder="Filter phone"
              density="compact"
              variant="outlined"
              clearable
              hide-details
            />
          </th>
          <th>
            <v-select
              v-model="columnFilters.status"
              aria-label="Filter by voting status"
              :items="statusFilterOptions"
              item-title="label"
              item-value="value"
              placeholder="Any status"
              density="compact"
              variant="outlined"
              clearable
              hide-details
            />
          </th>
          <th v-if="!readOnly" />
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="property in sortedFilteredProperties"
          :key="property.id"
        >
          <td>
            <strong
              v-if="property.owner_name"
              class="d-block"
            >
              {{ property.owner_name }}
            </strong>
            <v-tooltip
              v-if="commonAddressSuffixSegments"
              :text="property.address"
              location="top"
            >
              <template #activator="{ props: tooltipProps }">
                <span
                  v-bind="tooltipProps"
                  class="abbreviated-address"
                >
                  {{ displayPropertyAddress(property) }}
                </span>
              </template>
            </v-tooltip>
            <template v-else>{{ property.address }}</template>
          </td>
          <td v-if="hasMailingAddresses">{{ property.mailing_address || 'Same as property' }}</td>
          <td>
            <div class="homeowner-entry-code">
              <code>{{ electionCode }}-{{ property.access_code || '----' }}</code>
              <v-btn
                icon="mdi-content-copy"
                size="x-small"
                variant="text"
                :aria-label="`Copy entry code for ${property.address}`"
                :disabled="!property.access_code"
                @click="copyEntryCode(property)"
              />
            </div>
          </td>
          <td>
            <v-tooltip
              v-if="property.emails"
              :text="contactListText(property.emails)"
              location="top"
            >
              <template #activator="{ props: tooltipProps }">
                <span
                  v-bind="tooltipProps"
                  class="email-cell-truncate"
                >
                  {{ contactListText(property.emails) }}
                </span>
              </template>
            </v-tooltip>
            <span v-else>—</span>
          </td>
          <td>{{ property.phone_numbers ? contactListText(property.phone_numbers) : '—' }}</td>
          <td>
            <v-chip
              size="small"
              :color="property.in_good_standing ? 'success' : 'error'"
              variant="tonal"
            >
              {{ property.in_good_standing ? 'Good standing' : 'Blocked' }}
            </v-chip>
          </td>
          <td
            v-if="!readOnly"
            class="text-end"
          >
            <v-btn
              size="small"
              variant="text"
              color="primary"
              prepend-icon="mdi-pencil-outline"
              :disabled="saving"
              @click="$emit('edit', property)"
            >
              Edit
            </v-btn>
          </td>
        </tr>
      </tbody>
    </v-table>
    <p
      v-if="sortedFilteredProperties.length && commonAddressSuffix"
      class="muted shared-address-suffix"
    >

      Shared address suffix omitted below: {{ commonAddressSuffix }}
    </p>
    <div
      v-if="properties.length"
      class="homeowner-counts"
      aria-label="Homeowner voting eligibility counts"
    >
      <div class="homeowner-count-card">
        <span>Homeowners</span>
        <strong>{{ homeownerCount }}</strong>
      </div>
      <div class="homeowner-count-card eligible-count">
        <span>Eligible to vote</span>
        <strong>{{ eligibleHomeownerCount }}</strong>
      </div>
      <div class="homeowner-count-card ineligible-count">
        <span>Ineligible to vote</span>
        <strong>{{ ineligibleHomeownerCount }}</strong>
      </div>
    </div>
    <v-btn
      v-if="!readOnly"
      icon="mdi-plus"
      color="primary"
      size="large"
      elevation="6"
      class="add-address-fab"
      aria-label="Add property address"
      @click="$emit('add-address')"
    />
  </div>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { formatPostalAddress } from '../../../../../utils/postalAddress'

  type HomeownerProperty = {
    id: string
    address: string
    mailing_address?: string | null
    owner_name?: string | null
    access_code?: string | null
    in_good_standing: number
    emails: string | null
    phone_numbers: string | null
  }

  const props = defineProps<{
    properties: HomeownerProperty[]
    saving: boolean
    electionCode: string
    readOnly?: boolean
  }>()
  defineEmits<{
    (event: 'import'): void
    (event: 'print'): void
    (event: 'add-address'): void
    (event: 'edit', property: HomeownerProperty): void
  }>()

  const filter = ref('')
  type SortKey = 'address' | 'mailing' | 'code' | 'email' | 'phone' | 'status'
  const sortKey = ref<SortKey>('address')
  const sortDescending = ref(false)
  const columnFilters = ref({
    address: '',
    mailing: '',
    code: '',
    email: '',
    phone: '',
    status: null as number | null,
  })
  const statusFilterOptions = [
    { label: 'Good standing', value: 1 },
    { label: 'Blocked', value: 0 },
  ]
  const hasMailingAddresses = computed(() =>
    props.properties.some((property) => Boolean(property.mailing_address?.trim())),
  )
  const homeownerCount = computed(() => props.properties.length)
  const eligibleHomeownerCount = computed(
    () => props.properties.filter((property) => property.in_good_standing === 1).length,
  )
  const ineligibleHomeownerCount = computed(
    () => homeownerCount.value - eligibleHomeownerCount.value,
  )
  const sortedFilteredProperties = computed(() => {
    const query = filter.value.trim().toLowerCase()
    const matching = props.properties.filter((property) => {
      const email = contactListText(property.emails ?? '')
      const phone = contactListText(property.phone_numbers ?? '')
      const allText = [
        property.address,
        property.owner_name ?? '',
        property.mailing_address ?? '',
        property.access_code ?? '',
        email,
        phone,
        property.in_good_standing ? 'good standing' : 'blocked',
      ]
        .join(' ')
        .toLowerCase()
      return (
        (!query || allText.includes(query)) &&
        matchesFilter(
          `${property.address} ${property.owner_name ?? ''}`,
          columnFilters.value.address,
        ) &&
        matchesFilter(property.mailing_address ?? '', columnFilters.value.mailing) &&
        matchesFilter(
          `${props.electionCode}-${property.access_code ?? ''}`,
          columnFilters.value.code,
        ) &&
        matchesFilter(email, columnFilters.value.email) &&
        matchesFilter(phone, columnFilters.value.phone) &&
        (columnFilters.value.status === null ||
          property.in_good_standing === columnFilters.value.status)
      )
    })
    return [...matching].sort((left, right) => {
      const comparison = sortValue(left, sortKey.value).localeCompare(
        sortValue(right, sortKey.value),
        undefined,
        { numeric: true, sensitivity: 'base' },
      )
      return (sortDescending.value ? -comparison : comparison) || left.id.localeCompare(right.id)
    })
  })
  const addressParts = computed(() =>
    props.properties.map((property) => addressListParts(property.address)),
  )
  const commonAddressSuffixSegments = computed(() => {
    if (addressParts.value.length < 2) return 0
    let shared = 0
    while (addressParts.value.every((parts) => parts.length > shared + 1)) {
      const suffix = normalizeAddress(
        addressParts.value[0]![addressParts.value[0]!.length - shared - 1]!,
      )
      if (
        !suffix ||
        addressParts.value.some(
          (parts) => normalizeAddress(parts[parts.length - shared - 1]!) !== suffix,
        )
      )
        break
      shared++
    }
    return shared
  })
  const commonAddressSuffix = computed(() => {
    const parts = addressParts.value[0]
    return parts && commonAddressSuffixSegments.value
      ? parts.slice(-commonAddressSuffixSegments.value).join(', ')
      : ''
  })

  function normalizeAddress(value: string): string {
    return value.trim().replace(/\s+/g, ' ').toLowerCase()
  }
  function matchesFilter(value: string, filterValue: string): boolean {
    return value.toLowerCase().includes(filterValue.trim().toLowerCase())
  }
  function sortValue(property: HomeownerProperty, key: SortKey): string {
    switch (key) {
      case 'address':
        return `${property.address} ${property.owner_name ?? ''}`
      case 'mailing':
        return property.mailing_address ?? ''
      case 'code':
        return `${props.electionCode}-${property.access_code ?? ''}`
      case 'email':
        return contactListText(property.emails ?? '')
      case 'phone':
        return contactListText(property.phone_numbers ?? '')
      case 'status':
        return property.in_good_standing ? 'good standing' : 'blocked'
    }
  }
  function setSort(key: SortKey) {
    if (sortKey.value === key) sortDescending.value = !sortDescending.value
    else {
      sortKey.value = key
      sortDescending.value = false
    }
  }
  function sortIcon(key: SortKey): string {
    return sortKey.value !== key
      ? 'mdi-unfold-more-horizontal'
      : sortDescending.value
        ? 'mdi-arrow-down'
        : 'mdi-arrow-up'
  }
  function displayPropertyAddress(property: HomeownerProperty): string {
    const parts = addressListParts(property.address)
    const visibleParts = parts.slice(
      0,
      Math.max(1, parts.length - commonAddressSuffixSegments.value),
    )
    return visibleParts.join(formatPostalAddress(property.address).includes('\n') ? '\n' : ', ')
  }
  function addressListParts(address: string): string[] {
    const postalLines = formatPostalAddress(address)
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    if (postalLines.length > 1) return postalLines
    return address
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
  }
  async function copyEntryCode(property: HomeownerProperty) {
    if (property.access_code)
      await navigator.clipboard.writeText(`${props.electionCode}-${property.access_code}`)
  }
  function contactListText(value: string): string {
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

<style scoped>
  .address-toolbar {
    display: grid;
    grid-template-columns: minmax(220px, 1fr) auto;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;
  }
  .address-toolbar-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .add-address-fab {
    position: fixed;
    right: 28px;
    bottom: 28px;
    z-index: 10;
    width: 58px;
    height: 58px;
    border-radius: 50%;
  }
  .shared-address-suffix {
    margin: 12px 4px 0;
    font-size: 13px;
  }
  .homeowner-table {
    border: 1px solid #e2e8e1;
    border-radius: 10px;
  }
  .abbreviated-address {
    cursor: help;
    text-decoration: underline dotted;
    text-underline-offset: 3px;
    white-space: pre-line;
  }
  .homeowner-table :deep(th) {
    white-space: nowrap;
  }
  .table-header-sort {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: inherit;
    font: inherit;
    font-weight: 600;
    text-align: left;
  }
  .table-header-sort:hover {
    color: rgb(var(--v-theme-primary));
  }
  .header-filters :deep(.v-field) {
    min-width: 110px;
  }
  .homeowner-table :deep(td) {
    max-width: 280px;
    overflow-wrap: anywhere;
    white-space: normal;
  }
  .email-cell-truncate {
    display: block;
    max-width: 230px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: help;
  }
  .homeowner-entry-code {
    display: flex;
    align-items: center;
    gap: 2px;
    white-space: nowrap;
  }
  .homeowner-entry-code code {
    color: #3d5748;
    font-size: 12px;
  }
  .homeowner-counts {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    margin-top: 18px;
    padding-bottom: 12px;
  }
  .homeowner-count-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 64px;
    padding: 12px 16px;
    border: 1px solid #dce6dc;
    border-radius: 12px;
    background: #fff;
    color: #506157;
  }
  .homeowner-count-card strong {
    color: #263932;
    font-size: 1.35rem;
    font-variant-numeric: tabular-nums;
  }
  .eligible-count {
    border-color: #c6dfcc;
    background: #f5faf6;
  }
  .ineligible-count {
    border-color: #ead3cf;
    background: #fcf7f6;
  }
  @media (max-width: 700px) {
    .address-toolbar {
      grid-template-columns: 1fr;
      align-items: stretch;
    }
    .address-toolbar-actions {
      justify-self: start;
    }
    .add-address-fab {
      right: 18px;
      bottom: 18px;
    }
    .homeowner-counts {
      grid-template-columns: 1fr;
      gap: 8px;
    }
  }
</style>
