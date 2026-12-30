import type { CreateFulfillmentResult, FulfillmentOption, Logger } from "@medusajs/framework/types"
import { AbstractFulfillmentProviderService, MedusaError } from "@medusajs/framework/utils"
import type { BostaOptions } from "../../lib/bosta-config"
import { BostaClient, BostaError } from "./client"
import { isCanceled } from "./states"

// What a fulfillment keeps about its Bosta delivery. The tracking number is also
// on the fulfillment's label, which is how a status update finds it.
export type BostaFulfillmentData = {
  tracking_number?: string
  type?: string
  state?: number
  // When Bosta changed the state, in milliseconds.
  state_at?: number
  exception_reason?: string
}

export default class BostaFulfillmentService extends AbstractFulfillmentProviderService {
  static identifier = "bosta"
  private readonly client: BostaClient
  private readonly logger: Logger

  constructor({ logger }: { logger: Logger }, options: BostaOptions) {
    super()
    this.logger = logger
    this.client = new BostaClient(options.apiKey)
  }

  async getFulfillmentOptions(): Promise<FulfillmentOption[]> {
    return [{ id: "bosta-delivery", name: "Bosta delivery" }]
  }

  async validateOption() {
    return true
  }

  // Nothing the browser sends is kept on the order's delivery method.
  async validateFulfillmentData() {
    return {}
  }

  async canCalculate() {
    return false
  }

  // Waits for the client's answers on parcel size, pickup address and cash on
  // delivery. Until then an order must not look handed over to Bosta.
  async createFulfillment(): Promise<CreateFulfillmentResult> {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Sending orders to Bosta is not set up yet. Use the manual delivery option.")
  }

  async createReturnFulfillment(): Promise<CreateFulfillmentResult> {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Returns through Bosta are not set up yet. Use the manual delivery option.")
  }

  // Whatever went wrong, a delivery Bosta shows as canceled is canceled: the
  // answer was lost, or someone canceled it in Bosta's dashboard first.
  async cancelFulfillment(data: Record<string, unknown>) {
    const { tracking_number } = data as BostaFulfillmentData
    if (!tracking_number) return {}
    try {
      await this.client.terminate(tracking_number)
    } catch (error) {
      if (!(error instanceof BostaError)) throw error
      const state = await this.client.deliveryState(tracking_number).catch(() => undefined)
      if (isCanceled(state)) return {}
      this.logger.error(`Could not cancel Bosta delivery ${tracking_number}: ${error.message}${error.detail ? ` - ${error.detail}` : ""}`)
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, error.outcomeUnknown
        ? "Bosta did not answer, so the delivery may still be active. Check Bosta, then try again."
        : "Bosta refused to cancel this delivery. It may already be on its way.")
    }
    return {}
  }
}
