<template>
  <v-card
    id="election-quorum-settings"
    variant="outlined"
    class="quorum-settings mt-8 pa-5"
  >
    <div class="d-flex align-start ga-3">
      <div class="flex-grow-1">
        <div class="eyebrow">QUORUM</div>
        <h3 class="mt-1">Quorum requirement</h3>
        <p class="muted">
          Set the percentage of quorum-eligible addresses that must be represented. Votes,
          check-ins, and enabled proxy assignments count, with each address counted once.
        </p>
      </div>
      <v-btn
        icon="mdi-refresh"
        variant="text"
        aria-label="Refresh quorum status"
        :loading="loading"
        @click="load"
      />
    </div>
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      class="my-3"
    >
      {{ error }}
    </v-alert>
    <v-alert
      v-if="message"
      type="success"
      variant="tonal"
      class="my-3"
    >
      {{ message }}
    </v-alert>
    <div class="quorum-controls mt-3">
      <v-text-field
        v-model.number="percentage"
        label="Quorum target"
        type="number"
        min="1"
        max="100"
        suffix="%"
        :disabled="locked || loading || saving"
      />
      <v-btn
        color="primary"
        prepend-icon="mdi-content-save-outline"
        :disabled="locked || !validPercentage || saving || percentage === quorum?.percentage"
        :loading="saving"
        @click="save"
      >
        Save quorum
      </v-btn>
    </div>
    <div
      v-if="quorum"
      class="quorum-progress"
    >
      <div class="d-flex align-center justify-space-between ga-3">
        <strong>
          {{ quorum.representedCount }} of {{ quorum.eligibleCount }} addresses represented
        </strong>
        <v-chip
          :color="quorum.reached ? 'success' : 'default'"
          variant="tonal"
        >
          {{ quorum.reached ? 'Quorum reached' : `${quorum.requiredCount} needed` }}
        </v-chip>
      </div>
      <v-progress-linear
        class="mt-3"
        :model-value="quorum.representedPercentage"
        :color="quorum.reached ? 'success' : 'primary'"
        height="12"
        rounded
      />
      <div class="muted mt-2">
        {{ quorum.homeownerCount }} homeowners; {{ quorum.eligibleCount }} quorum-eligible addresses
        {{ quorum.representedPercentage }}% represented · {{ quorum.percentage }}% required
      </div>
    </div>
    <p
      v-if="locked"
      class="muted mt-3 mb-0"
    >
      Quorum settings are read-only after the election closes.
    </p>
  </v-card>
</template>

<script setup lang="ts">
  import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
  import { api } from '../../../../../api'

  type QuorumStatus = {
    percentage: number
    homeownerCount: number
    eligibleCount: number
    representedCount: number
    representedPercentage: number
    requiredCount: number
    reached: boolean
  }
  const props = defineProps<{
    electionId: string
    locked: boolean
    proxiesEnabled: boolean
    quorumOnlyEnabled: boolean
    ineligibleCountTowardQuorumEnabled: boolean
  }>()
  const quorum = ref<QuorumStatus | null>(null)
  const percentage = ref<number | null>(null)
  const loading = ref(false)
  const saving = ref(false)
  const error = ref('')
  const message = ref('')
  let refreshTimer: ReturnType<typeof setInterval> | undefined
  const validPercentage = computed(
    () =>
      Number.isInteger(percentage.value) &&
      (percentage.value ?? 0) >= 1 &&
      (percentage.value ?? 0) <= 100,
  )

  watch(() => props.electionId, load, { immediate: true })
  watch(() => props.proxiesEnabled, load)
  watch(() => props.quorumOnlyEnabled, load)
  watch(() => props.ineligibleCountTowardQuorumEnabled, load)

  onMounted(() => {
    refreshTimer = setInterval(() => void load(), 20_000)
  })
  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer)
  })

  async function load() {
    loading.value = true
    error.value = ''
    message.value = ''
    try {
      const result = await api<{ quorum: QuorumStatus }>(`/elections/${props.electionId}/quorum`, {
        cache: 'no-store',
      })
      const hasUnsavedPercentage =
        percentage.value !== null && percentage.value !== quorum.value?.percentage
      quorum.value = result.quorum
      if (!hasUnsavedPercentage) percentage.value = result.quorum.percentage
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load quorum status.'
    } finally {
      loading.value = false
    }
  }

  async function save() {
    if (!validPercentage.value || percentage.value === null || props.locked) return
    saving.value = true
    error.value = ''
    message.value = ''
    try {
      await api(`/elections/${props.electionId}/quorum`, {
        method: 'PUT',
        body: JSON.stringify({ percentage: percentage.value }),
      })
      message.value = 'Quorum requirement saved.'
      await load()
    } catch (cause) {
      error.value =
        cause instanceof Error ? cause.message : 'Could not save the quorum requirement.'
    } finally {
      saving.value = false
    }
  }
</script>

<style scoped>
  .quorum-settings {
    border-color: #dce6dc;
  }
  .quorum-controls {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .quorum-controls .v-input {
    max-width: 230px;
  }
  .quorum-progress {
    margin-top: 8px;
  }
  @media (max-width: 600px) {
    .quorum-controls {
      flex-direction: column;
      align-items: flex-start;
    }
  }
</style>
