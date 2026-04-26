import "./globals.css";

export const metadata = {
  title: "Hotel Price Engine Demo",
  description: "Makcorps + Supabase proof-of-work for hotel price tracking and deal detection.",
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  )
}
