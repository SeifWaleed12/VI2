import { type BostaCity, listBostaCities } from "../modules/bosta/client"

export type District = { id: string, name: string, name_ar: string }

// The checkout's governorates and what Bosta calls them. Bosta lists the North
// Coast apart from Matrouh, and does not deliver to North Sinai.
const BOSTA_CITIES: ReadonlyMap<string, readonly string[]> = new Map(Object.entries({
  "Cairo": ["Cairo"],
  "Giza": ["Giza"],
  "Alexandria": ["Alexandria"],
  "Qalyubia": ["El Kalioubia"],
  "Sharqia": ["Sharqia"],
  "Dakahlia": ["Dakahlia"],
  "Gharbia": ["Gharbia"],
  "Monufia": ["Monufia"],
  "Beheira": ["Behira"],
  "Kafr El Sheikh": ["Kafr Alsheikh"],
  "Damietta": ["Damietta"],
  "Fayoum": ["Fayoum"],
  "Beni Suef": ["Bani Suif"],
  "Minya": ["Menya"],
  "Assiut": ["Assuit"],
  "Sohag": ["Sohag"],
  "Qena": ["Qena"],
  "Luxor": ["Luxor"],
  "Aswan": ["Aswan"],
  "Red Sea": ["Red Sea"],
  "Suez": ["Suez"],
  "Ismailia": ["Ismailia"],
  "Port Said": ["Port Said"],
  "Matrouh": ["Matrouh", "North Coast"],
  "New Valley": ["New Valley"],
  "South Sinai": ["South Sinai"],
}))

const HOUR = 60 * 60 * 1000
const FRESH_FOR = 24 * HOUR
const RETRY_AFTER = HOUR / 12

let known: { cities: BostaCity[], until: number } | undefined
let loading: Promise<BostaCity[]> | undefined

// shortcut: each server keeps its own copy in memory, move it to Redis if
// several servers ever make Bosta refuse the requests.
async function cities() {
  if (known && known.until > Date.now()) return known.cities
  loading ??= listBostaCities()
    .then((cities) => {
      known = { cities, until: Date.now() + FRESH_FOR }
      return cities
    })
    .catch((error: unknown) => {
      // Districts rarely change, so an old list is better than none.
      if (!known) throw error
      known.until = Date.now() + RETRY_AFTER
      return known.cities
    })
    .finally(() => { loading = undefined })
  return loading
}

// A district name alone can repeat within a governorate; with its zone it cannot.
const label = (district: string, zone: string) => (district === zone ? district : `${district} - ${zone}`)

// The districts Bosta delivers to, or null for a governorate it does not know.
export async function deliveryDistricts(governorate: string): Promise<District[] | null> {
  const names = BOSTA_CITIES.get(governorate)
  if (!names) return null
  return (await cities())
    .filter((city) => names.includes(city.cityName))
    .flatMap((city) => city.districts)
    .filter((district) => district.dropOffAvailability)
    .map((district) => ({
      id: district.districtId,
      name: label(district.districtName, district.zoneName),
      name_ar: label(district.districtOtherName, district.zoneOtherName),
    }))
}
