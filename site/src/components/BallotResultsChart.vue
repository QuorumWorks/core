<template>
  <section
    class="results-chart"
    aria-label="Vote totals by option"
  >
    <div class="chart-heading">
      <span class="eyebrow">VOTE TOTALS</span>
      <span
        v-if="!maxVotes"
        class="no-votes"
      >
        No votes recorded
      </span>
    </div>
    <div
      v-for="option in options"
      :key="option.label"
      class="result-option"
    >
      <div class="option-heading">
        <span class="option-label">{{ option.label }}</span>
        <v-chip
          v-if="isWinner(option)"
          size="small"
          color="success"
          variant="flat"
        >
          {{ ties.has(option) ? 'Tie' : 'Winner' }}
        </v-chip>
        <strong class="option-votes">{{ option.votes }}</strong>
      </div>
      <v-progress-linear
        :model-value="maxVotes ? (option.votes / maxVotes) * 100 : 0"
        :color="isWinner(option) ? 'success' : 'primary'"
        height="12"
        rounded
        aria-hidden="true"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import { getTopVoteGroups } from './ballotRanking'

  type OptionResult = { label: string; votes: number }
  const props = defineProps<{ options: OptionResult[]; maxSelections: number }>()
  const maxVotes = computed(() => Math.max(0, ...props.options.map((option) => option.votes)))
  const rankings = computed(() => getTopVoteGroups(props.options, props.maxSelections))
  const ties = computed(() => rankings.value.ties)

  function isWinner(option: OptionResult) {
    return rankings.value.winners.has(option)
  }
</script>

<style scoped>
  .results-chart {
    display: grid;
    gap: 14px;
    margin: 8px 0 18px;
  }
  .chart-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .no-votes {
    color: #718078;
    font-size: 12px;
  }
  .result-option {
    display: grid;
    gap: 6px;
  }
  .option-heading {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .option-label {
    min-width: 0;
    flex: 1;
    overflow-wrap: anywhere;
    color: #304238;
    font-size: 14px;
  }
  .option-votes {
    min-width: 32px;
    color: #304238;
    text-align: right;
    font-size: 14px;
  }
</style>
