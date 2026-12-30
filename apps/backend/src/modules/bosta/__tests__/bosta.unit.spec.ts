import { BostaClient } from "../client"
import BostaFulfillmentService from "../service"
import { milestone, stateLabel } from "../states"

const answer = (body: unknown, status = 200) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status })
const noAnswer = () => { throw new Error("timeout") }
afterEach(() => jest.restoreAllMocks())

it("moves an order forward only for a parcel going to the customer", () => {
  expect([21, 24, 30, 41].map((state) => milestone("SEND", state))).toEqual(Array(4).fill("shipped"))
  expect(milestone("SEND", 45)).toBe("delivered")
  for (const state of [10, 20, 46, 47, 48, 49, 100, 101, 105]) expect(milestone("SEND", state)).toBeNull()
  for (const type of ["RTO", "CUSTOMER_RETURN_PICKUP", "EXCHANGE"]) for (const state of [24, 41, 45]) expect(milestone(type, state)).toBeNull()
  expect([stateLabel("SEND", 41), stateLabel("RTO", 41), stateLabel("SEND", 999)]).toEqual(["Out for delivery", "On its way back to us", "State 999"])
})

describe("canceling", () => {
  const logger = { error: jest.fn() }
  const service = new BostaFulfillmentService({ logger } as never, { apiKey: "key" })
  let calls: string[]
  function bosta(terminate: () => Response, state: () => Response) {
    calls = []
    jest.spyOn(global, "fetch").mockImplementation(async (url, init) => {
      calls.push(`${init?.method} ${new URL(String(url)).pathname}`)
      expect(new Headers(init?.headers).get("authorization")).toBe("key")
      return init?.method === "DELETE" ? terminate() : state()
    })
  }
  const cancel = () => service.cancelFulfillment({ tracking_number: "77" })
  const inState = (code: number) => () => answer({ success: true, data: { state: { code } } })

  it("asks Bosta once", async () => {
    bosta(() => answer({ success: true }), noAnswer)
    await expect(cancel()).resolves.toEqual({})
    expect(calls).toEqual(["DELETE /api/v2/deliveries/business/77/terminate"])
  })

  it("counts as done when Bosta shows it canceled, whatever the answer was", async () => {
    bosta(noAnswer, inState(48))
    await expect(cancel()).resolves.toEqual({})
    bosta(() => answer({ message: "no" }, 400), inState(49))
    await expect(cancel()).resolves.toEqual({})
  })

  it("fails while the delivery is, or may be, active", async () => {
    bosta(() => answer({ message: "no" }, 400), inState(41))
    await expect(cancel()).rejects.toThrow("refused to cancel")
    bosta(noAnswer, noAnswer)
    await expect(cancel()).rejects.toThrow("may still be active")
    expect(calls.filter((call) => call.startsWith("DELETE"))).toHaveLength(1)
  })

  it("has nothing to cancel without a tracking number", async () => {
    bosta(noAnswer, noAnswer)
    await expect(service.cancelFulfillment({})).resolves.toEqual({})
    expect(calls).toEqual([])
  })
})

it("reads the label as bare base64 or wrapped, and refuses anything that is not a PDF", async () => {
  const client = new BostaClient("key")
  const pdf = Buffer.from("%PDF-1.4 label")
  const fetched = jest.spyOn(global, "fetch")
  for (const body of [pdf.toString("base64"), { success: true, data: pdf.toString("base64") }, JSON.stringify(pdf.toString("base64"))]) {
    fetched.mockResolvedValueOnce(answer(body))
    await expect(client.label("77")).resolves.toEqual(pdf)
  }
  fetched.mockResolvedValueOnce(answer({ success: true, message: "AirwayBill will be exported to your email!" }))
  await expect(client.label("77")).rejects.toThrow("no label PDF")
})
