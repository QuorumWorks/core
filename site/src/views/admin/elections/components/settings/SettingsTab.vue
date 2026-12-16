<template>
  <section class="settings-tab">
    <v-alert
      v-if="message"
      :type="messageIsError ? 'error' : 'success'"
      variant="tonal"
      class="mb-5"
    >
      {{ message }}
    </v-alert>
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      class="mb-5"
    >
      {{ error }}
    </v-alert>
    <v-progress-linear
      v-if="loading"
      indeterminate
      color="primary"
      class="mb-5"
    />
    <template v-if="election">
      <div class="settings-heading">
        <div>
          <div class="eyebrow">ELECTION SETTINGS</div>
          <h2>Manage voter access and election status</h2>
          <p class="muted">
            Share access, set quorum, and control when homeowners can participate.
          </p>
        </div>
        <v-chip
          :color="
            election.status === 'active'
              ? 'primary'
              : election.status === 'closed'
                ? 'default'
                : 'warning'
          "
          variant="tonal"
          size="large"
        >
          {{
            election.status === 'active'
              ? 'Open'
              : election.status === 'closed'
                ? 'Closed'
                : 'Draft'
          }}
        </v-chip>
      </div>

      <div class="settings-grid">
        <v-card
          variant="outlined"
          class="settings-card access-card pa-5"
        >
          <div class="card-heading">
            <div class="section-icon">
              <v-icon>mdi-ticket-confirmation-outline</v-icon>
            </div>
            <div>
              <div class="eyebrow">VOTER ACCESS</div>
              <h3>Election entry code</h3>
            </div>
          </div>
          <p class="muted">Homeowners use this code to find the election and its ballots.</p>
          <div class="entry-code-panel">
            <code>{{ election.entry_code }}</code>
            <div class="d-flex flex-wrap ga-2">
              <v-btn
                size="small"
                variant="outlined"
                prepend-icon="mdi-content-copy"
                @click="copyCode"
              >
                Copy code
              </v-btn>
              <v-btn
                size="small"
                variant="outlined"
                prepend-icon="mdi-link-variant"
                @click="copyLink"
              >
                Copy voter link
              </v-btn>
            </div>
          </div>
        </v-card>

        <QuorumSettings
          :election-id="electionId"
          :locked="election.status === 'closed'"
          :proxies-enabled="election.proxies_enabled === 1"
          :quorum-only-enabled="election.quorum_only_proxies_enabled === 1"
          :ineligible-count-toward-quorum-enabled="
            election.ineligible_count_toward_quorum_enabled === 1
          "
        />
      </div>
      <MeetingDetailsSettings
        :election-id="electionId"
        :locked="election.status === 'closed'"
        @event-details-configured="emit('event-details-configured', $event)"
      />

      <v-card
        variant="outlined"
        class="settings-card check-in-setting-card mt-5 pa-5"
      >
        <div class="d-flex flex-wrap align-center justify-space-between ga-4">
          <div>
            <div class="card-heading">
              <div class="section-icon">
                <v-icon>mdi-account-check-outline</v-icon>
              </div>
              <div>
                <div class="eyebrow">HOMEOWNER ATTENDANCE</div>
                <h3>Check-in</h3>
              </div>
            </div>
            <p class="muted mb-0 mt-3">
              Allow admins and invited helpers to record homeowner attendance. Existing check-ins
              remain on file and continue to count toward quorum if you turn this off.
            </p>
          </div>
          <v-switch
            :model-value="election.check_in_enabled === 1"
            :label="election.check_in_enabled === 1 ? 'Enabled' : 'Disabled'"
            color="primary"
            hide-details
            :disabled="saving || election.status === 'closed'"
            @update:model-value="updateCheckInEnabled"
          />
        </div>
      </v-card>

      <v-card
        variant="outlined"
        class="settings-card check-in-setting-card mt-5 pa-5"
      >
        <div class="card-heading mb-4">
          <div class="section-icon">
            <v-icon>mdi-account-switch-outline</v-icon>
          </div>
          <div>
            <div class="eyebrow">PROXY SETTINGS</div>
            <h3>Proxy permissions</h3>
          </div>
        </div>
        <div class="d-flex flex-wrap align-center justify-space-between ga-4">
          <div>
            <h4>Voting proxies</h4>
            <p class="muted mb-0 mt-1">
              Allow homeowners to assign voting proxies to another property or the HOA president.
              Turning this off suspends voting proxy assignments; they are restored if re-enabled.
            </p>
          </div>
          <v-switch
            :model-value="election.proxies_enabled === 1"
            :label="election.proxies_enabled === 1 ? 'Enabled' : 'Disabled'"
            color="primary"
            hide-details
            :disabled="saving || election.status === 'closed'"
            @update:model-value="updateProxiesEnabled"
          />
        </div>
        <v-divider class="my-4" />
        <div class="d-flex flex-wrap align-center justify-space-between ga-4">
          <div>
            <h4>Quorum-only proxies</h4>
            <p class="muted mb-0 mt-1">
              Allow an address to count toward quorum without granting voting rights. Turning this
              off suspends existing quorum-only assignments; they are restored if re-enabled.
            </p>
          </div>
          <v-switch
            :model-value="election.quorum_only_proxies_enabled === 1"
            :label="election.quorum_only_proxies_enabled === 1 ? 'Enabled' : 'Disabled'"
            color="primary"
            hide-details
            :disabled="saving || election.status === 'closed'"
            @update:model-value="updateQuorumOnlyProxiesEnabled"
          />
        </div>
        <v-divider class="my-4" />
        <div class="d-flex flex-wrap align-center justify-space-between ga-4">
          <div>
            <h4>Count ineligible properties toward quorum</h4>
            <p class="muted mb-0 mt-1">
              When enabled, properties not in good standing can count toward quorum through check-in
              or a proxy, but cannot cast their own votes. A delinquent proxy holder may still vote
              for other properties in good standing.
            </p>
          </div>
          <v-switch
            :model-value="election.ineligible_count_toward_quorum_enabled === 1"
            :label="election.ineligible_count_toward_quorum_enabled === 1 ? 'Enabled' : 'Disabled'"
            color="primary"
            hide-details
            :disabled="saving || election.status === 'closed'"
            @update:model-value="updateIneligibleCountTowardQuorumEnabled"
          />
        </div>
        <v-divider class="my-4" />
        <div class="d-flex flex-wrap align-center justify-space-between ga-4">
          <div>
            <h4>Online self-service proxies</h4>
            <p class="muted mb-0 mt-1">
              Allow homeowners to submit or change their own proxy online. Admin-managed proxy
              assignments remain available when this is off.
            </p>
          </div>
          <v-switch
            :model-value="election.self_service_proxies_enabled !== 0"
            :label="election.self_service_proxies_enabled !== 0 ? 'Enabled' : 'Disabled'"
            color="primary"
            hide-details
            :disabled="saving || election.status === 'closed'"
            @update:model-value="updateSelfServiceProxiesEnabled"
          />
        </div>
        <slot
          name="after-self-service-proxies"
          :election-id="election.id"
          :enabled="election.self_service_proxies_enabled !== 0"
        />
      </v-card>

      <v-card
        variant="outlined"
        class="settings-card lifecycle-card mt-5 pa-5"
        id="election-lifecycle"
      >
        <div class="d-flex flex-wrap align-start justify-space-between ga-4">
          <div class="lifecycle-copy">
            <div class="card-heading">
              <div
                class="section-icon"
                :class="`state-${election.status}`"
              >
                <v-icon>
                  {{
                    election.status === 'closed'
                      ? 'mdi-lock-check-outline'
                      : election.status === 'active'
                        ? 'mdi-lock-open-variant-outline'
                        : 'mdi-file-edit-outline'
                  }}
                </v-icon>
              </div>
              <div>
                <div class="eyebrow">ELECTION LIFECYCLE</div>
                <h3>
                  {{
                    election.status === 'closed'
                      ? 'Election closed'
                      : election.status === 'active'
                        ? 'Election is open'
                        : 'Election is a draft'
                  }}
                </h3>
              </div>
            </div>
            <p class="muted mb-0">
              {{
                election.status === 'closed'
                  ? 'Voter access has ended and election settings are read-only.'
                  : election.status === 'active'
                    ? 'Homeowners can access the election. Each ballot is opened and closed separately.'
                    : 'Open the election when setup is complete. Homeowners cannot access it while it is a draft.'
              }}
            </p>
          </div>
          <v-chip
            v-if="election.status === 'closed'"
            color="default"
            variant="tonal"
            prepend-icon="mdi-check"
          >
            Closed
          </v-chip>
          <v-btn
            v-else-if="election.status === 'draft'"
            color="primary"
            prepend-icon="mdi-lock-open-variant-outline"
            :disabled="saving"
            @click="openDialogOpen = true"
          >
            Open election
          </v-btn>
        </div>
        <v-divider class="my-5" />
        <div class="lifecycle-footer">
          <div>
            <strong>
              {{
                unfinishedBallotCount
                  ? `${unfinishedBallotCount} ballot${unfinishedBallotCount === 1 ? '' : 's'} still need${unfinishedBallotCount === 1 ? 's' : ''} to close`
                  : 'All ballots are closed'
              }}
            </strong>
            <div class="muted">
              Close the election to end voter access. Every ballot must be closed first.
            </div>
          </div>
          <v-btn
            v-if="election.status !== 'closed'"
            color="error"
            variant="outlined"
            prepend-icon="mdi-lock-outline"
            :disabled="saving || unfinishedBallotCount > 0"
            @click="closeDialogOpen = true"
          >
            Close election
          </v-btn>
        </div>
      </v-card>

      <v-card
        v-if="election.status === 'draft' && propertyCount"
        variant="outlined"
        class="draft-tools mt-5 pa-5"
      >
        <div class="card-heading">
          <div class="section-icon draft-icon">
            <v-icon>mdi-home-remove-outline</v-icon>
          </div>
          <div>
            <div class="eyebrow">DRAFT-ONLY ACTION</div>
            <h3>Remove homeowner addresses</h3>
          </div>
        </div>
        <div class="draft-action-row">
          <p class="muted mb-0">
            Remove all {{ propertyCount }} addresses and their proxy assignments. This is available
            only before a ballot is published.
          </p>
          <v-btn
            color="error"
            variant="text"
            prepend-icon="mdi-delete-outline"
            :disabled="saving"
            @click="removeDialogOpen = true"
          >
            Remove all addresses
          </v-btn>
        </div>
      </v-card>
    </template>
    <OpenElectionDialog
      :open="openDialogOpen"
      :loading="saving"
      @cancel="openDialogOpen = false"
      @confirm="openElection"
    />
    <CloseElectionDialog
      :open="closeDialogOpen"
      :loading="saving"
      @cancel="closeDialogOpen = false"
      @confirm="closeElection"
    />
    <RemoveAddressesDialog
      :model="removeDialogModel"
      @confirm="removeAllAddresses"
    />
  </section>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { api, type Election } from '../../../../../api'
  import type { HomeownerProperty, RemoveAddressesDialogModel } from '../../types'
  import RemoveAddressesDialog from '../addresses/RemoveAddressesDialog.vue'
  import CloseElectionDialog from './CloseElectionDialog.vue'
  import OpenElectionDialog from './OpenElectionDialog.vue'
  import QuorumSettings from './QuorumSettings.vue'
  import MeetingDetailsSettings from './MeetingDetailsSettings.vue'

  const props = defineProps<{ electionId: string }>()
  const emit = defineEmits<{
    (event: 'check-in-enabled', enabled: boolean): void
    (event: 'proxies-enabled', enabled: boolean): void
    (event: 'quorum-only-proxies-enabled', enabled: boolean): void
    (event: 'self-service-proxies-enabled', enabled: boolean): void
    (event: 'event-details-configured', configured: boolean): void
    (event: 'settings-loaded'): void
  }>()
  const election = ref<Election | null>(null)
  const propertyCount = ref(0)
  const unfinishedBallotCount = ref(0)
  const loading = ref(false)
  const saving = ref(false)
  const error = ref('')
  const message = ref('')
  const messageIsError = ref(false)
  const removeDialogOpen = ref(false)
  const closeDialogOpen = ref(false)
  const openDialogOpen = ref(false)
  const removeDialogModel: RemoveAddressesDialogModel = {
    removeAddressesOpen: removeDialogOpen,
    savingProperty: saving,
    propertyCount: computed(() => propertyCount.value),
  }

  watch(() => props.electionId, loadSettings, { immediate: true })

  async function loadSettings() {
    loading.value = true
    error.value = ''
    try {
      const result = await api<{
        election: Election
        ballots: Array<{ id: string; status: string }>
      }>(`/public/elections/${props.electionId}`)
      election.value = result.election
      unfinishedBallotCount.value = result.ballots.filter(
        (ballot) => ballot.status !== 'closed',
      ).length
      propertyCount.value = (
        await api<{ properties: HomeownerProperty[] }>(`/elections/${props.electionId}/properties`)
      ).properties.length
      emit('settings-loaded')
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load election settings.'
    } finally {
      loading.value = false
    }
  }

  async function removeAllAddresses() {
    if (election.value?.status !== 'draft' || !propertyCount.value) return
    saving.value = true
    message.value = ''
    messageIsError.value = false
    try {
      await api(`/elections/${props.electionId}/properties`, {
        method: 'DELETE',
      })
      removeDialogOpen.value = false
      message.value = 'All homeowner addresses and proxy assignments were removed.'
      await loadSettings()
    } catch (cause) {
      messageIsError.value = true
      message.value = cause instanceof Error ? cause.message : 'Could not remove the addresses.'
    } finally {
      saving.value = false
    }
  }

  async function closeElection() {
    if (!election.value || election.value.status === 'closed') return
    saving.value = true
    message.value = ''
    messageIsError.value = false
    try {
      await api(`/elections/${props.electionId}/close`, { method: 'POST' })
      closeDialogOpen.value = false
      message.value = 'Election closed. Any open ballots have also been closed.'
      await loadSettings()
    } catch (cause) {
      messageIsError.value = true
      message.value = cause instanceof Error ? cause.message : 'Could not close the election.'
      closeDialogOpen.value = false
    } finally {
      saving.value = false
    }
  }

  async function openElection() {
    if (!election.value || election.value.status !== 'draft') return
    saving.value = true
    message.value = ''
    messageIsError.value = false
    try {
      await api(`/elections/${props.electionId}/open`, { method: 'POST' })
      openDialogOpen.value = false
      message.value = 'Election opened. Ballots can now be opened individually.'
      await loadSettings()
    } catch (cause) {
      messageIsError.value = true
      message.value = cause instanceof Error ? cause.message : 'Could not open the election.'
    } finally {
      saving.value = false
    }
  }

  async function updateCheckInEnabled(value: boolean | null) {
    if (!election.value || election.value.status === 'closed' || saving.value) return
    const enabled = Boolean(value)
    saving.value = true
    message.value = ''
    messageIsError.value = false
    try {
      const result = await api<{ enabled: boolean }>(
        `/elections/${props.electionId}/check-in-enabled`,
        {
          method: 'PUT',
          body: JSON.stringify({ enabled }),
        },
      )
      election.value.check_in_enabled = result.enabled ? 1 : 0
      emit('check-in-enabled', result.enabled)
      message.value = result.enabled
        ? 'Check-in is enabled. Generate a helper code from the Check-in tab when you are ready.'
        : 'Check-in is disabled. Existing records remain available, and any helper code was revoked.'
    } catch (cause) {
      messageIsError.value = true
      message.value =
        cause instanceof Error ? cause.message : 'Could not update the check-in setting.'
    } finally {
      saving.value = false
    }
  }

  async function updateProxiesEnabled(value: boolean | null) {
    if (!election.value || election.value.status === 'closed' || saving.value) return
    const enabled = Boolean(value)
    saving.value = true
    message.value = ''
    messageIsError.value = false
    try {
      const result = await api<{ enabled: boolean }>(
        `/elections/${props.electionId}/proxies-enabled`,
        {
          method: 'PUT',
          body: JSON.stringify({ enabled }),
        },
      )
      election.value.proxies_enabled = result.enabled ? 1 : 0
      emit('proxies-enabled', result.enabled)
      message.value = result.enabled
        ? 'Proxy voting is enabled. Existing assignments are active again.'
        : 'Proxy voting is disabled. Existing assignments are preserved but inactive.'
    } catch (cause) {
      messageIsError.value = true
      message.value = cause instanceof Error ? cause.message : 'Could not update the proxy setting.'
    } finally {
      saving.value = false
    }
  }

  async function updateQuorumOnlyProxiesEnabled(value: boolean | null) {
    if (!election.value || election.value.status === 'closed' || saving.value) return
    const enabled = Boolean(value)
    saving.value = true
    message.value = ''
    messageIsError.value = false
    try {
      const result = await api<{ enabled: boolean }>(
        `/elections/${props.electionId}/quorum-only-proxies-enabled`,
        {
          method: 'PUT',
          body: JSON.stringify({ enabled }),
        },
      )
      election.value.quorum_only_proxies_enabled = result.enabled ? 1 : 0
      emit('quorum-only-proxies-enabled', result.enabled)
      message.value = result.enabled
        ? 'Quorum-only proxies are enabled. Existing assignments are active again.'
        : 'Quorum-only proxies are disabled. Existing assignments are preserved but inactive.'
    } catch (cause) {
      messageIsError.value = true
      message.value =
        cause instanceof Error ? cause.message : 'Could not update the quorum-only proxy setting.'
    } finally {
      saving.value = false
    }
  }

  async function updateIneligibleCountTowardQuorumEnabled(value: boolean | null) {
    if (!election.value || election.value.status === 'closed' || saving.value) return
    const enabled = Boolean(value)
    saving.value = true
    message.value = ''
    messageIsError.value = false
    try {
      const result = await api<{ enabled: boolean }>(
        `/elections/${props.electionId}/ineligible-count-toward-quorum-enabled`,
        { method: 'PUT', body: JSON.stringify({ enabled }) },
      )
      election.value.ineligible_count_toward_quorum_enabled = result.enabled ? 1 : 0
      message.value = result.enabled
        ? 'Properties not in good standing can now count toward quorum only.'
        : 'Only properties in good standing now count toward quorum.'
    } catch (cause) {
      messageIsError.value = true
      message.value =
        cause instanceof Error ? cause.message : 'Could not update the quorum eligibility setting.'
    } finally {
      saving.value = false
    }
  }

  async function updateSelfServiceProxiesEnabled(value: boolean | null) {
    if (!election.value || election.value.status === 'closed' || saving.value) return
    const enabled = Boolean(value)
    saving.value = true
    message.value = ''
    messageIsError.value = false
    try {
      const result = await api<{ enabled: boolean }>(
        `/elections/${props.electionId}/self-service-proxies-enabled`,
        { method: 'PUT', body: JSON.stringify({ enabled }) },
      )
      election.value.self_service_proxies_enabled = result.enabled ? 1 : 0
      emit('self-service-proxies-enabled', result.enabled)
      message.value = result.enabled
        ? 'Homeowners can submit proxies online.'
        : 'Online self-service proxy submissions and proxy reminder campaigns are disabled.'
    } catch (cause) {
      messageIsError.value = true
      message.value =
        cause instanceof Error ? cause.message : 'Could not update the self-service proxy setting.'
    } finally {
      saving.value = false
    }
  }

  async function copyCode() {
    if (election.value) await navigator.clipboard.writeText(election.value.entry_code)
  }
  async function copyLink() {
    if (election.value)
      await navigator.clipboard.writeText(
        `${window.location.origin}/elections/${election.value.id}`,
      )
  }
</script>

<style scoped>
  .settings-tab {
    max-width: 1080px;
    margin: 0 auto;
  }
  .settings-heading {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 20px;
    margin: 8px 0 22px;
  }
  .settings-heading h2 {
    margin-top: 4px;
    color: #304238;
    font-family: 'Playfair Display', serif;
    font-size: clamp(24px, 3vw, 32px);
  }
  .settings-heading p {
    margin-top: 7px;
  }
  .settings-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: stretch;
    gap: 18px;
  }
  :deep(.quorum-settings) {
    height: 100%;
    margin-top: 0 !important;
    border-radius: 14px;
  }
  .settings-card {
    background: #fff;
    border-color: #dce6dc;
    border-radius: 14px;
  }
  .settings-tab :deep(.v-card) {
    background: #fff;
  }
  .access-card {
    display: flex;
    flex-direction: column;
  }
  .card-heading {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .card-heading h3 {
    margin-top: 3px;
    color: #304238;
    font-size: 18px;
  }
  .section-icon {
    display: grid;
    width: 40px;
    height: 40px;
    flex: 0 0 40px;
    place-items: center;
    border-radius: 12px;
    background: #edf3ed;
    color: #365d46;
  }
  .section-icon.state-active {
    background: #eaf3ed;
    color: #24673d;
  }
  .section-icon.state-draft {
    background: #f6f0df;
    color: #8a6925;
  }
  .section-icon.state-closed,
  .draft-icon {
    background: #f5eeee;
    color: #8a4b43;
  }
  .entry-code-panel {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    margin-top: auto;
    padding: 14px;
    border: 1px solid #e4ebe3;
    border-radius: 10px;
    background: #f8faf7;
  }
  .entry-code-panel code {
    color: #304d3a;
    font-size: 18px;
    font-weight: 700;
    letter-spacing: 0.12em;
  }
  .lifecycle-card {
    margin-top: 18px;
    scroll-margin-top: 84px;
  }
  .lifecycle-copy {
    max-width: 640px;
  }
  .lifecycle-copy > p {
    margin: 14px 0 0 52px;
  }
  .lifecycle-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
  }
  .lifecycle-footer strong {
    color: #304238;
  }
  .lifecycle-footer .muted {
    margin-top: 4px;
    font-size: 13px;
  }
  .draft-tools {
    border-color: #eadbda;
    border-radius: 14px;
  }
  .draft-action-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    margin: 14px 0 0 52px;
  }
  @media (max-width: 760px) {
    .settings-grid {
      grid-template-columns: 1fr;
    }
    .settings-heading {
      flex-direction: column;
    }
    .lifecycle-footer,
    .draft-action-row {
      align-items: flex-start;
      flex-direction: column;
    }
    .lifecycle-copy > p,
    .draft-action-row {
      margin-left: 0;
    }
  }
</style>
