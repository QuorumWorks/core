<template>
  <v-container class="page-wrap py-9 py-md-12">
    <v-alert
      v-if="adminVoterMode"
      type="info"
      variant="tonal"
      class="admin-voter-banner mb-5"
      role="status"
    >
      <div class="admin-voter-banner-content">
        <div>
          <strong>Voting as a homeowner</strong>
          <div>Your admin ballot page is still open in the other tab.</div>
        </div>
        <v-btn
          color="primary"
          variant="outlined"
          prepend-icon="mdi-arrow-left"
          @click="returnToAdmin"
        >
          Back to admin
        </v-btn>
      </div>
    </v-alert>
    <v-btn
      v-if="ballot"
      :to="electionRoute"
      prepend-icon="mdi-arrow-left"
      variant="text"
      color="primary"
      class="mb-6"
    >
      Back to election
    </v-btn>
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      class="mb-5"
    >
      {{ error }}
    </v-alert>
    <template v-if="ballot">
      <div class="section-heading mb-7">
        <div>
          <div class="eyebrow">{{ ballot.status === 'open' ? 'VOTING IS OPEN' : 'BALLOT' }}</div>
          <h2>{{ ballot.name }}</h2>
        </div>
        <span
          class="status-pill"
          :class="`status-${ballot.status}`"
        >
          {{ ballot.status }}
        </span>
      </div>

      <template v-if="ballot.status === 'open'">
        <v-expand-transition>
          <v-alert
            v-if="countdown"
            type="warning"
            variant="tonal"
            density="comfortable"
            class="mb-5"
          >
            <strong>This vote closes in {{ countdown }}.</strong>
            <div class="inactivity-note">
              This page returns to the election after 2 minutes without activity.
            </div>
          </v-alert>
        </v-expand-transition>
        <v-alert
          v-if="registrationMismatchAddress"
          type="error"
          variant="tonal"
          class="mb-5"
        >

          You are already registered for address {{ registrationMismatchAddress }}. You cannot
          change to another address.

</v-alert>
        <v-alert
          v-if="ownVoteRecorded"
          type="success"
          variant="tonal"
          class="mb-5"
        >
          Vote recorded.
        </v-alert>
        <VoterAddressVerification
          v-if="propertyId && !hasVotingAuthorization"
          :election-id="ballot.election_id"
          :property-id="propertyId"
          :property-address="selectedProperty?.address ?? 'this property'"
          @verified="setVoterVerification"
        />
        <div class="ballot-voting-layout">
          <BallotVoterPanel
            v-model="selectedVotePropertyIds"
            v-model:property-id="propertyId"
            :ballot-id="ballot.id"
            :refresh-key="voterStatusRefresh"
            :property-address="selectedProperty?.address"
            :property-code="propertyCode"
            :is-admin="false"
            :can-vote="canVote"
            :can-submit="canCastVote"
            :properties="properties"
            @proxy-loading="proxyVotersLoading = $event"
            @proxy-count="delegatedProxyCount = $event"
            @own-vote-status="ownVoteRecorded = $event"
          />
          <div class="ballot-vote-main">
            <v-alert
              v-if="voteMessage && !ownVoteRecorded"
              type="success"
              variant="tonal"
              class="mb-5"
            >
              {{ voteMessage }}
            </v-alert>
            <v-alert
              v-if="voteError"
              type="error"
              variant="tonal"
              class="mb-5"
            >
              {{ voteError }}
            </v-alert>
            <v-alert
              v-if="canCastVote && delegatedProxyCount > 0"
              type="info"
              variant="tonal"
              class="mb-5"
            >
              Select the properties you are voting for on the left. The same answers will be
              submitted for each checked property.
            </v-alert>
            <div
              v-for="question in questions"
              :key="question.id"
              class="question-card mb-4"
            >
              <h3>{{ question.prompt }}</h3>
              <div class="muted mb-3">Select up to {{ question.max_selections }}</div>
              <template v-if="question.max_selections > 1">
                <v-checkbox
                  v-for="option in question.options"
                  :key="option.id"
                  v-model="answers[question.id]"
                  :value="option.id"
                  :label="option.label"
                  :disabled="!canChooseAnswers"
                  hide-details
                />
              </template>
              <v-radio-group
                v-else
                v-model="answers[question.id][0]"
                :disabled="!canChooseAnswers"
                hide-details
              >
                <v-radio
                  v-for="option in question.options"
                  :key="option.id"
                  :label="option.label"
                  :value="option.id"
                />
              </v-radio-group>
            </div>
            <div class="d-flex justify-end">
              <v-btn
                color="primary"
                size="large"
                :loading="saving"
                :disabled="!canCastVote || !validVote || proxyVotersLoading"
                @click="submitVote"
              >
                Submit vote
              </v-btn>
            </div>
          </div>
        </div>
      </template>

      <template v-else>
        <v-alert
          type="success"
          variant="tonal"
          class="mb-5"
        >
          This ballot is closed. Results are available to authorized representatives.
        </v-alert>
        <v-alert
          v-if="resultError"
          type="info"
          class="mb-4"
        >
          {{ resultError }}
        </v-alert>
        <ElectionOfficialCodeEntry
          v-if="ballot.result_official_code_available"
          :ballot-id="ballot.id"
          class="mb-5"
        />
        <div
          v-for="result in results"
          :key="result.question"
          class="question-card mb-4"
        >
          <h3>{{ result.question }} · Top {{ result.maxSelections }}</h3>
          <BallotResultsChart
            :options="result.options"
            :max-selections="result.maxSelections"
          />
          <div class="eyebrow mt-4">ANONYMOUS RAW BALLOTS</div>
          <div
            v-for="(selection, index) in result.ballots"
            :key="index"
            class="raw-row"
          >
            {{ selection.join(' · ') || 'No selection' }}
          </div>
        </div>
      </template>
    </template>
  </v-container>
</template>

<script setup lang="ts">
  import { computed, onUnmounted, reactive, ref, watch } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { api, type Ballot } from '../../api'
  import { getRememberedPropertyId, rememberPropertyId } from '../../utils/rememberedProperties'
  import BallotVoterPanel from './components/BallotVoterPanel.vue'
  import VoterAddressVerification from '../../components/VoterAddressVerification.vue'
  import BallotResultsChart from '../../components/BallotResultsChart.vue'
  import ElectionOfficialCodeEntry from './components/ElectionOfficialCodeEntry.vue'
  import { buildInfo } from '../../buildInfo'
  import { getVoterVerification, saveVoterVerification } from '../../utils/voterVerification'

  type Option = { id: string; label: string; position: number }
  type Question = { id: string; prompt: string; max_selections: number; options: Option[] }
  type Property = { id: string; address: string }
  type BallotDetails = Ballot & {
    election_id: string
    timezone: string | null
    result_official_code_available: boolean
  }
  type Result = {
    question: string
    maxSelections: number
    options: Array<{ label: string; votes: number }>
    ballots: string[][]
  }

  const route = useRoute()
  const router = useRouter()
  const adminVoterMode = computed(() => route.query.adminVote === '1')
  const ballot = ref<BallotDetails | null>(null)
  const questions = ref<Question[]>([])
  const properties = ref<Property[]>([])
  const answers = reactive<Record<string, string[]>>({})
  const propertyId = ref('')
  const homeownerCodePropertyId = ref('')
  const verificationToken = ref('')
  const selectedVotePropertyIds = ref<string[]>([])
  const error = ref('')
  const registrationMismatchAddress = ref('')
  const voteError = ref('')
  const voteMessage = ref('')
  const resultError = ref('')
  const saving = ref(false)
  const proxyVotersLoading = ref(false)
  const delegatedProxyCount = ref(0)
  const ownVoteRecorded = ref(false)
  const voterStatusRefresh = ref(0)
  const results = ref<Result[]>([])
  const clockNow = ref(Date.now())
  const statusPollEvents = [
    'pointerdown',
    'pointermove',
    'keydown',
    'scroll',
    'touchstart',
    'wheel',
    'input',
  ] as const
  let statusPollTimer: ReturnType<typeof setInterval> | undefined
  let countdownTimer: ReturnType<typeof setInterval> | undefined
  let inactivityTimer: ReturnType<typeof setTimeout> | undefined
  let statusPolling = false

  const propertyCode = computed(() =>
    typeof route.query.propertyCode === 'string' ? route.query.propertyCode : '',
  )
  const propertyIdQuery = computed(() =>
    typeof route.query.propertyId === 'string' ? route.query.propertyId : '',
  )
  const selectedProperty = computed(() =>
    properties.value.find((property) => property.id === propertyId.value),
  )
  const canVote = computed(
    () =>
      ballot.value?.status === 'open' &&
      (!ballot.value.close_at || Date.parse(ballot.value.close_at) > clockNow.value),
  )
  const homeownerCodeMatches = computed(() =>
    Boolean(
      propertyCode.value && propertyId.value && homeownerCodePropertyId.value === propertyId.value,
    ),
  )
  const hasVotingAuthorization = computed(
    () => homeownerCodeMatches.value || Boolean(verificationToken.value),
  )
  const canCastVote = computed(() => canVote.value && hasVotingAuthorization.value)
  const canChooseAnswers = computed(
    () =>
      canCastVote.value && selectedVotePropertyIds.value.length > 0 && questions.value.length > 0,
  )
  const electionRoute = computed(() => ({
    path: `/elections/${ballot.value?.election_id}`,
    query: propertyCode.value
      ? { propertyCode: propertyCode.value }
      : propertyId.value
        ? { propertyId: propertyId.value }
        : undefined,
  }))
  const adminBallotRoute = computed(
    () => `/admin/ballots/${encodeURIComponent(String(route.params.id))}`,
  )
  const countdown = computed(() => {
    const closeAt = ballot.value?.close_at ? Date.parse(ballot.value.close_at) : Number.NaN
    if (!Number.isFinite(closeAt)) return ''
    const secondsLeft = Math.max(0, Math.ceil((closeAt - clockNow.value) / 1000))
    if (!secondsLeft) return 'Closing now'
    const hours = Math.floor(secondsLeft / 3600)
    const minutes = Math.floor((secondsLeft % 3600) / 60)
    const seconds = secondsLeft % 60
    return hours
      ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
      : `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  })
  const validVote = computed(() => {
    if (!canVote.value || !properties.value.some((property) => property.id === propertyId.value))
      return false
    if (
      !selectedVotePropertyIds.value.length ||
      selectedVotePropertyIds.value.some(
        (id) => !properties.value.some((property) => property.id === id),
      )
    )
      return false
    return (
      questions.value.length > 0 &&
      questions.value.every((question) => {
        const selected = answers[question.id] ?? []
        const allowed = new Set(question.options.map((option) => option.id))
        return (
          selected.length > 0 &&
          selected.length <= question.max_selections &&
          new Set(selected).size === selected.length &&
          selected.every((optionId) => allowed.has(optionId))
        )
      })
    )
  })

  watch(propertyId, (id) => {
    if (id && ballot.value && properties.value.some((property) => property.id === id)) {
      rememberPropertyId(ballot.value.election_id, id)
      verificationToken.value = getVoterVerification(ballot.value.election_id, id)?.token ?? ''
    } else {
      verificationToken.value = ''
    }
  })
  watch(
    selectedVotePropertyIds,
    (propertyIds) => {
      if (!propertyIds.length) for (const question of questions.value) answers[question.id] = []
    },
    { deep: true },
  )
  watch(() => [route.params.id, route.query.propertyCode, route.query.propertyId], loadBallot, {
    immediate: true,
  })
  watch(
    () => [ballot.value?.id, ballot.value?.status, ballot.value?.result_official_code_available],
    syncVoterTimers,
    { immediate: true },
  )
  document.addEventListener('visibilitychange', refreshStatusWhenVisible)
  window.addEventListener('focus', refreshStatusWhenVisible)
  onUnmounted(() => {
    stopVoterTimers()
    document.removeEventListener('visibilitychange', refreshStatusWhenVisible)
    window.removeEventListener('focus', refreshStatusWhenVisible)
  })

  async function loadBallot() {
    const id = String(route.params.id)
    error.value = ''
    resultError.value = ''
    registrationMismatchAddress.value = ''
    propertyId.value = ''
    homeownerCodePropertyId.value = ''
    verificationToken.value = ''
    selectedVotePropertyIds.value = []
    try {
      const payload = await api<{ ballot: BallotDetails; questions: Question[] }>(
        `/public/ballots/${id}`,
      )
      ballot.value = payload.ballot
      questions.value = payload.questions
      for (const question of questions.value) answers[question.id] = []
      if (ballot.value.status === 'open') {
        const election = await api<{ properties: Property[] }>(
          `/public/elections/${ballot.value.election_id}`,
        )
        properties.value = election.properties
        let codePropertyId = ''
        if (propertyCode.value) {
          const homeowner = await api<{ property: { id: string } }>(
            `/public/elections/${ballot.value.election_id}/property-code/${encodeURIComponent(propertyCode.value)}`,
          )
          codePropertyId = homeowner.property.id
          homeownerCodePropertyId.value = codePropertyId
        }
        const rememberedId = getRememberedPropertyId(ballot.value.election_id)
        const lockedProperty =
          properties.value.find((property) => property.id === rememberedId) ??
          properties.value.find((property) => property.id === propertyIdQuery.value)
        if (lockedProperty) {
          propertyId.value = lockedProperty.id
          if (codePropertyId && codePropertyId !== lockedProperty.id)
            registrationMismatchAddress.value = lockedProperty.address
        } else if (codePropertyId) {
          propertyId.value = codePropertyId
        }
      } else {
        properties.value = []
        try {
          results.value = (
            await api<{ results: Result[] }>(`/public/ballots/${id}/results`)
          ).results
        } catch (cause) {
          resultError.value = isAuthorizationError(cause) ? '' : 'Could not load ballot results.'
        }
      }
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load ballot.'
    }
  }

  async function submitVote() {
    if (!ballot.value || !validVote.value) return
    saving.value = true
    voteError.value = ''
    voteMessage.value = ''
    const selections = questions.value.map((question) => ({
      questionId: question.id,
      optionIds: answers[question.id] ?? [],
    }))
    const targets = [...selectedVotePropertyIds.value]
    try {
      await api(`/public/ballots/${ballot.value.id}/votes`, {
        method: 'POST',
        body: JSON.stringify({
          propertyIds: targets,
          actorPropertyId: propertyId.value,
          homeownerCode: homeownerCodeMatches.value ? propertyCode.value : undefined,
          verificationToken: homeownerCodeMatches.value
            ? undefined
            : verificationToken.value || undefined,
          frontendVersion: buildInfo.value.frontendVersion,
          frontendGitHash: buildInfo.value.frontendGitHash,
          selections,
        }),
      })
      if (targets.length) {
        for (const question of questions.value) answers[question.id] = []
        voterStatusRefresh.value += 1
        voteMessage.value = `${targets.length} vote${targets.length === 1 ? '' : 's'} recorded.`
      }
    } catch (cause) {
      voteError.value = cause instanceof Error ? cause.message : 'Could not submit the votes.'
    } finally {
      saving.value = false
    }
  }

  function setVoterVerification(value: { token: string; expiresAt: string }) {
    if (!ballot.value || !propertyId.value) return
    verificationToken.value = value.token
    saveVoterVerification(ballot.value.election_id, propertyId.value, value)
  }

  function isAuthorizationError(cause: unknown) {
    return (
      cause instanceof Error && /unauthori[sz]ed|forbidden|\b(?:401|403)\b/i.test(cause.message)
    )
  }

  function returnToAdmin() {
    window.close()
    window.setTimeout(() => {
      if (!window.closed) void router.replace(adminBallotRoute.value)
    }, 100)
  }

  function syncVoterTimers() {
    stopVoterTimers()
    if (ballot.value?.status === 'closed') {
      if (!ballot.value.result_official_code_available)
        statusPollTimer = setInterval(() => void pollStatus(), 5_000)
      return
    }
    if (ballot.value?.status !== 'open') return
    countdownTimer = setInterval(() => {
      clockNow.value = Date.now()
    }, 1_000)
    statusPollTimer = setInterval(() => void pollStatus(), 5_000)
    resetInactivityTimer()
    for (const eventName of statusPollEvents)
      window.addEventListener(eventName, resetInactivityTimer, { passive: true })
  }

  function stopVoterTimers() {
    if (statusPollTimer) clearInterval(statusPollTimer)
    if (countdownTimer) clearInterval(countdownTimer)
    if (inactivityTimer) clearTimeout(inactivityTimer)
    statusPollTimer = undefined
    countdownTimer = undefined
    inactivityTimer = undefined
    for (const eventName of statusPollEvents)
      window.removeEventListener(eventName, resetInactivityTimer)
  }

  function refreshStatusWhenVisible() {
    if (document.visibilityState === 'visible' && ballot.value?.status === 'closed')
      void pollStatus()
  }

  function resetInactivityTimer() {
    if (inactivityTimer) clearTimeout(inactivityTimer)
    inactivityTimer = setTimeout(() => {
      stopVoterTimers()
      void router.replace(electionRoute.value)
    }, 120_000)
  }

  async function pollStatus() {
    if (!ballot.value || statusPolling) return
    statusPolling = true
    try {
      const response = await api<{
        ballot: {
          status: 'open' | 'closed'
          close_at: string | null
          result_official_code_available: boolean
        }
      }>(`/public/ballots/${ballot.value.id}/status`, { cache: 'no-store' })
      const wasOpen = ballot.value.status === 'open'
      ballot.value = {
        ...ballot.value,
        status: response.ballot.status,
        close_at: response.ballot.close_at,
        result_official_code_available: response.ballot.result_official_code_available,
      }
      if (wasOpen && response.ballot.status === 'closed') {
        try {
          results.value = (
            await api<{ results: Result[] }>(`/public/ballots/${ballot.value.id}/results`)
          ).results
        } catch (cause) {
          resultError.value = isAuthorizationError(cause) ? '' : 'Could not load ballot results.'
        }
      }
    } catch {
      // Keep the ballot page available after a temporary status polling failure.
    } finally {
      statusPolling = false
    }
  }
</script>

<style scoped>
  .admin-voter-banner-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .ballot-voting-layout {
    display: grid;
    grid-template-columns: minmax(240px, 310px) minmax(0, 1fr);
    align-items: start;
    gap: 22px;
  }
  .ballot-vote-main {
    min-width: 0;
  }
  .question-card {
    padding: 22px;
    border: 1px solid #e2e8e1;
    border-radius: 14px;
    background: white;
  }
  .question-card h3 {
    margin-bottom: 16px;
    color: #2d4339;
    font-family: 'Playfair Display', serif;
    font-size: 20px;
  }
  .result-row,
  .raw-row {
    display: flex;
    justify-content: space-between;
    padding: 10px 0;
    border-bottom: 1px solid #edf0ec;
    color: #607168;
    font-size: 13px;
  }
  .raw-row {
    justify-content: flex-start;
    color: #76827b;
    font-size: 12px;
  }
  .inactivity-note {
    margin-top: 4px;
    font-size: 12px;
  }
  @media (max-width: 760px) {
    .admin-voter-banner-content {
      align-items: stretch;
      flex-direction: column;
    }
    .ballot-voting-layout {
      grid-template-columns: 1fr;
    }
  }
</style>
