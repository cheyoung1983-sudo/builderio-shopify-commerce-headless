import { useEffect } from 'react'
import type { AppProps } from 'next/app'
import Router from 'next/router'
import Layout from '@components/common/Layout'
import ErrorBoundary from '@components/ErrorBoundary'
import { builder } from '@builder.io/react'
import builderConfig from '@config/builder'
import { startLoading, stopLoading, forceStopLoading } from '../lib/progress'
import { useScrollRestoration } from '../lib/scroll-restoration'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { Analytics } from '@vercel/analytics/next'
import { Auth0Provider } from '@auth0/nextjs-auth0/client'
// Legacy Firebase auth context: still consumed by useAuth() in account/admin,
// tribal and mail-in components. Keep it mounted under Auth0Provider until
// those callers migrate, otherwise prerender throws "useAuth must be used
// within an AuthProvider".
import { AuthProvider } from '../hooks/useAuth'
import GoogleTag from '@components/analytics/GoogleTag'
import { GeistSans } from 'geist/font/sans'
import { GeistMono } from 'geist/font/mono'
import { Instrument_Serif } from 'next/font/google'

const instrumentSerif = Instrument_Serif({
  weight: '400',
  style: ['normal', 'italic'],
  subsets: ['latin'],
  variable: '--font-instrument-serif',
  display: 'swap',
})

// Geist Sans / Mono (self-hosted via the geist package) + display serif, exposed as CSS variables.
const FONT_VARIABLES = `${GeistSans.variable} ${GeistMono.variable} ${instrumentSerif.variable}`

if (builderConfig.apiKey) {
  builder.init(builderConfig.apiKey)
}

import '@builder.io/widgets'
import 'nprogress/nprogress.css'
import '../styles/globals.css'
import '../builder-registry'

export default function MyApp({ Component, pageProps }: AppProps) {
  useScrollRestoration()

  useEffect(() => {
    const handleStart = (
      _url: string,
      { shallow }: { shallow?: boolean } = {}
    ) => {
      if (!shallow) {
        startLoading()
      }
    }

    const handleComplete = (
      _url: string,
      { shallow }: { shallow?: boolean } = {}
    ) => {
      if (!shallow) {
        stopLoading()
      }
    }

    const handleError = () => {
      forceStopLoading()
    }

    Router.events.on('routeChangeStart', handleStart)
    Router.events.on('routeChangeComplete', handleComplete)
    Router.events.on('routeChangeError', handleError)

    return () => {
      Router.events.off('routeChangeStart', handleStart)
      Router.events.off('routeChangeComplete', handleComplete)
      Router.events.off('routeChangeError', handleError)
    }
  }, [])

  return (
    <div className={`${FONT_VARIABLES} font-dcp-sans`} style={{ display: 'contents' }}>
    <Auth0Provider>
      <AuthProvider>
        <ErrorBoundary boundaryName="app-root-layout">
          <Layout pageProps={pageProps}>
            <Component {...pageProps} />
          </Layout>
          <GoogleTag />
          {process.env.NEXT_PUBLIC_VERCEL_ENV ? (
            <>
              <SpeedInsights />
              <Analytics />
            </>
          ) : null}
        </ErrorBoundary>
      </AuthProvider>
    </Auth0Provider>
    </div>
  )
}
