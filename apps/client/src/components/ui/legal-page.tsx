"use client"

import * as React from "react"

import { Container } from "@/components/ui/container"
import { LegalTocSheet } from "@/components/ui/legal-toc-sheet"
import { PageBanner } from "@/components/ui/page-header"
import { cn } from "@/lib/utils"
import { useCookieConsent } from "@/stores/cookie-consent-store"

type LegalEntry = { id: string; title: string }

/** Raccourci sous le bandeau : vers une ancre, ou vers la fenêtre des cookies. */
type LegalShortcut = {
  icon: React.ReactNode
  title: string
  text: string
} & ({ id: string } | { action: "cookies" })

const SHORTCUT =
  "flex min-w-0 cursor-pointer flex-col items-start gap-1 rounded-2xl border border-brand-dark bg-surface p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:flex-row sm:items-center sm:gap-3"

/** Amène à un article : l'adresse prend l'ancre, le focus va au titre. */
function goTo(id: string) {
  const section = document.getElementById(id)
  if (!section) return
  if (window.location.hash !== `#${id}`) window.history.pushState(null, "", `#${id}`)
  section.scrollIntoView()
  section.querySelector("h2")?.focus({ preventScroll: true })
}

// Le premier article visible dans le haut de l'écran. Un article choisi le reste
// jusqu'au défilement suivant : en bas de page, il ne peut pas monter jusqu'en haut.
function useCurrentSection(ids: string[]) {
  const [visible, setVisible] = React.useState(ids[0])
  const [chosen, setChosen] = React.useState<{ id: string; scrollY: number } | null>(null)
  const key = ids.join()

  React.useEffect(() => {
    const seen = new Set<string>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) seen.add(target.id)
          else seen.delete(target.id)
        }
        const first = key.split(",").find((id) => seen.has(id))
        if (first) setVisible(first)
      },
      { rootMargin: "-72px 0px -55% 0px" },
    )
    for (const id of key.split(",")) {
      const section = document.getElementById(id)
      if (section) observer.observe(section)
    }
    return () => observer.disconnect()
  }, [key])

  React.useEffect(() => {
    if (!chosen) return
    const release = () => {
      if (Math.abs(window.scrollY - chosen.scrollY) > 2) setChosen(null)
    }
    window.addEventListener("scroll", release, { passive: true })
    return () => window.removeEventListener("scroll", release)
  }, [chosen])

  // À appeler une fois le défilement fait
  const choose = (id: string) => setChosen({ id, scrollY: window.scrollY })

  return [chosen?.id ?? visible, choose] as const
}

// The layout shared by the legal pages: a banner, shortcuts, a table of contents
// and the sections it links to. `toc` ids must match the LegalSection ids.
function LegalPage({
  toc,
  shortcuts,
  children,
  ...banner
}: Omit<React.ComponentProps<typeof PageBanner>, "children" | "className"> & {
  toc: LegalEntry[]
  shortcuts: LegalShortcut[]
  children: React.ReactNode
}) {
  const [current, choose] = useCurrentSection(toc.map((entry) => entry.id))
  const open = (id: string) => {
    goTo(id)
    choose(id)
  }
  const openPreferences = useCookieConsent((state) => state.openPreferences)
  const contents = React.useRef<HTMLDivElement>(null)
  const [passed, setPassed] = React.useState(false)

  React.useEffect(() => {
    const element = contents.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) =>
      setPassed(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // Un clic ordinaire suit l'ancre ; avec une touche, le navigateur garde la main
  const follow = (id: string) => (event: React.MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    open(id)
  }

  return (
    <div>
      <PageBanner {...banner} />

      <Container className="max-w-5xl py-6 lg:py-12">
        <ul className="grid grid-cols-2 gap-3 lg:gap-4">
          {shortcuts.map((shortcut) => {
            const content = (
              <>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand-dark">
                  {shortcut.icon}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-brand-dark">{shortcut.title}</span>
                  <span className="block text-sm text-muted-foreground">{shortcut.text}</span>
                </span>
              </>
            )
            return (
              <li key={shortcut.title} className="flex [&>*]:w-full">
                {"id" in shortcut ? (
                  <a href={`#${shortcut.id}`} onClick={follow(shortcut.id)} className={SHORTCUT}>
                    {content}
                  </a>
                ) : (
                  <button type="button" onClick={openPreferences} className={SHORTCUT}>
                    {content}
                  </button>
                )}
              </li>
            )
          })}
        </ul>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-4 lg:gap-8">
          <aside className="min-w-0 lg:col-span-1">
            <div
              ref={contents}
              className="rounded-xl bg-surface p-5 shadow-sm lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto lg:p-4"
            >
              <h2 className="mb-2 text-[13px] font-semibold tracking-[0.2em] text-brand-dark uppercase">
                Sommaire
              </h2>
              <nav aria-label="Sommaire">
                {toc.map((entry) => (
                  <a
                    key={entry.id}
                    href={`#${entry.id}`}
                    onClick={follow(entry.id)}
                    aria-current={entry.id === current ? "true" : undefined}
                    className={cn(
                      "flex min-h-11 items-center rounded-lg py-1 text-muted-foreground transition-colors hover:text-brand-dark focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand lg:px-2 lg:text-sm",
                      entry.id === current && "lg:bg-brand/10 lg:font-semibold lg:text-brand-dark",
                    )}
                  >
                    {entry.title}
                  </a>
                ))}
              </nav>
            </div>
          </aside>

          <div className="min-w-0 space-y-6 lg:col-span-3 lg:space-y-10">{children}</div>
        </div>
      </Container>

      {passed && <LegalTocSheet toc={toc} current={current} onChoose={open} />}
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
    <section id={id} className="scroll-mt-18 rounded-xl bg-surface p-6 shadow-sm md:p-8 lg:scroll-mt-6">
      <h2 tabIndex={-1} className="mb-4 font-heading text-2xl font-semibold text-brand-dark outline-none">
        {title}
      </h2>
      {children}
    </section>
  )
}

export { LegalPage, LegalSection }
