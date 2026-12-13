<template>
  <section class="voter-ballots mt-8">
    <div class="section-heading mb-4">
      <div>
        <div class="eyebrow">CAST YOUR VOTE</div>
        <h2>Open ballots</h2>
      </div>
    </div>
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      class="mb-4"
    >
      {{ error }}
    </v-alert>
    <v-alert
      v-if="!verified && openBallots.length"
      type="warning"
      variant="tonal"
      class="mb-4"
    >
      You must verify yourself before you can access this ballot.
    </v-alert>
    <v-progress-linear
      v-if="loading"
      indeterminate
      color="primary"
      class="mb-4"
    />
    <v-card
      v-else-if="!error && !openBallots.length"
      variant="outlined"
      class="ballot-opening-card pa-5 pa-md-6"
    >
      <div class="ballot-opening-content">
        <v-avatar
          color="primary"
          variant="tonal"
          size="44"
          rounded="lg"
        >
          <v-icon>mdi-ballot-outline</v-icon>
        </v-avatar>
        <div>
          <h3>Ballots will appear here when voting opens</h3>
          <p>
            For a meeting election, ballots may open during the meeting. For an asynchronous
            election, they will open when the voting window begins. Come back to this page then to
            cast your vote.
          </p>
        </div>
      </div>
    </v-card>
    <BallotList
      v-else-if="openBallots.length"
      :ballots="openBallots"
      :property-code="propertyCode"
      :property-id="propertyId"
      :disabled="!verified"
    />
  </section>
</template>

<script setup lang="ts">
  import { computed, onUnmounted, ref, watch } from 'vue'
  import { api, type Ballot } from '../../../../../api'
  import BallotList from '../ballots/BallotList.vue'

  const props = defineProps<{
    electionId: string
    propertyCode?: string
    propertyId?: string
    verified: boolean
    pollingEnabled?: boolean
  }>()
  const ballots = ref<Ballot[]>([])
  const loading = ref(false)
  const error = ref('')
  const openBallots = computed(() => ballots.value.filter((ballot) => ballot.status === 'open'))
  let pollTimer: ReturnType<typeof setInterval> | undefined
  watch(() => [props.electionId, props.pollingEnabled], configurePolling, { immediate: true })
  onUnmounted(stopPolling)

  function configurePolling() {
    stopPolling()
    void load()
    if (props.pollingEnabled) pollTimer = setInterval(() => void load(), 10_000)
  }

  function stopPolling() {
    if (pollTimer) clearInterval(pollTimer)
    pollTimer = undefined
  }

  async function load() {
    if (loading.value) return
    loading.value = true
    error.value = ''
    ballots.value = []
    try {
      const result = await api<{ ballots: Ballot[] }>(`/public/elections/${props.electionId}`)
      ballots.value = result.ballots
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load open ballots.'
    } finally {
      loading.value = false
    }
  }
</script>
