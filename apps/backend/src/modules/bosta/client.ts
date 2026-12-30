const API_URL = "https://app.bosta.co/api/v2"
const EGYPT_ID = "60e4482c7cb7d4bc4849c4d5"
const TIMEOUT_MS = 15_000
// "A4" is Bosta's ordinary page, "A6" its label-printer size.
const LABEL_PAPER = "A4"
const LABEL_LANGUAGE = "ar"

export type BostaCity = {
  cityName: string
  districts: {
    districtId: string
    districtName: string
    districtOtherName: string
    zoneName: string
    zoneOtherName: string
    dropOffAvailability: boolean
  }[]
}

export class BostaError extends Error {
  // Without a status Bosta did not answer, so the outcome is unknown.
  constructor(message: string, readonly status?: number, readonly detail?: string) {
    super(message)
  }
  get outcomeUnknown() {
    return this.status === undefined || this.status >= 500
  }
}

async function request(path: string, { method = "GET", apiKey, body }: { method?: string, apiKey?: string, body?: object } = {}) {
  let response: Response
  let text: string
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...(apiKey ? { Authorization: apiKey } : {}) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    text = await response.text()
  } catch {
    throw new BostaError(`Bosta did not answer ${method} ${path}`)
  }
  if (!response.ok) throw new BostaError(`Bosta answered ${method} ${path} with ${response.status}`, response.status, text.slice(0, 300))
  return text
}

// Reading twice is harmless, so a lookup gets one more try.
async function read(path: string, options?: Parameters<typeof request>[1]) {
  try {
    return await request(path, options)
  } catch (error) {
    if (error instanceof BostaError && error.outcomeUnknown) return request(path, options)
    throw error
  }
}

function dataOf<T>(text: string, path: string): T {
  try {
    const { data } = JSON.parse(text) as { data?: T }
    if (data) return data
  } catch { /* reported below */ }
  throw new BostaError(`Bosta answered ${path} with unreadable data`)
}

// Bosta's address list is public, so it needs no account.
export async function listBostaCities() {
  const path = `/cities/getAllDistricts?countryId=${EGYPT_ID}`
  const cities = dataOf<BostaCity[]>(await read(path), path)
  if (!Array.isArray(cities) || !cities.length) throw new BostaError("Bosta returned no cities")
  return cities
}

export class BostaClient {
  constructor(private readonly apiKey: string) {}

  async deliveryState(trackingNumber: string) {
    const path = `/deliveries/business/${encodeURIComponent(trackingNumber)}`
    return dataOf<{ state?: { code?: number } }>(await read(path, { apiKey: this.apiKey }), path).state?.code
  }

  async terminate(trackingNumber: string) {
    await request(`/deliveries/business/${encodeURIComponent(trackingNumber)}/terminate`, { method: "DELETE", apiKey: this.apiKey })
  }

  // Bosta documents the answer only as "a base64 encoded pdf file", so both the
  // bare text and the usual { data } wrapper are read, and the result is checked.
  async label(trackingNumber: string) {
    const text = await read("/deliveries/mass-awb", {
      method: "POST", apiKey: this.apiKey,
      body: { trackingNumbers: trackingNumber, requestedAwbType: LABEL_PAPER, lang: LABEL_LANGUAGE },
    })
    let encoded: unknown = text
    try {
      const parsed: unknown = JSON.parse(text)
      encoded = parsed && typeof parsed === "object" ? (parsed as { data?: unknown }).data : parsed
    } catch { /* bare base64 */ }
    const pdf = Buffer.from(typeof encoded === "string" ? encoded : "", "base64")
    if (pdf.subarray(0, 4).toString() !== "%PDF") throw new BostaError("Bosta returned no label PDF")
    return pdf
  }
}
