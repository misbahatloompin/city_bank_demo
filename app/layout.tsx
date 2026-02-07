import './globals.css';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Bank Experience Lens',
  description: 'Ingest, tag, score, and act on bank experience signals.'
};

const navItems = [
  { href: '/', label: 'Upload & Configure' },
  { href: '/reviews', label: 'Reviews Browser' },
  { href: '/facebook', label: 'Facebook Browser' },
  { href: '/dashboard', label: 'Score Dashboard' },
  { href: '/compare', label: 'Competitor Compare' },
  { href: '/nbas', label: 'Next Best Actions' }
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="min-h-screen">
          <header className="bg-white border-b border-slate-200">
            <div className="mx-auto max-w-7xl px-6 py-4 flex items-center justify-between">
              <div>
                <h1 className="text-xl font-semibold text-brand-700">Bank Experience Lens</h1>
                <p className="text-xs text-slate-500">Product + Brand experience intelligence</p>
              </div>
              <nav className="flex gap-4 text-sm">
                {navItems.map((item) => (
                  <Link key={item.href} href={item.href} className="text-slate-600 hover:text-brand-700">
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>
          </header>
          <main className="mx-auto max-w-7xl px-6 py-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
