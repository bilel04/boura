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
    <div>
      <PageBanner {...banner}>{note}</PageBanner>

      <Container className="py-12 max-w-5xl">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          <aside className="lg:col-span-1">
            <div className="bg-surface rounded-xl shadow-sm p-6 sticky top-6">
              <h2 className="mb-4 text-[13px] font-medium uppercase tracking-[0.2em] text-gold-dark">
                Sommaire
              </h2>
              <nav aria-label="Sommaire" className="space-y-2">
                {toc.map((entry) => (
                  <a
                    key={entry.id}
                    href={`#${entry.id}`}
                    className="block py-0.5 text-sm text-muted-foreground transition-colors hover:text-brand-dark"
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
    <section id={id} className="bg-surface rounded-xl shadow-sm p-8 scroll-mt-6">
      <h2 className="mb-4 font-heading text-2xl font-semibold text-brand-dark">{title}</h2>
      {children}
    </section>
  )
}

export { LegalPage, LegalSection }
