/**
 * Service types the voice-agent cart endpoint (/api/agent/cart) accepts.
 *
 * There is deliberately no default: the caller must say which fulfillment
 * the customer asked for. The allowed set follows the launch schedule, the
 * same list the agent tools manifest advertises (mail-in only before the
 * relaunch date).
 */
import { isOnSiteServiceOffered } from './launch-schedule'

export const AGENT_SERVICE_TYPES = ['Spokane On-Site', 'Mail-In Kit', 'Walk-In Diagnostic'] as const
export type AgentServiceType = (typeof AGENT_SERVICE_TYPES)[number]

export function allowedAgentServiceTypes(now: Date = new Date()): AgentServiceType[] {
  return isOnSiteServiceOffered(now) ? [...AGENT_SERVICE_TYPES] : ['Mail-In Kit']
}

export type ServiceTypeCheck =
  | { ok: true; serviceType: AgentServiceType }
  | { ok: false; error: string; allowed: AgentServiceType[] }

export function validateAgentServiceType(raw: unknown, now: Date = new Date()): ServiceTypeCheck {
  const allowed = allowedAgentServiceTypes(now)
  const value = typeof raw === 'string' ? raw.trim() : ''
  if (!value) {
    return {
      ok: false,
      allowed,
      error: `Missing required "serviceType" parameter. Allowed: ${allowed.join(', ')}`,
    }
  }
  const match = allowed.find((t) => t === value)
  if (!match) {
    return {
      ok: false,
      allowed,
      error: `Invalid "serviceType" "${value.slice(0, 64)}". Allowed: ${allowed.join(', ')}`,
    }
  }
  return { ok: true, serviceType: match }
}
