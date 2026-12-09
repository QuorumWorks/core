<template>
  <div
    v-if="!ballots.length"
    class="empty-state"
  >
    <v-icon
      size="34"
      color="primary"
    >
      mdi-ballot-outline
    </v-icon>
    <strong>{{ emptyTitle }}</strong>
    <span>{{ emptyDescription }}</span>
  </div>
  <v-list
    v-else
    class="ballot-list"
    bg-color="transparent"
  >
    <v-list-item
      v-for="ballot in ballots"
      :key="ballot.id"
      :to="disabled ? undefined : ballotRoute(ballot.id)"
      :disabled="disabled"
      class="ballot-list-item"
      :class="{ 'ballot-list-item-disabled': disabled }"
      rounded="lg"
      :aria-label="`Open ${ballot.name}`"
      :aria-disabled="disabled"
    >
      <template #prepend>
        <v-avatar
          color="primary"
          variant="tonal"
          rounded="lg"
          size="40"
        >
          <v-icon>mdi-ballot</v-icon>
        </v-avatar>
      </template>
      <template #title>
        <div class="ballot-list-title">
          <span>{{ ballot.name }}</span>
          <span
            class="status-pill"
            :class="`status-${ballot.status}`"
          >
            {{ ballot.status }}
          </span>
        </div>
      </template>
      <template #subtitle>
        {{
          ballot.close_at
            ? `Closes ${new Date(ballot.close_at).toLocaleString()} (${ballot.timezone})`
            : 'No close time set'
        }}
      </template>
      <template #append>
        <v-icon v-if="!disabled">mdi-chevron-right</v-icon>
      </template>
    </v-list-item>
  </v-list>
</template>

<script setup lang="ts">
  import type { Ballot } from '../../../../../api'

  const props = withDefaults(
    defineProps<{
      ballots: Ballot[]
      adminRoute?: boolean
      disabled?: boolean
      propertyCode?: string
      propertyId?: string
      emptyTitle?: string
      emptyDescription?: string
    }>(),
    {
      adminRoute: false,
      disabled: false,
      emptyTitle: 'No ballots yet',
      emptyDescription: 'Add a ballot and build questions before opening it.',
    },
  )

  function ballotRoute(id: string) {
    const path = `${props.adminRoute ? '/admin' : ''}/ballots/${id}`
    if (props.propertyCode) return { path, query: { propertyCode: props.propertyCode } }
    if (props.propertyId) return { path, query: { propertyId: props.propertyId } }
    return path
  }
</script>

<style scoped>
  .ballot-list {
    padding: 0;
  }
  .ballot-list-item {
    margin: 10px 0;
    border: 1px solid #e3e9e2;
    background: white;
  }
  .ballot-list-item-disabled {
    cursor: not-allowed;
    opacity: 0.72;
  }
  .ballot-list-title {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    color: #30453b;
    font-size: 14px;
    font-weight: 600;
  }
  :deep(.v-list-item-subtitle) {
    margin-top: 5px;
    color: #87928b;
    font-size: 11px;
    opacity: 1;
  }
</style>
