<template>
  <v-dialog
    v-model="open"
    max-width="900"
    scrollable
  >
    <v-card class="create-card pa-5 pa-md-7">
      <div class="d-flex align-start">
        <div>
          <div class="eyebrow">HOMEOWNER LIST</div>
          <h2>Import properties from CSV or Excel</h2>
        </div>
        <v-spacer />
        <v-btn
          icon="mdi-close"
          variant="text"
          aria-label="Close import"
          :disabled="importing"
          @click="open = false"
        />
      </div>
      <p class="muted mt-2 mb-4">
        {{ fileName }} · {{ rows.length }} data rows. Map columns to property fields. The complete
        source row is also saved with row 1’s headers as JSON keys.
      </p>
      <p
        v-if="propertyCount"
        class="muted mb-4"
      >
        Matching addresses will have their mapped values updated; new addresses will be added. Only
        records with changes appear in the preview.
      </p>
      <p
        v-else
        class="muted mb-4"
      >
        The file’s valid rows will be added as homeowner addresses.
      </p>
      <p
        v-if="isXlsxFile"
        class="muted mb-4"
      >
        The first worksheet in this workbook will be imported.
      </p>
      <p class="muted mb-4">
        Email and phone columns can contain multiple comma-separated values. You may map the same
        column to both contact fields.
      </p>
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        class="mb-4"
      >
        {{ error }}
      </v-alert>
      <template v-if="headers.length">
        <div class="csv-mapping-grid">
          <v-select
            v-model="addressColumn"
            :items="columnChoices"
            label="Property address column (required)"
            variant="outlined"
            density="comfortable"
          />
          <v-select
            v-model="mailingAddressColumn"
            :items="columnChoices"
            label="Mailing address column (optional)"
            variant="outlined"
            density="comfortable"
          />
          <v-select
            v-model="ownerNameColumn"
            :items="columnChoices"
            label="Homeowner name column (optional)"
            variant="outlined"
            density="comfortable"
          />
          <v-select
            v-model="emailColumn"
            :items="columnChoices"
            label="Email addresses column (optional)"
            variant="outlined"
            density="comfortable"
          />
          <v-select
            v-model="phoneColumn"
            :items="columnChoices"
            label="Phone numbers column (optional)"
            variant="outlined"
            density="comfortable"
          />
          <v-select
            v-model="standingColumn"
            :items="columnChoices"
            label="Good-standing column (optional)"
            variant="outlined"
            density="comfortable"
          />
          <div
            v-if="standingColumn >= 0"
            class="standing-mapping"
          >
            <v-select
              v-model="standingMeaning"
              :items="standingMeanings"
              label="This column’s values indicate"
              variant="outlined"
              density="comfortable"
            />
            <v-expand-transition>
              <div
                v-if="standingMeaning === 'range'"
                class="standing-range-inputs"
              >
                <v-text-field
                  v-model="standingRangeMin"
                  type="number"
                  step="any"
                  prefix="≥"
                  aria-label="Minimum good-standing value"
                  placeholder="Min"
                  variant="outlined"
                  density="compact"
                  hide-details
                />
                <v-text-field
                  v-model="standingRangeMax"
                  type="number"
                  step="any"
                  prefix="≤"
                  aria-label="Maximum good-standing value"
                  placeholder="Max"
                  variant="outlined"
                  density="compact"
                  hide-details
                />
              </div>
            </v-expand-transition>
          </div>
        </div>
        <v-alert
          v-if="invalidColumnMapping"
          type="error"
          variant="tonal"
          class="mb-3"
        >
          The address and good-standing columns must be separate from each other and the contact
          columns. Email and phone fields may use the same column.
        </v-alert>
        <p
          v-if="standingColumn >= 0 && standingMeaning !== 'range'"
          class="muted csv-help"
        >
          Recognized values include yes/no, true/false, 1/0, good, current, eligible, delinquent,
          and blocked. Blank values default to good standing; unknown values must be corrected in
          the file.
        </p>
        <p
          v-if="standingColumn >= 0 && standingMeaning === 'range'"
          class="muted csv-help"
        >
          Values within the inclusive minimum and maximum are in good standing. Blank, non-numeric,
          and out-of-range values are blocked.
        </p>
        <v-alert
          v-if="standingColumn >= 0 && standingMeaning === 'range' && !validStandingRange"
          type="error"
          variant="tonal"
          class="mb-3"
        >
          Enter numeric minimum and maximum values, with the minimum no greater than the maximum.
        </v-alert>
        <v-alert
          v-if="invalidCsvRows.length"
          type="error"
          variant="tonal"
          class="my-3"
        >
          {{ invalidCsvRows.length }} row{{ invalidCsvRows.length === 1 ? '' : 's' }} need
          attention. Check the address, contacts, good-standing value, and source row size (up to
          200 columns and 50 KB per row).

</v-alert>
        <v-alert
          v-else-if="rows.length > 5000"
          type="error"
          variant="tonal"
          class="my-3"
        >
          This file has more than the 5,000-row import limit. Split it into smaller files.
        </v-alert>
        <v-alert
          v-else-if="!importChanges.length"
          type="info"
          variant="tonal"
          class="my-3"
        >
          No homeowner records would change with this file and mapping.
        </v-alert>
        <div
          v-if="importChanges.length"
          class="d-flex align-center justify-space-between ga-4 mt-4 mb-2"
        >
          <div>
            <div class="eyebrow">CHANGES TO APPLY</div>
            <div class="muted">
              {{ importChanges.length }} homeowner record{{ importChanges.length === 1 ? '' : 's' }}
              will be created or updated.
            </div>
          </div>
          <v-select
            v-model="previewRowLimit"
            :items="[5, 10, 25, 50, 100]"
            label="Rows shown"
            variant="outlined"
            density="compact"
            hide-details
            class="preview-row-limit"
          />
        </div>
        <div
          v-if="importChanges.length"
          class="csv-preview-wrap mt-4"
        >
          <table class="csv-preview">
            <thead>
              <tr>
                <th>{{ isXlsxFile ? 'Worksheet row' : 'CSV row' }}</th>
                <th>Property address</th>
                <th>Action</th>
                <th>Values changing</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in csvPreviewRows"
                :key="row.line"
              >
                <td>{{ row.line }}</td>
                <td>{{ row.address }}</td>
                <td>{{ row.action }}</td>
                <td>
                  <div
                    v-for="change in row.changes"
                    :key="change.field"
                    class="preview-change"
                  >
                    <strong>{{ change.field }}:</strong> {{ change.current }} →
                    <v-tooltip
                      v-if="change.originalValue !== undefined"
                      :text="originalStandingValue(change.originalValue)"
                      location="top"
                    >
                      <template #activator="{ props }">
                        <span
                          v-bind="props"
                          class="source-value-cell"
                        >
                          {{ change.imported }}
                        </span>
                      </template>
                    </v-tooltip>
                    <template v-else>{{ change.imported }}</template>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <p
            v-if="importChanges.length > csvPreviewRows.length"
            class="muted mt-2"
          >

            Showing the first {{ csvPreviewRows.length }} of {{ importChanges.length }} changed
            records.

</p>
        </div>
        <p
          v-if="duplicatePreviewCount"
          class="muted mt-3"
        >
          {{ duplicatePreviewCount }} duplicate row{{ duplicatePreviewCount === 1 ? '' : 's' }} in
          the file will be skipped.

</p>
      </template>
      <div class="d-flex justify-end ga-2 mt-5">
        <v-btn
          variant="text"
          :disabled="importing"
          @click="open = false"
        >
          Cancel
        </v-btn>
        <v-btn
          color="primary"
          prepend-icon="mdi-file-import-outline"
          :loading="importing"
          :disabled="!canApplyImport"
          @click="$emit('apply')"
        >
          {{ propertyCount ? 'Apply updates' : 'Import homeowners' }}
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
  import type { HomeownerImportDialogModel } from '../../types'

  const props = defineProps<{ model: HomeownerImportDialogModel }>()
  defineEmits<{ (event: 'apply'): void }>()
  const {
    open,
    importing,
    fileName,
    headers,
    rows,
    previewRowLimit,
    error,
    isXlsxFile,
    columnChoices,
    addressColumn,
    mailingAddressColumn,
    ownerNameColumn,
    emailColumn,
    phoneColumn,
    standingColumn,
    standingMeaning,
    standingRangeMin,
    standingRangeMax,
    standingMeanings,
    invalidCsvRows,
    importChanges,
    csvPreviewRows,
    invalidColumnMapping,
    validStandingRange,
    duplicatePreviewCount,
    canApplyImport,
    propertyCount,
    originalStandingValue,
  } = props.model
</script>

<style scoped>
  .csv-mapping-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 12px;
    padding-top: 12px;
  }
  .standing-mapping {
    min-width: 0;
  }
  .standing-range-inputs {
    display: grid;
    grid-template-columns: repeat(2, minmax(80px, 130px));
    gap: 8px;
    padding: 2px 0 12px;
  }
  .csv-help {
    margin-top: -8px;
    font-size: 12px;
  }
  .csv-preview-wrap {
    max-height: 280px;
    overflow: auto;
    border: 1px solid #e2e8e1;
    border-radius: 10px;
  }
  .preview-row-limit {
    max-width: 150px;
  }
  .csv-preview {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
  }
  .csv-preview th,
  .csv-preview td {
    padding: 10px 12px;
    border-bottom: 1px solid #e8ede7;
    font-size: 13px;
  }
  .csv-preview th {
    position: sticky;
    top: 0;
    background: #f6f7f3;
    color: #40564a;
    font-weight: 600;
  }
  .csv-preview .source-value-cell {
    cursor: help;
    text-decoration: underline dotted;
    text-underline-offset: 3px;
  }
  .preview-change {
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .preview-change + .preview-change {
    margin-top: 4px;
  }
</style>
