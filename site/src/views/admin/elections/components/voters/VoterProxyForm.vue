<template>
  <div class="voter-proxy-panel">
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      class="mb-4"
    >
      {{ error }}
    </v-alert>
    <v-progress-linear
      v-if="loading"
      indeterminate
      color="primary"
      class="mb-4"
    />
    <template v-else-if="election">
      <div
        v-if="properties.length"
        class="voter-proxy-form"
      >
        <div class="eyebrow mb-3">YOUR OPTIONS</div>
        <v-progress-linear
          v-if="assignmentLoading"
          indeterminate
          color="primary"
        />
        <v-card
          v-if="currentAssignment"
          variant="outlined"
          class="current-proxy-card pa-4"
        >
          <div class="current-proxy-copy">
            <span class="eyebrow">YOUR CURRENT ARRANGEMENT</span>
            <strong v-if="currentAssignment.proxy_scope === 'quorum_only'">
              Counted toward quorum only
            </strong>
            <strong v-else>{{ proxyDescription }} may submit votes for your property</strong>
            <span
              v-if="currentAssignment.proxy_scope === 'quorum_only'"
              class="muted"
            >
              No voting rights were assigned.
            </span>
          </div>
        </v-card>
        <div
          v-else-if="selectedProperty && !assignmentLoading"
          class="no-proxy-assignment"
        >
          No proxy is currently assigned to this address.
        </div>
        <v-card
          v-if="assignmentWindowOpen && selectedProperty && !currentAssignment"
          variant="outlined"
          class="proxy-choice-card pa-4"
        >
          <div class="eyebrow">VOTING OPTIONS</div>
          <h3 class="mt-1">How will your property take part?</h3>
          <p
            v-if="election.proxies_enabled === 1"
            class="muted mt-2"
          >
            A proxy is someone you authorize to submit your property's votes for you. Choose a
            trusted homeowner or the HOA president. You can also count toward quorum—the minimum
            participation needed—without giving anyone voting rights.
          </p>
          <p
            v-else
            class="muted mt-2"
          >
            You can count your property toward quorum, the minimum participation needed for the
            election, without giving anyone voting rights.
          </p>
          <v-radio-group
            v-model="proxyIntent"
            :disabled="submitting"
            class="mt-3"
          >
            <v-radio
              value="none"
              label="I plan to vote myself"
            />
            <v-radio
              v-if="election.proxies_enabled === 1"
              value="voting"
              label="I can’t make it — I’d like someone to vote for me"
            />
            <v-radio
              v-if="election.quorum_only_proxies_enabled === 1"
              value="quorum_only"
              label="I can’t make it — count my property toward quorum only"
            />
          </v-radio-group>
          <p
            v-if="!verified"
            class="proxy-note"
          >
            Verify the contact information on file above before assigning a proxy.
          </p>
          <template v-if="proxyIntent === 'voting'">
            <v-radio-group
              v-model="usePresident"
              inline
              hide-details
              class="mb-2"
            >
              <v-radio
                :value="false"
                label="Choose a homeowner"
              />
              <v-radio
                v-if="
                  election.president_property_id &&
                  election.president_property_id !== selectedProperty.id
                "
                :value="true"
                label="HOA president"
              />
            </v-radio-group>
            <v-select
              v-if="!usePresident"
              v-model="proxyPropertyId"
              :items="proxyOptions"
              item-title="address"
              item-value="id"
              label="Who would you like to vote for you?"
              density="comfortable"
              hide-details
              class="mb-3"
              :disabled="submitting"
            />
          </template>
          <v-checkbox
            v-if="proxyIntent !== 'none'"
            v-model="electronicSignatureAccepted"
            :disabled="submitting"
            color="primary"
            density="compact"
            hide-details
            label="I intend this electronic submission to serve as my signature for this proxy choice."
          />
          <div
            v-if="proxyIntent !== 'none'"
            class="d-flex justify-end mt-3"
          >
            <v-btn
              color="primary"
              :loading="submitting"
              :disabled="!canSubmitAssignment"
              @click="submitAssignment"
            >
              {{ submitLabel }}
            </v-btn>
          </div>
        </v-card>
        <p
          v-if="success"
          class="proxy-success"
          role="status"
        >
          <v-icon
            size="18"
            color="success"
          >
            mdi-check-circle
          </v-icon>{{ success }}
        </p>
        <p
          v-else-if="election.status === 'draft'"
          class="proxy-note"
        >
          Proxy choices will be available after the election opens and before the first ballot
          opens.
        </p>
        <p
          v-else-if="election.status === 'active' && !assignmentWindowOpen"
          class="proxy-note proxy-note-compact"
        >
          Proxy choices are locked because a ballot has opened.
        </p>
        <p
          v-else-if="election.status === 'closed'"
          class="proxy-note"
        >
          This election is closed, so proxy choices can no longer be submitted.
        </p>
      </div>
      <div
        v-else-if="!properties.length"
        class="muted"
      >
        No property addresses are available for this election.
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { api, type Election } from '../../../../../api'
  import type { HomeownerProperty } from '../../types'
  import { getVoterVerification } from '../../../../../utils/voterVerification'

  type CurrentProxy = {
    id: string
    proxy_property_id: string | null
    is_president: number
    proxy_scope: 'voting' | 'quorum_only'
    proxy_address: string | null
  }

  const props = defineProps<{
    electionId: string
    propertyCode?: string
    propertyId?: string
    verified: boolean
  }>()
  const election = ref<Election | null>(null)
  const properties = ref<HomeownerProperty[]>([])
  const loading = ref(false)
  const assignmentLoading = ref(false)
  const error = ref('')
  const currentAssignment = ref<CurrentProxy | null>(null)
  const ballots = ref<Array<{ opened_at: string | null }>>([])
  const proxyIntent = ref<'none' | 'voting' | 'quorum_only'>('none')
  const usePresident = ref(false)
  const proxyPropertyId = ref('')
  const electronicSignatureAccepted = ref(false)
  const submitting = ref(false)
  const success = ref('')
  const selectedProperty = computed(() =>
    properties.value.find((property) => property.id === props.propertyId),
  )
  const assignmentWindowOpen = computed(
    () => election.value?.status === 'active' && ballots.value.every((ballot) => !ballot.opened_at),
  )
  const proxyOptions = computed(() =>
    properties.value.filter(
      (property) =>
        property.id !== props.propertyId && property.id !== election.value?.president_property_id,
    ),
  )
  const submitLabel = computed(() =>
    proxyIntent.value === 'quorum_only' ? 'Count me toward quorum' : 'Assign proxy',
  )
  const canSubmitAssignment = computed(() =>
    Boolean(
      assignmentWindowOpen.value &&
      selectedProperty.value &&
      props.verified &&
      proxyIntent.value !== 'none' &&
      electronicSignatureAccepted.value &&
      !currentAssignment.value &&
      !submitting.value &&
      (proxyIntent.value === 'quorum_only' ||
        (usePresident.value ? election.value?.president_property_id : proxyPropertyId.value)),
    ),
  )
  const proxyDescription = computed(() => {
    if (currentAssignment.value?.proxy_scope === 'quorum_only') {
      return 'Quorum only (no voting rights)'
    }
    if (currentAssignment.value?.is_president) return 'HOA president'
    return currentAssignment.value?.proxy_address ?? 'the selected address'
  })
  watch(() => props.electionId, load, { immediate: true })
  watch(
    () => props.propertyId,
    (propertyId) => {
      proxyIntent.value = 'none'
      proxyPropertyId.value = ''
      usePresident.value = false
      electronicSignatureAccepted.value = false
      success.value = ''
      error.value = ''
      void loadCurrentProxy(propertyId ?? '')
    },
    { immediate: true },
  )

  async function load() {
    loading.value = true
    error.value = ''
    try {
      const result = await api<{
        election: Election
        properties?: HomeownerProperty[]
        ballots?: Array<{ opened_at: string | null }>
      }>(`/public/elections/${props.electionId}`)
      election.value = result.election
      properties.value = result.properties ?? []
      if (props.propertyCode) {
        const property = await api<{ property: HomeownerProperty }>(
          `/public/elections/${props.electionId}/property-code/${encodeURIComponent(props.propertyCode)}`,
        )
        if (!properties.value.some((item) => item.id === property.property.id))
          properties.value.push(property.property)
      }
      ballots.value = result.ballots ?? []
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load proxy options.'
    } finally {
      loading.value = false
    }
  }

  async function submitAssignment() {
    if (!canSubmitAssignment.value || !selectedProperty.value || proxyIntent.value === 'none')
      return
    submitting.value = true
    error.value = ''
    success.value = ''
    try {
      await api(`/public/elections/${props.electionId}/proxies/${selectedProperty.value.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          proxyScope: proxyIntent.value,
          president: proxyIntent.value === 'voting' && usePresident.value,
          proxyPropertyId:
            proxyIntent.value === 'voting' && !usePresident.value ? proxyPropertyId.value : null,
          electronicSignatureAccepted: electronicSignatureAccepted.value,
          homeownerCode: props.propertyCode,
          verificationToken: getVoterVerification(props.electionId, selectedProperty.value.id)
            ?.token,
        }),
      })
      await loadCurrentProxy(selectedProperty.value.id)
      success.value =
        proxyIntent.value === 'quorum_only'
          ? 'Your property will count toward quorum. No one can vote for you.'
          : 'Your proxy is assigned. The selected person can vote for your property.'
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not submit this proxy.'
    } finally {
      submitting.value = false
    }
  }

  async function loadCurrentProxy(propertyId: string) {
    currentAssignment.value = null
    if (!propertyId) return
    assignmentLoading.value = true
    try {
      const result = await api<{ assignment: CurrentProxy | null }>(
        `/public/elections/${props.electionId}/proxies/${propertyId}`,
      )
      if (props.propertyId !== propertyId) return
      currentAssignment.value = result.assignment
    } catch (cause) {
      if (props.propertyId === propertyId)
        error.value = cause instanceof Error ? cause.message : 'Could not load your proxy choice.'
    } finally {
      assignmentLoading.value = false
    }
  }
</script>

<style scoped>
  .voter-proxy-form {
    display: grid;
    gap: 8px;
    max-width: 760px;
  }
  .code-selected-property {
    display: grid;
    gap: 3px;
    padding: 12px 14px;
    border: 1px solid #dfe9e0;
    border-radius: 10px;
    background: #f7faf6;
  }
  .code-selected-property .eyebrow {
    margin: 0;
    font-size: 9px;
  }
  .code-selected-property strong {
    color: #304238;
  }
  .code-selected-property small {
    color: #748078;
  }
  .current-proxy-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    border-color: #e1e8e1 !important;
    border-radius: 12px !important;
  }
  .current-proxy-copy {
    display: grid;
    gap: 4px;
    min-width: 0;
  }
  .current-proxy-copy .eyebrow {
    margin: 0;
    font-size: 9px;
  }
  .current-proxy-copy strong {
    color: #304238;
    overflow-wrap: anywhere;
  }
  .no-proxy-assignment {
    color: #30453b;
    font-size: 16px;
    font-weight: 500;
    line-height: 1.5;
  }
  .proxy-note-compact {
    margin: 0;
    font-size: 11px;
    line-height: 1.4;
  }
</style>
