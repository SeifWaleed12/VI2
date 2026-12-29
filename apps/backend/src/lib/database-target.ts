import { MedusaError } from "@medusajs/framework/utils"

// Where a setup script is about to write, for the operator to confirm. Leaves out
// credentials and connection options, so it is safe to print.
export function databaseTarget(databaseUrl: string | undefined) {
  const invalid = new MedusaError(MedusaError.Types.INVALID_DATA, "A valid PostgreSQL database URL is required to report the setup target safely")
  try {
    const target = new URL(databaseUrl ?? "")
    if (!["postgres:", "postgresql:"].includes(target.protocol) || !target.hostname || target.pathname.length < 2) throw invalid
    return { host: target.hostname, port: target.port || "5432", name: decodeURIComponent(target.pathname.slice(1)) }
  } catch {
    throw invalid
  }
}
