<template>
  <section
    v-if="!authorized || loading || error"
    class="voter-access mb-8"
  >
    <div class="section-heading mb-4">
      <div>
        <div class="eyebrow">VOTER ACCESS</div>
        <h2>Confirm your address</h2>
      </div>
    </div>
    <v-card
      variant="outlined"
      class="access-card pa-4 pa-md-5"
    >
      <p class="muted mb-3">
        Select your property address. We’ll verify the email address or phone number on file before
        showing the ballots.
      </p>
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        class="mb-3"
      >
        {{ error }}
      </v-alert>
      <v-progress-linear
        v-if="loading"
        indeterminate
        color="primary"
        class="mb-3"
      />
      <v-autocomplete
        v-if="!selectedPropertyId"
        v-model="selectedPropertyId"
        :items="properties"
        item-title="address"
        item-value="id"
        label="Select your property address"
        variant="outlined"
        autocomplete="off"
        :disabled="loading || !properties.length"
      />
      <div
        v-else
        class="selected-address"
      >
        <span class="eyebrow">YOUR PROPERTY</span>
        <strong>{{ selectedProperty?.address }}</strong>
        <small>Locked for this election</small>
      </div>
      <v-alert
        v-if="registrationMismatchAddress"
        type="error"
        variant="tonal"
        class="mt-3"
      >

        You are already registered for address {{ registrationMismatchAddress }}. You cannot change
        to another address.

</v-alert>
      <VoterAddressVerification
        v-else-if="selectedProperty && !authorized"
        :key="selectedProperty.id"
        :election-id="electionId"
        :property-id="selectedProperty.id"
        :property-address="selectedProperty.address"
        @verified="onVerified"
      />
      <v-alert
        v-else-if="authorized"
        type="success"
        variant="tonal"
        class="mt-3"
      >
        Address verified. Open ballots are now available below.
      </v-alert>
    </v-card>
  </section>
  <v-alert
    v-else
    type="success"
    variant="tonal"
    class="voter-confirmation mb-8"
    role="status"
  >
    Address confirmed. Open ballots will be available below when voting begins.
  </v-alert>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { api } from '../../../../../api'
  import VoterAddressVerification from '../../../../../components/VoterAddressVerification.vue'
  import {
    getRememberedPropertyId,
    forgetPropertyId,
    rememberPropertyId,
  } from '../../../../../utils/rememberedProperties'
  import {
    getVoterVerification,
    saveVoterVerification,
  } from '../../../../../utils/voterVerification'

  type Property = { id: string; address: string }

  const props = defineProps<{ electionId: string; propertyCode?: string }>()
  const emit = defineEmits<{ accessChange: [value: { propertyId: string; authorized: boolean }] }>()
  const properties = ref<Property[]>([])
  const selectedPropertyId = ref('')
  const codePropertyId = ref('')
  const verificationToken = ref('')
  const registrationMismatchAddress = ref('')
  const loading = ref(false)
  const error = ref('')
  const selectedProperty = computed(() =>
    properties.value.find((property) => property.id === selectedPropertyId.value),
  )
  const authorized = computed(() =>
    Boolean(
      !registrationMismatchAddress.value &&
      ((props.propertyCode && codePropertyId.value === selectedPropertyId.value) ||
        verificationToken.value),
    ),
  )

  watch(() => [props.electionId, props.propertyCode], load, { immediate: true })
  watch(selectedPropertyId, (propertyId) => {
    verificationToken.value = ''
    if (!propertyId || !properties.value.some((property) => property.id === propertyId)) {
      emitAccessChange()
      return
    }
    rememberPropertyId(props.electionId, propertyId)
    verificationToken.value = getVoterVerification(props.electionId, propertyId)?.token ?? ''
    emitAccessChange()
  })
  watch(authorized, emitAccessChange)

  async function load() {
    loading.value = true
    error.value = ''
    properties.value = []
    selectedPropertyId.value = ''
    codePropertyId.value = ''
    verificationToken.value = ''
    registrationMismatchAddress.value = ''
    try {
      const election = await api<{ properties: Property[] }>(
        `/public/elections/${props.electionId}`,
      )
      properties.value = election.properties
      const rememberedId = getRememberedPropertyId(props.electionId)
      const rememberedProperty = properties.value.find((property) => property.id === rememberedId)

      if (props.propertyCode) {
        const result = await api<{ property: Property }>(
          `/public/elections/${props.electionId}/property-code/${encodeURIComponent(props.propertyCode)}`,
        )
        codePropertyId.value = result.property.id
        if (rememberedProperty && rememberedProperty.id !== result.property.id) {
          selectedPropertyId.value = rememberedProperty.id
          registrationMismatchAddress.value = rememberedProperty.address
        } else {
          selectedPropertyId.value = result.property.id
        }
      } else if (rememberedProperty) {
        selectedPropertyId.value = rememberedProperty.id
      } else if (rememberedId) {
        forgetPropertyId(props.electionId)
      }
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load property addresses.'
    } finally {
      loading.value = false
      emitAccessChange()
    }
  }

  function onVerified(value: { token: string; expiresAt: string }) {
    if (!selectedProperty.value) return
    verificationToken.value = value.token
    saveVoterVerification(props.electionId, selectedProperty.value.id, value)
  }

  function emitAccessChange() {
    emit('accessChange', { propertyId: selectedPropertyId.value, authorized: authorized.value })
  }
</script>

<style scoped>
  .access-card {
    border-color: #dbe5dc;
  }
  .selected-address {
    display: grid;
    gap: 3px;
    margin: 8px 0 16px;
  }
  .selected-address strong {
    color: #30453b;
  }
  .selected-address small {
    color: #76827b;
  }
  .voter-confirmation {
    border: 1px solid #cfe1d1;
    border-radius: 12px;
    background: #f5faf5;
    color: #28583d;
  }
</style>
