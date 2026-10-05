import * as React from "react"

import { Container } from "@/components/ui/container"
import { PageBanner } from "@/components/ui/page-header"

type LegalEntry = { id: string; title: string }

// The layout shared by the legal pages: a banner, a sticky table of contents
// and the sections it links to. `note` goes under the banner's lead; `toc` ids must match the LegalSection ids.
function LegalPage({
  toc,
  note,
  children,
  ...banner
}: Omit<React.ComponentProps<typeof PageBanner>, "children"> & {
  toc: LegalEntry[]
  note?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen bg-linear-to-b from-gray-50 to-white">
      <PageBanner {...banner}>{note}</PageBanner>

      <Container className="py-12 max-w-5xl">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          <aside className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-md p-6 sticky top-28">
              <h2 className="text-sm font-bold uppercase tracking-wider mb-4 text-brand">
                Sommaire
              </h2>
              <nav aria-label="Sommaire" className="space-y-2">
                {toc.map((entry) => (
                  <a
                    key={entry.id}
                    href={`#${entry.id}`}
                    className="block text-sm text-gray-600 hover:text-brand transition-colors py-0.5"
                  >
                    {entry.title}
                  </a>
                ))}
              </nav>
            </div>
          </aside>

          <div className="lg:col-span-3 space-y-10">{children}</div>
        </div>
      </Container>
    </div>
  )
}

function LegalSection({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section id={id} className="bg-white rounded-xl shadow-md p-8 scroll-mt-28">
      <h2 className="text-xl font-bold text-gray-900 mb-4 font-heading">{title}</h2>
      {children}
    </section>
  )
}

export { LegalPage, LegalSection }
