<template>
  <RouterLink
    :to="to"
    class="election-card text-decoration-none"
  >
    <div class="d-flex align-center justify-space-between">
      <span
        class="status-pill"
        :class="`status-${election.status}`"
      >
        {{ election.status }}
      </span>
      <v-icon size="18">mdi-arrow-top-right</v-icon>
    </div>
    <h3>{{ election.name }}</h3>
    <p>{{ election.description || 'No description provided.' }}</p>
    <div class="card-meta">
      <span> <v-icon size="16">mdi-ticket-outline</v-icon> {{ election.entry_code }}</span>
      <span v-if="election.created_at">
        {{ new Date(election.created_at).toLocaleDateString() }}
      </span>
    </div>
  </RouterLink>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import { RouterLink } from 'vue-router'
  import type { Election } from '../api'

  const props = withDefaults(defineProps<{ election: Election; adminRoute?: boolean }>(), {
    adminRoute: false,
  })
  const to = computed(() => `${props.adminRoute ? '/admin' : ''}/elections/${props.election.id}`)
</script>
