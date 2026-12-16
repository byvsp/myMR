// Offline English-to-Tamil phonetic transliteration engine (word-level, syllable-aware)

const VOWELS: Record<string, string> = {
  a: 'அ',
  aa: 'ஆ',
  A: 'ஆ',
  i: 'இ',
  ee: 'ஈ',
  ii: 'ஈ',
  I: 'ஈ',
  u: 'உ',
  oo: 'ஊ',
  uu: 'ஊ',
  U: 'ஊ',
  e: 'எ',
  ae: 'ஏ',
  E: 'ஏ',
  ai: 'ஐ',
  o: 'ஒ',
  oa: 'ஓ',
  O: 'ஓ',
  au: 'ஔ',
  ou: 'ஔ',
};

const VOWEL_SIGNS: Record<string, string> = {
  a: '',
  aa: 'ா',
  A: 'ா',
  i: 'ி',
  ee: 'ீ',
  ii: 'ீ',
  I: 'ீ',
  u: 'ு',
  oo: 'ூ',
  uu: 'ூ',
  U: 'ூ',
  e: 'ெ',
  ae: 'ே',
  E: 'ே',
  ai: 'ை',
  o: 'ொ',
  oa: 'ோ',
  O: 'ோ',
  au: 'ௌ',
  ou: 'ௌ',
};

// Multi-consonant phonetic clusters (prefix + final consonant base)
const CLUSTERS: Record<string, { prefix: string; finalBase: string }> = {
  ndr: { prefix: 'ன்', finalBase: 'ற' },
  ntr: { prefix: 'ன்', finalBase: 'ற' },
  ndh: { prefix: 'ந்', finalBase: 'த' },
  nth: { prefix: 'ந்', finalBase: 'த' },
  ng: { prefix: 'ங்', finalBase: 'க' },
  nk: { prefix: 'ங்', finalBase: 'க' },
  nj: { prefix: 'ஞ்', finalBase: 'ச' },
  mb: { prefix: 'ம்', finalBase: 'ப' },
  mp: { prefix: 'ம்', finalBase: 'ப' },
  tr: { prefix: 'ற்', finalBase: 'ற' },
  rr: { prefix: 'ற்', finalBase: 'ற' },
};

const CONSONANTS: Record<string, string> = {
  ksh: 'க்ஷ',
  k: 'க',
  g: 'க',
  kh: 'க',
  gh: 'க',
  ch: 'ச',
  c: 'ச',
  s: 'ச',
  j: 'ஜ',
  ny: 'ஞ',
  t: 'ட',
  d: 'ட',
  T: 'ட',
  D: 'ட',
  N: 'ண',
  th: 'த',
  dh: 'த',
  nh: 'ந',
  n: 'ன',
  p: 'ப',
  b: 'ப',
  ph: 'ப',
  bh: 'ப',
  m: 'ம',
  y: 'ய',
  r: 'ர',
  R: 'ற',
  l: 'ல',
  L: 'ள',
  zh: 'ழ',
  z: 'ழ',
  v: 'வ',
  w: 'வ',
  sh: 'ஷ',
  S: 'ஸ',
  h: 'ஹ',
};

const PULLI = '்';

// Built-in offline Tamil dictionary for common school, MR form, month, and TN district words
const OFFLINE_TAMIL_DICT: Record<string, string[]> = {
  // Tamil & English Month Names
  january: ['ஜனவரி'],
  janavari: ['ஜனவரி'],
  february: ['பிப்ரவரி'],
  febravari: ['பிப்ரவரி'],
  march: ['மார்ச்'],
  maarch: ['மார்ச்'],
  april: ['ஏப்ரல்'],
  may: ['மே'],
  june: ['ஜூன்'],
  joom: ['ஜூன்'],
  july: ['ஜூலை'],
  joolai: ['ஜூலை'],
  august: ['ஆகஸ்ட்'],
  september: ['செப்டம்பர்'],
  october: ['அக்டோபர்'],
  november: ['நவம்பர்'],
  december: ['டிசம்பர்'],
  disambar: ['டிசம்பர்'],
  matham: ['மாதம்'],
  maatham: ['மாதம்'],
  madham: ['மாதம்'],
  // School & MR Form Vocabulary
  palli: ['பள்ளி'],
  thodakkapalli: ['தொடக்கப்பள்ளி'],
  nadunilaipalli: ['நடுநிலைப்பள்ளி'],
  uyarnilaipalli: ['உயர்நிலைப்பள்ளி'],
  ooratchi: ['ஊராட்சி'],
  ondriyam: ['ஒன்றியம்'],
  ondriam: ['ஒன்றியம்'],
  vattaram: ['வட்டாரம்'],
  mavattam: ['மாவட்டம்'],
  aasiriyar: ['ஆசிரியர்'],
  asiriyar: ['ஆசிரியர்'],
  thalamai: ['தலைமை'],
  thalaimaiaasiriyar: ['தலைமை ஆசிரியர்'],
  thunai: ['துணை'],
  idainilai: ['இடைநிலை'],
  pattadhari: ['பட்டதாரி'],
  manavar: ['மாணவர்'],
  maanavar: ['மாணவர்'],
  aan: ['ஆண்'],
  pen: ['பெண்'],
  vaguppu: ['வகுப்பு'],
  pirivu: ['பிரிவு'],
  varugai: ['வருகை'],
  padhivu: ['பதிவு'],
  pathivu: ['பதிவு'],
  kudikanakku: ['குடிக்கணக்கு'],
  gramam: ['கிராமம்'],
  sontham: ['சொந்தம்'],
  vaadagai: ['வாடகை'],
  nirandharam: ['நிரந்தரம்'],
  tharkalikam: ['தற்காலிகம்'],
  motham: ['மொத்தம்'],
  kurippu: ['குறிப்பு'],
  vidumurai: ['விடுமுறை'],
  viduppu: ['விடுப்பு'],
  kalvi: ['கல்வி'],
  thamil: ['தமிழ்'],
  tamil: ['தமிழ்'],
  aangilam: ['ஆங்கிலம்'],
  kanitham: ['கணிதம்'],
  ariviyal: ['அறிவியல்'],
  samugam: ['சமூகம்'],
  hindu: ['இந்து'],
  indhu: ['இந்து'],
  muslim: ['முஸ்லிம்'],
  christian: ['கிறிஸ்தவர்'],
  aam: ['ஆம்'],
  illai: ['இல்லை'],
  sari: ['சரி'],
  vanakkam: ['வணக்கம்'],
  nanri: ['நன்றி'],
  // Major Tamil Nadu Districts
  chennai: ['சென்னை'],
  madurai: ['மதுரை'],
  coimbatore: ['கோயம்புத்தூர்'],
  kovai: ['கோவை'],
  trichy: ['திருச்சி'],
  tiruchirappalli: ['திருச்சிராப்பள்ளி'],
  salem: ['சேலம்'],
  erode: ['ஈரோடு'],
  tirunelveli: ['திருநெல்வேலி'],
  vellore: ['வேலூர்'],
  thanjavur: ['தஞ்சாவூர்'],
  thanjai: ['தஞ்சை'],
  tiruppur: ['திருப்பூர்'],
  dindigul: ['திண்டுக்கல்'],
  karur: ['கரூர்'],
  namakkal: ['நாமக்கல்'],
  theni: ['தேனி'],
  virudhunagar: ['விருதுநகர்'],
  sivaganga: ['சிவகங்கை'],
  ramanathapuram: ['ராமநாதபுரம்'],
  thoothukudi: ['தூத்துக்குடி'],
  kanyakumari: ['கன்னியாகுமரி'],
  krishnagiri: ['கிருஷ்ணகிரி'],
  dharmapuri: ['தர்மபுரி'],
  cuddalore: ['கடலூர்'],
  villupuram: ['விழுப்புரம்'],
  nagapattinam: ['நாகப்பட்டினம்'],
  tiruvarur: ['திருவாரூர்'],
  perambalur: ['பெரம்பலூர்'],
  ariyalur: ['அரியலூர்'],
  pudukkottai: ['புதுக்கோட்டை'],
  nilgiris: ['நீலகிரி'],
  kanchipuram: ['காஞ்சிபுரம்'],
  tiruvallur: ['திருவள்ளூர்'],
  tiruvannamalai: ['திருவண்ணாமலை'],
  chengalpattu: ['செங்கல்பட்டு'],
  tenkasi: ['தென்காசி'],
  kallakurichi: ['கள்ளக்குறிச்சி'],
  ranipet: ['ராணிப்பேட்டை'],
  tirupattur: ['திருப்பத்தூர்'],
  mayiladuthurai: ['மயிலாடுதுறை'],
};

const CLUSTER_KEYS = Object.keys(CLUSTERS).sort((a, b) => b.length - a.length);
const CONSONANT_KEYS = Object.keys(CONSONANTS).sort((a, b) => b.length - a.length);
const VOWEL_KEYS = Object.keys(VOWELS).sort((a, b) => b.length - a.length);

export function transliterateWordToTamil(input: string): string {
  if (!input) return '';
  const dictMatches = OFFLINE_TAMIL_DICT[input.toLowerCase()];
  if (dictMatches && dictMatches.length > 0) {
    return dictMatches[0];
  }
  let result = '';
  let i = 0;

  while (i < input.length) {
    const remainingLower = input.slice(i).toLowerCase();

    // Special Sri
    if (remainingLower.startsWith('shri') || remainingLower.startsWith('sri')) {
      result += 'ஸ்ரீ';
      i += remainingLower.startsWith('shri') ? 4 : 3;
      continue;
    }

    // Check consonant clusters first (only when followed by a vowel or end)
    let matchedCluster = '';
    for (const cKey of CLUSTER_KEYS) {
      if (input.startsWith(cKey, i)) {
        // Exception: "ng" at end of word like "vanakkam" doesn't apply, "ng" before vowel -> ங்க
        matchedCluster = cKey;
        break;
      }
    }

    if (matchedCluster) {
      const cluster = CLUSTERS[matchedCluster];
      i += matchedCluster.length;

      let matchedVowel = '';
      for (const vKey of VOWEL_KEYS) {
        if (input.startsWith(vKey, i)) {
          matchedVowel = vKey;
          break;
        }
      }

      if (matchedVowel) {
        result += cluster.prefix + cluster.finalBase + VOWEL_SIGNS[matchedVowel];
        i += matchedVowel.length;
      } else {
        // e.g. 'ng' alone -> ங்
        if (matchedCluster === 'ng' || matchedCluster === 'nj') {
          result += cluster.prefix;
        } else {
          result += cluster.prefix + cluster.finalBase + PULLI;
        }
      }
      continue;
    }

    // Check single consonant match
    let matchedConsonant = '';
    for (const key of CONSONANT_KEYS) {
      if (input.startsWith(key, i)) {
        matchedConsonant = key;
        break;
      }
    }

    if (matchedConsonant) {
      // Word-initial 'n' -> 'ந', medial/final 'n' -> 'ன'
      let base = CONSONANTS[matchedConsonant];
      if (matchedConsonant === 'n' && i === 0) {
        base = 'ந';
      }
      i += matchedConsonant.length;

      // Check if a vowel follows the consonant
      let matchedVowel = '';
      for (const vKey of VOWEL_KEYS) {
        if (input.startsWith(vKey, i)) {
          matchedVowel = vKey;
          break;
        }
      }

      if (matchedVowel) {
        result += base + VOWEL_SIGNS[matchedVowel];
        i += matchedVowel.length;
      } else {
        result += base + PULLI;
      }
      continue;
    }

    // Check standalone vowel match
    let matchedVowel = '';
    for (const vKey of VOWEL_KEYS) {
      if (input.startsWith(vKey, i)) {
        matchedVowel = vKey;
        break;
      }
    }

    if (matchedVowel) {
      result += VOWELS[matchedVowel];
      i += matchedVowel.length;
      continue;
    }

    // Fallback: keep original character
    result += input[i];
    i += 1;
  }

  return result;
}

/**
 * Generates up to 3 common Tamil phonetic variations for ambiguous letters
 * (l/L -> ல/ள, n/N -> ன/ண, r/R -> ர/ற) so teachers don't have to memorize case rules.
 */
export function getTamilCandidates(word: string): string[] {
  if (!word || !/^[A-Za-z]+$/.test(word)) return [];
  const dictMatches = OFFLINE_TAMIL_DICT[word.toLowerCase()] || [];
  const primary = transliterateWordToTamil(word);
  const variants = new Set<string>([...dictMatches, primary]);

  if (word.includes('l')) {
    variants.add(transliterateWordToTamil(word.replace(/l/g, 'L')));
  }
  if (word.includes('n')) {
    variants.add(transliterateWordToTamil(word.replace(/(?!^)n/g, 'N')));
    variants.add(transliterateWordToTamil(word.replace(/n/g, 'N')));
  }
  if (word.includes('r')) {
    variants.add(transliterateWordToTamil(word.replace(/r/g, 'R')));
  }
  if (word.includes('s')) {
    variants.add(transliterateWordToTamil(word.replace(/s/g, 'S')));
  }

  return Array.from(variants).filter(Boolean).slice(0, 4);
}

const googleCache = new Map<string, string[]>();

export function getCachedGoogleCandidates(word: string): string[] | null {
  return googleCache.get(word) || null;
}

/**
 * Fetches dictionary-ranked Tamil phonetic suggestions from Google Input Tools
 * when online, falling back seamlessly to the offline engine when offline or on error.
 */
export async function fetchGoogleTamilCandidates(
  word: string,
  signal?: AbortSignal
): Promise<string[]> {
  if (!word || !/^[A-Za-z]+$/.test(word)) return [];

  const cached = googleCache.get(word);
  if (cached) return cached;

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return getTamilCandidates(word);
  }

  try {
    const url =
      `https://inputtools.google.com/request?text=${encodeURIComponent(word)}` +
      `&itc=ta-t-i0-und&num=5&cp=0&cs=1&ie=utf-8&oe=utf-8&app=lumetaro`;
    const res = await fetch(url, { signal });
    if (!res.ok) {
      return getTamilCandidates(word);
    }
    const json = (await res.json()) as [string, Array<[string, string[]]>];
    if (json[0] === 'SUCCESS' && json[1]?.[0]?.[1]?.length) {
      const suggestions = json[1][0][1].slice(0, 5);
      googleCache.set(word, suggestions);
      return suggestions;
    }
  } catch {
    // Aborted or offline -> fall back cleanly
  }

  return getTamilCandidates(word);
}
