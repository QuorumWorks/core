<template>
  <v-container class="page-wrap py-9 py-md-12">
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
          <div class="eyebrow">
            {{ ballot.status === 'open' ? 'VOTING IS OPEN' : 'BALLOT WORKSPACE' }}
          </div>
          <h2>{{ ballot.name }}</h2>
        </div>
        <span
          class="status-pill"
          :class="`status-${ballot.status}`"
        >
          {{ ballot.status }}
        </span>
      </div>

      <template v-if="ballot.status === 'draft'">
        <div
          v-for="(question, index) in editableQuestions"
          :key="question.key"
          class="question-card mb-4"
        >
          <div class="d-flex align-center">
            <div class="eyebrow">QUESTION {{ index + 1 }}</div>
            <v-spacer />
            <v-btn
              icon="mdi-delete-outline"
              variant="text"
              color="error"
              aria-label="Remove question"
              :disabled="editableQuestions.length === 1"
              @click="editableQuestions.splice(index, 1)"
            />
          </div>
          <v-text-field
            v-model="question.prompt"
            label="Question"
            class="mt-3"
          />
          <OptionListEditor v-model="question.options" />
          <v-text-field
            v-model.number="question.maxSelections"
            label="Maximum selections"
            type="number"
            min="1"
          />
        </div>
        <div class="d-flex ga-2">
          <v-btn
            variant="outlined"
            color="primary"
            prepend-icon="mdi-plus"
            :disabled="!canAddQuestion"
            @click="addQuestion"
          >
            Add question
          </v-btn>
          <v-spacer />
          <v-btn
            color="primary"
            prepend-icon="mdi-content-save-outline"
            :disabled="!validQuestions"
            :loading="saving"
            @click="saveQuestions"
          >
            Save questions
          </v-btn>
        </div>
        <div class="question-card mt-5">
          <div class="eyebrow mb-3">CLOSE SCHEDULE</div>
          <div class="schedule-grid">
            <v-text-field
              v-model="closeAt"
              label="Close at"
              type="datetime-local"
            />
            <v-text-field
              v-model="timezone"
              label="IANA timezone"
              placeholder="America/Denver"
            />
          </div>
          <div class="d-flex justify-end">
            <v-btn
              variant="text"
              color="primary"
              :disabled="!validSchedule"
              :loading="saving"
              @click="saveSchedule"
            >
              Save schedule
            </v-btn>
          </div>
        </div>
        <div class="d-flex justify-end mt-5">
          <v-btn
            color="primary"
            prepend-icon="mdi-play"
            :disabled="!validQuestions || !validSchedule"
            :loading="saving"
            @click="openBallot"
          >
            Open ballot
          </v-btn>
        </div>
      </template>

      <template v-else-if="ballot.status === 'open'">
        <div
          v-if="ballot.close_at"
          class="muted mb-5"
        >

          Scheduled close:
          {{
            new Date(ballot.close_at).toLocaleString(undefined, {
              timeZone: ballot.timezone ?? undefined,
            })
          }}
          · {{ ballot.timezone }}
        </div>
        <v-card
          variant="outlined"
          class="homeowner-vote-card mb-6 pa-4 pa-md-5"
        >
          <div class="homeowner-vote-copy">
            <div class="eyebrow">HOMEOWNER ACCESS</div>
            <h3>Are you also voting as a homeowner?</h3>
            <p>
              Open this ballot in a new tab and verify your property with its homeowner code or the
              contact information on file.
            </p>
          </div>
          <v-btn
            color="primary"
            prepend-icon="mdi-home-account"
            @click="openHomeownerBallot"
          >
            Vote as a homeowner
          </v-btn>
        </v-card>
        <v-alert
          v-if="homeownerTabBlocked"
          type="warning"
          variant="tonal"
          class="mb-5"
        >

          Your browser blocked the new tab.
          <a
            :href="homeownerBallotUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open the homeowner ballot
          </a>
          .

</v-alert>
        <slot
          name="open-ballot-actions"
          :ballot="ballot"
        />
        <OpenVoteMonitor
          :ballot-id="ballot.id"
          @closed="loadBallot"
        />
      </template>

      <template v-else>
        <div class="closed-ballot-report">
          <div class="report-heading">
            <div>
              <div class="eyebrow">CLOSED BALLOT REPORT</div>
              <h2>{{ ballot.name }}</h2>
            </div>
            <v-btn
              class="no-print"
              color="primary"
              prepend-icon="mdi-file-pdf-box"
              :disabled="!voterSummaryReady"
              @click="printReport"
            >
              Print / Save PDF
            </v-btn>
          </div>
          <ElectionOfficialAccess :ballot-id="ballot.id" />
          <ClosedBallotVoterSummary
            :ballot-id="ballot.id"
            @loaded="setClosedVoters"
          />
          <section
            v-if="buildProvenance.length"
            class="build-provenance mb-5"
          >
            <div class="eyebrow">CODE BUILDS THAT RECORDED VOTES</div>
            <div class="provenance-table-wrap">
              <table class="provenance-table">
                <thead>
                  <tr>
                    <th>App</th>
                    <th>Backend</th>
                    <th>Server git</th>
                    <th>Frontend</th>
                    <th>Frontend git</th>
                    <th>Votes</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="build in buildProvenance"
                    :key="`${build.version}-${build.serverVersion}-${build.serverGitHash}-${build.frontendVersion}-${build.frontendGitHash}`"
                  >
                    <td>{{ build.version }}</td>
                    <td>{{ build.serverVersion }}</td>
                    <td>
                      <a
                        v-if="githubCommitUrl(build.serverGitHash)"
                        :href="githubCommitUrl(build.serverGitHash)"
                        target="_blank"
                        rel="noopener"
                      >
                        {{ build.serverGitHash }}
                      </a>
                      <span v-else>{{ build.serverGitHash }}</span>
                    </td>
                    <td>{{ build.frontendVersion }}</td>
                    <td>
                      <a
                        v-if="githubCommitUrl(build.frontendGitHash)"
                        :href="githubCommitUrl(build.frontendGitHash)"
                        target="_blank"
                        rel="noopener"
                      >
                        {{ build.frontendGitHash }}
                      </a>
                      <span v-else>{{ build.frontendGitHash }}</span>
                    </td>
                    <td>{{ build.votes }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
          <v-alert
            v-if="resultError"
            type="info"
            class="mb-4"
          >
            {{ resultError }}
          </v-alert>
          <div class="eyebrow results-heading">RAW ANONYMOUS RESULTS</div>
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
        </div>
      </template>
    </template>
    <v-dialog
      v-model="confirmNoAttendance"
      max-width="520"
    >
      <v-card>
        <v-card-title>Open ballot without check-ins?</v-card-title>
        <v-card-text>
          No homeowners are checked in for this Hosted event. Opening the ballot still makes it
          available to every eligible homeowner. Do you want to continue?
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            @click="confirmNoAttendance = false"
          >
            Go back
          </v-btn>
          <v-btn
            color="primary"
            :loading="saving"
            @click="performOpenBallot"
          >
            Open ballot
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { useRoute } from 'vue-router'
  import { api, type Ballot } from '../../../api'
  import { isoToZonedInput, zonedInputToIso } from '../../../datetime.js'
  import OptionListEditor from './components/OptionListEditor.vue'
  import OpenVoteMonitor from './components/OpenVoteMonitor.vue'
  import ClosedBallotVoterSummary from './components/ClosedBallotVoterSummary.vue'
  import ElectionOfficialAccess from './components/ElectionOfficialAccess.vue'
  import BallotResultsChart from '../../../components/BallotResultsChart.vue'
  import { getTopVoteGroups } from '../../../components/ballotRanking'
  import { buildInfo } from '../../../buildInfo'

  type Option = { id: string; label: string; position: number }
  type Question = { id: string; prompt: string; max_selections: number; options: Option[] }
  type Editable = { key: number; prompt: string; options: string[]; maxSelections: number }
  type BallotDetails = Ballot & { election_id: string; timezone: string | null }
  type Result = {
    question: string
    maxSelections: number
    options: Array<{ label: string; votes: number }>
    ballots: string[][]
  }
  type BuildProvenance = {
    version: string
    serverVersion: string
    frontendVersion: string
    serverGitHash: string
    frontendGitHash: string
    votes: number
  }

  const route = useRoute()
  const ballot = ref<BallotDetails | null>(null)
  const homeownerTabBlocked = ref(false)
  const confirmNoAttendance = ref(false)
  const editableQuestions = ref<Editable[]>([])
  const closeAt = ref('')
  const timezone = ref(Intl.DateTimeFormat().resolvedOptions().timeZone)
  const error = ref('')
  const resultError = ref('')
  const saving = ref(false)
  const results = ref<Result[]>([])
  const buildProvenance = ref<BuildProvenance[]>([])
  const closedVoters = ref<Array<{ address: string; submittedByProxy: boolean }>>([])
  const voterSummaryReady = ref(false)
  const voterSummaryError = ref('')
  let nextKey = 1

  const electionRoute = computed(() => `/admin/elections/${ballot.value?.election_id}/ballots`)
  const homeownerBallotUrl = computed(() =>
    ballot.value
      ? `${window.location.origin}/ballots/${encodeURIComponent(ballot.value.id)}?adminVote=1`
      : '',
  )
  const validQuestions = computed(
    () => editableQuestions.value.length > 0 && editableQuestions.value.every(isValidQuestion),
  )
  const canAddQuestion = computed(
    () => editableQuestions.value.length === 0 || editableQuestions.value.every(isValidQuestion),
  )
  const validSchedule = computed(() => {
    if (!closeAt.value) return true
    if (!isValidTimezone(timezone.value)) return false
    try {
      return Date.parse(zonedInputToIso(closeAt.value, timezone.value)) > Date.now()
    } catch {
      return false
    }
  })

  function isValidQuestion(question: Editable) {
    const options = question.options.map((value) => value.trim()).filter(Boolean)
    return (
      Boolean(question.prompt.trim()) &&
      options.length >= 2 &&
      Number.isInteger(question.maxSelections) &&
      question.maxSelections >= 1 &&
      question.maxSelections <= options.length
    )
  }

  function isValidTimezone(value: string) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: value }).format()
      return Boolean(value.trim())
    } catch {
      return false
    }
  }

  function addQuestion() {
    if (!canAddQuestion.value) return
    editableQuestions.value.push({
      key: nextKey++,
      prompt: '',
      options: ['', ''],
      maxSelections: 1,
    })
  }

  function openHomeownerBallot() {
    homeownerTabBlocked.value = false
    const voterTab = window.open(homeownerBallotUrl.value, '_blank')
    if (!voterTab) {
      homeownerTabBlocked.value = true
      return
    }
    voterTab.opener = null
  }

  async function loadBallot() {
    error.value = ''
    resultError.value = ''
    results.value = []
    buildProvenance.value = []
    closedVoters.value = []
    voterSummaryReady.value = false
    voterSummaryError.value = ''
    const id = String(route.params.id)
    try {
      const payload = await api<{ ballot: BallotDetails; questions: Question[] }>(`/ballots/${id}`)
      ballot.value = payload.ballot
      editableQuestions.value = payload.questions.map((question) => ({
        key: nextKey++,
        prompt: question.prompt,
        options: question.options.map((option) => option.label),
        maxSelections: question.max_selections,
      }))
      timezone.value = ballot.value.timezone ?? timezone.value
      closeAt.value = ballot.value.close_at
        ? isoToZonedInput(ballot.value.close_at, timezone.value)
        : ''
      if (ballot.value.status === 'closed') {
        try {
          const resultPayload = await api<{
            results: Result[]
            buildProvenance?: BuildProvenance[]
          }>(`/public/ballots/${id}/results`)
          results.value = resultPayload.results
          buildProvenance.value = resultPayload.buildProvenance ?? []
        } catch (cause) {
          resultError.value =
            cause instanceof Error ? cause.message : 'Could not load ballot results.'
        }
      }
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load ballot.'
    }
  }

  async function saveQuestions() {
    if (!ballot.value || !validQuestions.value) return
    saving.value = true
    try {
      await api(`/ballots/${ballot.value.id}/questions`, {
        method: 'PUT',
        body: JSON.stringify({
          questions: editableQuestions.value.map((question) => ({
            prompt: question.prompt,
            options: question.options.map((option) => option.trim()).filter(Boolean),
            maxSelections: question.maxSelections,
          })),
        }),
      })
      await loadBallot()
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not save questions.'
    } finally {
      saving.value = false
    }
  }

  async function saveSchedule() {
    if (!ballot.value || !validSchedule.value) return
    saving.value = true
    try {
      await api(`/ballots/${ballot.value.id}/schedule`, {
        method: 'PUT',
        body: JSON.stringify({
          closeAt: closeAt.value ? zonedInputToIso(closeAt.value, timezone.value) : null,
          timezone: timezone.value || null,
        }),
      })
      await loadBallot()
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not save schedule.'
    } finally {
      saving.value = false
    }
  }

  async function openBallot() {
    if (!ballot.value || !validQuestions.value || !validSchedule.value) return
    try {
      const { election } = await api<{
        election: {
          check_in_enabled?: number
          meeting_at?: string | null
          meeting_location?: string | null
          meeting_link?: string | null
        }
      }>(`/public/elections/${ballot.value.election_id}`)
      const isHostedEvent =
        election.check_in_enabled === 1 &&
        Boolean(election.meeting_at || election.meeting_location || election.meeting_link)
      if (isHostedEvent) {
        const { summary } = await api<{ summary: { entries: Array<{ source: string }> } }>(
          `/elections/${ballot.value.election_id}/check-in-summary`,
        )
        const hasPhysicalCheckIn = summary.entries.some(
          (entry) => entry.source === 'check-in' || entry.source === 'both',
        )
        if (!hasPhysicalCheckIn) {
          confirmNoAttendance.value = true
          return
        }
      }
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not check event attendance.'
      return
    }
    await performOpenBallot()
  }

  async function performOpenBallot() {
    if (!ballot.value || !validQuestions.value || !validSchedule.value) return
    confirmNoAttendance.value = false
    saving.value = true
    try {
      await api(`/ballots/${ballot.value.id}/open`, { method: 'POST' })
      await loadBallot()
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not open ballot.'
    } finally {
      saving.value = false
    }
  }

  function setClosedVoters(payload: {
    voters: Array<{ address: string; submittedByProxy: boolean }>
    error: string
  }) {
    closedVoters.value = payload.voters
    voterSummaryError.value = payload.error
    voterSummaryReady.value = true
  }

  function escapeHtml(value: unknown) {
    return String(value ?? 'unknown').replace(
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

  function githubCommitUrl(hash: string) {
    return /^[\da-f]{7,40}$/i.test(hash)
      ? `https://github.com/QuorumWorks/quorum-works-core/commit/${hash}`
      : undefined
  }

  function printReport() {
    if (!ballot.value || !voterSummaryReady.value) return
    const printWindow = window.open('', '_blank', 'width=1000,height=700')
    if (!printWindow) {
      error.value = 'Allow pop-ups for this site to print the ballot report.'
      return
    }

    const proxyVoteCount = closedVoters.value.filter((voter) => voter.submittedByProxy).length
    const info = buildInfo.value
    const voterRows = closedVoters.value
      .map(
        (voter) => `
    <tr><td>${escapeHtml(voter.address)}</td><td>${voter.submittedByProxy ? 'Proxy vote received' : 'Owner vote'}</td></tr>`,
      )
      .join('')
    const resultSections = results.value
      .map((result) => {
        const maxVotes = Math.max(0, ...result.options.map((option) => option.votes))
        const { winners, ties } = getTopVoteGroups(result.options, result.maxSelections)
        const optionRows = result.options
          .map((option) => {
            const leader = winners.has(option)
            const width = maxVotes > 0 ? (option.votes / maxVotes) * 100 : 0
            const marker = leader
              ? `<span class="leader">${ties.has(option) ? 'Tie' : 'Winner'}</span>`
              : ''
            return `<div class="option-row"><div class="option-label"><span>${escapeHtml(option.label)}${marker}</span><strong>${option.votes}</strong></div><div class="track"><span class="bar${leader ? ' leader-bar' : ''}" style="width:${width}%"></span></div></div>`
          })
          .join('')
        const ballots = result.ballots
          .map((selection) => `<li>${escapeHtml(selection.join(' · ') || 'No selection')}</li>`)
          .join('')
        return `<section class="question"><h2>${escapeHtml(result.question)} · Top ${result.maxSelections}</h2>${optionRows}<h3>Anonymous raw ballots</h3><ul>${ballots || '<li>No ballots recorded</li>'}</ul></section>`
      })
      .join('')
    const buildRows = buildProvenance.value
      .map(
        (build) =>
          `<tr><td>${escapeHtml(build.version)}</td><td>${escapeHtml(build.serverVersion)}</td><td>${printCommitHash(build.serverGitHash)}</td><td>${escapeHtml(build.frontendVersion)}</td><td>${printCommitHash(build.frontendGitHash)}</td><td>${build.votes}</td></tr>`,
      )
      .join('')
    const title = `${ballot.value.name} - Closed ballot report`
    printWindow.document.open()
    printWindow.document
      .write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
    <style>
      @page { size: letter; margin: 12mm; }
      * { box-sizing: border-box; }
      body { margin: 0; color: #304238; font: 10pt Arial, sans-serif; }
      h1 { margin: 0 0 18px; font-size: 20pt; }
      h2 { margin: 0 0 12px; font-size: 15pt; }
      h3 { margin: 18px 0 8px; font-size: 10pt; text-transform: uppercase; }
      .eyebrow { margin-bottom: 5px; color: #52675a; font-size: 8pt; font-weight: bold; letter-spacing: .08em; }
      .summary { margin-bottom: 22px; }
      .counts { display: flex; gap: 18px; margin: 8px 0 12px; font-weight: bold; }
      table { width: 100%; border-collapse: collapse; table-layout: fixed; }
      th, td { padding: 7px 9px; border: 1px solid #d9e2d9; text-align: left; vertical-align: top; overflow-wrap: anywhere; word-break: break-word; }
      th { background: #f1f5f0; font-size: 8pt; text-transform: uppercase; }
      .question { margin: 18px 0; padding: 14px; border: 1px solid #d9e2d9; border-radius: 8px; break-inside: auto; }
      .option-row { margin: 9px 0; break-inside: avoid; }
      .option-label { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 4px; }
      .leader { margin-left: 8px; color: #1f6842; font-size: 8pt; font-weight: bold; }
      .track { height: 8px; overflow: hidden; border-radius: 4px; background: #edf1ed; }
      .bar { display: block; height: 100%; background: #647d6b; }
      .leader-bar { background: #268357; }
      ul { margin: 0; padding-left: 20px; }
      li { padding: 3px 0; overflow-wrap: anywhere; }
      footer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #d9e2d9; color: #59685e; font-size: 8pt; }
    </style></head><body>
      <div class="eyebrow">CLOSED BALLOT REPORT</div><h1>${escapeHtml(ballot.value.name)}</h1>
      <section class="summary"><div class="eyebrow">VOTER PARTICIPATION</div><h2>Addresses that voted</h2>
        ${
          voterSummaryError.value
            ? `<p>Voter participation could not be loaded: ${escapeHtml(voterSummaryError.value)}</p>`
            : `<div class="counts"><span>${closedVoters.value.length} voted</span><span>${proxyVoteCount} proxy votes received</span></div>
            <table><thead><tr><th>Address</th><th>Vote type</th></tr></thead><tbody>${voterRows || '<tr><td colspan="2">No addresses recorded a vote.</td></tr>'}</tbody></table>`
        }
      </section>
      ${buildRows ? `<section class="summary"><div class="eyebrow">CODE BUILDS THAT RECORDED VOTES</div><table><thead><tr><th>App</th><th>Backend</th><th>Server git</th><th>Frontend</th><th>Frontend git</th><th>Votes</th></tr></thead><tbody>${buildRows}</tbody></table></section>` : ''}
      <div class="eyebrow">RAW ANONYMOUS RESULTS</div>${resultSections || '<p>No ballot results are available.</p>'}
      <footer>App ${escapeHtml(info.version)} | Backend ${escapeHtml(info.serverVersion)} | ${printCommitLink('Server git', info.serverGitHash)} | Frontend ${escapeHtml(info.frontendVersion)} | ${printCommitLink('Frontend git', info.frontendGitHash)}</footer>
    </body></html>`)
    printWindow.document.close()
    printWindow.addEventListener('afterprint', () => printWindow.close(), { once: true })
    window.setTimeout(() => {
      printWindow.focus()
      printWindow.print()
    }, 150)
  }

  watch(() => route.params.id, loadBallot, { immediate: true })
</script>

<style scoped>
  .homeowner-vote-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    border-color: #cfdbd2;
    background: #fff;
  }
  .homeowner-vote-copy {
    max-width: 640px;
  }
  .homeowner-vote-copy h3 {
    margin-top: 4px;
    color: #18372d;
    font-size: 17px;
  }
  .homeowner-vote-copy p {
    margin: 4px 0 0;
    color: #52665d;
    font-size: 13px;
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
  .report-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 20px;
  }
  .report-heading h2 {
    margin-top: 4px;
  }
  .results-heading {
    margin: 24px 0 12px;
  }
  .schedule-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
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
  .build-provenance {
    padding: 16px;
    border: 1px solid #e1e8e1;
    border-radius: 12px;
    background: #fff;
  }
  .provenance-table-wrap {
    overflow-x: auto;
    margin-top: 8px;
  }
  .provenance-table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
  }
  .provenance-table th,
  .provenance-table td {
    padding: 9px 10px;
    border-bottom: 1px solid #e9eee8;
    color: #405047;
    font-size: 12px;
    overflow-wrap: anywhere;
  }
  .provenance-table th {
    color: #66746b;
    font-size: 10px;
    text-transform: uppercase;
  }
  @media (max-width: 560px) {
    .homeowner-vote-card {
      align-items: stretch;
      flex-direction: column;
    }
    .schedule-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
