import { createHmac } from "node:crypto"
import { billingDataFrom } from "../billing"
import { PaymobClient } from "../client"
import { isPaid, isSignedBy, signedText } from "../transaction"

// The sample in Paymob's HMAC documentation.
const sample = {
  id: 192036465, amount_cents: 100000, created_at: "2024-06-13T11:33:44.592345", currency: "EGP", error_occured: false,
  has_parent_transaction: false, integration_id: 4097558, is_3d_secure: true, is_auth: false, is_capture: false, is_refunded: false,
  is_standalone_payment: true, is_voided: false, order: { id: 217503754 }, owner: 302852, pending: false,
  source_data: { pan: "2346", sub_type: "MasterCard", type: "card" }, success: true,
}

describe("callback signature", () => {
  it("joins the signed values as Paymob documents", () => {
    expect(signedText(sample)).toBe("1000002024-06-13T11:33:44.592345EGPfalsefalse1920364654097558truefalsefalsefalsetruefalse217503754302852false2346MasterCardcardtrue")
  })

  it("accepts only the signature made with our secret over these values", () => {
    const signature = createHmac("sha512", "secret").update(signedText(sample)).digest("hex")
    expect(isSignedBy("secret", sample, signature)).toBe(true)
    expect(isSignedBy("other", sample, signature)).toBe(false)
    expect(isSignedBy("secret", { ...sample, amount_cents: 1 }, signature)).toBe(false)
    for (const wrong of [undefined, "", "zz", signature.slice(2)]) expect(isSignedBy("secret", sample, wrong)).toBe(false)
  })
})

it("counts only money that arrived and is still here as paid", () => {
  expect(isPaid(sample)).toBe(true)
  for (const change of [{ success: false }, { pending: true }, { is_auth: true }, { is_voided: true }, { is_refunded: true }, { is_refund: true }, { is_void: true }, { has_parent_transaction: true }]) {
    expect(isPaid({ ...sample, ...change })).toBe(false)
  }
})

it("builds the payer's details from the cart and asks for what is missing", () => {
  const shipping_address = { first_name: "Sara", last_name: "", phone: "01000000000", address_1: "Tahrir Square", city: "Cairo" }
  expect(billingDataFrom({ email: "sara@test.dev", shipping_address })).toEqual({
    first_name: "Sara", last_name: "NA", email: "sara@test.dev", phone_number: "01000000000", street: "Tahrir Square", city: "Cairo", country: "EG",
  })
  expect(() => billingDataFrom({ email: "sara@test.dev", shipping_address: { ...shipping_address, phone: null } })).toThrow("Add your email, name, phone")
  expect(() => billingDataFrom({ shipping_address })).toThrow("Add your email, name, phone")
})

describe("refund", () => {
  const client = new PaymobClient({ secretKey: "s", publicKey: "p", apiKey: "a", hmacSecret: "h", cardIntegrationId: 1, notificationUrl: "", redirectionUrl: "" })
  const answer = (body: object, status = 200) => new Response(JSON.stringify(body), { status })
  let refundCalls: number

  // Paymob's refunded total before the refund and after it.
  function paymob(refund: () => Response, totals: [number, number]) {
    refundCalls = 0
    jest.spyOn(global, "fetch").mockImplementation(async (url) => {
      if (String(url).endsWith("/api/auth/tokens")) return answer({ token: "t" })
      if (String(url).includes("/transactions/")) return answer({ ...sample, refunded_amount_cents: totals[refundCalls ? 1 : 0] })
      refundCalls++
      return refund()
    })
  }
  const noAnswer = () => { throw new Error("timeout") }
  afterEach(() => jest.restoreAllMocks())

  it("counts as done when Paymob did it without answering", async () => {
    paymob(noAnswer, [500, 1500])
    await client.refund(1, 1000)
    expect(refundCalls).toBe(1)
  })

  it("fails, without a second attempt, when Paymob did not do it", async () => {
    paymob(noAnswer, [500, 500])
    await expect(client.refund(1, 1000)).rejects.toMatchObject({ outcomeUnknown: true })
    expect(refundCalls).toBe(1)
  })

  it("fails when Paymob refuses or declines it", async () => {
    paymob(() => answer({ message: "too much" }, 400), [0, 0])
    await expect(client.refund(1, 1000)).rejects.toMatchObject({ status: 400 })
    paymob(() => answer({ success: false }), [0, 0])
    await expect(client.refund(1, 1000)).rejects.toThrow("declined")
  })
})
