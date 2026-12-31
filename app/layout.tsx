import { headers } from 'next/headers'
import Script from 'next/script'
import { CloudAuthBridge } from '@/modules/cloud/components/cloud-auth-bridge'
import { OpenPanelProvider } from '@/modules/shared/components/openpanel'
import { AuthRedirect } from '@/modules/shared/components/renown/auth-redirect'
import { LoginModalProvider } from '@/modules/shared/components/renown/login-modal-context'
import { RenownLoginModal } from '@/modules/shared/components/renown/renown-login-modal'
import { RenownProviders } from '@/modules/shared/components/renown/renown-providers'
import { SignInTracker } from '@/modules/shared/components/renown/sign-in-tracker'
import { WalletSwitchGuard } from '@/modules/shared/components/renown/wallet-switch-guard'
import { GlobalRefreshIndicator } from '@/modules/shared/components/ui/global-refresh-indicator'
import { SyncStatusChip } from '@/modules/shared/components/ui/sync-status-chip'
import { AppStateCoordinator } from '@/modules/shared/state'
import { Toaster } from '@/modules/shared/components/ui/sonner'
import { ThemeProvider } from '@/modules/shared/providers/theme-provider'
import { Footer } from '@/shared/components/footer/footer'
import { FooterScope } from '@/shared/components/footer/footer-scope'
import Navbar from '@/shared/components/navbar/navbar'
import { QueryClientProvider } from '@/shared/providers/query-client'
import { verifySession } from '@/modules/shared/lib/renown-session'
import { SITE_URL } from '@/modules/landing/lib/links'
import { consoleFontVars } from '@/modules/landing/fonts'
import { UMAMI_BEFORE_SEND, UMAMI_BEFORE_SEND_JS } from '@/modules/shared/lib/analytics-privacy'
import type { Metadata } from 'next'
import { NuqsAdapter } from 'nuqs/adapters/next/app'

import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Vetra', template: '%s · Vetra' },
  description:
    'Vetra Studio builds open-source Powerhouse apps with you; Vetra Cloud hosts them, or you self-host on the open Powerhouse platform.',
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // Calling headers() opts this layout into dynamic rendering,
  // ensuring process.env is read at request time, not build time.
  await headers()

  // Server-verified session seeds the client provider so the first render is
  // already authenticated when a valid cookie is present (no logged-out flash).
  const session = await verifySession()

  return (
    // Dark-only console look everywhere. The font variables sit on <html> because
    // --font-sans/--font-mono are defined on :root and must resolve there.
    <html lang="en" className={`dark ${consoleFontVars}`} suppressHydrationWarning>
      <head>
        {/* Before any analytics script loads: hides invite codes in /redeem/<code> URLs. */}
        <script dangerouslySetInnerHTML={{ __html: UMAMI_BEFORE_SEND_JS }} />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.__ENV=${JSON.stringify({
              NEXT_PUBLIC_SWITCHBOARD_URL:
                process.env.SWITCHBOARD_URL ||
                process.env.GRAPHQL_ENDPOINT ||
                process.env.NEXT_PUBLIC_SWITCHBOARD_URL ||
                '',
              NEXT_PUBLIC_CLOUD_SWITCHBOARD_URL:
                process.env.CLOUD_SWITCHBOARD_URL ||
                process.env.NEXT_PUBLIC_CLOUD_SWITCHBOARD_URL ||
                '',
              NEXT_PUBLIC_CLOUD_DRIVE_ID:
                process.env.CLOUD_DRIVE_ID || process.env.NEXT_PUBLIC_CLOUD_DRIVE_ID || '',
              NEXT_PUBLIC_RENOWN_URL:
                process.env.RENOWN_URL || process.env.NEXT_PUBLIC_RENOWN_URL || '',
              NEXT_PUBLIC_RENOWN_SWITCHBOARD_URL:
                process.env.RENOWN_SWITCHBOARD_URL ||
                process.env.NEXT_PUBLIC_RENOWN_SWITCHBOARD_URL ||
                '',
              NEXT_PUBLIC_INFURA_PROJECT_ID:
                process.env.INFURA_PROJECT_ID || process.env.NEXT_PUBLIC_INFURA_PROJECT_ID || '',
              NEXT_PUBLIC_PRIVY_APP_ID:
                process.env.PRIVY_APP_ID || process.env.NEXT_PUBLIC_PRIVY_APP_ID || '',
              NEXT_PUBLIC_PRIVY_CLIENT_ID:
                process.env.PRIVY_CLIENT_ID || process.env.NEXT_PUBLIC_PRIVY_CLIENT_ID || '',
              NEXT_PUBLIC_RENOWN_MOCK:
                process.env.RENOWN_MOCK || process.env.NEXT_PUBLIC_RENOWN_MOCK || '',
              NEXT_PUBLIC_GITHUB_APP_SLUG:
                process.env.GITHUB_APP_SLUG || process.env.NEXT_PUBLIC_GITHUB_APP_SLUG || '',
              NEXT_PUBLIC_STUDIO_REGISTRY:
                process.env.STUDIO_REGISTRY || process.env.NEXT_PUBLIC_STUDIO_REGISTRY || '',
              NEXT_PUBLIC_MAX_STUDIOS_PER_USER:
                process.env.MAX_STUDIOS_PER_USER ||
                process.env.NEXT_PUBLIC_MAX_STUDIOS_PER_USER ||
                '',
              NEXT_PUBLIC_STUDIO_APPS_ENABLED:
                process.env.STUDIO_APPS_ENABLED ||
                process.env.NEXT_PUBLIC_STUDIO_APPS_ENABLED ||
                '',
              NEXT_PUBLIC_STUDIO_WORKER_ENVIRONMENTS:
                process.env.STUDIO_WORKER_ENVIRONMENTS ||
                process.env.NEXT_PUBLIC_STUDIO_WORKER_ENVIRONMENTS ||
                '',
            })}`,
          }}
        />
      </head>
      <body className="console-grid bg-background text-foreground font-sans antialiased">
        {/* Umami analytics. data-domains limits counting to production hosts, so
            staging, previews and local dev don't pollute the stats. Two
            instances while we move off Umami Cloud: each script tracks page
            views on its own; drop the cloud one once the self-hosted history
            is long enough. */}
        <Script
          id="umami-cloud"
          src="https://cloud.umami.is/script.js"
          data-website-id="ec26d14a-3ea5-46ab-b4b4-87733dff7fc3"
          data-domains="vetra.io,www.vetra.io"
          data-do-not-track="true"
          data-exclude-search="true"
          data-performance="true"
          data-before-send={UMAMI_BEFORE_SEND}
          strategy="afterInteractive"
        />
        <Script
          id="umami-selfhosted"
          src="https://umami.monitoring.vetra.io/script.js"
          data-website-id="d8200a7b-948f-475b-a00f-736acbf4b513"
          data-domains="vetra.io,www.vetra.io"
          data-do-not-track="true"
          data-exclude-search="true"
          data-performance="true"
          data-before-send={UMAMI_BEFORE_SEND}
          strategy="afterInteractive"
        />
        {/* The NEXT_PUBLIC_ id is the vetra.io project. OPENPANEL_CLIENT_ID is injected
            by the hosting chart for tenant Connects ("Vetra Environments", CORS
            *.vetra.io only), so preferring it got every vetra.io event rejected. */}
        <OpenPanelProvider
          clientId={process.env.NEXT_PUBLIC_OPENPANEL_CLIENT_ID || process.env.OPENPANEL_CLIENT_ID}
          apiUrl={process.env.OPENPANEL_API_URL || process.env.NEXT_PUBLIC_OPENPANEL_API_URL}
          environment={process.env.OPENPANEL_ENV || process.env.NEXT_PUBLIC_OPENPANEL_ENV}
        />
        <NuqsAdapter>
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            forcedTheme="dark"
            enableSystem={false}
            disableTransitionOnChange
          >
            <QueryClientProvider>
              <RenownProviders session={session}>
                <LoginModalProvider>
                  <AppStateCoordinator>
                    <GlobalRefreshIndicator />
                    <SyncStatusChip />
                    <CloudAuthBridge />
                    <AuthRedirect />
                    <SignInTracker />
                    <WalletSwitchGuard />
                    <RenownLoginModal />
                    <div className="items-right flex min-h-screen flex-col">
                      <Navbar />
                      <main className="flex-1">{children}</main>
                      <FooterScope>
                        <Footer />
                      </FooterScope>
                    </div>
                    <Toaster />
                  </AppStateCoordinator>
                </LoginModalProvider>
              </RenownProviders>
            </QueryClientProvider>
          </ThemeProvider>
        </NuqsAdapter>
      </body>
    </html>
  )
}
