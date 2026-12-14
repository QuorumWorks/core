<template>
  <v-dialog
    :model-value="open"
    max-width="620"
    persistent
    @update:model-value="!$event && emit('close')"
  >
    <v-card class="proxy-assignment-dialog pa-5 pa-md-7">
      <div class="d-flex align-start ga-4">
        <div>
          <div class="eyebrow">OWNER DELEGATION</div>
          <h2 class="mt-2">
            {{ editing ? 'Change an owner’s proxy' : 'Assign an owner’s proxy' }}
          </h2>
          <p class="muted mt-2">
            Choose an owner, then grant voting authority or quorum-only representation.
          </p>
        </div>
        <v-spacer />
        <v-btn
          icon="mdi-close"
          variant="text"
          aria-label="Close proxy assignment"
          @click="emit('close')"
        />
      </div>

      <div class="proxy-select-stack mt-5">
        <PropertyAddressAutocomplete
          :model-value="principal"
          :items="principalProperties"
          label="Owner’s property address"
          @update:model-value="emit('update:principal', $event)"
        />
        <div class="proxy-choice-label">What authority does this proxy grant?</div>
        <v-radio-group
          :model-value="scope"
          inline
          hide-details
          class="proxy-choice-group"
          @update:model-value="emit('update:scope', $event as 'voting' | 'quorum_only')"
        >
          <v-radio
            label="Voting proxy"
            value="voting"
            :disabled="!votingEnabled"
          />
          <v-radio
            label="Quorum only (no voting rights)"
            value="quorum_only"
            :disabled="!quorumOnlyEnabled"
          />
        </v-radio-group>
        <v-alert
          v-if="scope === 'quorum_only'"
          type="info"
        >
          {{
            quorumOnlyEnabled
              ? 'No recipient is required. This address counts toward quorum without granting voting rights.'
              : 'This saved assignment is inactive because quorum-only proxies are disabled. Choose another enabled authority type to activate it.'
          }}
        </v-alert>
        <template v-if="scope === 'voting'">
          <div class="proxy-choice-label">Who will receive this proxy?</div>
          <v-radio-group
            :model-value="choice"
            inline
            hide-details
            class="proxy-choice-group"
            @update:model-value="emit('update:choice', $event as 'owner' | 'president')"
          >
            <v-radio
              label="Another owner"
              value="owner"
            />
            <v-tooltip
              v-if="!presidentPropertyId"
              text="Set the HOA president’s property address before assigning votes to the president."
              location="top"
            >
              <template #activator="{ props: tooltipProps }">
                <span
                  v-bind="tooltipProps"
                  class="disabled-radio-tooltip"
                >
                  <v-radio
                    label="HOA president"
                    value="president"
                    disabled
                  />
                </span>
              </template>
            </v-tooltip>
            <v-radio
              v-else
              label="HOA president"
              value="president"
            />
          </v-radio-group>
          <v-expand-transition>
            <div
              v-if="choice === 'owner'"
              class="proxy-target-field"
            >
              <div class="proxy-flow-icon mb-4">
                <v-icon size="18">mdi-arrow-down</v-icon>
              </div>
              <PropertyAddressAutocomplete
                :model-value="target"
                :items="
                  properties.filter(
                    (property) => property.id !== principal && property.id !== presidentPropertyId,
                  )
                "
                label="Proxy property address"
                @update:model-value="emit('update:target', $event)"
              />
            </div>
          </v-expand-transition>
        </template>
      </div>

      <div class="d-flex justify-end ga-2 mt-5">
        <v-btn
          variant="text"
          :disabled="saving"
          @click="emit('close')"
        >
          Cancel
        </v-btn>
        <v-btn
          color="primary"
          :prepend-icon="editing ? 'mdi-content-save-outline' : 'mdi-account-switch-outline'"
          :loading="saving"
          :disabled="!validSelection"
          @click="emit('submit')"
        >
          {{ editing ? 'Save changes' : 'Assign proxy' }}
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
  import type { HomeownerProperty } from '../../types'
  import PropertyAddressAutocomplete from '../../../../../components/PropertyAddressAutocomplete.vue'

  defineProps<{
    open: boolean
    properties: HomeownerProperty[]
    principalProperties: HomeownerProperty[]
    presidentPropertyId: string | null
    votingEnabled: boolean
    quorumOnlyEnabled: boolean
    principal: string
    choice: 'owner' | 'president'
    scope: 'voting' | 'quorum_only'
    target: string
    saving: boolean
    validSelection: boolean
    editing: boolean
  }>()

  const emit = defineEmits<{
    (event: 'update:principal', value: string): void
    (event: 'update:choice', value: 'owner' | 'president'): void
    (event: 'update:scope', value: 'voting' | 'quorum_only'): void
    (event: 'update:target', value: string): void
    (event: 'close'): void
    (event: 'submit'): void
  }>()
</script>

<style scoped>
  .proxy-assignment-dialog h2 {
    color: #293d33;
    font-size: 22px;
  }
  .proxy-select-stack {
    display: grid;
    gap: 8px;
  }
  .proxy-choice-label {
    color: #41554a;
    font-size: 13px;
    font-weight: 600;
  }
  .proxy-choice-group {
    margin-top: -8px;
  }
  .proxy-choice-group :deep(.v-selection-control-group) {
    column-gap: 24px;
  }
  .disabled-radio-tooltip {
    display: inline-flex;
  }
  .proxy-target-field {
    padding-top: 2px;
  }
  .proxy-flow-icon {
    display: grid;
    place-items: center;
    width: 32px;
    height: 26px;
    justify-self: center;
    border-radius: 8px;
    background: #f2f5f1;
    color: #77857b;
  }
  @media (max-width: 600px) {
    .proxy-choice-group :deep(.v-selection-control-group) {
      flex-direction: column;
      align-items: flex-start;
      row-gap: 2px;
    }
  }
</style>
