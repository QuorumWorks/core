<template>
  <v-dialog
    :model-value="open"
    max-width="760"
    scrollable
    @update:model-value="onDialogUpdate"
  >
    <v-card class="create-election-dialog">
      <header class="dialog-heading px-5 px-md-7 pt-5 pt-md-7">
        <div>
          <div class="eyebrow">NEW ELECTION</div>
          <h2>Create an election</h2>
        </div>
        <v-btn
          icon="mdi-close"
          variant="text"
          aria-label="Close"
          :disabled="creating"
          @click="emit('close')"
        />
      </header>

      <v-stepper
        v-model="step"
        flat
        class="election-stepper"
      >
        <v-stepper-header class="px-3 px-md-5">
          <template
            v-for="(item, index) in steps"
            :key="item.value"
          >
            <v-stepper-item
              :value="item.value"
              :title="item.title"
              :complete="step > item.value"
              :editable="!creating && item.value <= step"
            />
            <v-divider v-if="index < steps.length - 1" />
          </template>
        </v-stepper-header>

        <v-stepper-window class="px-5 px-md-7">
          <v-stepper-window-item :value="1">
            <div class="step-content">
              <h3>What is this election called?</h3>
              <p class="muted">Add a name and any context homeowners should know.</p>
              <v-text-field
                v-model="name"
                label="Election name"
                placeholder="2026 Annual HOA Election"
                maxlength="160"
                variant="outlined"
                autofocus
              />
              <v-textarea
                v-model="description"
                label="Description (optional)"
                placeholder="Annual meeting and board election"
                rows="3"
                maxlength="2000"
                variant="outlined"
              />
            </div>
          </v-stepper-window-item>

          <v-stepper-window-item :value="2">
            <div class="step-content">
              <h3>How will people take part?</h3>
              <p class="muted">Choose a hosted event or an asynchronous election.</p>
              <v-radio-group
                v-model="hosted"
                hide-details
              >
                <v-radio
                  :value="true"
                  label="Hosted event"
                />
                <v-radio
                  :value="false"
                  label="Asynchronous"
                />
              </v-radio-group>
              <p class="step-hint">
                An asynchronous election has no scheduled gathering. You can set the voting window
                on each ballot.
              </p>
            </div>
          </v-stepper-window-item>

          <v-stepper-window-item
            v-if="hosted"
            :value="3"
          >
            <div class="step-content">
              <h3>Where will the event take place?</h3>
              <v-radio-group
                v-model="eventKind"
                inline
                hide-details
                class="mb-4"
              >
                <v-radio
                  value="in-person"
                  label="In person"
                />
                <v-radio
                  value="online"
                  label="Online"
                />
              </v-radio-group>
              <v-text-field
                v-if="eventKind === 'in-person'"
                v-model="meetingLocation"
                label="Meeting location"
                placeholder="Community clubhouse, 123 Main Street"
                maxlength="500"
                variant="outlined"
                hint="Homeowners will see this on the election page and printed materials."
                persistent-hint
              />
              <v-text-field
                v-else
                v-model="meetingLink"
                label="Online meeting link (optional)"
                placeholder="https://meet.example.com/your-meeting"
                type="url"
                maxlength="2048"
                variant="outlined"
                hint="You can add or change the link later in Settings."
                persistent-hint
              />
            </div>
          </v-stepper-window-item>

          <v-stepper-window-item
            v-if="hosted"
            :value="4"
          >
            <div class="step-content">
              <h3>When is the event?</h3>
              <p class="muted">Choose the meeting date and time in your local time zone.</p>
              <v-text-field
                v-model="meetingAt"
                label="Meeting date and time"
                type="datetime-local"
                variant="outlined"
              />
            </div>
          </v-stepper-window-item>

          <v-stepper-window-item
            v-if="hosted"
            :value="5"
          >
            <div class="step-content">
              <h3>Which proxy types should be allowed?</h3>
              <p class="muted">You can change these choices later in Settings.</p>
              <v-checkbox
                v-model="votingProxiesEnabled"
                label="Voting proxies"
                color="primary"
                hide-details
              />
              <v-checkbox
                v-model="quorumOnlyProxiesEnabled"
                label="Quorum-only proxies"
                color="primary"
                hide-details
              />
            </div>
          </v-stepper-window-item>

          <v-stepper-window-item
            v-if="hosted"
            :value="6"
          >
            <div class="step-content">
              <h3>Will you check people in?</h3>
              <p class="muted">
                Enable check-in if admins or helpers will record attendance at the event.
              </p>
              <v-switch
                v-model="checkInEnabled"
                color="primary"
                label="Enable check-in"
                hide-details
              />
            </div>
          </v-stepper-window-item>
        </v-stepper-window>
      </v-stepper>

      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        class="mx-5 mx-md-7 mb-2"
      >
        {{ error }}
      </v-alert>
      <footer class="dialog-actions px-5 px-md-7 py-4">
        <v-btn
          variant="text"
          :disabled="creating"
          @click="step === 1 ? emit('close') : previousStep()"
        >
          {{ step === 1 ? 'Cancel' : 'Back' }}
        </v-btn>
        <v-spacer />
        <v-btn
          v-if="step < finalStep"
          color="primary"
          :disabled="!canContinue"
          @click="nextStep"
        >
          Continue
        </v-btn>
        <v-btn
          v-else
          color="primary"
          :loading="creating"
          :disabled="!canContinue"
          @click="createElection"
        >
          Create election
        </v-btn>
      </footer>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { api, type Election } from '../../../api'
  import { zonedInputToIso } from '../../../datetime.js'

  const props = defineProps<{ open: boolean }>()
  const emit = defineEmits<{
    (event: 'close'): void
    (event: 'created', election: Election): void
  }>()

  const step = ref(1)
  const name = ref('')
  const description = ref('')
  const hosted = ref(true)
  const eventKind = ref<'in-person' | 'online'>('in-person')
  const meetingLocation = ref('')
  const meetingLink = ref('')
  const meetingAt = ref('')
  const votingProxiesEnabled = ref(true)
  const quorumOnlyProxiesEnabled = ref(true)
  const checkInEnabled = ref(true)
  const creating = ref(false)
  const error = ref('')

  const steps = computed(() => [
    { value: 1, title: 'Details' },
    { value: 2, title: 'Format' },
    ...(hosted.value
      ? [
          { value: 3, title: 'Location' },
          { value: 4, title: 'Schedule' },
          { value: 5, title: 'Proxies' },
          { value: 6, title: 'Check-in' },
        ]
      : []),
  ])
  const finalStep = computed(() => (hosted.value ? 6 : 2))
  const canContinue = computed(() => {
    if (step.value === 1)
      return (
        Boolean(name.value.trim()) &&
        name.value.trim().length <= 160 &&
        description.value.length <= 2000
      )
    if (step.value === 3) {
      if (eventKind.value === 'in-person')
        return Boolean(meetingLocation.value.trim()) && meetingLocation.value.trim().length <= 500
      if (!meetingLink.value.trim()) return true
      try {
        const url = new URL(meetingLink.value.trim())
        return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
      } catch {
        return false
      }
    }
    if (step.value === 4) {
      try {
        getMeetingAtIso()
        return Boolean(meetingAt.value)
      } catch {
        return false
      }
    }
    return true
  })

  watch(
    () => props.open,
    (open) => {
      if (open) reset()
    },
  )
  watch(hosted, (isHosted) => {
    if (isHosted) return
    votingProxiesEnabled.value = false
    quorumOnlyProxiesEnabled.value = false
    checkInEnabled.value = false
  })

  function reset() {
    step.value = 1
    name.value = ''
    description.value = ''
    hosted.value = true
    eventKind.value = 'in-person'
    meetingLocation.value = ''
    meetingLink.value = ''
    meetingAt.value = ''
    votingProxiesEnabled.value = true
    quorumOnlyProxiesEnabled.value = true
    checkInEnabled.value = true
    error.value = ''
  }

  function onDialogUpdate(open: boolean) {
    if (!open && !creating.value) emit('close')
  }
  function previousStep() {
    step.value = Math.max(1, step.value - 1)
  }
  function getMeetingAtIso() {
    return meetingAt.value
      ? zonedInputToIso(meetingAt.value, Intl.DateTimeFormat().resolvedOptions().timeZone)
      : null
  }
  function nextStep() {
    error.value = ''
    if (step.value === 2 && !hosted.value) void createElection()
    else step.value = Math.min(finalStep.value, step.value + 1)
  }

  async function createElection() {
    if (!canContinue.value || creating.value) return
    creating.value = true
    error.value = ''
    try {
      const meetingAtIso = hosted.value ? getMeetingAtIso() : null
      const result = await api<{ election: Election }>('/elections', {
        method: 'POST',
        body: JSON.stringify({
          name: name.value.trim(),
          description: description.value.trim(),
          hosted: hosted.value,
          meetingLocation:
            hosted.value && eventKind.value === 'in-person' ? meetingLocation.value.trim() : null,
          meetingLink:
            hosted.value && eventKind.value === 'online' ? meetingLink.value.trim() || null : null,
          meetingAt: meetingAtIso,
          proxiesEnabled: hosted.value && votingProxiesEnabled.value,
          quorumOnlyProxiesEnabled: hosted.value && quorumOnlyProxiesEnabled.value,
          checkInEnabled: hosted.value && checkInEnabled.value,
        }),
      })
      emit('created', result.election)
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not create the election.'
    } finally {
      creating.value = false
    }
  }
</script>

<style scoped>
  .create-election-dialog {
    overflow: hidden;
    border-radius: 18px !important;
  }
  .dialog-heading {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 20px;
  }
  .dialog-heading h2 {
    margin-top: 5px;
    color: #263932;
    font-family: 'Playfair Display', serif;
  }
  .election-stepper {
    background: transparent;
  }
  .step-content {
    min-height: 265px;
    padding: 8px 0 18px;
  }
  .step-content h3 {
    margin-bottom: 8px;
    color: #263932;
    font-size: 1.3rem;
  }
  .step-content > .muted {
    margin-bottom: 22px;
  }
  .step-hint {
    max-width: 540px;
    margin: 16px 0 0 32px;
    color: #5f7065;
  }
  .dialog-actions {
    display: flex;
    align-items: center;
    border-top: 1px solid #e2e8e1;
  }
</style>
