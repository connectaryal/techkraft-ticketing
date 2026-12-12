import { normalizeBaseUrl } from "./url"

const DEFAULT_API_BASE_URL = "http://localhost:4000"
const DEFAULT_API_PREFIX = "/api/v1"


export const APP_CONFIG = {
  api: {
    defaultBaseUrl: DEFAULT_API_BASE_URL,
    prefix: DEFAULT_API_PREFIX,
    publicBaseUrl: normalizeBaseUrl(
      process.env.NEXT_PUBLIC_API_URL ?? DEFAULT_API_BASE_URL
    ),
  },
} as const

