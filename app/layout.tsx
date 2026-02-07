import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bank Experience Lens",
  description: "CX analytics for banking apps and social channels.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="min-h-screen">
          <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur">
            <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
              <h1 className="text-xl font-semibold">Bank Experience Lens</h1>
              <nav className="flex gap-4 text-sm text-slate-300">
                <a href="/" className="hover:text-white">
                  Upload
                </a>
                <a href="/reviews" className="hover:text-white">
                  Reviews
                </a>
                <a href="/facebook" className="hover:text-white">
                  Facebook
                </a>
                <a href="/dashboard" className="hover:text-white">
                  Dashboard
                </a>
                <a href="/compare" className="hover:text-white">
                  Compare
                </a>
                <a href="/nbas" className="hover:text-white">
                  NBAs
                </a>
              </nav>
            </div>
          </header>
          <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
