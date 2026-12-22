# Homepage ISR switch: exact handoff (not applied)

Status: documented only. `pages/index.tsx` still uses `getServerSideProps`, so `MAINTENANCE_MODE` keeps working
per request. Do NOT apply step 3 until Flow has done steps 1 and 2.

## Why it is blocked today
- `lib/maintenance.js`: maintenance is ON unless `MAINTENANCE_MODE === 'false'`.
- `pages/index.tsx` serves the 503 maintenance page from `getServerSideProps` (per request, `no-store`).
- `proxy.ts` rewrites every gated shop route (/products, /cart, /checkout ...) to `/` so they get that same 503 page.
- With ISR (`getStaticProps` + `revalidate`), `/` is prerendered HTML served from cache. `res.setHeader` / status 503 /
  `Cache-Control: no-store` cannot be set from getStaticProps, so the rewrite in proxy.ts would return the cached
  homepage (HTTP 200) instead of the maintenance page. Maintenance must move into the proxy first.

## Step 1: Flow, `proxy.ts` (Flow-owned, not edited here)
1. Add `'/'` to `config.matcher`.
2. In `proxy()`, before the shop gate:
   ```ts
   if (pathname === '/' && isMaintenanceMode()) return maintenancePageResponse()
   ```
3. Change `maintenanceGate()` to return the same `maintenancePageResponse()` instead of `NextResponse.rewrite('/')`.
4. `maintenancePageResponse()` = `new NextResponse(html, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Retry-After': '3600', 'Cache-Control': 'no-store' } })`
   where `html` is `content/maintenance-homepage.html` read with `readFileSync` (proxy runs on the Node runtime in
   Next 16) with the same fallback string index.tsx uses today.
5. Keep `tests/maintenance-gate.test.js` (matcher sync) and `tests/maintenance-homepage.test.js` green.

## Step 2: Flow, `/api/webhooks/shopify` (Flow-owned, not edited here)
Subscribe to `products/update`, `inventory_levels/update` (and the existing `orders/create`) and call
`await res.revalidate('/')` for them. Tags drive the badge (`in-stock-spokane`), and a tag edit fires `products/update`.
HMAC verification stays exactly as is.

## Step 3: Gitty, `pages/index.tsx` (apply after steps 1 and 2 are merged)
Replace `getServerSideProps` with:

```tsx
import type { GetStaticProps, InferGetStaticPropsType } from 'next'

export const getStaticProps: GetStaticProps = async ({ locale }) => {
  const [page, layoutProps] = await Promise.all([
    resolveBuilderContent(builderModel, locale, { urlPath: '/' }).catch(() => null),
    getLayoutProps().catch(() => ({ theme: null })),
  ])

  let fallbackProducts: ShopifyProductNode[] = []
  if (!page) {
    try {
      const result = await fetchAllAvailableProducts({ batchSize: 16, onlyAvailable: false })
      fallbackProducts = result.products
    } catch (error) {
      console.error('[homepage] Could not load fallback products:', error)
    }
  }

  return {
    props: { isMaintenance: false, page, fallbackProducts, fullBleed: !page, ...layoutProps },
    revalidate: 60,
  }
}
```

And in the component: `InferGetServerSidePropsType` becomes `InferGetStaticPropsType<typeof getStaticProps>`.
Delete the `isMaintenanceMode()` block, `MAINTENANCE_HTML_PATH`, `FALLBACK_MAINTENANCE_HTML`, the `readFileSync`/`join`
imports and `sendMaintenanceResponse` (the proxy owns maintenance now). Update `tests/home-redesign.test.js` (the
"keeps the MAINTENANCE_MODE gate" guard) and `tests/maintenance-homepage.test.js` to point at the proxy.

Edge cases to verify after the switch: a failed Storefront fetch at build/revalidate time returns an empty
`fallbackProducts` (the grid then retries client-side); the Feb 1, 2027 tribal-discount gate flips within 60 s.
