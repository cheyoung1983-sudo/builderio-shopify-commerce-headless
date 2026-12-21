import type { GetServerSideProps, InferGetServerSidePropsType } from 'next'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { BuilderComponent, builder } from '@builder.io/react'
import { useThemeUI } from '@theme-ui/core'
import { DynamicSEO } from '@components/common/DynamicSEO'
import { resolveBuilderContent } from '@lib/resolve-builder-content'
import { getLayoutProps } from '@lib/get-layout-props'
import { fetchAllAvailableProducts, ShopifyProductNode } from '@services/shopify'
import builderConfig from '@config/builder'
import { isMaintenanceMode, sendMaintenanceResponse } from '@lib/maintenance'
import { HomeRedesign } from '@components/home/HomeRedesign'

const MAINTENANCE_HTML_PATH = join(process.cwd(), 'content', 'maintenance-homepage.html')
const builderModel = 'page'

if (builderConfig.apiKey) {
  builder.init(builderConfig.apiKey)
}

const FALLBACK_MAINTENANCE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Temporarily Unavailable | DisplayCellPros</title></head><body><main><h1>We’ll be back soon</h1><p>Our website is temporarily unavailable. Call or text us at <a href="tel:+15092553852">(509) 255-3852</a> for help.</p></main></body></html>`

export const getServerSideProps: GetServerSideProps = async ({ res, locale }) => {
  if (isMaintenanceMode()) {
    let html = FALLBACK_MAINTENANCE_HTML
    try {
      html = readFileSync(MAINTENANCE_HTML_PATH, 'utf8')
    } catch (error) {
      console.error('[homepage] Could not read maintenance page:', error)
    }
    sendMaintenanceResponse(res, html)
    return { props: { isMaintenance: true } }
  }

  const [page, layoutProps] = await Promise.all([
    resolveBuilderContent(builderModel, locale, { urlPath: '/' }).catch((error) => {
      console.error('[homepage] Could not load Builder page:', error)
      return null
    }),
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

  // fullBleed: the redesigned (non-Builder) homepage runs its bands edge to edge (see components/common/Layout.tsx).
  return { props: { isMaintenance: false, page, fallbackProducts, fullBleed: !page, ...layoutProps } }
}

export default function Homepage({
  isMaintenance,
  page,
  fallbackProducts,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const { theme } = useThemeUI()

  if (isMaintenance) return null

  if (page) {
    return (
      <>
        <DynamicSEO page={page} />
        <BuilderComponent
          key={page.id || 'page'}
          options={{ enrich: true }}
          model={builderModel}
          data={{ theme }}
          content={page}
        />
      </>
    )
  }

  return (
    <>
      <DynamicSEO
        title="Mail-In Screen & Device Repair in Spokane | DisplayCellPros"
        description="Professional OEM & premium repairs for smartphones, gaming consoles, and computers. Mail-in repair is available now from Spokane, WA."
      />
      <HomeRedesign products={fallbackProducts} />
    </>
  )
}
