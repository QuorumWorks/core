<template>
  <v-container class="page-wrap py-10 py-md-14">
    <div
      v-if="loading"
      class="d-flex justify-center py-16"
    >
      <v-progress-circular
        indeterminate
        color="primary"
      />
    </div>
    <template v-else-if="user?.role === 'admin'">
      <header class="dashboard-heading mb-8">
        <div>
          <div class="eyebrow">ELECTION TEAM</div>
          <h1>Admin dashboard</h1>
          <p class="muted">
            Signed in as {{ user.email }}. Create elections and continue managing your community’s
            ballots.
          </p>
        </div>
        <slot
          name="dashboard-actions"
          :open-create-election="openCreateElection"
        >
          <v-btn
            variant="outlined"
            color="primary"
            prepend-icon="mdi-logout"
            @click="signOut"
          >
            Sign out
          </v-btn>
        </slot>
      </header>

      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        class="mb-6"
      >
        {{ error }}
      </v-alert>

      <section>
        <div class="section-heading mb-4">
          <div>
            <div class="eyebrow">MANAGE</div>
            <h2>Your elections</h2>
          </div>
          <span class="muted">
            {{ elections.length }} {{ elections.length === 1 ? 'election' : 'elections' }}
          </span>
        </div>
        <div
          v-if="!elections.length"
          class="empty-state"
        >
          <v-icon
            size="34"
            color="primary"
          >
            mdi-ballot-outline
          </v-icon>
          <strong>No elections yet</strong>
          <span>Create your first election to get started.</span>
          <v-btn
            class="mt-3"
            color="primary"
            variant="outlined"
            prepend-icon="mdi-plus"
            @click="createDialogOpen = true"
          >
            Create an election
          </v-btn>
        </div>
        <div
          v-else
          class="election-grid"
        >
          <ElectionCard
            v-for="election in elections"
            :key="election.id"
            :election="election"
            admin-route
          />
        </div>
      </section>
      <v-btn
        v-if="showCreateFab"
        class="create-election-fab"
        color="primary"
        icon="mdi-plus"
        size="large"
        elevation="6"
        aria-label="Create an election"
        @click="openCreateElection"
      />
      <CreateElectionDialog
        :open="createDialogOpen"
        @close="createDialogOpen = false"
        @created="openElection"
      />
    </template>
    <v-alert
      v-else-if="user"
      type="warning"
      variant="tonal"
    >
      This account has election representative access, not administrator access.
    </v-alert>
  </v-container>
</template>

<script setup lang="ts">
  import { onMounted, ref } from 'vue'
  import { useRouter } from 'vue-router'
  import { api, type Election } from '../../api'
  import ElectionCard from '../../components/ElectionCard.vue'
  import CreateElectionDialog from './components/CreateElectionDialog.vue'

  withDefaults(defineProps<{ showCreateFab?: boolean }>(), { showCreateFab: true })

  const router = useRouter()
  const user = ref<{ email: string; role: string } | null>(null)
  const elections = ref<Election[]>([])
  const loading = ref(true)
  const createDialogOpen = ref(false)
  const error = ref('')

  async function loadDashboard() {
    try {
      const session = await api<{ user: { email: string; role: string } | null }>('/auth/me', {
        cache: 'no-store',
      })
      user.value = session.user
      if (!user.value) {
        await router.replace({ path: '/sign-in', query: { redirect: '/admin' } })
        return
      }
      if (user.value.role === 'admin')
        elections.value = (await api<{ elections: Election[] }>('/elections')).elections
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Could not load the admin dashboard.'
    } finally {
      loading.value = false
    }
  }

  async function openElection(election: Election) {
    createDialogOpen.value = false
    await router.push(`/admin/elections/${election.id}`)
  }

  function openCreateElection() {
    createDialogOpen.value = true
  }

  async function signOut() {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined)
    user.value = null
    elections.value = []
    await router.replace('/sign-in')
  }

  onMounted(loadDashboard)
</script>

<style scoped>
  .dashboard-heading {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 24px;
  }
  .dashboard-heading h1 {
    margin: 8px 0;
    font-family: 'Playfair Display', serif;
    color: #263932;
  }
  .dashboard-heading p {
    max-width: 640px;
  }
  .create-election-fab {
    position: fixed;
    right: 28px;
    bottom: 28px;
    z-index: 10;
    width: 58px;
    height: 58px;
    border-radius: 50%;
  }
  @media (max-width: 760px) {
    .dashboard-heading {
      flex-direction: column;
    }
    .create-election-fab {
      right: 18px;
      bottom: 18px;
    }
  }
</style>
