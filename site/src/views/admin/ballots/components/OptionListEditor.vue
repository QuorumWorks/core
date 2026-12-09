<template>
  <section
    class="option-editor"
    :aria-disabled="disabled"
  >
    <div class="option-editor-heading">
      <div>
        <label class="option-editor-label">Answer options</label>
        <p class="option-editor-hint">Drag an option to reorder it, or use the arrow buttons.</p>
      </div>
      <v-btn
        variant="tonal"
        color="primary"
        prepend-icon="mdi-plus"
        :disabled="disabled"
        @click="addOption"
      >
        Add option
      </v-btn>
    </div>

    <div class="option-rows">
      <div
        v-for="(row, index) in rows"
        :key="row.id"
        class="option-row"
        :class="{
          'option-row-dragging': draggingId === row.id,
          'option-row-target': dragTargetId === row.id,
        }"
        @dragover.prevent="dragTargetId = row.id"
        @drop.prevent="dropOption($event, row.id)"
      >
        <v-btn
          icon="mdi-drag-vertical"
          size="small"
          variant="text"
          class="drag-handle"
          :disabled="disabled"
          :draggable="!disabled"
          :aria-label="`Drag to reorder option ${index + 1}`"
          @dragstart="startDrag($event, row.id)"
          @dragend="clearDrag"
        />
        <span class="option-number">{{ index + 1 }}</span>
        <v-text-field
          v-model="row.value"
          :label="`Option ${index + 1}`"
          variant="outlined"
          density="comfortable"
          hide-details="auto"
          :disabled="disabled"
          @update:model-value="emitOptions"
        />
        <div class="option-actions">
          <v-btn
            icon="mdi-arrow-up"
            size="small"
            variant="text"
            :disabled="disabled || index === 0"
            :aria-label="`Move option ${index + 1} up`"
            @click="moveOption(index, index - 1)"
          />
          <v-btn
            icon="mdi-arrow-down"
            size="small"
            variant="text"
            :disabled="disabled || index === rows.length - 1"
            :aria-label="`Move option ${index + 1} down`"
            @click="moveOption(index, index + 1)"
          />
          <v-btn
            icon="mdi-delete-outline"
            size="small"
            variant="text"
            color="error"
            :disabled="disabled"
            :aria-label="`Remove option ${index + 1}`"
            @click="removeOption(index)"
          />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'

  type OptionRow = { id: number; value: string }

  const props = withDefaults(defineProps<{ modelValue: string[]; disabled?: boolean }>(), {
    disabled: false,
  })
  const emit = defineEmits<{ 'update:modelValue': [value: string[]] }>()
  const rows = ref<OptionRow[]>([])
  const draggingId = ref<number | null>(null)
  const dragTargetId = ref<number | null>(null)
  let nextId = 0

  function sameValues(left: string[], right: string[]) {
    return left.length === right.length && left.every((value, index) => value === right[index])
  }

  function syncRows(values: string[]) {
    rows.value = values.map((value) => ({ id: nextId++, value }))
  }

  watch(
    () => props.modelValue,
    (values) => {
      if (
        !sameValues(
          rows.value.map((row) => row.value),
          values,
        )
      )
        syncRows(values)
    },
    { immediate: true, deep: true },
  )

  function emitOptions() {
    emit(
      'update:modelValue',
      rows.value.map((row) => row.value),
    )
  }

  function addOption() {
    if (props.disabled) return
    rows.value.push({ id: nextId++, value: '' })
    emitOptions()
  }

  function removeOption(index: number) {
    if (props.disabled) return
    rows.value.splice(index, 1)
    emitOptions()
  }

  function moveOption(from: number, to: number) {
    if (props.disabled || to < 0 || to >= rows.value.length || from === to) return
    const [moved] = rows.value.splice(from, 1)
    if (moved) rows.value.splice(to, 0, moved)
    emitOptions()
  }

  function startDrag(event: DragEvent, id: number) {
    if (props.disabled) return
    draggingId.value = id
    event.dataTransfer?.setData('text/plain', String(id))
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
  }

  function dropOption(event: DragEvent, targetId: number) {
    const draggedId = draggingId.value ?? Number(event.dataTransfer?.getData('text/plain'))
    if (props.disabled || !draggedId || draggedId === targetId) return clearDrag()
    const from = rows.value.findIndex((row) => row.id === draggedId)
    const initialTarget = rows.value.findIndex((row) => row.id === targetId)
    if (from < 0 || initialTarget < 0) return clearDrag()

    const targetElement = event.currentTarget as HTMLElement
    const insertAfterTarget =
      event.clientY >= targetElement.getBoundingClientRect().top + targetElement.offsetHeight / 2
    const [moved] = rows.value.splice(from, 1)
    if (!moved) return clearDrag()
    const targetAfterRemoval = rows.value.findIndex((row) => row.id === targetId)
    const insertionIndex = targetAfterRemoval + (insertAfterTarget ? 1 : 0)
    rows.value.splice(insertionIndex, 0, moved)
    emitOptions()
    clearDrag()
  }

  function clearDrag() {
    draggingId.value = null
    dragTargetId.value = null
  }
</script>

<style scoped>
  .option-editor {
    display: grid;
    gap: 12px;
    margin: 18px 0;
  }
  .option-editor-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .option-editor-label {
    color: #34483d;
    font-size: 14px;
    font-weight: 600;
  }
  .option-editor-hint {
    margin: 3px 0 0;
    color: #718078;
    font-size: 12px;
  }
  .option-rows {
    display: grid;
    gap: 8px;
  }
  .option-row {
    display: grid;
    grid-template-columns: 36px 24px minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px;
    padding: 8px;
    border: 1px solid #e1e8e1;
    border-radius: 10px;
    background: #fff;
    transition:
      border-color 120ms ease,
      background 120ms ease,
      opacity 120ms ease;
  }
  .option-row-target {
    border-color: #558269;
    background: #f5faf5;
  }
  .option-row-dragging {
    opacity: 0.45;
  }
  .drag-handle {
    cursor: grab;
  }
  .drag-handle:active {
    cursor: grabbing;
  }
  .option-number {
    color: #718078;
    font-size: 12px;
    text-align: center;
  }
  .option-actions {
    display: flex;
    align-items: center;
  }
  @media (max-width: 600px) {
    .option-editor-heading {
      align-items: flex-start;
      flex-direction: column;
    }
    .option-row {
      grid-template-columns: 28px 20px minmax(0, 1fr);
      gap: 5px;
    }
    .option-actions {
      grid-column: 3;
      justify-content: flex-end;
      margin-top: -8px;
    }
  }
</style>
