import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { App, ConfigProvider } from 'antd';
import Providers from './query-providers';
import ClearSavedUserDetails from '@/components/common/ClearSavedUserDetails';
import 'antd/dist/reset.css';

import { AuthProvider } from '@/lib/auth/context/AuthContext';
import { antdTheme } from '@/lib/theme/antd.theme';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Zam Zam',
  description: 'Zam Zam Web App',
  applicationName: 'Zam Zam',
  appleWebApp: { capable: true, title: 'Zam Zam', statusBarStyle: 'default' },
  icons: { apple: '/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  themeColor: '#1B56CC',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang='en'>
      <body className={`${inter.className} antialiased`}>
        <ConfigProvider theme={antdTheme}>
          <App>
            <ClearSavedUserDetails />
            <Providers>
              <AuthProvider>{children}</AuthProvider>
            </Providers>
          </App>
        </ConfigProvider>
      </body>
    </html>
  );
}
