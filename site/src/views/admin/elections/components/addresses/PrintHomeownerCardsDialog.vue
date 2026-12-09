<template>
  <v-dialog
    :model-value="open"
    max-width="540"
    @update:model-value="!$event && emit('close')"
  >
    <v-card class="pa-5 pa-md-6">
      <div class="d-flex align-start">
        <div>
          <div class="eyebrow">HOMEOWNER HANDOUTS</div>
          <h2>Print voter cards</h2>
        </div>
        <v-spacer />
        <v-btn
          icon="mdi-close"
          variant="text"
          aria-label="Close"
          @click="emit('close')"
        />
      </div>
      <p class="muted mt-2">
        Each handout has a full-page voting code, the homepage URL, and a QR code. You can edit the
        handout text in the print preview before printing.
      </p>
      <v-select
        v-model="paperSize"
        :items="paperSizes"
        label="Paper size"
        variant="outlined"
        class="mt-4"
      />
      <v-switch
        v-if="paperSize !== 'letter'"
        v-model="doubleSided"
        color="primary"
        label="Print address and voter card on both sides"
        hide-details
        class="mb-2"
      />
      <v-alert
        v-if="paperSize !== 'letter' && doubleSided"
        type="info"
        variant="tonal"
        density="compact"
        class="mb-4"
      >
        The address and stamp side prints first, followed by the voter card side. Enable two-sided
        or duplex printing in the printer dialog.
      </v-alert>
      <div class="muted mb-4">
        {{ printableProperties.length }} of {{ properties.length }} addresses have a homeowner code.
        {{ paperDescription }} Select the matching paper stock in your printer settings.
      </div>
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        class="mb-4"
      >
        {{ error }}
      </v-alert>
      <div class="d-flex justify-end ga-2">
        <v-btn
          variant="text"
          :disabled="printing"
          @click="emit('close')"
        >
          Cancel
        </v-btn>
        <v-btn
          color="primary"
          prepend-icon="mdi-printer-outline"
          :disabled="!printableProperties.length || printing"
          :loading="printing"
          @click="printCards"
        >
          Prepare handouts
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import type { Ballot } from '../../../../../api'
  import type { HomeownerProperty } from '../../types'
  import { inferMeetingLocation } from '../../../../../utils/meetingLocation'
  import { formatPostalAddress } from '../../../../../utils/postalAddress'

  type PaperSize = 'letter' | '4x6' | '3x5'

  const props = defineProps<{
    open: boolean
    electionId: string
    properties: HomeownerProperty[]
    electionName: string
    electionDescription: string
    electionCode: string
    meetingAt: string | null
    meetingLocation: string | null
    meetingLink: string | null
    ballots: Ballot[]
    votingProxiesEnabled: boolean
    quorumOnlyProxiesEnabled: boolean
  }>()
  const emit = defineEmits<{ (event: 'close'): void }>()
  const paperSize = ref<PaperSize>('letter')
  const doubleSided = ref(false)
  const printing = ref(false)
  const error = ref('')
  const paperSizes = [
    { title: 'Letter, 8.5 x 11 in (one handout per sheet)', value: 'letter' },
    { title: '4 × 6 in · landscape (one card per sheet)', value: '4x6' },
    { title: '3 × 5 in · landscape (one card per sheet)', value: '3x5' },
  ]
  const printableProperties = computed(() =>
    props.properties.filter((property) => Boolean(property.access_code)),
  )
  watch(paperSize, (size) => {
    if (size === 'letter') doubleSided.value = false
  })
  const paperDescription = computed(() =>
    paperSize.value === 'letter'
      ? 'Letter prints one handout on each full-size page.'
      : doubleSided.value
        ? 'Each homeowner uses two consecutive pages for duplex printing.'
        : 'Each card prints on its own landscape sheet.',
  )

  async function printCards() {
    if (!printableProperties.value.length || printing.value) return
    error.value = ''
    const printWindow = window.open('', '_blank')
    if (!printWindow) {
      error.value = 'Allow pop-ups for this site to open the print view.'
      return
    }
    printing.value = true
    try {
      const { toDataURL } = await import('qrcode')
      const cards = await Promise.all(
        printableProperties.value.map(async (property) => {
          const url = `${window.location.origin}/`
          const propertyCode = property.access_code ?? ''
          const electionUrl = `${window.location.origin}/elections/${encodeURIComponent(props.electionId)}?propertyCode=${encodeURIComponent(propertyCode)}`
          const electionQrCode = await toDataURL(electionUrl, {
            errorCorrectionLevel: 'M',
            margin: 1,
            width: 320,
            color: { dark: '#17281f', light: '#ffffff' },
          })
          return {
            property,
            url,
            electionQrCode,
            entryCode: formatCombinedElectionCode(props.electionCode, propertyCode),
          }
        }),
      )

      const title = `${props.electionName} homeowner voter cards`
      const duplex = doubleSided.value && paperSize.value !== 'letter'
      const pages = cards
        .map((card, cardIndex) => {
          const addressPage = duplex
            ? `<section class="print-page ${paperSize.value}"><div class="cards">${addressSideTemplate(card)}</div></section>`
            : ''
          const finalPage = cardIndex === cards.length - 1 ? ' data-last-page="true"' : ''
          const voterPage = `<section class="print-page ${paperSize.value}"${finalPage}><div class="cards">${cardTemplate(card)}</div></section>`
          return addressPage + voterPage
        })
        .join('')
      const styles = printStyles(paperSize.value)
      printWindow.document.open()
      printWindow.document.write(
        `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${styles}</style></head><body><nav class="print-controls"><span>Click any handout text to edit it. Select Print when ready.</span><button id="print-handouts" type="button">Print handouts</button></nav><main>${pages}</main></body></html>`,
      )
      printWindow.document.close()
      await Promise.all(
        Array.from(printWindow.document.images, (image) => image.decode().catch(() => undefined)),
      )
      const fitSmallCards = () => {
        if (paperSize.value === 'letter') return
        const smallestBaseFont = paperSize.value === '4x6' ? 5.5 : 4.5
        const maximumShrink = smallestBaseFont - 0.25
        printWindow.document
          .querySelectorAll<HTMLElement>('.card, .postal-card')
          .forEach((card) => {
            let shrink = 0
            card.style.setProperty('--fit-shrink', '0pt')
            const contentAreas = [
              card,
              ...card.querySelectorAll<HTMLElement>(
                '.card-heading, .card-copy, .qr-block, .recipient',
              ),
            ]
            const overflows = () =>
              contentAreas.some(
                (area) =>
                  area.scrollHeight > area.clientHeight + 1 ||
                  area.scrollWidth > area.clientWidth + 1,
              )
            while (overflows() && shrink < maximumShrink) {
              shrink = Math.min(maximumShrink, shrink + 0.25)
              card.style.setProperty('--fit-shrink', `${shrink}pt`)
            }
          })
      }
      printWindow.document.querySelectorAll<HTMLElement>('.card, .postal-card').forEach((card) => {
        card.addEventListener('input', () => printWindow.requestAnimationFrame(fitSmallCards))
      })
      printWindow.addEventListener('beforeprint', fitSmallCards)
      printWindow.document.getElementById('print-handouts')?.addEventListener('click', () => {
        fitSmallCards()
        printWindow.requestAnimationFrame(() => printWindow.print())
      })
      fitSmallCards()
      printWindow.focus()
    } catch (cause) {
      printWindow.close()
      error.value =
        cause instanceof Error
          ? `Could not prepare the printout: ${cause.message}`
          : 'Could not prepare the printout.'
    } finally {
      printing.value = false
    }
  }

  type PrintableCard = {
    property: HomeownerProperty
    url: string
    electionQrCode: string
    entryCode: string
  }

  function addressSideTemplate(card: PrintableCard): string {
    const recipientAddress = formatPostalAddress(
      card.property.mailing_address?.trim() || card.property.address,
    )
    return `<article class="postal-card" contenteditable="true" spellcheck="false">
    <div class="stamp-box">STAMP</div>
    <div class="recipient">
      <div class="recipient-label">DELIVER TO</div>
      <div class="recipient-name">${escapeHtml(card.property.owner_name || 'Homeowner')}</div>
      <div class="recipient-address">${escapeHtml(recipientAddress)}</div>
    </div>
  </article>`
  }

  function cardTemplate(card: PrintableCard): string {
    const meetingTime = props.meetingAt
      ? new Date(props.meetingAt).toLocaleString(undefined, {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          timeZoneName: 'short',
        })
      : ''
    const ballotDetails = props.ballots
      .map((ballot) => {
        const status =
          ballot.status === 'open' ? 'Open' : ballot.status === 'closed' ? 'Closed' : 'Not open yet'
        const deadline = ballot.close_at
          ? `, closes ${formatBallotDeadline(ballot.close_at, ballot.timezone)}`
          : ''
        return `<li><strong>${escapeHtml(ballot.name)}</strong> — ${status}${escapeHtml(deadline)}</li>`
      })
      .join('')
    const proxyAnswer =
      props.votingProxiesEnabled && props.quorumOnlyProxiesEnabled
        ? '<p><strong>Can I submit a proxy if I cannot make it?</strong> Yes. You can submit a voting proxy so an assigned representative can vote for you. You can also submit a quorum-only proxy, which counts your address toward quorum but does not cast a vote.</p>'
        : props.votingProxiesEnabled
          ? '<p><strong>Can I submit a proxy if I cannot make it?</strong> Yes. Submit a voting proxy so an assigned representative can vote for you. Any addresses you may vote for appear after you enter your code.</p>'
          : props.quorumOnlyProxiesEnabled
            ? '<p><strong>Can I submit a proxy if I cannot make it?</strong> Yes. You can submit a quorum-only proxy to count your address toward quorum, but it cannot cast a vote for you.</p>'
            : ''
    const displayMeetingLocation =
      props.meetingLocation?.trim() || inferMeetingLocation(props.meetingLink)
    const meetingDetails = [
      meetingTime ? `<p><strong>Voting date and time:</strong> ${escapeHtml(meetingTime)}</p>` : '',
      displayMeetingLocation
        ? `<p><strong>Location:</strong> ${escapeHtml(displayMeetingLocation)}</p>`
        : '',
    ]
      .filter(Boolean)
      .join('')
    return `<article class="card" contenteditable="true" spellcheck="false">
    <header class="card-heading"><div class="eyebrow">ELECTION INFORMATION</div><h1>Your voting code for ${escapeHtml(props.electionName)}</h1>${props.electionDescription ? `<p>${escapeHtml(props.electionDescription)}</p>` : '<p>Bring this handout or save the code before you vote.</p>'}</header>
    <div class="card-copy">
      <div class="election-name">${escapeHtml(props.electionName)}</div>
      <div class="owner-name">${escapeHtml(card.property.owner_name || 'Homeowner')}</div>
      <div class="address">${escapeHtml(card.property.address)}</div>
      <div class="code-label">YOUR ELECTION CODE</div>
      <div class="code">${escapeHtml(card.entryCode)}</div>
      <section class="quick-answers"><h2>Quick questions</h2>
        <p><strong>How do I vote?</strong> Scan the QR code or visit the homepage, enter your code, open the ballot, select your choices, and submit.</p>
        ${props.ballots.length ? `<p><strong>Which ballots are in this election?</strong></p><ul>${ballotDetails}</ul>` : ''}
        ${proxyAnswer}
        ${meetingDetails}
      </section>
    </div>
    <div class="qr-block">
      <img src="${card.electionQrCode}" alt="QR code to open this election with your address selected">
      <div>Scan to open this election</div>
      <div class="url-label">Voting homepage</div>
      <div class="url">${escapeHtml(card.url)}</div>
    </div>
  </article>`
  }

  function formatBallotDeadline(value: string, timeZone: string | null): string {
    const date = new Date(value)
    if (!Number.isFinite(date.getTime())) return 'date unavailable'
    try {
      return `${date.toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
        ...(timeZone ? { timeZone } : {}),
      })}${timeZone ? ` (${timeZone})` : ''}`
    } catch {
      return date.toLocaleString()
    }
  }

  function formatCombinedElectionCode(
    electionCode: string | null | undefined,
    homeownerCode: string,
  ): string {
    const compact = `${electionCode ?? ''}${homeownerCode}`.replace(/[\s-]/g, '').toUpperCase()
    if (compact.length !== 12) return compact
    return `${compact.slice(0, 4)}-${compact.slice(4, 8)}-${compact.slice(8)}`
  }

  function escapeHtml(value: unknown): string {
    return String(value ?? '').replace(
      /[&<>"']/g,
      (character) =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ??
        character,
    )
  }

  function printStyles(size: PaperSize): string {
    const pageRule =
      size === 'letter'
        ? '@page { size: letter portrait; margin: .25in; }'
        : size === '4x6'
          ? '@page { size: 6in 4in; margin: .2in; }'
          : '@page { size: 5in 3in; margin: .15in; }'
    const dimensions =
      size === 'letter'
        ? '.print-page { width: 8in; height: 10.5in; } .qr-block { width: 2in; } .qr-block img { width: 2in; height: 2in; } .card-heading h1 { font-size: 27pt; } .owner-name { font-size: 22pt; } .code { font-size: 30pt; } .url { font-size: 12pt; } .quick-answers { font-size: 12pt; }'
        : size === '4x6'
          ? '.print-page { width: 5.6in; height: 3.6in; } .qr-block { width: 1.2in; } .qr-block img { width: 1.2in; height: 1.2in; } .card-heading h1 { font-size: calc(11pt - var(--fit-shrink, 0pt)); } .card-heading p, .quick-answers { font-size: calc(5.5pt - var(--fit-shrink, 0pt)); } .owner-name { font-size: calc(10pt - var(--fit-shrink, 0pt)); } .code { font-size: calc(14pt - var(--fit-shrink, 0pt)); } .url { font-size: calc(5.5pt - var(--fit-shrink, 0pt)); }'
          : '.print-page { width: 4.7in; height: 2.7in; } .qr-block { width: .85in; } .qr-block img { width: .85in; height: .85in; } .card-heading h1 { font-size: calc(8pt - var(--fit-shrink, 0pt)); } .card-heading p, .quick-answers { font-size: calc(4.5pt - var(--fit-shrink, 0pt)); } .owner-name { font-size: calc(8pt - var(--fit-shrink, 0pt)); } .code { font-size: calc(11pt - var(--fit-shrink, 0pt)); } .url { font-size: calc(4.5pt - var(--fit-shrink, 0pt)); }'
    return `${pageRule}
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; color: #20352a; font-family: Arial, sans-serif; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    .print-controls { display: flex; position: sticky; top: 0; z-index: 2; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 18px; background: #f1f5f0; font-size: 14px; }
    .print-controls button { padding: 9px 16px; border: 0; border-radius: 6px; background: #315b40; color: white; font: inherit; font-weight: 700; cursor: pointer; }
    ${dimensions}
    .print-page { break-after: page; page-break-after: always; overflow: hidden; }
    .print-page[data-last-page="true"] { break-after: auto; page-break-after: auto; }
    .cards { width: 100%; height: 100%; }
    .card { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: auto 1fr; align-items: center; gap: .12in .2in; width: 100%; height: 100%; padding: .28in; border: 1px dashed #9baa9e; border-radius: .08in; overflow: hidden; }
    .postal-card { position: relative; width: 100%; height: 100%; padding: .28in; border: 1px dashed #9baa9e; border-radius: .08in; overflow: hidden; }
    .stamp-box { position: absolute; top: .28in; right: .28in; display: grid; place-items: center; width: .9in; height: .7in; border: 1px solid #9baa9e; color: #607267; font-size: calc(7pt - var(--fit-shrink, 0pt)); font-weight: 700; letter-spacing: .06em; }
    .recipient { position: absolute; right: 1.3in; bottom: .32in; left: .35in; min-width: 0; overflow-wrap: anywhere; }
    .recipient-label { margin-bottom: .05in; color: #607267; font-size: calc(6pt - var(--fit-shrink, 0pt)); font-weight: 700; letter-spacing: .06em; }
    .recipient-name { font-size: calc(14pt - var(--fit-shrink, 0pt)); font-weight: 700; line-height: 1.15; }
    .recipient-address { margin-top: .05in; font-size: calc(11pt - var(--fit-shrink, 0pt)); line-height: 1.2; white-space: pre-line; }
    .card-heading { grid-column: 1 / -1; }
    .card-heading h1 { margin: .04in 0; color: #20352a; line-height: 1.08; }
    .card-heading p { margin: 0; }
    .card-copy { min-width: 0; align-self: stretch; }
    .election-name { margin-bottom: .05in; color: #607267; font-size: calc(7pt - var(--fit-shrink, 0pt)); font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
    .owner-name { font-size: calc(12pt - var(--fit-shrink, 0pt)); font-weight: 700; line-height: 1.15; }
    .address { margin-top: .04in; font-size: calc(9pt - var(--fit-shrink, 0pt)); line-height: 1.2; overflow-wrap: anywhere; }
    .code-label, .url-label { margin-top: .09in; color: #52665a; font-size: calc(6pt - var(--fit-shrink, 0pt)); font-weight: 700; letter-spacing: .05em; text-transform: uppercase; }
    .code { margin-top: .025in; font-family: ui-monospace, Consolas, monospace; font-size: calc(12pt - var(--fit-shrink, 0pt)); font-weight: 800; letter-spacing: .08em; }
    .url { margin-top: .02in; font-size: calc(6pt - var(--fit-shrink, 0pt)); line-height: 1.15; overflow-wrap: anywhere; word-break: break-all; }
    .quick-answers { margin-top: .16in; line-height: 1.3; overflow-wrap: anywhere; }
    .quick-answers h2 { margin: 0 0 .05in; color: #304d3a; font-size: 1.1em; }
    .quick-answers p { margin: .035in 0; }
    .qr-block { display: flex; flex: 0 0 auto; flex-direction: column; align-items: center; gap: .04in; font-size: calc(6pt - var(--fit-shrink, 0pt)); font-weight: 700; text-align: center; }
    .qr-block img { display: block; }
    @media print { body { margin: 0; } .print-controls { display: none; } }
  `
  }
</script>
