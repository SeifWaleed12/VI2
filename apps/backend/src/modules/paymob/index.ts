import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import PaymobPaymentService from "./service"

export default ModuleProvider(Modules.PAYMENT, { services: [PaymobPaymentService] })
