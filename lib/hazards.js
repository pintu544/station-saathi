// Whole tokens keep Devanagari vowel marks attached. JS \b is ASCII-centric.
const vocabulary = {
  smoke: /^(?:smoke|smoking|smoky|smokes|dhu+a+n?|धुआ[ँं]?|धु[ँं]आ|धुए[ँं]?|धु[ँं]ए|स्मोक)$/u,
  heat: /^(?:(?:over)?heat(?:s|ed|ing)?|hot|garam|garm|garmi|गर्म|गरम|गर्मी|गरमी|ओवरहीटिंग|हीट|हीटिंग)$/u,
  swelling: /^(?:swell(?:s|ing|ed)?|swollen|bulg(?:e|ing|ed)|phool(?:i|a|na)?|ful[ia]|sujan|सूजन|सूज[ाी]?|फूल[ाी]?|फुल[ाी]|फूलना|स्वेलिंग)$/u,
}

const prefix = /(?:^| )(?:no|not|without|bina|बिना|न)(?: any| very| much| visible| getting| signs? of| भी| बहुत)?$/u
// Only recognize explicit absence. “धुआँ नहीं जा रहा” reports ongoing smoke,
// and the negation in “आ रहा है नहीं पता क्यों” starts a new clause.
const suffix = /^(?:(?:दिख|निकल|आ|हो|रहा|रही|आता|दिखता|भी|aa|raha|rahi|bhi|nikal|dikh|ho) ){0,3}(?:नहीं|नही|nahi|nahin|nhi|न)(?:$| (?:है|हैं|था|थी|आ|आता|दिख|दिखता|निकल|हो|रहा|रही|और|या|लेकिन|hai|tha|thi|aa|dikh|nikal|ho|raha|rahi|aur|ya|lekin)(?: |$))/u

export function hazardTypes(text) {
  const found = new Set()
  for (const clause of text.normalize('NFC').toLowerCase().split(/[,.!?;।\n]/u)) {
    const words = clause.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
    let denied = -1
    words.forEach((word, i) => {
      const type = Object.keys(vocabulary).find(key => vocabulary[key].test(word))
      if (!type) return
      const before = words.slice(Math.max(0, i - 3), i).join(' ')
      const after = words.slice(i + 1, i + 6).join(' ')
      const list = denied >= 0 && i === denied + 2 && ['or', 'nor', 'या'].includes(words[i - 1])
      const negatedVerb = type === 'swelling' && /(?:^| )(?:नहीं|नही|nahi|nhi)$/u.test(before)
        && /^(?:रही|रहा|rahi|raha)(?: |$)/u.test(after)
      if (prefix.test(before) || list || negatedVerb || suffix.test(after)) {
        denied = i
      } else {
        found.add(type)
      }
    })
  }
  return [...found]
}

export function isHazard(symptoms) {
  return hazardTypes(symptoms).length > 0
}
