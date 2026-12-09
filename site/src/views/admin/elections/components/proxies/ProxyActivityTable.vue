<template>
  <div class="table-scroll">
    <table
      class="proxy-data-table"
      aria-label="Proxy activity history"
    >
      <thead>
        <tr>
          <th scope="col">Date and time</th>
          <th scope="col">Activity</th>
          <th scope="col">Owner address</th>
          <th scope="col">Previous proxy</th>
          <th scope="col">New proxy</th>
          <th scope="col">Changed by</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="event in events"
          :key="event.id"
        >
          <td class="date-cell">
            <time :datetime="event.created_at">{{ formatDate(event.created_at) }}</time>
          </td>
          <td>{{ actionLabel(event.action) }}</td>
          <td class="address-cell">{{ event.principal_address }}</td>
          <td>{{ event.previous_proxy || '—' }}</td>
          <td>{{ event.new_proxy || '—' }}</td>
          <td>{{ actorLabel(event) }}</td>
        </tr>
        <tr v-if="!events.length">
          <td
            colspan="6"
            class="empty-cell"
          >
            No proxy activity has been recorded.
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
  type ProxyAuditEvent = {
    id: string
    principal_address: string
    action: 'assigned' | 'changed' | 'revoked' | 'change_rejected'
    actor_type: 'homeowner' | 'admin' | 'representative'
    actor_admin_email: string | null
    previous_proxy: string | null
    new_proxy: string | null
    created_at: string
  }

  defineProps<{ events: ProxyAuditEvent[] }>()

  function actionLabel(action: ProxyAuditEvent['action']) {
    return {
      assigned: 'Proxy assigned',
      changed: 'Proxy changed',
      revoked: 'Proxy revoked',
      change_rejected: 'Change blocked',
    }[action]
  }

  function actorLabel(event: ProxyAuditEvent) {
    if (event.actor_admin_email)
      return `${event.actor_type === 'admin' ? 'Admin' : 'Representative'}: ${event.actor_admin_email}`
    return `Homeowner: ${event.principal_address}`
  }

  function formatDate(value: string) {
    return new Date(value).toLocaleString()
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
    padding: 12px 14px;
    background: #f4f7f3;
    color: #59685e;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .proxy-data-table td {
    padding: 11px 14px;
    border-top: 1px solid #e9eee8;
    color: #405047;
    font-size: 12px;
    vertical-align: top;
  }
  .proxy-data-table .date-cell {
    min-width: 155px;
    white-space: nowrap;
  }
  .proxy-data-table .address-cell {
    color: #304238;
    font-weight: 600;
    white-space: nowrap;
  }
  .proxy-data-table .empty-cell {
    padding: 20px 16px;
    color: #748078;
    text-align: center;
  }
</style>
