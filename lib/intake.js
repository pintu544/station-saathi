import { stations } from '../fixtures/stations.js'
import { hazardTypes } from './hazards.js'

const localities = {
  'DL-001': 'करोल बाग', 'DL-002': 'लाजपत नगर', 'DL-003': 'द्वारका',
  'DL-004': 'रोहिणी', 'DL-005': 'साकेत', 'DL-006': 'नेहरू प्लेस',
  'DL-007': 'जनकपुरी', 'DL-008': 'मयूर विहार', 'DL-009': 'वसंत कुंज',
}

const numbers = new Map()
for (const list of ['एक दो तीन चार पाँच छह सात आठ नौ', 'one two three four five six seven eight nine',
  'ek do teen chaar paanch chhe saat aath nau']) {
  list.split(' ').forEach((word, i) => numbers.set(word, i + 1))
}
for (const [word, n] of [['पांच', 5], ['छे', 6], ['छः', 6], ['char', 4], ['panch', 5]]) {
  numbers.set(word, n)
}

function number(word) {
  return /^\d+$/.test(word) ? Number(word) : numbers.get(word)
}

function single(values) {
  return values.size === 1 ? [...values][0] : null
}

function target(text) {
  const stationIds = new Set()
  const slots = new Set()
  const words = text
    .replace(/\s[-−](?=\d)/gu, ' minus ')
    .replace(/(?:डी\s*एल|d\s*l)(?=\s*[-#:]?\s*\d)/gu, 'dl ')
    .replace(/(slot|स्लॉट|स्लाट|station|स्टेशन)(?=\d)/gu, '$1 ')
    .replace(/(\d)\.(\d)/g, '$1point$2')
    .match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
  const line = ' ' + words.join(' ') + ' '
  for (const [id, name] of stations) {
    if ([name.toLowerCase(), localities[id]].some(alias => line.includes(' ' + alias + ' '))) {
      stationIds.add(id)
    }
  }
  words.forEach((word, i) => {
    const slot = ['slot', 'स्लॉट', 'स्लाट'].includes(word)
    if (!slot && !['dl', 'station', 'स्टेशन'].includes(word)) return
    let j = i + 1
    if (['no', 'number', 'नंबर', 'नम्बर', 'id', 'आईडी'].includes(words[j])) j++
    const n = number(words[j])
    if (n === undefined && !slot && word !== 'dl') return // "Dwarka station"
    if (slot) slots.add(n >= 1 && n <= 8 ? n : null)
    else stationIds.add(stations.find(([id]) => id === 'DL-' + String(n).padStart(3, '0'))?.[0] ?? null)
    // Do not guess which asset a list refers to.
    if (['and', 'or', 'to', 'through', 'और', 'या', 'से'].includes(words[j + 1])) j++
    if (number(words[j + 1]) !== undefined) (slot ? slots : stationIds).add(null)
  })
  return { stationId: single(stationIds), slot: single(slots) }
}

export function parseReport(transcript) {
  const text = transcript.normalize('NFC').toLowerCase().replace(/[०-९]/g, d => d.charCodeAt(0) - 0x966)
  const symptoms = hazardTypes(text)
  const hazard = symptoms.length > 0
  const line = ' ' + text.replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ') + ' '
  if (/ (?:low voltage|(?:कम|लो|kam) (?:वोल्टेज|voltage)|(?:voltage|वोल्टेज) (?:is )?(?:low|कम|kam|लो)) /u.test(line)) {
    symptoms.push('voltage')
  }
  if (/ (?:(?:no|zero) current|(?:करंट|करेंट|current) (?:is )?(?:zero|नहीं|नही|nahi|nhi|बंद)|(?:चार्ज|चार्जिंग|charge|charging) (?:नहीं|नही|nahi|nhi)|not charging) /u.test(line)) {
    symptoms.push('current')
  }
  return { ...target(text), symptoms, hazard }
}
