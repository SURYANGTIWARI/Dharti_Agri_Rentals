export interface DistrictBighaPreset {
  id: string
  district: string
  districtHi: string
  acresPerBigha: number
  note: string
  noteHi: string
}

/**
 * Regional Bigha → Acre presets. Fields are ALWAYS stored in acres in Supabase.
 */
export const DISTRICT_BIGHA_PRESETS: DistrictBighaPreset[] = [
  {
    id: 'indore',
    district: 'Indore / Ujjain / Dewas (Malwa Pucca)',
    districtHi: 'इंदौर / उज्जैन / देवास (मालवा पक्का बीघा)',
    acresPerBigha: 0.625,
    note: '1 bigha = 0.625 acres (27,225 sq ft)',
    noteHi: '1 बीघा = 0.625 एकड़ (27,225 वर्ग फुट)',
  },
  {
    id: 'bhopal',
    district: 'Bhopal / Sehore / Vidisha (MP Pucca)',
    districtHi: 'भोपाल / सीहोर / विदिशा (म.प्र. पक्का)',
    acresPerBigha: 0.625,
    note: '1 bigha = 0.625 acres',
    noteHi: '1 बीघा = 0.625 एकड़',
  },
  {
    id: 'mp-kachha',
    district: 'Gwalior / Morena / Chambal (MP Kachha)',
    districtHi: 'ग्वालियर / मुरैना / चंबल (कच्चा बीघा)',
    acresPerBigha: 0.25,
    note: '1 kachha bigha ≈ 0.25 acres',
    noteHi: '1 कच्चा बीघा ≈ 0.25 एकड़',
  },
  {
    id: 'rajasthan',
    district: 'Kota / Udaipur / Chittorgarh (Rajasthan)',
    districtHi: 'कोटा / उदयपुर / चित्तौड़गढ़ (राजस्थान)',
    acresPerBigha: 0.4,
    note: '1 bigha ≈ 0.40 acres',
    noteHi: '1 बीघा ≈ 0.40 एकड़',
  },
  {
    id: 'gujarat',
    district: 'Gujarat (Standard)',
    districtHi: 'गुजरात (मानक बीघा)',
    acresPerBigha: 0.395,
    note: '1 bigha ≈ 0.395 acres',
    noteHi: '1 बीघा ≈ 0.395 एकड़',
  },
  {
    id: 'up',
    district: 'Uttar Pradesh / Bihar (Pucca)',
    districtHi: 'उत्तर प्रदेश / बिहार (पक्का बीघा)',
    acresPerBigha: 0.625,
    note: '1 pucca bigha = 0.625 acres',
    noteHi: '1 पक्का बीघा = 0.625 एकड़',
  },
]

export function bighaToAcres(bigha: number, districtId: string): number {
  const preset =
    DISTRICT_BIGHA_PRESETS.find((p) => p.id === districtId) ?? DISTRICT_BIGHA_PRESETS[0]
  if (!Number.isFinite(bigha) || bigha <= 0) return 0
  return Math.round(bigha * preset.acresPerBigha * 100) / 100
}
