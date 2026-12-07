<template>
  <v-autocomplete
    :model-value="modelValue"
    :items="items"
    item-title="address"
    item-value="id"
    :label="label"
    :placeholder="placeholder"
    :disabled="disabled"
    :clearable="clearable"
    :variant="variant"
    :density="density"
    :hide-details="hideDetails"
    autocomplete="off"
    @update:model-value="$emit('update:modelValue', $event ?? '')"
  />
</template>

<script setup lang="ts">
  type PropertyOption = { id: string; address: string }

  withDefaults(
    defineProps<{
      modelValue: string
      items: PropertyOption[]
      label: string
      placeholder?: string
      disabled?: boolean
      clearable?: boolean
      variant?:
        | 'outlined'
        | 'filled'
        | 'solo'
        | 'underlined'
        | 'plain'
        | 'solo-inverted'
        | 'solo-filled'
      density?: 'default' | 'comfortable' | 'compact'
      hideDetails?: boolean | 'auto'
    }>(),
    {
      placeholder: undefined,
      disabled: false,
      clearable: true,
      variant: 'outlined',
      density: 'comfortable',
      hideDetails: 'auto',
    },
  )

  defineEmits<{ (event: 'update:modelValue', value: string): void }>()
</script>
