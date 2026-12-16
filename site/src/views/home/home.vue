<template>
  <v-container class="page-wrap py-10 py-md-14">
    <section class="hero mb-10">
      <div class="hero-copy">
        <div class="eyebrow"><span class="eyebrow-dot" /> COMMUNITY DECISIONS, MADE CLEAR</div>
        <h1>
          Every voice.<br />
          <em>One fair vote.</em>
        </h1>
        <p class="hero-intro">
          Simple, transparent elections for homeowners associations. Set up your ballots, share an
          election link, and let your community decide.
        </p>
        <div class="hero-actions">
          <v-btn
            v-if="isAdmin"
            color="primary"
            size="large"
            prepend-icon="mdi-plus"
            @click="dialog = true"
          >
            Create an election
          </v-btn>
          <v-btn
            v-else
            to="/admin/sign-in"
            color="primary"
            size="large"
            prepend-icon="mdi-login"
          >
            Admin sign in
          </v-btn>
          <v-btn
            variant="text"
            size="large"
            append-icon="mdi-arrow-right"
            href="#elections"
          >
            View elections
          </v-btn>
        </div>
      </div>
      <div
        class="hero-art"
        aria-hidden="true"
      >
        <div class="art-sun" />
        <div class="art-card">
          <div class="art-card-top">
            <span class="art-dot" />
            <span>BOARD ELECTION</span>
            <v-icon
              size="16"
              class="ml-auto"
            >
              mdi-check-circle
            </v-icon>
          </div>
          <div class="art-question">Choose your next<br />community leader</div>
          <div class="art-option">
            <span class="radio checked" />
            <span>Maria Chen</span>
            <span class="art-bar" />
          </div>
          <div class="art-option">
            <span class="radio" />
            <span>Jordan Lee</span>
          </div>
          <div class="art-option">
            <span class="radio" />
            <span>Write-in</span>
          </div>
          <div class="art-submit">YOUR VOTE IS COUNTED <v-icon size="14">mdi-check</v-icon></div>
        </div>
        <div class="leaf leaf-one" />
        <div class="leaf leaf-two" />
      </div>
    </section>

    <section class="entry-panel mb-12">
      <div class="entry-icon">
        <v-icon>mdi-ticket-confirmation-outline</v-icon>
      </div>
      <div class="entry-copy">
        <strong>Joining an election?</strong>
        <span>Enter the code shared by your HOA to find your ballot.</span>
      </div>
      <div class="entry-form">
        <v-text-field
          v-model="entryCode"
          label="Access code"
          placeholder="EABC-EFGH-7K2M"
          maxlength="14"
          density="comfortable"
          hide-details
          @update:model-value="formatEntryCode"
          @keyup.enter="joinElection"
        />
        <v-btn
          color="primary"
          size="large"
          :loading="joining"
          :disabled="!validEntryCode"
          @click="joinElection"
        >
          Join election
        </v-btn>
      </div>
    </section>

    <section id="elections">
      <div class="section-heading">
        <div>
          <div class="eyebrow">ELECTION CENTER</div>
          <h2>Your elections</h2>
        </div>
        <v-btn
          v-if="isAdmin"
          variant="outlined"
          color="primary"
          prepend-icon="mdi-plus"
          @click="dialog = true"
        >
          New election
        </v-btn>
      </div>
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        class="mb-4"
      >
        {{ error }}
      </v-alert>
      <div
        v-if="loading"
        class="d-flex justify-center py-12"
      >
        <v-progress-circular
          indeterminate
          color="primary"
        />
      </div>
      <div
        v-else-if="!elections.length"
        class="empty-state"
      >
        <v-icon
          size="34"
          color="primary"
        >
          mdi-ballot-outline
        </v-icon>
        <strong>{{ isAdmin ? 'No elections yet' : 'No saved elections yet' }}</strong>
        <span>
          {{
            isAdmin
              ? 'Create an election to start setting up your community’s ballots.'
              : 'Enter an election code above and it will be saved here for next time.'
          }}
        </span>
      </div>
      <div
        v-else
        class="election-grid"
      >
        <ElectionCard
          v-for="election in elections"
          :key="election.id"
          :election="election"
          :admin-route="isAdmin"
        />
      </div>
    </section>

    <v-dialog
      v-model="dialog"
      max-width="520"
    >
      <v-card class="create-card pa-5 pa-md-7">
        <div class="d-flex align-start">
          <div>
            <div class="eyebrow">GET STARTED</div>
            <h2>Create an election</h2>
          </div>
          <v-spacer />
          <v-btn
            icon="mdi-close"
            variant="text"
            aria-label="Close"
            @click="dialog = false"
          />
        </div>
        <p class="muted mt-2 mb-5">Give your community a clear place to cast their vote.</p>
        <v-text-field
          v-model="name"
          label="Election name"
          placeholder="2026 Annual HOA Election"
          autofocus
        />
        <v-textarea
          v-model="description"
          label="Description (optional)"
          rows="3"
        />
        <v-alert
          v-if="createError"
          type="error"
          variant="tonal"
          class="mb-4"
        >
          {{ createError }}
        </v-alert>
        <div class="d-flex justify-end ga-2">
          <v-btn
            variant="text"
            @click="dialog = false"
          >
            Cancel
          </v-btn>
          <v-btn
            color="primary"
            :loading="creating"
            :disabled="!validElectionName"
            @click="createElection"
          >
            Create election
          </v-btn>
        </div>
      </v-card>
    </v-dialog>
    <v-snackbar v-model="notice">{{ noticeText }}</v-snackbar>
  </v-container>
</template>

<script setup lang="ts">
  import { computed, onMounted, ref } from 'vue'
  import { useRouter } from 'vue-router'
  import { api, type Election } from '../../api'
  import ElectionCard from '../../components/ElectionCard.vue'
  import { classifyEntryCode, isValidEntryCode, normalizeEntryCode } from './entryCode.mjs'
  import { getRememberedElections, rememberElection } from './rememberedElections'
  import { storeCheckInCode } from '../check-in/helperSession'

  const router = useRouter()
  const elections = ref<Election[]>([])
  const loading = ref(true)
  const joining = ref(false)
  const creating = ref(false)
  const dialog = ref(false)
  const entryCode = ref('')
  const name = ref('')
  const description = ref('')
  const error = ref('')
  const createError = ref('')
  const notice = ref(false)
  const noticeText = ref('')
  const isAdmin = ref(false)
  const validEntryCode = computed(() => isValidEntryCode(entryCode.value))
  const validElectionName = computed(
    () => name.value.trim().length > 0 && name.value.trim().length <= 160,
  )

  function formatEntryCode(value: string | null) {
    entryCode.value = normalizeEntryCode(value)
  }

  async function loadElections() {
    loading.value = true
    try {
      const session = await api<{ user: { role: string } | null }>('/auth/me')
      isAdmin.value = session.user?.role === 'admin'
      elections.value = isAdmin.value
        ? (await api<{ elections: Election[] }>('/elections')).elections
        : getRememberedElections().filter((election) => election.status !== 'draft')
      error.value = ''
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Could not load elections.'
    } finally {
      loading.value = false
    }
  }

  async function createElection() {
    if (!validElectionName.value) return
    creating.value = true
    createError.value = ''
    try {
      const response = await api<{ election: Election }>('/elections', {
        method: 'POST',
        body: JSON.stringify({ name: name.value, description: description.value }),
      })
      dialog.value = false
      name.value = ''
      description.value = ''
      await loadElections()
      await router.push(`/admin/elections/${response.election.id}`)
    } catch (err) {
      createError.value = err instanceof Error ? err.message : 'Could not create election.'
    } finally {
      creating.value = false
    }
  }

  async function joinElection() {
    const code = entryCode.value.trim().toUpperCase()
    if (!validEntryCode.value) return
    joining.value = true
    try {
      const type = classifyEntryCode(code)
      if (type === 'login') {
        sessionStorage.setItem('qw.pending-login-code', code)
        await router.push('/admin/sign-in')
        return
      }
      if (type === 'check-in') {
        const result = await api<{ electionId: string }>('/public/check-in/resolve', {
          method: 'POST',
          body: JSON.stringify({ code }),
        })
        storeCheckInCode(result.electionId, code)
        const checkInPath = `/check-in/${result.electionId}`
        const navigationFailure = await router.push(checkInPath)
        if (navigationFailure) {
          noticeText.value =
            'The helper code was accepted, but check-in mode could not be opened. Please try again.'
          notice.value = true
        }
        return
      }
      if (type === 'result-official') {
        const result = await api<{ ballot: { id: string } }>('/public/result-official/resolve', {
          method: 'POST',
          body: JSON.stringify({ code }),
        })
        sessionStorage.setItem(`qw.result-official.${result.ballot.id}`, code)
        await router.push(`/election-official/results/${result.ballot.id}`)
        return
      }
      const compactCode = code.replace(/-/g, '')
      const result = await api<{ election: Election }>(
        `/public/elections/code/${encodeURIComponent(code)}`,
      )
      const remembered = rememberElection(result.election)
      if (!isAdmin.value) {
        elections.value = getRememberedElections()
        if (!elections.value.some((election) => election.id === result.election.id)) {
          elections.value.unshift(result.election)
        }
      }
      if (!remembered) {
        noticeText.value =
          'The code worked, but this browser could not save the election for next time.'
        notice.value = true
      }
      const propertyCode = compactCode.length === 12 ? compactCode.slice(8) : undefined
      await router.push({
        path: `/elections/${result.election.id}`,
        query: propertyCode ? { propertyCode } : undefined,
      })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message.toLowerCase() : ''
      noticeText.value = message.includes('not eligible')
        ? 'This property is not eligible to vote in this election.'
        : message.includes('not open to homeowners')
          ? 'This election is not open to homeowners yet.'
          : 'That code could not be used. Check it and try again.'
      notice.value = true
    } finally {
      joining.value = false
    }
  }

  onMounted(loadElections)
</script>
