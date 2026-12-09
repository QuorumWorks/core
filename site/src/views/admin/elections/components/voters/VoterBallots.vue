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
    <BallotList
      v-else
      :ballots="openBallots"
      :property-code="propertyCode"
      :property-id="propertyId"
      :disabled="!verified"
      empty-title="No ballots are open yet"
      empty-description="Open ballots will appear here when they are ready for voting."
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
  const ballots = ref<Ballot[]>([])
  const loading = ref(false)
  const error = ref('')
  const openBallots = computed(() => ballots.value.filter((ballot) => ballot.status === 'open'))

  watch(() => props.electionId, load, { immediate: true })

  async function load() {
    loading.value = true
    error.value = ''
    try {
      ballots.value = (
        await api<{ ballots: Ballot[] }>(`/public/elections/${props.electionId}`)
      ).ballots
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load open ballots.'
    } finally {
      loading.value = false
    }
  }
</script>
