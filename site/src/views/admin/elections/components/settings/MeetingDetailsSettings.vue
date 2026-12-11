<template>
  <v-card
    variant="outlined"
    class="meeting-details-settings pa-5"
    id="election-meeting-details"
  >
    <div class="card-heading">
      <div class="section-icon">
        <v-icon>mdi-calendar-clock-outline</v-icon>
      </div>
      <div>
        <div class="eyebrow">MEETING DETAILS</div>
        <h3>Event schedule, location, and link</h3>
      </div>
    </div>
    <p class="muted mt-3">
      Set when and where the event takes place, and add an optional online link.
    </p>
    <v-text-field
      v-model="meetingAtInput"
      label="Voting date and time"
      type="datetime-local"
      variant="outlined"
      clearable
      :hint="`Shown in the local time zone of the computer used to print the handouts (${localTimeZone}).`"
      persistent-hint
      :disabled="locked || loading || saving"
      class="mt-4"
      @update:model-value="meetingAtInput = $event ?? ''"
    />
    <v-text-field
      v-model="meetingLocation"
      class="mt-2"
      label="Meeting location (optional)"
      placeholder="Community clubhouse, 123 Main Street"
      variant="outlined"
      maxlength="500"
      hint="Printed on homeowner handouts and shown on the election page."
      persistent-hint
      :disabled="locked || loading || saving"
    />
    <v-text-field
      v-model="meetingLink"
      class="mt-2"
      label="Online meeting link (optional)"
      placeholder="https://meet.example.com/your-meeting"
      type="url"
      autocomplete="url"
      variant="outlined"
      maxlength="2048"
      hint="Homeowners see this link on the election page after entering the election code."
      persistent-hint
      :disabled="locked || loading || saving"
    />
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      class="mb-4"
    >
      {{ error }}
    </v-alert>
    <v-alert
      v-if="message"
      type="success"
      variant="tonal"
      class="mb-4"
    >
      {{ message }}
    </v-alert>
    <div class="d-flex justify-end">
      <v-btn
        color="primary"
        prepend-icon="mdi-content-save-outline"
        :loading="saving"
        :disabled="locked || loading || saving || !changed"
        @click="save"
      >
        Save meeting details
      </v-btn>
    </div>
  </v-card>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { api } from '../../../../../api'

  const props = defineProps<{ electionId: string; locked: boolean }>()
  const emit = defineEmits<{
    (event: 'event-details-configured', configured: boolean): void
  }>()
  const meetingLocation = ref('')
  const savedMeetingLocation = ref('')
  const meetingLink = ref('')
  const savedMeetingLink = ref('')
  const meetingAtInput = ref('')
  const savedMeetingAtInput = ref('')
  const loading = ref(false)
  const saving = ref(false)
  const error = ref('')
  const message = ref('')
  const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time zone'
  const changed = computed(
    () =>
      meetingLocation.value.trim() !== savedMeetingLocation.value ||
      meetingLink.value.trim() !== savedMeetingLink.value ||
      meetingAtInput.value !== savedMeetingAtInput.value,
  )

  watch(() => props.electionId, load, { immediate: true })

  async function load() {
    loading.value = true
    error.value = ''
    message.value = ''
    try {
      const result = await api<{
        election: {
          meeting_link: string | null
          meeting_at?: string | null
          meeting_location?: string | null
        }
      }>(`/public/elections/${props.electionId}`)
      meetingLocation.value = result.election.meeting_location ?? ''
      savedMeetingLocation.value = meetingLocation.value
      meetingLink.value = result.election.meeting_link ?? ''
      savedMeetingLink.value = meetingLink.value
      meetingAtInput.value = result.election.meeting_at
        ? toLocalInputValue(result.election.meeting_at)
        : ''
      savedMeetingAtInput.value = meetingAtInput.value
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load meeting details.'
    } finally {
      loading.value = false
    }
  }

  async function save() {
    if (props.locked || loading.value || saving.value || !changed.value) return
    error.value = ''
    message.value = ''
    const input = meetingLink.value.trim()
    if (input) {
      try {
        const parsed = new URL(input)
        if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password)
          throw new Error('invalid_url')
      } catch {
        error.value = 'Enter a valid HTTP or HTTPS meeting link.'
        return
      }
    }
    let meetingAt: string | null = null
    if (meetingAtInput.value) {
      const date = new Date(meetingAtInput.value)
      if (!Number.isFinite(date.getTime())) {
        error.value = 'Enter a valid meeting date and time.'
        return
      }
      meetingAt = date.toISOString()
    }

    saving.value = true
    try {
      if (meetingLocation.value.trim() !== savedMeetingLocation.value) {
        const result = await api<{ meetingLocation: string | null }>(
          `/elections/${props.electionId}/meeting-location`,
          {
            method: 'PUT',
            body: JSON.stringify({ meetingLocation: meetingLocation.value.trim() || null }),
          },
        )
        meetingLocation.value = result.meetingLocation ?? ''
        savedMeetingLocation.value = meetingLocation.value
      }
      if (input !== savedMeetingLink.value) {
        const result = await api<{ meetingLink: string | null }>(
          `/elections/${props.electionId}/meeting-link`,
          {
            method: 'PUT',
            body: JSON.stringify({ meetingLink: input || null }),
          },
        )
        meetingLink.value = result.meetingLink ?? ''
        savedMeetingLink.value = meetingLink.value
      }
      if (meetingAtInput.value !== savedMeetingAtInput.value) {
        const result = await api<{ meetingAt: string | null }>(
          `/elections/${props.electionId}/meeting-time`,
          {
            method: 'PUT',
            body: JSON.stringify({ meetingAt }),
          },
        )
        meetingAtInput.value = result.meetingAt ? toLocalInputValue(result.meetingAt) : ''
        savedMeetingAtInput.value = meetingAtInput.value
      }
      message.value = 'Meeting details saved.'
      emit(
        'event-details-configured',
        Boolean(meetingAtInput.value || meetingLocation.value.trim() || meetingLink.value.trim()),
      )
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not save meeting details.'
    } finally {
      saving.value = false
    }
  }

  function toLocalInputValue(value: string): string {
    const date = new Date(value)
    const pad = (part: number) => String(part).padStart(2, '0')
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
  }
</script>

<style scoped>
  .meeting-details-settings {
    margin-top: 18px;
    border-color: #dce6dc;
    scroll-margin-top: 84px;
    border-radius: 14px;
  }
  .card-heading {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .card-heading h3 {
    margin-top: 3px;
    color: #304238;
    font-size: 18px;
  }
  .section-icon {
    display: grid;
    width: 40px;
    height: 40px;
    flex: 0 0 40px;
    place-items: center;
    border-radius: 12px;
    background: #edf3ed;
    color: #365d46;
  }
</style>
