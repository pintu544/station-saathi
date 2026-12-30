import '@fontsource-variable/manrope/wght.css'
import '@fontsource-variable/noto-sans-devanagari/wght.css'
import './globals.css'

export const viewport = { themeColor: '#0c1119' }

export const metadata = {
  title: 'Station Saathi | Operations simulator',
  description: 'Simulated battery swap station telemetry and incident tracking.',
}

export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>
}
