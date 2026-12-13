import type { ComputedRef, Ref } from 'vue'

export type HomeownerProperty = {
  id: string
  address: string
  mailing_address?: string | null
  owner_name?: string | null
  raw_import_data?: string | null
  access_code?: string | null
  in_good_standing: number
  emails: string | null
  phone_numbers: string | null
}

export type ImportPreviewRow = {
  line: number
  address: string
  mailingAddress: string
  ownerName: string
  rawData: Record<string, string>
  emails: string[]
  phoneNumbers: string[]
  rawStanding: string
  goodStanding: boolean | null
}

export type ImportFieldChange = {
  field: string
  current: string
  imported: string
  originalValue?: string
}
export type ImportChange = {
  line: number
  address: string
  action: 'Create' | 'Update'
  changes: ImportFieldChange[]
}

export type HomeownerImportDialogModel = {
  open: Ref<boolean>
  importing: Ref<boolean>
  fileName: Ref<string>
  headers: Ref<string[]>
  rows: Ref<string[][]>
  previewRowLimit: Ref<number>
  error: Ref<string>
  isXlsxFile: ComputedRef<boolean>
  columnChoices: ComputedRef<Array<{ title: string; value: number }>>
  addressColumn: Ref<number>
  mailingAddressColumn: Ref<number>
  ownerNameColumn: Ref<number>
  emailColumn: Ref<number>
  phoneColumn: Ref<number>
  standingColumn: Ref<number>
  standingMeaning: Ref<'positive' | 'negative' | 'range'>
  standingRangeMin: Ref<string>
  standingRangeMax: Ref<string>
  standingMeanings: Array<{ title: string; value: 'positive' | 'negative' | 'range' }>
  invalidCsvRows: ComputedRef<ImportPreviewRow[]>
  importChanges: ComputedRef<ImportChange[]>
  csvPreviewRows: ComputedRef<ImportChange[]>
  invalidColumnMapping: ComputedRef<boolean>
  validStandingRange: ComputedRef<boolean>
  duplicatePreviewCount: ComputedRef<number>
  canApplyImport: ComputedRef<boolean>
  propertyCount: ComputedRef<number>
  originalStandingValue: (value: string) => string
}

export type AddAddressDialogModel = {
  addressOpen: Ref<boolean>
  address: Ref<string>
  mailingAddress: Ref<string>
  ownerName: Ref<string>
  email: Ref<string>
  phoneNumber: Ref<string>
  propertyError: Ref<boolean>
  propertyMessage: Ref<string>
  savingProperty: Ref<boolean>
  validAddress: ComputedRef<boolean>
  validContacts: ComputedRef<boolean>
  propertyCount: ComputedRef<number>
}

export type RemoveAddressesDialogModel = {
  removeAddressesOpen: Ref<boolean>
  savingProperty: Ref<boolean>
  propertyCount: ComputedRef<number>
}

export type PropertyEditDialogModel = {
  propertyEditOpen: Ref<boolean>
  propertyEditSaving: Ref<boolean>
  editAddress: Ref<string>
  editMailingAddress: Ref<string>
  editOwnerName: Ref<string>
  editEmails: Ref<string>
  editPhoneNumbers: Ref<string>
  editInGoodStanding: Ref<boolean>
  editPropertyError: Ref<string>
  duplicateEditAddress: ComputedRef<boolean>
  validEditContacts: ComputedRef<boolean>
  canSavePropertyEdit: ComputedRef<boolean>
}

export type AddBallotDialogModel = {
  ballotOpen: Ref<boolean>
  ballotName: Ref<string>
  savingBallot: Ref<boolean>
  ballotError: Ref<string>
  validBallotName: ComputedRef<boolean>
}
