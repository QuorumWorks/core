<template>
  <v-card
    variant="outlined"
    class="closed-voters mb-5"
  >
    <div class="closed-voters-heading">
      <div>
        <div class="eyebrow">VOTER PARTICIPATION</div>
        <h3>Addresses that voted</h3>
      </div>
      <div class="participation-counts">
        <v-chip
          size="small"
          color="primary"
          variant="tonal"
        >
          {{ voters.length }} voted

</v-chip>
        <v-chip
          size="small"
          color="#4C3575"
          variant="flat"
        >
          {{ proxyVoteCount }} proxy votes received

</v-chip>
      </div>
    </div>

    <v-progress-linear
      v-if="loading"
      indeterminate
      color="primary"
    />
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      density="compact"
      class="ma-4"
    >
      {{ error }}
    </v-alert>
    <div
      v-else-if="!loading && !voters.length"
      class="empty-voters"
    >
      No addresses recorded a vote.
    </div>
    <v-list
      v-else-if="!loading"
      class="closed-voter-list"
      aria-label="Addresses that voted and proxy vote status"
    >
      <v-list-item
        v-for="voter in voters"
        :key="voter.address"
        class="closed-voter-row"
      >
        <template #prepend>
          <v-icon :color="voter.submittedByProxy ? '#4C3575' : '#20583F'">
            {{ voter.submittedByProxy ? 'mdi-account-switch-outline' : 'mdi-home-account' }}
          </v-icon>
        </template>
        <template #title>{{ voter.address }}</template>
        <template #append>
          <v-chip
            size="small"
            variant="flat"
            :color="voter.submittedByProxy ? '#4C3575' : '#20583F'"
          >
            {{ voter.submittedByProxy ? 'Proxy vote received' : 'Owner vote' }}
          </v-chip>
        </template>
      </v-list-item>
    </v-list>
  </v-card>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { api } from '../../../../api'

  type Voter = { address: string; submittedByProxy: boolean }
  const props = defineProps<{ ballotId: string }>()
  const emit = defineEmits<{
    (event: 'loaded', payload: { voters: Voter[]; error: string }): void
  }>()
  const voters = ref<Voter[]>([])
  const loading = ref(false)
  const error = ref('')
  const proxyVoteCount = computed(
    () => voters.value.filter((voter) => voter.submittedByProxy).length,
  )

  watch(() => props.ballotId, load, { immediate: true })

  async function load() {
    loading.value = true
    error.value = ''
    voters.value = []
    try {
      voters.value = (await api<{ voters: Voter[] }>(`/ballots/${props.ballotId}/voters`)).voters
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load voter participation.'
    } finally {
      loading.value = false
      emit('loaded', { voters: voters.value, error: error.value })
    }
  }
</script>

<style scoped>
  .closed-voters {
    overflow: hidden;
    border-color: #e1e8e1;
    background: #fff;
  }
  .closed-voters-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding: 18px 20px;
  }
  .closed-voters-heading h3 {
    margin-top: 4px;
    color: #304238;
    font-family: 'Playfair Display', serif;
    font-size: 20px;
  }
  .participation-counts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .closed-voter-list {
    padding: 0 16px;
  }
  .closed-voter-row {
    min-height: 54px;
    border-top: 1px solid #edf0ec;
  }
  .empty-voters {
    padding: 18px 20px;
    color: #718078;
    font-size: 13px;
  }
  @media (max-width: 560px) {
    .closed-voters-heading {
      align-items: flex-start;
      flex-direction: column;
    }
  }
</style>
