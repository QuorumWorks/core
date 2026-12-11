<template>
  <section
    v-if="loading || proxies.length || error"
    class="authority-overview"
  >
    <v-card
      variant="outlined"
      class="authority-card"
    >
      <div
        v-if="proxies.length"
        class="authority-address"
      >
        <div class="eyebrow">YOUR ACTIVE ADDRESS</div>
        <strong v-if="activeAddress">{{ activeAddress }}</strong>
        <span
          v-else
          class="muted"
        >
          Enter your homeowner code or choose an address on a ballot.
        </span>
      </div>
      <v-progress-linear
        v-if="loading"
        indeterminate
        color="primary"
      />

      <div
        v-if="proxies.length"
        class="entrusted-section"
      >
        <div class="entrusted-heading">
          <div>
            <div class="eyebrow">VOTING AUTHORITY</div>
            <h3>Addresses that assigned you as a proxy</h3>
          </div>
          <v-chip
            size="small"
            color="primary"
            variant="tonal"
          >
            {{ proxies.length }} {{ proxies.length === 1 ? 'address' : 'addresses' }}
          </v-chip>
        </div>
        <p class="entrusted-description">
          These property owners entrusted you to vote on their behalf.
        </p>
        <v-list
          class="entrusted-list mt-2"
          aria-label="Addresses that assigned you as a proxy to vote"
        >
          <v-list-item
            v-for="proxy in proxies"
            :key="proxy.id"
            class="entrusted-item"
          >
            <template #prepend> <v-icon color="#20583F">mdi-home-account</v-icon></template>
            <template #title>{{ proxy.address }}</template>
          </v-list-item>
        </v-list>
      </div>
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        density="compact"
        class="ma-4"
      >
        {{ error }}
      </v-alert>
    </v-card>
  </section>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { api } from '../../../../../api'

  type Property = { id: string; address: string }

  const props = defineProps<{ electionId: string; propertyId: string }>()
  const activeAddress = ref('')
  const proxies = ref<Property[]>([])
  const loading = ref(false)
  const error = ref('')
  let loadSequence = 0

  watch(() => [props.electionId, props.propertyId], load, { immediate: true })

  async function load() {
    const sequence = ++loadSequence
    activeAddress.value = ''
    proxies.value = []
    error.value = ''
    if (!props.propertyId) {
      loading.value = false
      return
    }

    loading.value = true
    try {
      const election = await api<{ properties: Property[] }>(
        `/public/elections/${props.electionId}`,
      )
      if (sequence !== loadSequence) return
      activeAddress.value =
        election.properties.find((property) => property.id === props.propertyId)?.address ?? ''
      if (!activeAddress.value) return
      const response = await api<{ proxies: Property[] }>(
        `/public/elections/${props.electionId}/proxy-voters/${props.propertyId}`,
      )
      if (sequence !== loadSequence) return
      proxies.value = response.proxies
    } catch (cause) {
      if (sequence !== loadSequence) return
      error.value =
        cause instanceof Error
          ? cause.message
          : 'Could not load your address and proxy assignments.'
    } finally {
      if (sequence === loadSequence) loading.value = false
    }
  }
</script>

<style scoped>
  .authority-overview {
    margin: 22px 0 28px;
  }
  .authority-card {
    overflow: hidden;
    border-color: #e1e8e1;
    border-radius: 14px;
    background: #fff;
  }
  .authority-address {
    display: grid;
    gap: 6px;
    padding: 18px 20px;
    background: #f7faf6;
  }
  .authority-address strong {
    color: #304238;
    font-size: 17px;
  }
  .authority-address span {
    font-size: 13px;
  }
  .entrusted-section {
    padding: 18px 20px;
  }
  .entrusted-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }
  .entrusted-heading h3 {
    margin-top: 4px;
    color: #304238;
    font-family: 'Playfair Display', serif;
    font-size: 19px;
  }
  .entrusted-description {
    margin: 12px 0 0;
    color: #718078;
    font-size: 13px;
  }
  .entrusted-list {
    padding: 0;
  }
  .entrusted-item {
    min-height: 48px;
    border-top: 1px solid #edf0ec;
  }
  @media (max-width: 560px) {
    .entrusted-heading {
      align-items: flex-start;
      flex-direction: column;
    }
  }
</style>
