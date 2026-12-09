<template>
  <div class="table-scroll">
    <table
      class="proxy-data-table"
      aria-label="Proxy assignments"
    >
      <thead>
        <tr>
          <th scope="col">Owner address</th>
          <th scope="col">Authority type</th>
          <th scope="col">Proxy address</th>
          <th
            v-if="canEdit"
            scope="col"
            class="no-print"
          >
            Actions
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="assignment in assignments"
          :key="assignment.id"
        >
          <td class="address-cell">{{ assignment.principal_address }}</td>
          <td>
            {{
              assignment.proxy_scope === 'quorum_only'
                ? 'Quorum only (no voting rights)'
                : assignment.is_president
                  ? 'HOA president'
                  : 'Property proxy'
            }}
            <v-chip
              v-if="!assignmentEnabled(assignment)"
              size="x-small"
              color="warning"
              variant="tonal"
              class="ms-2"
            >
              Inactive
            </v-chip>
          </td>
          <td class="address-cell">
            {{
              assignment.proxy_scope === 'quorum_only'
                ? 'No recipient needed'
                : assignment.is_president
                  ? 'HOA president'
                  : assignment.proxy_address || 'Address unavailable'
            }}
          </td>
          <td
            v-if="canEdit"
            class="no-print action-cell"
          >
            <v-btn
              variant="text"
              color="primary"
              prepend-icon="mdi-pencil-outline"
              :disabled="saving"
              @click="emit('edit', assignment)"
            >
              Change
            </v-btn>
            <v-btn
              variant="text"
              color="error"
              prepend-icon="mdi-delete-outline"
              :disabled="saving"
              @click="emit('delete', assignment)"
            >
              Delete
            </v-btn>
          </td>
        </tr>
        <tr v-if="!assignments.length">
          <td
            :colspan="canEdit ? 4 : 3"
            class="empty-cell"
          >
            No proxy assignments.
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
  type ProxyAssignment = {
    id: string
    principal_property_id: string
    proxy_property_id: string | null
    is_president: number
    proxy_scope: 'voting' | 'quorum_only'
    principal_address: string
    proxy_address: string | null
  }

  const props = defineProps<{
    assignments: ProxyAssignment[]
    canEdit: boolean
    saving: boolean
    votingEnabled: boolean
    quorumOnlyEnabled: boolean
  }>()
  const emit = defineEmits<{
    (event: 'edit', assignment: ProxyAssignment): void
    (event: 'delete', assignment: ProxyAssignment): void
  }>()
  function assignmentEnabled(assignment: ProxyAssignment): boolean {
    return assignment.proxy_scope === 'quorum_only' ? props.quorumOnlyEnabled : props.votingEnabled
  }
</script>

<style scoped>
  .table-scroll {
    overflow-x: auto;
    border: 1px solid #e1e8e1;
    border-radius: 12px;
  }
  .proxy-data-table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
  }
  .proxy-data-table th {
    padding: 12px 16px;
    background: #f4f7f3;
    color: #59685e;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .proxy-data-table td {
    padding: 10px 16px;
    border-top: 1px solid #e9eee8;
    color: #405047;
    font-size: 13px;
    white-space: nowrap;
  }
  .proxy-data-table .address-cell {
    color: #304238;
    font-weight: 600;
  }
  .proxy-data-table .action-cell {
    text-align: right;
  }
  .proxy-data-table .empty-cell {
    padding: 20px 16px;
    color: #748078;
    text-align: center;
  }
</style>
