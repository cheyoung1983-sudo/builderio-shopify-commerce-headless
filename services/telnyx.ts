/**
 * services/telnyx.ts
 * Server-only client for the Telnyx v2 REST API (AI assistants and messaging).
 * Spec: https://github.com/team-telnyx/openapi (spec3.json)
 */

const TELNYX_API_BASE = 'https://api.telnyx.com/v2'
const TELNYX_TIMEOUT_MS = 15000

export class TelnyxError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public detail?: unknown
  ) {
    super(message)
    this.name = 'TelnyxError'
  }
}

export function getTelnyxApiKey(): string {
  const key = process.env.TELNYX_API_KEY
  if (!key) throw new Error('TELNYX_API_KEY is not configured.')
  return key
}

export async function telnyxRequest<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const timeoutSignal = AbortSignal.timeout(TELNYX_TIMEOUT_MS)
  const response = await fetch(`${TELNYX_API_BASE}${path}`, {
    ...options,
    signal: options.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal,
    headers: {
      Authorization: `Bearer ${getTelnyxApiKey()}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...options.headers,
    },
  })

  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    const first = Array.isArray(body?.errors) ? body.errors[0] : undefined
    throw new TelnyxError(first?.title || response.statusText || 'Telnyx request failed', response.status, body?.errors)
  }
  return body as T
}

export interface TelnyxAssistantChatInput {
  assistantId: string
  conversationId: string
  content: string
  name?: string
}

export function chatWithAssistant<T = unknown>({ assistantId, conversationId, content, name }: TelnyxAssistantChatInput) {
  return telnyxRequest<T>(`/ai/assistants/${encodeURIComponent(assistantId)}/chat`, {
    method: 'POST',
    body: JSON.stringify({ content, conversation_id: conversationId, ...(name ? { name } : {}), stream: false }),
  })
}

export function listAssistants<T = unknown>() {
  return telnyxRequest<T>('/ai/assistants')
}

export interface TelnyxSendMessageInput {
  to: string
  text: string
  from?: string
  messagingProfileId?: string
}

export function sendMessage<T = unknown>({ to, text, from, messagingProfileId }: TelnyxSendMessageInput) {
  return telnyxRequest<T>('/messages', {
    method: 'POST',
    body: JSON.stringify({
      to,
      text,
      ...(from ? { from } : {}),
      ...(messagingProfileId ? { messaging_profile_id: messagingProfileId } : {}),
    }),
  })
}
