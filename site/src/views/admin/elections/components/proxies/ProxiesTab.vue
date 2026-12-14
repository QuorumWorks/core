<template>
  <div>
    <v-alert
      v-if="!votingEnabled && !quorumOnlyEnabled"
      type="info"
      class="mb-4"
    >

      Proxy options are disabled. Turn on voting proxies or quorum-only proxies in Settings before
      assigning proxies.
      <template #append>
        <v-btn
          variant="outlined"
          size="small"
          @click="emit('edit-settings')"
        >
          Go to Settings
        </v-btn>
      </template>
    </v-alert>
    <v-alert
      v-if="message"
      :type="messageIsError ? 'error' : 'success'"
      variant="tonal"
      class="mb-4"
    >
      {{ message }}
    </v-alert>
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
    <div
      v-if="election"
      class="proxy-workspace"
    >
      <div
        v-if="!properties.length"
        class="proxy-empty-state"
      >
        <div class="proxy-empty-icon">
          <v-icon size="28">mdi-home-city-outline</v-icon>
        </div>
        <div class="eyebrow">FIRST, ADD THE HOMEOWNERS</div>
        <h3>Proxy choices come from your address list</h3>
        <p>
          {{
            votingEnabled
              ? 'Add or import properties eligible to vote. Then assign an owner’s vote to another property or to the HOA president.'
              : 'Add or import properties that can receive quorum-only representation.'
          }}
        </p>
        <v-btn
          v-if="election.status === 'draft'"
          color="primary"
          prepend-icon="mdi-home-search-outline"
          @click="$emit('edit-addresses')"
        >
          Go to addresses
        </v-btn>
        <div
          v-else
          class="proxy-locked-state"
        >
          <v-icon size="20">mdi-lock-outline</v-icon>
          <span>This election is already open. Address eligibility can no longer be changed.</span>
        </div>
      </div>
      <template v-else>
        <div class="proxy-intro">
          <div class="proxy-intro-icon">
            <v-icon size="24">mdi-account-switch-outline</v-icon>
          </div>
          <div>
            <div class="eyebrow">PROXY ASSIGNMENTS</div>
            <h3>
              {{
                votingEnabled
                  ? 'Assign voting authority or quorum representation'
                  : 'Assign quorum-only representation'
              }}
            </h3>
            <p>
              {{
                votingEnabled
                  ? 'Set the HOA president’s property once, then assign voting authority or quorum-only representation to each owner.'
                  : 'Assign an address to count toward quorum without granting voting rights.'
              }}
            </p>
          </div>
        </div>
        <v-alert
          v-if="election.status === 'active' && hasOpenedBallot"
          type="info"
          variant="tonal"
        >
          Managers can add a proxy for an unassigned homeowner while voting is underway. Existing
          assignments remain locked.
        </v-alert>
        <div class="proxy-card-grid">
          <v-expansion-panels
            v-if="votingEnabled"
            v-model="presidentPanel"
            class="president-expansion"
          >
            <v-expansion-panel
              :value="0"
              class="president-expansion-panel"
            >
              <v-expansion-panel-title>
                <div class="president-panel-heading">
                  <div class="proxy-card-step">
                    <span class="eyebrow">PRESIDENT</span>
                  </div>
                  <div>
                    <h3>Set the president’s property</h3>
                    <p class="president-panel-summary">
                      Currently set: {{ currentPresidentAddress || 'Not set' }}
                    </p>
                  </div>
                </div>
              </v-expansion-panel-title>
              <v-expansion-panel-text>
                <div class="president-panel-content">
                  <div
                    v-if="election.president_property_id && !presidentOverrideEnabled"
                    class="president-lock-panel"
                  >
                    <div class="president-lock-icon">
                      <v-icon>mdi-lock-outline</v-icon>
                    </div>
                    <div class="president-lock-copy">
                      <span class="eyebrow">LOCKED PROPERTY</span>
                      <strong>{{ currentPresidentAddress || 'Address unavailable' }}</strong>
                    </div>
                    <v-btn
                      v-if="election.status !== 'closed'"
                      variant="outlined"
                      color="primary"
                      prepend-icon="mdi-lock-open-variant"
                      :disabled="saving || election.status !== 'draft'"
                      @click="presidentOverrideDialog = true"
                    >
                      Unlock
                    </v-btn>
                  </div>
                  <template v-else>
                    <PropertyAddressAutocomplete
                      v-model="presidentProperty"
                      :items="properties"
                      label="President’s property address"
                      :disabled="saving || election.status !== 'draft'"
                      :clearable="false"
                    />
                    <div
                      v-if="presidentOverrideEnabled"
                      class="proxy-override-note"
                    >
                      <v-icon size="17">mdi-alert-circle-outline</v-icon> Choose the replacement
                      address and save to apply the Unlock.

</div>
                    <div class="president-actions">
                      <v-btn
                        v-if="election.status !== 'closed'"
                        color="primary"
                        variant="tonal"
                        prepend-icon="mdi-content-save-outline"
                        :loading="saving"
                        :disabled="
                          !properties.some((property) => property.id === presidentProperty) ||
                          presidentProperty === election.president_property_id ||
                          election.status !== 'draft'
                        "
                        @click="submitPresident"
                      >
                        {{
                          presidentOverrideEnabled
                            ? 'Save new president property'
                            : 'Save president property'
                        }}
                      </v-btn>
                      <v-btn
                        v-if="presidentOverrideEnabled && election.status !== 'closed'"
                        variant="text"
                        :disabled="saving"
                        @click="cancelPresidentOverride"
                      >
                        Cancel
                      </v-btn>
                    </div>
                  </template>
                  <p
                    v-if="election.status !== 'draft' && election.president_property_id"
                    class="proxy-hint"
                  >
                    <v-icon size="16">mdi-lock-outline</v-icon> The president property can only be
                    changed before the election opens.

</p>
                </div>
              </v-expansion-panel-text>
            </v-expansion-panel>
          </v-expansion-panels>
        </div>
        <section
          v-if="assignments.length"
          class="proxy-assignment-list"
        >
          <div class="proxy-list-heading">
            <div>
              <div class="eyebrow">CONFIGURED PROXIES</div>
              <h3>Proxy assignments</h3>
            </div>
            <div class="assignment-toolbar no-print">
              <span class="proxy-count">{{ assignments.length }}</span>
              <v-btn
                variant="outlined"
                color="primary"
                prepend-icon="mdi-printer-outline"
                @click="printAssignments"
              >
                Print
              </v-btn>
              <v-btn
                variant="outlined"
                color="primary"
                prepend-icon="mdi-download-outline"
                @click="exportAssignments"
              >
                Export CSV
              </v-btn>
            </div>
          </div>
          <ProxyAssignmentsTable
            :assignments="assignments"
            :can-edit="canEditAssignments"
            :saving="saving"
            :voting-enabled="votingEnabled"
            :quorum-only-enabled="quorumOnlyEnabled"
            @edit="editAssignment"
            @delete="requestDelete"
          />
          <p
            v-if="
              election.status !== 'draft' &&
              !canEditAssignments &&
              !(election.status === 'active' && hasOpenedBallot)
            "
            class="proxy-hint"
          >
            <v-icon size="16">mdi-lock-outline</v-icon>
            {{
              election.status === 'closed'
                ? 'This election is closed. Proxy assignments cannot be changed.'
                : 'Proxy assignments cannot be added or changed while the active election has a president property set.'
            }}
          </p>
        </section>
        <section
          v-if="auditEvents.length"
          class="proxy-assignment-list proxy-audit-section"
        >
          <div class="proxy-list-heading">
            <div>
              <div class="eyebrow">AUDIT HISTORY</div>
              <h3>Proxy activity</h3>
            </div>
          </div>
          <ProxyActivityTable :events="auditEvents" />
        </section>
        <slot name="actions" />
      </template>
    </div>
    <v-dialog
      v-if="election?.status !== 'closed'"
      v-model="presidentOverrideDialog"
      max-width="480"
      persistent
    >
      <v-card class="create-card pa-6">
        <div class="d-flex align-start">
          <div>
            <div class="eyebrow">PRESIDENT PROPERTY</div>
            <h2>Unlock the locked address?</h2>
          </div>
          <v-spacer />
          <v-btn
            icon="mdi-close"
            variant="text"
            aria-label="Cancel override"
            @click="presidentOverrideDialog = false"
          />
        </div>
        <p class="muted mt-3 mb-5">
          Changing this address will change where votes delegated to the HOA president are directed.
          You’ll choose and save the replacement address next.
        </p>
        <div class="d-flex justify-end ga-2">
          <v-btn
            variant="text"
            @click="presidentOverrideDialog = false"
          >
            Keep current address
          </v-btn>
          <v-btn
            color="primary"
            prepend-icon="mdi-lock-open-variant"
            @click="enablePresidentOverride"
          >
            Continue
          </v-btn>
        </div>
      </v-card>
    </v-dialog>
    <ProxyDeleteDialog
      v-if="election?.status !== 'closed'"
      :open="Boolean(deleteAssignment)"
      :address="deleteAssignment?.principal_address ?? ''"
      :loading="deleting"
      @close="deleteAssignment = null"
      @confirm="deleteProxy"
    />
    <v-btn
      v-if="
        canAddAssignments && assignableProperties.length && (votingEnabled || quorumOnlyEnabled)
      "
      class="proxy-add-fab"
      color="primary"
      icon="mdi-plus"
      size="large"
      elevation="6"
      aria-label="Add a proxy assignment"
      @click="openNewAssignment"
    />
    <ProxyAssignmentDialog
      v-if="election?.status !== 'closed'"
      :open="assignmentDialogOpen"
      :properties="properties"
      :principal-properties="editingPrincipal ? properties : assignableProperties"
      :voting-enabled="votingEnabled"
      :quorum-only-enabled="quorumOnlyEnabled"
      :president-property-id="election?.president_property_id ?? null"
      :principal="proxyPrincipal"
      :choice="proxyChoice"
      :scope="proxyScope"
      :target="proxyTarget"
      :saving="saving"
      :valid-selection="validSelectedProxy"
      :editing="Boolean(editingPrincipal)"
      @update:principal="proxyPrincipal = $event"
      @update:choice="proxyChoice = $event"
      @update:scope="proxyScope = $event"
      @update:target="proxyTarget = $event"
      @close="closeAssignmentDialog"
      @submit="submitProxy"
    />
  </div>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { api, type Election } from '../../../../../api'
  import type { HomeownerProperty } from '../../types'
  import PropertyAddressAutocomplete from '../../../../../components/PropertyAddressAutocomplete.vue'
  import ProxyDeleteDialog from './ProxyDeleteDialog.vue'
  import ProxyAssignmentDialog from './ProxyAssignmentDialog.vue'
  import ProxyAssignmentsTable from './ProxyAssignmentsTable.vue'
  import ProxyActivityTable from './ProxyActivityTable.vue'
  import { buildInfo } from '../../../../../buildInfo'

  type ProxyAssignment = {
    id: string
    principal_property_id: string
    proxy_property_id: string | null
    is_president: number
    proxy_scope: 'voting' | 'quorum_only'
    principal_address: string
    proxy_address: string | null
  }
  type ProxyAuditEvent = {
    id: string
    principal_property_id: string
    principal_address: string
    action: 'assigned' | 'changed' | 'revoked' | 'change_rejected'
    actor_type: 'homeowner' | 'admin' | 'representative'
    actor_admin_email: string | null
    previous_proxy: string | null
    new_proxy: string | null
    created_at: string
  }

  const props = defineProps<{
    electionId: string
    votingEnabled: boolean
    quorumOnlyEnabled: boolean
  }>()
  const emit = defineEmits<{
    (event: 'edit-addresses'): void
    (event: 'edit-settings'): void
  }>()
  const election = ref<Election | null>(null)
  const properties = ref<HomeownerProperty[]>([])
  const assignments = ref<ProxyAssignment[]>([])
  const auditEvents = ref<ProxyAuditEvent[]>([])
  const ballots = ref<Array<{ opened_at: string | null }>>([])
  const saving = ref(false)
  const loading = ref(false)
  const error = ref('')
  const message = ref('')
  const messageIsError = ref(false)
  const presidentProperty = ref('')
  const presidentPanel = ref<number | null>(0)
  const presidentOverrideDialog = ref(false)
  const presidentOverrideEnabled = ref(false)
  const proxyPrincipal = ref('')
  const proxyTarget = ref('')
  const proxyChoice = ref<'owner' | 'president'>('owner')
  const proxyScope = ref<'voting' | 'quorum_only'>('voting')
  const assignmentDialogOpen = ref(false)
  const editingPrincipal = ref<string | null>(null)
  const deleteAssignment = ref<ProxyAssignment | null>(null)
  const deleting = ref(false)
  const currentPresidentAddress = computed(
    () =>
      properties.value.find((property) => property.id === election.value?.president_property_id)
        ?.address,
  )
  const hasOpenedBallot = computed(() => ballots.value.some((ballot) => ballot.opened_at))
  const canEditAssignments = computed(
    () =>
      election.value?.status === 'draft' ||
      (election.value?.status === 'active' &&
        !election.value.president_property_id &&
        ballots.value.every((ballot) => !ballot.opened_at)),
  )
  const canAddAssignments = computed(
    () =>
      canEditAssignments.value || (election.value?.status === 'active' && hasOpenedBallot.value),
  )
  const assignableProperties = computed(() =>
    hasOpenedBallot.value
      ? properties.value.filter(
          (property) =>
            !assignments.value.some(
              (assignment) => assignment.principal_property_id === property.id,
            ),
        )
      : properties.value,
  )
  const validPresidentProxy = computed(() =>
    properties.value.some((property) => property.id === proxyPrincipal.value),
  )
  const validProxy = computed(
    () =>
      validPresidentProxy.value &&
      properties.value.some((property) => property.id === proxyTarget.value) &&
      proxyTarget.value !== election.value?.president_property_id &&
      proxyPrincipal.value !== proxyTarget.value,
  )
  const validSelectedProxy = computed(() =>
    proxyScope.value === 'quorum_only' && props.quorumOnlyEnabled
      ? Boolean(proxyPrincipal.value) &&
        properties.value.some((property) => property.id === proxyPrincipal.value)
      : proxyScope.value === 'voting' && props.votingEnabled && proxyChoice.value === 'president'
        ? validPresidentProxy.value && Boolean(election.value?.president_property_id)
        : proxyScope.value === 'voting' && props.votingEnabled && validProxy.value,
  )

  watch(() => props.electionId, load, { immediate: true })
  watch(
    () => election.value?.president_property_id,
    (propertyId) => {
      presidentProperty.value = propertyId ?? ''
      presidentPanel.value = propertyId ? null : 0
      presidentOverrideEnabled.value = false
    },
  )

  async function load() {
    loading.value = true
    error.value = ''
    try {
      const result = await api<{
        election: Election
        ballots: Array<{ opened_at: string | null }>
      }>(`/public/elections/${props.electionId}`)
      election.value = result.election
      ballots.value = result.ballots
      properties.value = (
        await api<{ properties: HomeownerProperty[] }>(`/elections/${props.electionId}/properties`)
      ).properties
      assignments.value = (
        await api<{ assignments: ProxyAssignment[] }>(`/elections/${props.electionId}/proxies`)
      ).assignments
      auditEvents.value = (
        await api<{ events: ProxyAuditEvent[] }>(`/elections/${props.electionId}/proxy-audit`)
      ).events
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load proxy settings.'
    } finally {
      loading.value = false
    }
  }
  function csvCell(value: string) {
    const safeValue = /^[=+\-@]/.test(value) ? `'${value}` : value
    return `"${safeValue.replace(/"/g, '""')}"`
  }
  function exportAssignments() {
    const rows = [
      ['Owner address', 'Authority type', 'Proxy address', 'Status'],
      ...assignments.value.map((assignment) => [
        assignment.principal_address,
        assignment.proxy_scope === 'quorum_only'
          ? 'Quorum only (no voting rights)'
          : assignment.is_president
            ? 'HOA president'
            : 'Property proxy',
        assignment.proxy_scope === 'quorum_only'
          ? 'No recipient needed'
          : assignment.is_president
            ? 'HOA president'
            : assignment.proxy_address || 'Address unavailable',
        assignment.proxy_scope === 'quorum_only'
          ? props.quorumOnlyEnabled
            ? 'Active'
            : 'Inactive'
          : props.votingEnabled
            ? 'Active'
            : 'Inactive',
      ]),
    ]
    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `proxy-assignments-${props.electionId}.csv`
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  function escapeHtml(value: string) {
    return value.replace(
      /[&<>"']/g,
      (character) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[character] ?? character,
    )
  }
  function printCommitLink(label: string, hash: string) {
    return `${label} ${printCommitHash(hash)}`
  }
  function printCommitHash(hash: string) {
    const safeHash = escapeHtml(hash)
    if (!/^[\da-f]{7,40}$/i.test(hash)) return safeHash
    return `<a href="https://github.com/QuorumWorks/quorum-works-core/commit/${safeHash}">${safeHash}</a>`
  }
  function printAssignments() {
    const printWindow = window.open('', '_blank', 'width=1000,height=700')
    if (!printWindow) {
      messageIsError.value = true
      message.value = 'Allow pop-ups for this site to print proxy assignments.'
      return
    }
    const rows = assignments.value
      .map(
        (assignment) => `
    <tr>
      <td>${escapeHtml(assignment.principal_address)}</td>
      <td>${assignment.proxy_scope === 'quorum_only' ? 'Quorum only (no voting rights)' : assignment.is_president ? 'HOA president' : 'Property proxy'}</td>
      <td>${escapeHtml(assignment.proxy_scope === 'quorum_only' ? 'No recipient needed' : assignment.is_president ? 'HOA president' : assignment.proxy_address || 'Address unavailable')}</td>
      <td>${assignment.proxy_scope === 'quorum_only' ? (props.quorumOnlyEnabled ? 'Active' : 'Inactive') : props.votingEnabled ? 'Active' : 'Inactive'}</td>
    </tr>`,
      )
      .join('')
    const title = `${election.value?.name ?? 'Election'} proxy assignments`
    const info = buildInfo.value
    printWindow.document.open()
    printWindow.document.write(`<!doctype html>
    <html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
    <style>
      @page { size: auto; margin: 14mm; }
      * { box-sizing: border-box; }
      body { margin: 0; color: #304238; font: 12px Arial, sans-serif; }
      h1 { margin: 0 0 6px; font-size: 20px; }
      p { margin: 0 0 18px; color: #59685e; }
      table { width: 100%; border-collapse: collapse; table-layout: fixed; }
      th, td { padding: 8px 10px; border: 1px solid #d9e2d9; text-align: left; vertical-align: top; overflow-wrap: anywhere; word-break: break-word; }
      th { background: #f1f5f0; color: #46584c; font-size: 10px; text-transform: uppercase; }
      tr { break-inside: avoid; }
      footer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #d9e2d9; color: #59685e; font-size: 9px; }
    </style></head><body>
      <h1>${escapeHtml(title)}</h1>
      <p>${assignments.value.length} proxy assignments</p>
      <table><thead><tr><th>Owner address</th><th>Authority type</th><th>Proxy address</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table>
      <footer>App ${escapeHtml(info.version)} | Backend ${escapeHtml(info.serverVersion)} | ${printCommitLink('Server git', info.serverGitHash)} | Frontend ${escapeHtml(info.frontendVersion)} | ${printCommitLink('Frontend git', info.frontendGitHash)}</footer>
    </body></html>`)
    printWindow.document.close()
    printWindow.addEventListener('afterprint', () => printWindow.close(), { once: true })
    window.setTimeout(() => {
      printWindow.focus()
      printWindow.print()
    }, 150)
  }
  async function submitPresident() {
    if (
      !election.value ||
      election.value.status !== 'draft' ||
      !properties.value.some((property) => property.id === presidentProperty.value)
    )
      return
    if (election.value.president_property_id && !presidentOverrideEnabled.value) return
    await save(
      `/elections/${props.electionId}/president`,
      {
        propertyId: presidentProperty.value,
        override: presidentOverrideEnabled.value,
      },
      'President property updated.',
      true,
    )
  }
  async function submitProxy() {
    if (!validSelectedProxy.value || !proxyPrincipal.value) return
    await save(
      `/public/elections/${props.electionId}/proxies/${proxyPrincipal.value}`,
      {
        proxyScope: proxyScope.value,
        president: proxyChoice.value === 'president',
        proxyPropertyId:
          proxyScope.value === 'quorum_only' || proxyChoice.value === 'president'
            ? null
            : proxyTarget.value,
      },
      editingPrincipal.value
        ? 'Proxy assignment updated.'
        : 'Proxy assignment saved for this election.',
      true,
    )
    if (!messageIsError.value) {
      cancelEdit()
      assignmentDialogOpen.value = false
    }
  }
  async function save(path: string, body: unknown, success: string, reload = false) {
    saving.value = true
    message.value = ''
    messageIsError.value = false
    try {
      await api(path, { method: 'PUT', body: JSON.stringify(body) })
      message.value = success
      if (reload) await load()
    } catch (cause) {
      messageIsError.value = true
      message.value = cause instanceof Error ? cause.message : 'Could not save proxy settings.'
    } finally {
      saving.value = false
    }
  }
  function editAssignment(assignment: ProxyAssignment) {
    if (!canEditAssignments.value) return
    editingPrincipal.value = assignment.principal_property_id
    proxyPrincipal.value = assignment.principal_property_id
    proxyScope.value = assignment.proxy_scope
    proxyChoice.value = assignment.is_president ? 'president' : 'owner'
    proxyTarget.value = assignment.proxy_property_id ?? ''
    assignmentDialogOpen.value = true
  }
  function openNewAssignment() {
    if (!canAddAssignments.value) return
    cancelEdit()
    proxyScope.value = props.votingEnabled ? 'voting' : 'quorum_only'
    assignmentDialogOpen.value = true
  }
  function closeAssignmentDialog() {
    assignmentDialogOpen.value = false
    cancelEdit()
  }
  function cancelEdit() {
    editingPrincipal.value = null
    proxyPrincipal.value = ''
    proxyTarget.value = ''
    proxyChoice.value = 'owner'
    proxyScope.value = props.votingEnabled ? 'voting' : 'quorum_only'
  }
  function requestDelete(assignment: ProxyAssignment) {
    deleteAssignment.value = assignment
  }
  async function deleteProxy() {
    const assignment = deleteAssignment.value
    if (!assignment || !canEditAssignments.value) return
    deleting.value = true
    message.value = ''
    messageIsError.value = false
    try {
      await api(`/elections/${props.electionId}/proxies/${assignment.principal_property_id}`, {
        method: 'DELETE',
      })
      deleteAssignment.value = null
      if (editingPrincipal.value === assignment.principal_property_id) cancelEdit()
      message.value = 'Proxy assignment deleted.'
      await load()
    } catch (cause) {
      messageIsError.value = true
      message.value =
        cause instanceof Error ? cause.message : 'Could not delete this proxy assignment.'
    } finally {
      deleting.value = false
    }
  }
  function enablePresidentOverride() {
    presidentOverrideDialog.value = false
    presidentOverrideEnabled.value = true
  }
  function cancelPresidentOverride() {
    presidentProperty.value = election.value?.president_property_id ?? ''
    presidentOverrideEnabled.value = false
  }
</script>

<style scoped>
  .proxy-workspace {
    display: grid;
    gap: 22px;
    max-width: 1040px;
    margin: 4px auto 0;
  }
  .proxy-empty-state {
    max-width: 640px;
    margin: 12px auto;
    padding: 34px 30px;
    border: 1px solid #dfe9e0;
    border-radius: 18px;
    background: linear-gradient(145deg, #f7faf6, #fff);
    text-align: center;
  }
  .proxy-empty-icon,
  .proxy-intro-icon {
    display: grid;
    place-items: center;
    flex: 0 0 auto;
    width: 54px;
    height: 54px;
    margin: 0 auto 18px;
    border-radius: 16px;
    background: #e8f1e9;
    color: #47765b;
  }
  .proxy-empty-state h3,
  .proxy-intro h3 {
    margin: 6px 0 8px;
    color: #293d33;
    font-size: 20px;
  }
  .proxy-empty-state p {
    max-width: 460px;
    margin: 0 auto 22px;
    color: #748078;
    line-height: 1.6;
  }
  .proxy-intro {
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 22px 24px;
    border: 1px solid #e1e9e0;
    border-radius: 17px;
    background: #f7faf6;
  }
  .proxy-intro-icon {
    margin: 0;
  }
  .proxy-intro h3 {
    margin: 3px 0 4px;
  }
  .proxy-intro p,
  .president-panel-summary {
    margin: 0;
    color: #748078;
    line-height: 1.55;
  }
  .proxy-assignment-list {
    display: grid;
    gap: 10px;
  }
  .proxy-list-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .proxy-list-heading h3 {
    margin: 4px 0 0;
    color: #293d33;
    font-size: 18px;
  }
  .assignment-toolbar {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 8px;
  }
  .print-report-title {
    display: none;
  }
  .proxy-count {
    display: grid;
    place-items: center;
    min-width: 30px;
    height: 30px;
    padding: 0 8px;
    border-radius: 10px;
    background: #edf3ed;
    color: #4d715a;
    font-size: 12px;
    font-weight: 700;
  }
  .proxy-card-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: stretch;
    gap: 16px;
  }
  .president-expansion {
    background: transparent;
  }
  .president-expansion-panel {
    overflow: hidden;
    border: 1px solid #e1e8e1 !important;
    border-radius: 17px !important;
    box-shadow: 0 5px 18px #26443509 !important;
  }
  .president-panel-heading {
    display: flex;
    align-items: center;
    gap: 16px;
    min-width: 0;
    padding: 3px 0;
  }
  .president-panel-heading h3 {
    margin: 0 0 4px;
    color: #293d33;
    font-size: 18px;
  }
  .president-panel-summary {
    overflow-wrap: anywhere;
    font-size: 13px;
  }
  .president-panel-content {
    padding-bottom: 8px;
  }
  .president-expansion :deep(.v-expansion-panel-title) {
    min-height: 88px;
    padding: 16px 24px;
  }
  .president-expansion :deep(.v-expansion-panel-text__wrapper) {
    padding: 0 24px 20px;
  }
  .proxy-add-fab {
    position: fixed !important;
    right: 24px;
    bottom: 24px;
    z-index: 5;
  }
  .proxy-card-step {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 0;
  }

  .proxy-card-step .eyebrow {
    margin: 0;
  }
  .president-lock-panel {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 20px;
    padding: 13px;
    border: 1px solid #e1e8e1;
    border-radius: 13px;
    background: #f8faf7;
  }
  .president-lock-icon {
    display: grid;
    place-items: center;
    flex: 0 0 auto;
    width: 38px;
    height: 38px;
    border-radius: 11px;
    background: #e9f1e9;
    color: #55735d;
  }
  .president-lock-copy {
    display: grid;
    min-width: 0;
    flex: 1;
    gap: 3px;
  }
  .president-lock-copy .eyebrow {
    margin: 0;
    font-size: 9px;
  }
  .president-lock-copy strong {
    overflow-wrap: anywhere;
    color: #304238;
    font-size: 14px;
  }
  .president-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-top: 16px;
  }
  .proxy-override-note {
    display: flex;
    align-items: flex-start;
    gap: 7px;
    margin-top: 12px;
    color: #7a6850;
    font-size: 12px;
    line-height: 1.45;
  }
  .proxy-hint {
    display: flex;
    align-items: flex-start;
    gap: 7px;
    margin: 8px 0 0;
    color: #7a8178;
    font-size: 12px;
    line-height: 1.45;
  }
  .proxy-locked-state {
    display: flex;
    align-items: center;
    gap: 9px;
    margin-top: 14px;
    padding: 13px 15px;
    border: 1px solid #e7e9e4;
    border-radius: 12px;
    background: #f7f8f5;
    color: #737c74;
    font-size: 13px;
    line-height: 1.45;
  }
  @media (max-width: 700px) {
    .proxy-empty-state {
      padding: 28px 20px;
    }
    .proxy-intro {
      align-items: flex-start;
      padding: 18px;
    }
    .proxy-intro-icon {
      width: 46px;
      height: 46px;
      border-radius: 14px;
    }
    .president-lock-panel {
      align-items: flex-start;
      flex-wrap: wrap;
    }
    .president-lock-panel > .v-btn {
      margin-left: 50px;
    }
    .assignment-toolbar {
      justify-content: flex-start;
    }
  }
</style>
