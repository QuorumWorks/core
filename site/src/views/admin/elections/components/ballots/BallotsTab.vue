<template>
  <div class="workspace-grid">
    <section class="workspace-main">
      <div class="section-heading">
        <div>
          <div class="eyebrow">BALLOT SETUP</div>
          <h2>Ballots</h2>
        </div>
        <v-btn
          v-if="!electionClosed"
          color="primary"
          prepend-icon="mdi-plus"
          @click="ballotOpen = true"
        >
          Add ballot
        </v-btn>
      </div>
      <v-alert
        v-if="electionClosed"
        type="info"
        variant="tonal"
        class="mb-4"
      >
        This election is closed. Ballot setup is read-only.
      </v-alert>
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        class="mb-4"
      >
        {{ error }}
      </v-alert>
      <BallotList
        :ballots="ballots"
        admin-route
      />
    </section>
    <aside class="workspace-side">
      <div class="side-card">
        <div class="eyebrow">NEXT STEPS</div>
        <h3>Build your ballot</h3>
        <p>
          Add questions and answer options while the ballot is in draft. Once opened, its content is
          locked.
        </p>
        <div class="step-line">
          <span>1</span>
          <div>
            <strong>Add questions</strong>
            <small>Shape the decisions your community will make.</small>
          </div>
        </div>
        <div class="step-line">
          <span>2</span>
          <div>
            <strong>Set up properties</strong>
            <small>Choose which addresses can vote.</small>
          </div>
        </div>
        <div class="step-line">
          <span>3</span>
          <div>
            <strong>Open the ballot</strong>
            <small>Share the election code when you’re ready.</small>
          </div>
        </div>
      </div>
      <div class="side-note">
        <v-icon>mdi-shield-check-outline</v-icon>
        <span>
          Results are shared after the ballot closes, with property addresses kept private.
        </span>
      </div>
    </aside>
    <AddBallotDialog
      v-if="!electionClosed"
      :model="ballotDialogModel"
      @create="createBallot"
    />
  </div>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { api, type Ballot } from '../../../../../api'
  import type { AddBallotDialogModel } from '../../types'
  import AddBallotDialog from './AddBallotDialog.vue'
  import BallotList from './BallotList.vue'

  const props = defineProps<{ electionId: string }>()
  const ballots = ref<Ballot[]>([])
  const electionClosed = ref(false)
  const error = ref('')
  const ballotOpen = ref(false)
  const ballotName = ref('')
  const savingBallot = ref(false)
  const ballotError = ref('')
  const validBallotName = computed(
    () => ballotName.value.trim().length > 0 && ballotName.value.trim().length <= 160,
  )
  const ballotDialogModel: AddBallotDialogModel = {
    ballotOpen,
    ballotName,
    savingBallot,
    ballotError,
    validBallotName,
  }

  watch(() => props.electionId, loadBallots, { immediate: true })

  async function loadBallots() {
    error.value = ''
    try {
      const result = await api<{ ballots: Ballot[]; election: { status: string } }>(
        `/public/elections/${props.electionId}`,
      )
      ballots.value = result.ballots
      electionClosed.value = result.election.status === 'closed'
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load ballots.'
    }
  }

  async function createBallot() {
    if (electionClosed.value || !validBallotName.value) return
    savingBallot.value = true
    ballotError.value = ''
    try {
      await api(`/elections/${props.electionId}/ballots`, {
        method: 'POST',
        body: JSON.stringify({ name: ballotName.value }),
      })
      ballotName.value = ''
      ballotOpen.value = false
      await loadBallots()
    } catch (cause) {
      ballotError.value = cause instanceof Error ? cause.message : 'Could not create this ballot.'
    } finally {
      savingBallot.value = false
    }
  }
</script>
