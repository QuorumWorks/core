<template>
  <v-container class="page-wrap py-9 py-md-12">
    <v-btn
      to="/"
      prepend-icon="mdi-arrow-left"
      variant="text"
      color="primary"
      class="mb-6"
    >
      All elections
    </v-btn>
    <ElectionHeader
      :election-id="electionId"
      :is-admin="isAdmin"
      :homeowner-count="homeownerCount"
      :event-details-configured="eventDetailsConfigured"
      @check-in-enabled="setCheckInEnabled"
      @election-state="setElectionState"
      @proxies-enabled="setProxiesEnabled"
      @quorum-only-proxies-enabled="setQuorumOnlyProxiesEnabled"
      @self-service-proxies-enabled="setSelfServiceProxiesEnabled"
      @navigate-to-tab="selectAdminTab"
      @open-event-settings="openEventSettings"
      @open-quorum-settings="openQuorumSettings"
      @open-election-settings="openElectionSettings"
      @event-details-configured="setEventDetailsConfigured"
    >
      <template #setup-checkoffs="{ election: setupElection, navigateToTab }">
        <slot
          name="setup-checkoffs"
          :election-id="electionId"
          :election="setupElection"
          :navigate-to-tab="navigateToTab"
        />
      </template>
    </ElectionHeader>
    <v-card
      v-if="!isAdmin && voterAddress"
      variant="outlined"
      class="verified-address-banner mb-6 pa-4"
      role="status"
    >
      <span class="eyebrow">{{
        voterAddressAuthorized ? 'YOUR VERIFIED ADDRESS' : 'SELECTED ADDRESS'
      }}</span>
      <strong>{{ voterAddress }}</strong>
    </v-card>
    <slot
      name="election-actions"
      :election-id="electionId"
      :is-admin="isAdmin"
    />

    <v-tabs
      v-if="isAdmin"
      :model-value="adminTab"
      class="admin-election-tabs mb-5"
      color="primary"
      align-tabs="start"
      show-arrows
      @update:model-value="selectAdminTab"
    >
      <v-tab
        v-if="ballotsAvailable"
        value="ballots"
        prepend-icon="mdi-ballot-outline"
      >
        Ballots
      </v-tab>
      <v-tab
        value="addresses"
        prepend-icon="mdi-home-city-outline"
      >

        Addresses
        <v-chip
          v-if="homeownerCount === 0"
          class="ml-2"
          color="warning"
          size="x-small"
          variant="flat"
        >
          Add homeowners
        </v-chip>
      </v-tab>
      <v-tab
        value="proxies"
        prepend-icon="mdi-account-switch-outline"
      >
        Proxies
      </v-tab>
      <v-tab
        v-if="checkInEnabled !== false"
        value="check-in"
        prepend-icon="mdi-account-check-outline"
        :disabled="electionStatus !== 'active'"
      >
        <v-tooltip
          :text="
            electionStatus !== 'active'
              ? 'Open the election in Settings to enable check-in.'
              : 'Check-in'
          "
          location="bottom"
        >
          <template #activator="{ props: tooltipProps }">
            <span v-bind="tooltipProps">Check-in</span>
          </template>
        </v-tooltip>
      </v-tab>
      <v-tab
        value="settings"
        prepend-icon="mdi-cog-outline"
      >
        Settings
      </v-tab>
      <slot
        name="admin-tabs"
        :election-id="electionId"
      />
    </v-tabs>

    <BallotsTab
      v-if="isAdmin && adminTab === 'ballots' && ballotsAvailable"
      :election-id="electionId"
    />
    <v-alert
      v-else-if="isAdmin && adminTab === 'ballots'"
      :type="homeownerCountError ? 'error' : 'info'"
      variant="tonal"
      class="mb-5"
    >
      <template v-if="homeownerCountError">
        {{ homeownerCountError }}
      </template>
      <template v-else> Checking homeowner addresses before showing ballots. </template>
    </v-alert>
    <section
      v-if="isAdmin && adminTab === 'addresses'"
      class="properties-panel mt-9"
    >
      <div class="section-heading">
        <div>
          <div class="eyebrow">VOTER ELIGIBILITY</div>
          <h2>Property addresses</h2>
        </div>
      </div>
      <AddressesTab
        :election-id="electionId"
        @homeowner-count="setHomeownerCount"
      >
        <template #after-import="{ propertyCount }">
          <slot
            name="address-actions"
            :election-id="electionId"
            :is-admin="isAdmin"
            :property-count="propertyCount"
          />
        </template>
      </AddressesTab>
    </section>
    <section
      v-if="isAdmin && adminTab === 'proxies'"
      class="properties-panel mt-9"
    >
      <div class="section-heading">
        <div>
          <div class="eyebrow">VOTING AUTHORITY</div>
          <h2>Proxy assignments</h2>
        </div>
      </div>
      <ProxiesTab
        :election-id="electionId"
        :voting-enabled="proxiesEnabled !== false"
        :quorum-only-enabled="quorumOnlyProxiesEnabled !== false"
        @edit-addresses="selectAdminTab('addresses')"
        @edit-settings="selectAdminTab('settings')"
      >
        <template #actions>
          <slot
            name="proxy-actions"
            :election-id="electionId"
            :is-admin="isAdmin"
            :self-service-proxies-enabled="selfServiceProxiesEnabled !== false"
          />
        </template>
      </ProxiesTab>
    </section>
    <CheckInTab
      v-if="isAdmin && adminTab === 'check-in' && checkInEnabled !== false"
      :election-id="electionId"
    />
    <section
      v-if="!isAdmin"
      class="properties-panel mt-9"
    >
      <PublicVoterAccess
        :election-id="electionId"
        :property-code="propertyCode"
        @access-change="setVoterAccess"
      />
      <div
        v-if="
          voterAddressAuthorized && (proxiesEnabled !== false || quorumOnlyProxiesEnabled !== false)
        "
        class="section-heading"
      >
        <div>
          <div class="eyebrow">VOTING OPTIONS</div>
          <h2>Choose how your property will take part</h2>
        </div>
      </div>
      <VoterAuthorityOverview
        v-if="voterAddressAuthorized && proxiesEnabled !== false"
        :election-id="electionId"
        :property-id="rememberedPropertyId"
      />
      <VoterProxyForm
        v-if="
          voterAddressAuthorized &&
          selfServiceProxiesEnabled !== false &&
          (proxiesEnabled !== false || quorumOnlyProxiesEnabled !== false) &&
          rememberedPropertyId
        "
        :election-id="electionId"
        :property-code="propertyCode"
        :property-id="rememberedPropertyId"
        :verified="voterAddressAuthorized"
      />
      <v-alert
        v-if="
          voterAddressAuthorized &&
          selfServiceProxiesEnabled === false &&
          (proxiesEnabled !== false || quorumOnlyProxiesEnabled !== false)
        "
        type="info"
        class="mt-4"
      >
        Online proxy submissions are disabled for this election. Contact your organization
        administrator if you need to update your proxy.
      </v-alert>
      <VoterBallots
        v-if="voterAddressAuthorized"
        :election-id="electionId"
        :property-code="propertyCode"
        :property-id="rememberedPropertyId"
        :verified="voterAddressAuthorized"
        :polling-enabled="sameDayHostedEvent"
      />
    </section>
    <SettingsTab
      v-if="isAdmin && adminTab === 'settings'"
      :election-id="electionId"
      @check-in-enabled="setCheckInEnabled"
      @proxies-enabled="setProxiesEnabled"
      @quorum-only-proxies-enabled="setQuorumOnlyProxiesEnabled"
      @self-service-proxies-enabled="setSelfServiceProxiesEnabled"
      @event-details-configured="setEventDetailsConfigured"
      @settings-loaded="scrollToPendingSettings"
    >
      <template #after-self-service-proxies="slotProps">
        <slot
          name="after-self-service-proxies"
          v-bind="slotProps"
        />
      </template>
    </SettingsTab>
    <slot
      v-if="isAdmin"
      name="admin-tab-content"
      :election-id="electionId"
      :active-tab="adminTab"
    />
  </v-container>
</template>

<script setup lang="ts">
  import { computed, nextTick, ref, watch } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import AddressesTab from './components/addresses/AddressesTab.vue'
  import BallotsTab from './components/ballots/BallotsTab.vue'
  import ElectionHeader from './components/ElectionHeader.vue'
  import ProxiesTab from './components/proxies/ProxiesTab.vue'
  import SettingsTab from './components/settings/SettingsTab.vue'
  import VoterProxyForm from './components/voters/VoterProxyForm.vue'
  import VoterBallots from './components/voters/VoterBallots.vue'
  import VoterAuthorityOverview from './components/voters/VoterAuthorityOverview.vue'
  import PublicVoterAccess from './components/voters/PublicVoterAccess.vue'
  import CheckInTab from './components/check-in/CheckInTab.vue'
  import { api } from '../../../api'
  import { getRememberedPropertyId } from '../../../utils/rememberedProperties'

  type AdminTab = 'ballots' | 'addresses' | 'proxies' | 'check-in' | 'settings' | (string & {})
  const route = useRoute()
  const router = useRouter()
  const electionId = computed(() => String(route.params.id))
  const propertyCode = computed(() =>
    typeof route.query.propertyCode === 'string' ? route.query.propertyCode : undefined,
  )
  const isAdmin = computed(() => route.path.startsWith('/admin/elections/'))
  const adminTab = ref(routeAdminTab())
  const checkInEnabled = ref<boolean | null>(null)
  const electionStatus = ref('')
  const meetingAt = ref<string | null>(null)
  const proxiesEnabled = ref<boolean | null>(null)
  const quorumOnlyProxiesEnabled = ref<boolean | null>(null)
  const selfServiceProxiesEnabled = ref<boolean | null>(null)
  const homeownerCount = ref<number | null>(null)
  const homeownerCountError = ref('')
  const ballotsAvailable = computed(() => (homeownerCount.value ?? 0) > 0)
  const eventDetailsConfigured = ref<boolean | null>(null)
  const pendingSettingsScroll = ref<string | null>(null)
  const rememberedPropertyId = ref(getRememberedPropertyId(electionId.value))
  const voterAddressAuthorized = ref(false)
  const voterAddress = ref('')
  const sameDayHostedEvent = computed(() => {
    if (!meetingAt.value) return false
    const meeting = new Date(meetingAt.value)
    const now = new Date()
    return Number.isFinite(meeting.getTime()) && meeting.toDateString() === now.toDateString()
  })

  function setVoterAccess(value: { propertyId: string; address: string; authorized: boolean }) {
    rememberedPropertyId.value = value.propertyId
    voterAddressAuthorized.value = value.authorized
    voterAddress.value = value.address
  }

  function setElectionState(value: { status: string; meetingAt: string | null }) {
    electionStatus.value = value.status
    meetingAt.value = value.meetingAt
    if (value.status !== 'active' && adminTab.value === 'check-in') selectAdminTab('settings')
  }

  function setHomeownerCount(count: number) {
    homeownerCount.value = count
    if (count === 0 && adminTab.value === 'ballots') selectAdminTab('addresses')
  }

  function setEventDetailsConfigured(configured: boolean) {
    eventDetailsConfigured.value = configured
  }

  async function loadHomeownerCount() {
    homeownerCount.value = null
    homeownerCountError.value = ''
    if (!isAdmin.value) return
    try {
      const result = await api<{ properties: unknown[] }>(
        `/elections/${electionId.value}/properties`,
      )
      homeownerCount.value = result.properties.length
      if (!homeownerCount.value && adminTab.value === 'ballots') selectAdminTab('addresses')
    } catch {
      homeownerCount.value = null
      homeownerCountError.value =
        'Homeowner addresses could not be checked. Reload this page to try again.'
    }
  }

  function routeAdminTab(): AdminTab {
    const tab = route.params.tab
    return typeof tab === 'string' && /^[a-z][a-z0-9-]{0,39}$/.test(tab) ? tab : 'ballots'
  }
  function selectAdminTab(value: unknown) {
    if (typeof value !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(value)) return
    let tab = value as AdminTab
    if (tab === 'ballots' && homeownerCount.value === 0) tab = 'addresses'
    if (tab === 'check-in' && (checkInEnabled.value === false || electionStatus.value !== 'active'))
      return
    adminTab.value = tab
    if (isAdmin.value && route.params.tab !== tab)
      void router.push(`/admin/elections/${electionId.value}/${tab}`)
  }

  function openEventSettings() {
    openSettingsSection('election-meeting-details')
  }

  function openQuorumSettings() {
    openSettingsSection('election-quorum-settings')
  }

  function openElectionSettings() {
    openSettingsSection('election-lifecycle')
  }

  async function openSettingsSection(targetId: string) {
    pendingSettingsScroll.value = targetId
    selectAdminTab('settings')
    await nextTick()
    scrollToPendingSettings()
  }

  function scrollToPendingSettings() {
    if (!pendingSettingsScroll.value) return
    const target = document.getElementById(pendingSettingsScroll.value)
    if (!target) return
    pendingSettingsScroll.value = null
    target.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function setSelfServiceProxiesEnabled(enabled: boolean) {
    selfServiceProxiesEnabled.value = enabled
  }

  function setCheckInEnabled(enabled: boolean) {
    checkInEnabled.value = enabled
    if (!enabled && adminTab.value === 'check-in') {
      adminTab.value = 'ballots'
      if (isAdmin.value) void router.replace(`/admin/elections/${electionId.value}/ballots`)
    }
  }

  function setProxiesEnabled(enabled: boolean) {
    proxiesEnabled.value = enabled
    if (!enabled && quorumOnlyProxiesEnabled.value === false && adminTab.value === 'proxies') {
      adminTab.value = 'ballots'
      if (isAdmin.value) void router.replace(`/admin/elections/${electionId.value}/ballots`)
    }
  }

  function setQuorumOnlyProxiesEnabled(enabled: boolean) {
    quorumOnlyProxiesEnabled.value = enabled
    if (!enabled && proxiesEnabled.value === false && adminTab.value === 'proxies') {
      adminTab.value = 'ballots'
      if (isAdmin.value) void router.replace(`/admin/elections/${electionId.value}/ballots`)
    }
  }

  watch(
    () => route.params.tab,
    () => {
      adminTab.value = routeAdminTab()
      if (adminTab.value === 'ballots' && homeownerCount.value === 0) selectAdminTab('addresses')
    },
  )
  watch([electionId, isAdmin], loadHomeownerCount, { immediate: true })
  watch(electionId, (id) => {
    rememberedPropertyId.value = getRememberedPropertyId(id)
    voterAddressAuthorized.value = false
  })
</script>

<style scoped>
  .admin-election-tabs {
    border-bottom: 1px solid #e2e8e1;
  }
  .verified-address-banner {
    display: grid;
    gap: 4px;
    border-color: #dce5dc;
    border-radius: 12px;
    background: #fff;
  }
  .verified-address-banner strong {
    color: #304238;
  }
</style>
