/**
 * Browser-side view of maintenance mode.
 *
 * next.config.js inlines NEXT_PUBLIC_MAINTENANCE_MODE at build time from the
 * same rule the homepage uses (lib/maintenance.js). Vercel env changes only
 * reach a new deployment anyway, so lifting maintenance (MAINTENANCE_MODE=false
 * + redeploy) flips this too. Unset here (e.g. unit tests) means "not paused".
 */
export const SHOP_PAUSED_TITLE = 'Online ordering is paused'
export const SHOP_PAUSED_MESSAGE =
  'Our online shop is temporarily closed while we finish upgrades. Please call or text (509) 255-3852 or email support@displaycellpros.com.'

export function isShopPaused(): boolean {
  return process.env.NEXT_PUBLIC_MAINTENANCE_MODE === 'true'
}
