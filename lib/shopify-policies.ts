import { storefrontFetch } from '@services/shopify'

/**
 * Shopify store policies (Settings → Policies in Shopify admin), rendered at
 * /policies/[handle]. The route slugs match Shopify's own policy handles.
 */
export const POLICY_ROUTES = {
  'privacy-policy': { field: 'privacyPolicy', title: 'Privacy Policy' },
  'terms-of-service': { field: 'termsOfService', title: 'Terms of Service' },
  'shipping-policy': { field: 'shippingPolicy', title: 'Shipping Policy' },
  // Displayed on the site as "Mail-In Diagnostic Fee Policy" (matches the footer
  // link). The URL /policies/refund-policy and the Shopify field are unchanged.
  'refund-policy': { field: 'refundPolicy', title: 'Mail-In Diagnostic Fee Policy' },
} as const

export type PolicyHandle = keyof typeof POLICY_ROUTES

export interface ShopPolicy {
  title: string
  body: string
  handle: string
}

export const SHOP_POLICIES_QUERY = /* GraphQL */ `
  query getShopPolicies {
    shop {
      privacyPolicy { title body handle }
      termsOfService { title body handle }
      shippingPolicy { title body handle }
      refundPolicy { title body handle }
    }
  }
`

export function isPolicyHandle(value: unknown): value is PolicyHandle {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(POLICY_ROUTES, value)
}

/**
 * Returns the policy for a handle, or null when the store hasn't filled it
 * in (or the Storefront API is unreachable).
 */
export async function fetchShopPolicy(handle: PolicyHandle): Promise<ShopPolicy | null> {
  const result = await storefrontFetch<{ shop?: Record<string, ShopPolicy | null> }>({
    query: SHOP_POLICIES_QUERY,
  })
  if (!result.ok) {
    console.error('[shopify-policies] Storefront query failed:', result.errors?.[0]?.message || result.status)
    return null
  }
  const policy = result.data?.shop?.[POLICY_ROUTES[handle].field]
  if (!policy || typeof policy.body !== 'string' || policy.body.trim() === '') return null
  return {
    title: policy.title || POLICY_ROUTES[handle].title,
    body: policy.body,
    handle: policy.handle || handle,
  }
}

/**
 * Title shown on the site for a policy page (H1, breadcrumb, meta title).
 *
 * Shopify's policy title is used, except for refund-policy: that Shopify policy
 * holds the $40 mail-in diagnostic fee terms, and the site calls it
 * "Mail-In Diagnostic Fee Policy" to match the footer link.
 */
export function getPolicyDisplayTitle(handle: PolicyHandle, shopifyTitle?: string | null): string {
  if (handle === 'refund-policy') return POLICY_ROUTES['refund-policy'].title
  return shopifyTitle || POLICY_ROUTES[handle].title
}
