import type { BostaCity } from "../../modules/bosta/client"
import type * as DeliveryAreas from "../delivery-areas"

const district = (id: string, name: string, zone = name, dropOffAvailability = true) =>
  ({ districtId: id, districtName: name, districtOtherName: `ع${name}`, zoneName: zone, zoneOtherName: `ع${zone}`, dropOffAvailability })
const cities: BostaCity[] = [
  { cityName: "Matrouh", districts: [district("m1", "Siwa"), district("m2", "Salloum", "Salloum", false)] },
  { cityName: "North Coast", districts: [district("n1", "Marina", "Alamein")] },
  { cityName: "Behira", districts: [district("b1", "Damanhour")] },
]

// Each test starts with an empty copy of the list.
function load() {
  jest.resetModules()
  return jest.requireActual<typeof DeliveryAreas>("../delivery-areas").deliveryDistricts
}
const bosta = jest.spyOn(global, "fetch")
const online = () => bosta.mockImplementation(async () => new Response(JSON.stringify({ success: true, data: cities })))
const offline = () => bosta.mockImplementation(async () => { throw new Error("offline") })
beforeEach(() => { bosta.mockReset() })
afterEach(() => jest.useRealTimers())

it("lists only districts Bosta delivers to, under our governorate names", async () => {
  online()
  const districts = load()
  await expect(districts("Matrouh")).resolves.toEqual([{ id: "m1", name: "Siwa", name_ar: "عSiwa" }, { id: "n1", name: "Marina - Alamein", name_ar: "عMarina - عAlamein" }])
  await expect(districts("Beheira")).resolves.toHaveLength(1)
  for (const unknown of ["Paris", "constructor", "North Sinai"]) await expect(districts(unknown)).resolves.toBeNull()
  expect(bosta).toHaveBeenCalledTimes(1)
})

it("keeps serving the last list while Bosta is down, and fails only without one", async () => {
  offline()
  const districts = load()
  await expect(districts("Beheira")).rejects.toThrow("did not answer")
  online()
  await expect(districts("Beheira")).resolves.toHaveLength(1)
  jest.useFakeTimers({ now: Date.now() + 25 * 60 * 60 * 1000 })
  offline()
  const before = bosta.mock.calls.length
  await expect(districts("Beheira")).resolves.toHaveLength(1)
  await expect(districts("Beheira")).resolves.toHaveLength(1)
  // One lookup and its retry; the next request does not wait for Bosta again.
  expect(bosta.mock.calls.length - before).toBe(2)
})
