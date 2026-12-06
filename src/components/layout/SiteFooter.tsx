import Image from "next/image"
import Link from "next/link"
import { Logo } from "@/components/brand/Logo"
import { InstallApp } from "@/components/layout/InstallApp"
import { ExternalLinkIcon } from "@/components/ui"
import { cn } from "@/components/ui/cn"

/**
 * Full-bleed ink footer shared by the landing page and the Profile hub: wordmark, link columns and the rope.
 * A link without an `href` is a page that does not exist yet, shown as plain text instead of a dead link.
 * `external` marks a page on another site (Quran.com's terms and privacy policy): it opens in a new tab, with a small
 * arrow and a spoken hint so nobody is surprised by leaving.
 */
export type FooterLink = { label: string; href?: string; external?: boolean }
export type FooterColumnData = { title: string; links: FooterLink[] }

/** The Legal column both footers share: Quran.com's terms and privacy policy, which cover signing in with Quran.Foundation. */
export const LEGAL_COLUMN: FooterColumnData = {
  title: "Legal",
  links: [
    { label: "Terms and conditions", href: "https://quran.com/terms-and-conditions", external: true },
    { label: "Privacy policy", href: "https://quran.com/privacy", external: true },
  ],
}

const container = "w-full px-4 sm:px-6 lg:px-8 2xl:px-10"
// 44px tall rows: comfortable tap targets
const linkClass = "ds-focus ds-small inline-flex min-h-11 min-w-11 items-center rounded-sm no-underline hover:text-ds-accent-text"
const soonClass = "ds-small flex min-h-11 items-center text-ds-muted-on-card"

export function SiteFooter({ columns }: { columns: FooterColumnData[] }) {
  return (
    <footer className="relative overflow-hidden bg-ds-card pb-(--tabbar-h) text-ds-text-on-card">
      {/* A phone sets the three link columns side by side under the wordmark, so the footer stays short and nothing sits
          alone on a row; the rope (and the room it needs) starts at sm. */}
      <div className={cn(container, "grid grid-cols-3 gap-x-4 gap-y-8 pb-8 pt-8 sm:grid-cols-2 sm:gap-10 sm:pb-16 sm:pt-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:pb-18 lg:pt-12")}>
        <div className="col-span-3 flex flex-col items-start gap-5 sm:col-span-1">
          <div className="flex items-center gap-4">
            {/* the wordmark file has about a quarter of its width and a third of its height empty around the artwork:
                pull the margins in so the artwork lines up with the columns below and the footer's edge */}
            <div className="-my-9 -ml-12 -mr-10">
              <Logo alwaysWhite width={190} />
            </div>
            <p className="ds-display-sm">Al Habl</p>
          </div>
          {/* always here until the app is installed: the browser's own dialog where it can, otherwise how-to steps */}
          <InstallApp variant="footer" />
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <h3 className="ds-title mb-2 italic">{col.title}</h3>
            <ul className="flex flex-col">
              {col.links.map((l) => (
                <li key={l.label} className={l.href ? undefined : soonClass}>
                  {l.href && l.external ? (
                    <a href={l.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
                      {/* one inline run, so when the label wraps the arrow stays beside its last word */}
                      <span>
                        {l.label}
                        <ExternalLinkIcon size={14} className="ml-1.5 inline-block align-[-2px] opacity-70" />
                        <span className="sr-only"> (opens in a new tab)</span>
                      </span>
                    </a>
                  ) : l.href ? (
                    <Link href={l.href} className={linkClass}>
                      {l.label}
                    </Link>
                  ) : (
                    l.label
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <Image
        src="/assests/landing_page_assests/rope2.png"
        alt=""
        width={190}
        height={224}
        className="pointer-events-none absolute -bottom-3 right-4 hidden h-auto w-[130px] sm:block lg:right-10 lg:w-[190px]"
      />
    </footer>
  )
}
