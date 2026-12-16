<template>
  <aside class="ballot-voter-panel">
    <v-card
      variant="outlined"
      class="voter-address-card"
    >
      <div class="property-address-heading">
        <strong v-if="propertyAddress || ownIdentity">{{
          propertyAddress || ownIdentity?.address
        }}</strong>
        <v-chip
          v-if="propertyAddress"
          color="primary"
          variant="tonal"
          size="small"
        >
          Your property
        </v-chip>
      </div>
      <v-alert
        v-if="ownIdentity && !ownIdentity.canVote"
        type="info"
        variant="tonal"
        density="compact"
      >
        This property cannot cast its own vote. You may still vote for other eligible properties
        assigned to you.
      </v-alert>
      <v-alert
        v-if="!propertyAddress && propertyCode && !isAdmin"
        type="error"
        variant="tonal"
        density="compact"
        class="mt-3"
      >
        The homeowner code could not be validated.
      </v-alert>
      <v-select
        v-else-if="!propertyId"
        :model-value="propertyId"
        :items="properties"
        item-title="address"
        item-value="id"
        label="Select your property address"
        density="comfortable"
        hide-details
        class="mt-3"
        :disabled="!canVote"
        @update:model-value="emit('update:propertyId', String($event ?? ''))"
      />
      <small v-if="propertyAddress">Locked for this election</small>
    </v-card>

    <v-card
      v-if="!propertyId || loading || error || proxyIdentities.length"
      variant="outlined"
      class="voter-identities-card"
    >
      <div class="identity-heading">
        <div class="eyebrow">WHO YOU'RE ACTING AS</div>
        <v-chip
          size="small"
          color="primary"
          variant="tonal"
        >
          {{ remainingProxyCount }} remaining {{ remainingProxyCount === 1 ? 'vote' : 'votes' }}
        </v-chip>
      </div>
      <p class="identity-help">
        Check each address you are acting as. Your choices will be submitted for every checked
        address.
      </p>
      <v-progress-linear
        v-if="loading"
        indeterminate
        color="primary"
        class="mb-2"
      />
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        density="compact"
        class="mb-2"
      >
        {{ error }}
      </v-alert>
      <v-alert
        v-if="allProxiesDone && proxyIdentities.length"
        type="success"
        variant="tonal"
        density="compact"
      >

        All delegated votes are recorded.
        {{ remainingProxyCount }} remaining delegated
        {{ remainingProxyCount === 1 ? 'vote' : 'votes' }}.
        <span v-if="proxyCountedAddresses.length">
          Proxy votes counted for: {{ proxyCountedAddresses.join(', ') }}.
        </span>
        <span v-if="ownerVotedAddresses.length">
          Owner votes recorded for: {{ ownerVotedAddresses.join(', ') }}.
        </span>
      </v-alert>
      <div
        v-if="propertyId && proxyIdentities.length"
        class="identity-list"
      >
        <v-checkbox
          v-for="identity in identities"
          :key="identity.id"
          :model-value="selectedIds.includes(identity.id)"
          density="compact"
          hide-details
          :disabled="!canSelect(identity)"
          @update:model-value="toggleIdentity(identity.id, Boolean($event))"
        >
          <template #label>
            <span class="identity-label mb-3">
              <span class="identity-address">{{ identity.address }}</span>
              <span class="identity-chips">
                <v-chip
                  v-if="identity.id === propertyId"
                  color="primary"
                  variant="tonal"
                  size="x-small"
                >
                  Your property
                </v-chip>
                <v-chip
                  v-if="identity.hasVoted"
                  size="x-small"
                  color="success"
                  variant="tonal"
                >
                  Vote recorded
                </v-chip>
              </span>
            </span>
          </template>
        </v-checkbox>
      </div>
      <div
        v-else-if="propertyId && loading"
        class="identity-empty"
      >
        Checking delegated votes…
      </div>
      <div
        v-else-if="!propertyId"
        class="identity-empty"
      >
        Select your property to see proxy votes assigned to it.
      </div>
    </v-card>
  </aside>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { api } from '../../../api'

  type PropertyOption = { id: string; address: string }
  type VoterIdentity = PropertyOption & {
    isOwn: boolean
    canVote: boolean
    hasVoted: boolean
    submittedByProxy: boolean
  }

  const props = defineProps<{
    ballotId: string
    refreshKey: number
    propertyId: string
    propertyAddress?: string
    propertyCode?: string
    isAdmin: boolean
    canVote: boolean
    canSubmit: boolean
    properties: PropertyOption[]
    modelValue: string[]
  }>()
  const emit = defineEmits<{
    'update:propertyId': [propertyId: string]
    'update:modelValue': [propertyIds: string[]]
    'proxy-loading': [loading: boolean]
    'proxy-count': [count: number]
    'own-vote-status': [recorded: boolean]
  }>()
  const proxyProperties = ref<VoterIdentity[]>([])
  const loading = ref(false)
  const error = ref('')
  const selectedIds = ref<string[]>([])
  const identities = computed(() => proxyProperties.value)
  const ownIdentity = computed(() => identities.value.find((identity) => identity.isOwn))
  const proxyIdentities = computed(() => identities.value.filter((identity) => !identity.isOwn))
  const allProxiesDone = computed(() =>
    proxyIdentities.value.every((identity) => identity.hasVoted),
  )
  const remainingProxyCount = computed(
    () => proxyIdentities.value.filter((identity) => !identity.hasVoted).length,
  )
  const proxyCountedAddresses = computed(() =>
    proxyIdentities.value
      .filter((identity) => identity.hasVoted && identity.submittedByProxy)
      .map((identity) => identity.address),
  )
  const ownerVotedAddresses = computed(() =>
    proxyIdentities.value
      .filter((identity) => identity.hasVoted && !identity.submittedByProxy)
      .map((identity) => identity.address),
  )

  watch(
    () => props.modelValue,
    (value) => {
      if (
        value.length !== selectedIds.value.length ||
        value.some((id, index) => id !== selectedIds.value[index])
      ) {
        selectedIds.value = [...value]
      }
    },
    { immediate: true, deep: true },
  )

  watch(
    () => [props.ballotId, props.propertyId, props.canVote, props.canSubmit, props.refreshKey],
    loadVoterStatus,
    { immediate: true },
  )

  async function loadVoterStatus() {
    error.value = ''
    proxyProperties.value = []
    emit('proxy-count', 0)
    emit('own-vote-status', false)
    const previousSelection = [...selectedIds.value]
    if (!props.propertyId || !props.canVote) {
      selectedIds.value = []
      emit('update:modelValue', [])
      emit('proxy-loading', false)
      return
    }

    loading.value = true
    emit('proxy-loading', true)
    const requestPropertyId = props.propertyId
    try {
      const result = await api<{ identities: VoterIdentity[] }>(
        `/public/ballots/${props.ballotId}/voter-status/${requestPropertyId}`,
      )
      if (props.propertyId !== requestPropertyId) return
      proxyProperties.value = result.identities
      emit('proxy-count', proxyIdentities.value.length)
      emit(
        'own-vote-status',
        Boolean(result.identities.find((identity) => identity.id === requestPropertyId)?.hasVoted),
      )
      const castable = new Set(result.identities.filter(canSelect).map((identity) => identity.id))
      selectedIds.value = previousSelection.filter((id) => castable.has(id))
      if (!selectedIds.value.length && castable.has(requestPropertyId))
        selectedIds.value = [requestPropertyId]
      emit('update:modelValue', [...selectedIds.value])
    } catch (cause) {
      if (props.propertyId === requestPropertyId) {
        error.value = cause instanceof Error ? cause.message : 'Could not load proxy votes.'
      }
    } finally {
      loading.value = false
      emit('proxy-loading', false)
    }
  }

  function canSelect(identity: VoterIdentity) {
    return (
      props.canVote &&
      props.canSubmit &&
      identity.canVote &&
      (!identity.hasVoted || (identity.isOwn && identity.submittedByProxy))
    )
  }

  function toggleIdentity(propertyId: string, checked: boolean) {
    const next = checked
      ? [...new Set([...selectedIds.value, propertyId])]
      : selectedIds.value.filter((id) => id !== propertyId)
    selectedIds.value = next
    emit('update:modelValue', next)
  }
</script>

<style scoped>
  .ballot-voter-panel {
    display: grid;
    align-content: start;
    gap: 14px;
  }
  .voter-address-card,
  .voter-identities-card {
    display: grid;
    gap: 10px;
    padding: 16px;
    border-color: #e1e8e1;
    border-radius: 12px;
  }
  .identity-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .property-address-heading {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }
  .voter-address-card strong {
    color: #304238;
    font-size: 15px;
  }
  .voter-address-card small {
    color: #718078;
    font-size: 11px;
  }
  .identity-help,
  .identity-empty {
    margin: 0;
    color: #718078;
    font-size: 12px;
    line-height: 1.5;
  }
  .identity-list {
    display: grid;
    gap: 2px;
  }
  .identity-label {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 10px;
  }
  .identity-address {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .identity-chips {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
  }
</style>
