<template>
  <v-container class="page-wrap py-9 py-md-12">
    <v-btn
      to="/"
      prepend-icon="mdi-arrow-left"
      variant="text"
      color="primary"
      class="mb-6"
    >
      Home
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
      <div class="eyebrow">ELECTION OFFICIAL</div>
      <h1 class="mb-2">{{ ballot.name }}</h1>
      <p class="muted mb-6">
        This ballot is closed. Review the count for each choice alongside the anonymous raw
        selections. Each raw row is one ballot's response to a question.
      </p>
      <section
        v-for="result in results"
        :key="result.question"
        class="question-card mb-5"
      >
        <div class="eyebrow">QUESTION</div>
        <h2 class="mt-1 mb-4">{{ result.question }}</h2>
        <p class="muted mb-3">Select up to {{ result.maxSelections }}.</p>
        <div
          class="vote-counts mb-5"
          aria-label="Vote counts by choice"
        >
          <div
            v-for="choice in selectionCounts(result)"
            :key="choice.label"
            class="vote-count-row"
          >
            <span>{{ choice.label }}</span>
            <strong>{{ choice.count }}</strong>
          </div>
        </div>
        <div
          v-if="!result.ballots.length"
          class="muted"
        >
          No raw selections were recorded for this question.
        </div>
        <div
          v-else
          class="raw-ballots"
          role="list"
          :aria-label="`Anonymous ballot responses for ${result.question}`"
        >
          <div
            v-for="(selection, index) in result.ballots"
            :key="index"
            class="raw-ballot-row"
            role="listitem"
          >
            <span class="ballot-number">Ballot {{ index + 1 }}</span>
            <span>{{ selection.join(' · ') }}</span>
          </div>
        </div>
      </section>
      <footer class="build-footer">
        QuorumWorks {{ buildInfo.version }} · Backend {{ buildInfo.serverVersion }} ({{
          buildInfo.serverGitHash
        }}) · Frontend {{ buildInfo.frontendVersion }} ({{ buildInfo.frontendGitHash }})
      </footer>
    </template>
    <v-progress-linear
      v-else-if="loading"
      indeterminate
      color="primary"
    />
  </v-container>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { useRoute } from 'vue-router'
  import { api } from '../../api'
  import { buildInfo } from '../../buildInfo'

  type OfficialResults = {
    ballot: { id: string; name: string }
    results: Array<{
      question: string
      maxSelections: number
      options: string[]
      ballots: string[][]
    }>
  }

  const route = useRoute()
  const ballot = ref<OfficialResults['ballot'] | null>(null)
  const results = ref<OfficialResults['results']>([])
  const loading = ref(false)
  const error = ref('')

  watch(() => route.params.id, load, { immediate: true })

  function selectionCounts(result: OfficialResults['results'][number]) {
    const counts = new Map(result.options.map((option) => [option, 0]))
    for (const ballot of result.ballots) {
      for (const selection of ballot) counts.set(selection, (counts.get(selection) ?? 0) + 1)
    }
    return [...counts].map(([label, count]) => ({ label, count }))
  }

  async function load() {
    const ballotId = String(route.params.id)
    ballot.value = null
    results.value = []
    error.value = ''
    const code = sessionStorage.getItem(`qw.result-official.${ballotId}`)
    if (!code) {
      error.value = 'Enter the election-official code on the home page to view this ballot.'
      return
    }
    loading.value = true
    try {
      const response = await api<OfficialResults>(
        `/public/result-official/ballots/${ballotId}/results`,
        {
          method: 'POST',
          body: JSON.stringify({ code }),
        },
      )
      ballot.value = response.ballot
      results.value = response.results
    } catch (cause) {
      error.value =
        cause instanceof Error ? cause.message : 'Could not load the anonymous raw ballot values.'
    } finally {
      loading.value = false
    }
  }
</script>

<style scoped>
  .question-card {
    padding: 22px;
    border: 1px solid #e2e8e1;
    border-radius: 14px;
    background: white;
  }
  .question-card h2 {
    color: #2d4339;
    font-family: 'Playfair Display', serif;
    font-size: 20px;
  }
  .vote-counts {
    display: grid;
    gap: 7px;
    max-width: 520px;
  }
  .vote-count-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 10px 12px;
    border: 1px solid #e3e9e2;
    border-radius: 8px;
    color: #30453b;
  }
  .vote-count-row strong {
    min-width: 32px;
    color: #234f3a;
    text-align: right;
    font-size: 16px;
  }
  .raw-ballots {
    display: grid;
    gap: 8px;
  }
  .raw-ballot-row {
    display: grid;
    grid-template-columns: 100px minmax(0, 1fr);
    gap: 14px;
    padding: 12px;
    border: 1px solid #edf0ec;
    border-radius: 8px;
  }
  .ballot-number {
    color: #68776e;
    font-size: 12px;
    font-weight: 600;
  }
  .build-footer {
    padding-top: 24px;
    color: #748078;
    font-size: 11px;
  }
  @media (max-width: 600px) {
    .raw-ballot-row {
      grid-template-columns: 1fr;
      gap: 4px;
    }
  }
</style>
