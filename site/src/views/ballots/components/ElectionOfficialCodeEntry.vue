<template>
  <v-card
    variant="outlined"
    class="official-code-card pa-4 pa-md-5"
  >
    <div class="eyebrow">ELECTION OFFICIAL</div>
    <h3 class="mt-1">Have an F code?</h3>
    <p class="muted mt-2">
      Enter the code shared by the election admin to review anonymous selections for this ballot.
    </p>
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      class="mt-4"
      role="alert"
    >
      {{ error }}
    </v-alert>
    <form
      class="code-form mt-4"
      @submit.prevent="loadOfficialResults"
    >
      <v-text-field
        v-model="code"
        label="Election F code"
        placeholder="FABC-DEFG-HJKM"
        autocomplete="off"
        maxlength="16"
        hide-details="auto"
      />
      <v-btn
        type="submit"
        color="primary"
        :disabled="!code.trim()"
        :loading="loading"
      >
        View selections
      </v-btn>
    </form>
    <div
      v-if="results"
      class="official-results mt-6"
      aria-live="polite"
    >
      <h3 class="mb-4">Anonymous ballot selections</h3>
      <section
        v-for="result in results"
        :key="result.question"
        class="question-card mb-4 pa-4"
      >
        <h4>{{ result.question }}</h4>
        <p class="muted mb-3">Select up to {{ result.maxSelections }}.</p>
        <div class="selection-counts mb-4">
          <div
            v-for="choice in selectionCounts(result)"
            :key="choice.label"
            class="selection-count-row"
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
          class="raw-selections"
          role="list"
          :aria-label="`Anonymous selections for ${result.question}`"
        >
          <div
            v-for="(selection, index) in result.ballots"
            :key="index"
            class="raw-selection-row"
            role="listitem"
          >
            <span class="muted">Ballot {{ index + 1 }}</span>
            <span>{{ selection.join(' · ') || 'No selection' }}</span>
          </div>
        </div>
      </section>
    </div>
  </v-card>
</template>

<script setup lang="ts">
  import { ref } from 'vue'
  import { api } from '../../../api'

  type OfficialResult = {
    question: string
    maxSelections: number
    options: string[]
    ballots: string[][]
  }

  const props = defineProps<{ ballotId: string }>()
  const code = ref('')
  const error = ref('')
  const loading = ref(false)
  const results = ref<OfficialResult[] | null>(null)

  function selectionCounts(result: OfficialResult) {
    const counts = new Map(result.options.map((option) => [option, 0]))
    for (const ballot of result.ballots) {
      for (const selection of ballot) counts.set(selection, (counts.get(selection) ?? 0) + 1)
    }
    return [...counts].map(([label, count]) => ({ label, count }))
  }

  async function loadOfficialResults() {
    if (!code.value.trim()) return
    loading.value = true
    error.value = ''
    results.value = null
    try {
      const response = await api<{ results: OfficialResult[] }>(
        `/public/result-official/ballots/${encodeURIComponent(props.ballotId)}/results`,
        {
          method: 'POST',
          body: JSON.stringify({ code: code.value }),
        },
      )
      results.value = response.results
    } catch (cause) {
      error.value =
        cause instanceof Error ? cause.message : 'Could not load anonymous ballot selections.'
    } finally {
      loading.value = false
    }
  }
</script>

<style scoped>
  .official-code-card {
    border-color: #dbe5dc;
    background: #fff;
  }
  .code-form {
    display: flex;
    align-items: flex-start;
    gap: 12px;
  }
  .code-form .v-text-field {
    max-width: 360px;
  }
  .question-card {
    border: 1px solid #e2e8e1;
    border-radius: 12px;
    background: #fff;
  }
  .question-card h4 {
    margin-bottom: 8px;
    color: #18372d;
  }
  .selection-counts {
    display: grid;
    gap: 7px;
    max-width: 520px;
  }
  .selection-count-row,
  .raw-selection-row {
    display: flex;
    justify-content: space-between;
    gap: 14px;
    padding: 9px 11px;
    border: 1px solid #e3e9e2;
    border-radius: 8px;
  }
  .selection-count-row strong {
    color: #234f3a;
  }
  .raw-selections {
    display: grid;
    gap: 7px;
  }
  @media (max-width: 560px) {
    .code-form {
      flex-direction: column;
    }
    .code-form .v-text-field {
      width: 100%;
      max-width: none;
    }
  }
</style>
