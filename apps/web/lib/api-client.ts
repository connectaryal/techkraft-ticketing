import {
  bookingListResponseSchema,
  bookingResponseSchema,
  eventDetailSchema,
  eventSummaryListSchema,
  type BookingResponse,
  type CreateBookingInput,
  type EventDetail,
  type EventSummary,
  type SimulatePaymentInput,
} from "@workspace/shared"
import { APP_CONFIG } from "./config"
import { normalizeBaseUrl } from "./url"

export function getApiBaseUrl(): string {
  // Keep server-only API_INTERNAL_URL strictly out of browser bundles.
  if (typeof window === "undefined") {
    const serverUrl =
      process.env.API_INTERNAL_URL ??
      process.env.NEXT_PUBLIC_API_URL ??
      APP_CONFIG.api.defaultBaseUrl
    return normalizeBaseUrl(serverUrl)
  }

  return APP_CONFIG.api.publicBaseUrl
}

export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`
  return `${getApiBaseUrl()}${APP_CONFIG.api.prefix}${normalizedPath}`
}


interface SafeParseSchema<T> {
  safeParse: (
    data: unknown
  ) => { success: true; data: T } | { success: false; error: unknown }
}

export type ApiErrorCode = "NETWORK_ERROR" | "HTTP_ERROR" | "PARSE_ERROR"

export class ApiClientError extends Error {
  readonly statusCode: number
  readonly code: ApiErrorCode
  readonly messages: string[]

  constructor(options: {
    message: string
    statusCode: number
    code: ApiErrorCode
    messages?: string[]
  }) {
    super(options.message)
    this.name = "ApiClientError"
    this.statusCode = options.statusCode
    this.code = options.code
    this.messages = options.messages ?? [options.message]
  }

  get isNetworkError(): boolean {
    return this.code === "NETWORK_ERROR"
  }

  get isNotFound(): boolean {
    return this.statusCode === 404
  }

  get isConflict(): boolean {
    return this.statusCode === 409
  }
}

function extractErrorMessages(payload: unknown, fallback: string): string[] {
  if (!payload || typeof payload !== "object") {
    return [fallback]
  }

  const record = payload as { message?: unknown }
  if (typeof record.message === "string" && record.message.trim().length > 0) {
    return [record.message]
  }

  if (Array.isArray(record.message)) {
    const strings = record.message.filter(
      (item): item is string =>
        typeof item === "string" && item.trim().length > 0
    )
    if (strings.length > 0) {
      return strings
    }
  }

  return [fallback]
}

interface RequestOptions {
  method?: "GET" | "POST"
  body?: unknown
  headers?: Record<string, string>
  signal?: AbortSignal
}

async function requestJson<T>(
  path: string,
  schema: SafeParseSchema<T>,
  options: RequestOptions = {}
): Promise<T> {
  const { method = "GET", body, headers = {}, signal } = options
  const url = buildApiUrl(path)

  const requestHeaders: Record<string, string> = {
    Accept: "application/json",
    ...headers,
  }

  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json"
  }

  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal,
    })
  } catch {
    throw new ApiClientError({
      message:
        "Unable to connect to the TechKraft Live booking service. Please ensure the API server is running and try again.",
      statusCode: 0,
      code: "NETWORK_ERROR",
    })
  }

  let parsedBody: unknown = null
  const contentType = response.headers.get("content-type") ?? ""
  if (contentType.includes("application/json")) {
    try {
      parsedBody = await response.json()
    } catch {
      parsedBody = null
    }
  }

  if (!response.ok) {
    const fallback = `Request failed with status ${response.status}.`
    const messages = extractErrorMessages(parsedBody, fallback)
    throw new ApiClientError({
      message: messages[0] ?? fallback,
      statusCode: response.status,
      code: "HTTP_ERROR",
      messages,
    })
  }

  const parsed = schema.safeParse(parsedBody)
  if (!parsed.success) {
    throw new ApiClientError({
      message: "Received an unexpected response format from the booking API.",
      statusCode: response.status,
      code: "PARSE_ERROR",
    })
  }

  return parsed.data
}

export async function getEvents(signal?: AbortSignal): Promise<EventSummary[]> {
  return requestJson("/events", eventSummaryListSchema, { signal })
}

export async function getEventBySlug(
  slug: string,
  signal?: AbortSignal
): Promise<EventDetail> {
  return requestJson(`/events/${encodeURIComponent(slug)}`, eventDetailSchema, {
    signal,
  })
}

export async function createBooking(
  input: CreateBookingInput,
  idempotencyKey: string
): Promise<BookingResponse> {
  return requestJson("/bookings", bookingResponseSchema, {
    method: "POST",
    body: input,
    headers: {
      "Idempotency-Key": idempotencyKey,
    },
  })
}

export async function payBooking(
  bookingId: string,
  input: SimulatePaymentInput
): Promise<BookingResponse> {
  return requestJson(
    `/bookings/${encodeURIComponent(bookingId)}/pay`,
    bookingResponseSchema,
    {
      method: "POST",
      body: input,
    }
  )
}

export async function getBookingById(
  bookingId: string,
  signal?: AbortSignal
): Promise<BookingResponse> {
  return requestJson(
    `/bookings/${encodeURIComponent(bookingId)}`,
    bookingResponseSchema,
    { signal }
  )
}

export async function getBookings(
  email?: string,
  signal?: AbortSignal
): Promise<BookingResponse[]> {
  const query = email?.trim()
    ? `?email=${encodeURIComponent(email.trim())}`
    : ""
  return requestJson(`/bookings${query}`, bookingListResponseSchema, { signal })
}
