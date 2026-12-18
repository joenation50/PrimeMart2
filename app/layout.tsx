// app/layout.tsx
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { baseMetadata } from '@/lib/seo';
import { ThemeProvider } from '@/components/theme-provider';
import { GlobalLayout } from '@/components/global-layout';
import { PWAInstallBanner } from '@/components/pwa-install-banner';
import { CallProvider } from '@/components/call-provider';
import { RecoveryGuard } from '@/components/recovery-guard';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  ...baseMetadata(),
  manifest: '/manifest.json',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
          {/* Catches any stray recovery tokens that land on the wrong page */}
          <RecoveryGuard />

          <CallProvider>
            <GlobalLayout>
              {children}
            </GlobalLayout>

            <PWAInstallBanner />
          </CallProvider>
        </ThemeProvider>

        {/* Service Worker Script */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js');
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}