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
      v-if="ballotsWaitingToOpen"
      type="info"
      variant="tonal"
      class="mb-4"
    >
      This election is active, but voting has not started yet. Ballots will appear here when the
      HOA opens them. Check the election homepage for updates.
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
    <BallotList
      v-else
      :ballots="openBallots"
      :property-code="propertyCode"
      :property-id="propertyId"
      :disabled="!verified"
      empty-title="No ballots are open yet"
      :empty-description="
        ballotsWaitingToOpen
          ? 'Check the election homepage for updates.'
          : 'Open ballots will appear here when they are ready for voting.'
      "
    />
  </section>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { api, type Ballot } from '../../../../../api'
  import BallotList from '../ballots/BallotList.vue'

  const props = defineProps<{
    electionId: string
    propertyCode?: string
    propertyId?: string
    verified: boolean
  }>()
  const electionStatus = ref('')
  const ballots = ref<Ballot[]>([])
  const loading = ref(false)
  const error = ref('')
  const openBallots = computed(() => ballots.value.filter((ballot) => ballot.status === 'open'))
  const ballotsWaitingToOpen = computed(
    () =>
      electionStatus.value === 'active' &&
      openBallots.value.length === 0 &&
      ballots.value.some((ballot) => ballot.status === 'draft'),
  )

  watch(() => props.electionId, load, { immediate: true })

  async function load() {
    loading.value = true
    error.value = ''
    electionStatus.value = ''
    ballots.value = []
    try {
      const result = await api<{ election: { status: string }; ballots: Ballot[] }>(
        `/public/elections/${props.electionId}`,
      )
      electionStatus.value = result.election.status
      ballots.value = result.ballots
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load open ballots.'
    } finally {
      loading.value = false
    }
  }
</script>
