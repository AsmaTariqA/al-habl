import Image from "next/image"
import Link from "next/link"
import type { ReactNode } from "react"
import { Logo } from "@/components/brand/Logo"
import { ThemeSwitch } from "@/components/theme/ThemeSwitch"
import {
  ArrowRightIcon,
  Button,
  CalendarIcon,
  Card,
  Disclosure,
  ExternalLinkIcon,
  GlobeIcon,
  LogInIcon,
  NavPill,
  NavPillLink,
  TargetIcon,
  UsersIcon,
} from "@/components/ui"
import { cn } from "@/components/ui/cn"
import { InstallApp } from "@/components/layout/InstallApp"
import { LEGAL_COLUMN, SiteFooter, type FooterColumnData } from "@/components/layout/SiteFooter"
import { LandingMotion } from "./LandingMotion"
import { MobileMenu, type MenuLink } from "./MobileMenu"
import { LENSES, LENS_LABELS } from "@/lib/circle-constants"

/**
 * Landing page: a bento of notched cards (docs/design-review.md, "Landing redesign").
 *
 * Surfaces: ink cards on a paper page (near-black page in the dark theme). White is used for ONE
 * inverse tile per section at most. Every section is a notched card whose title sits in the notch.
 * Accent discipline: gold FILL is for buttons and one highlight (the award tile). Gold TEXT is for a
 * few key words. Nothing else is gold.
 * Space: no tile holds blank room. Tiles stretch with their grid row and their content fills them.
 * Type: only the .ds-* scale classes (globals.css). Motion: <LandingMotion> through data attributes.
 * Wording is from the mockup, except the FAQ answers and the one-line section intros (drafts).
 */

const ASSETS = "/assests/landing_page_assests"
const ENTER = "/auth/login" // login lands on /profile (docs/app-flow.md)

const container = "w-full px-4 sm:px-6 lg:px-8 2xl:px-10"
const nastaliq = "font-[family-name:var(--font-nastaliq)]"

// Section cards: the title sits in a top-left notch; the padding under it matches the notch height.
const sectionCard = "px-4 pb-4 pt-[4.5rem] sm:px-6 sm:pb-6 lg:px-8 lg:pb-8 lg:pt-[5.25rem]"

const navLinks: MenuLink[] = [
  { href: "/profile", label: "Create circle" },
  { href: "#librarian", label: "AI Librarian" },
  { href: "#vision", label: "Our vision" },
  { href: "#how", label: "How it works" },
]

// The Quran.Foundation family, in the "Powered by" tile. The logo files are the sites' own current ones (from the
// sites' own pages); each is the dark version, because that tile is paper in both themes.
const partners = [
  { name: "Quran.Foundation", href: "https://quran.foundation", logo: "quran-foundation-logo.svg", w: 227, h: 61 },
  { name: "Quran.com", href: "https://quran.com", logo: "quran-com-logo.svg", w: 237, h: 50 },
  { name: "QuranReflect", href: "https://quranreflect.com", logo: "quran-reflect-logo.svg", w: 272, h: 70 },
]

const footerColumns: FooterColumnData[] = [
  { title: "Platform", links: [{ label: "Create circle", href: "/profile" }, { label: "How it works", href: "#how" }, { label: "AI Librarian", href: "#librarian" }] },
  { title: "Company", links: [{ label: "Our vision", href: "#vision" },  { label: "Contact us", href: "/contact" }] },
  LEGAL_COLUMN,
]

/* ── content ─────────────────────────────────────────────────────────────── */

// the five lenses, named exactly as the app names them (lib/circle-constants.ts)
const lenses = LENSES.map((l) => LENS_LABELS[l])

const daySteps = [
  { when: "Read", what: "Everyone in the circle opens the same ayah." },
  { when: "Study", what: "Look at it through that day’s lens." },
  { when: "Share", what: "Post one reflection and read the others." },
]

const howTiles = [
  { n: "01", title: "Daily Ayah Rhythm", body: "One ayah anchors every circle session. You can also select a specific ayah.", tone: "nested" as const },
  { n: "02", title: "5 lenses", body: `${lenses.join(", ").replace(/, ([^,]*)$/, ", and $1")}. Each lens unlocks a different dimension.`, tone: "inverse" as const },
  { n: "03", title: "Human Accountability", body: "Your circle of real people will notice if you don’t show up.", tone: "nested" as const },
  { n: "04", title: "Librarian AI", body: "Ask grounded questions without outsourcing your reflection.", tone: "nested" as const },
]

const visionTiles = [
  { n: "01", icon: CalendarIcon, title: "Daily Habit", sub: "Normalize Tadabbur", body: "Make engaging with the Qur’an a natural part of everyday life." },
  { n: "02", icon: UsersIcon, title: "Purpose", sub: "Built to Be Used", body: "Designed for real people seeking a deeper relationship with the Qur’an through consistent daily reflection." },
  { n: "03", icon: GlobeIcon, title: "Global Vision", sub: "A Worldwide Platform", body: "Our ambition is to become the world’s trusted home for Qur’anic study." },
  { n: "04", icon: TargetIcon, title: "Community", sub: "One Ummah", body: "Bringing together learners, scholars, teachers, institutes, and seekers in one beautiful, trusted ecosystem." },
]

const librarianBoxes = [
  { title: "Lens-Aware Guidance", body: "The librarian follows the same daily lens as your circle, so the help stays focused on the exact kind of reflection you are practicing." },
  { title: "Grounded Answers", body: "Ask about a verse and get help anchored in tafsir, word study, and Qur’anic source material instead of vague AI summaries." },
  { title: "Source Included", body: "Every answer points back to the sources it used, so your group can trace the scholarship and keep the reflection honest." },
]

// DRAFT COPY: the mockup shows the questions only. Answers need review before launch.
const faqLeft = [
  { q: "What is Al Habl?", a: "Al Habl is a small, daily Qur’an study circle. Each day your circle receives one ayah, and everyone studies it through the same five lenses and shares a reflection." },
  { q: "Why is it called “Al Habl”?", a: "Al-Habl (الحبل) means “the rope.” It comes from the verse “Hold firmly together to the rope of Allah” (Qur’an 3:103): the idea of holding on to the Qur’an together." },
  { q: "How is Al Habl different from other Qur’an apps?", a: "Most Qur’an apps are built for reading alone. Al Habl is built for studying together: a small circle, one shared ayah, a structured way to reflect, and a librarian that points to sources instead of replacing your own reflection." },
]
const faqRight = [
  { q: "Is the content trustworthy?", a: "Qur’anic text, translations and tafsir come from the Quran.Foundation API, the ecosystem behind Quran.com. The Librarian shows the sources it used so you can check them, and it never replaces qualified scholars." },
  { q: "Is Al Habl only for Muslims?", a: "No. Al Habl is for anyone who wants to engage with the Qur’an carefully and respectfully, Muslim and non-Muslim alike." },
  { q: "Is Al Habl free?", a: "Yes. Studying and reflecting with your circle is free. Any future paid features will be extras, never a gate on the core experience." },
]

/** Statement paragraph as styled segments; each word becomes a scroll-lit word. */
type Seg = { text: string; bold?: boolean; italic?: boolean }
const statement: Seg[] = [
  { text: "aims to become the" },
  { text: "central community", bold: true },
  { text: "and" },
  { text: "network", bold: true },
  { text: "for" },
  { text: "learners", italic: true },
  { text: "and" },
  { text: "teachers", italic: true },
  { text: "of the Qur’an globally. Students, scholars, institutes, and seekers of all backgrounds, Muslim and non-Muslim alike, engaging with the Qur’an through a single, trusted, beautifully-built" },
  { text: "ecosystem.", bold: true },
]

const VERSE = "وَاعْتَصِمُوا بِحَبْلِ اللَّهِ جَمِيعًا"

/* ── small local pieces ──────────────────────────────────────────────────── */

function Accent({ children }: { children: ReactNode }) {
  return <span className="text-ds-accent-text">{children}</span>
}

/** Section title for a top-left notch. It is a real heading and never animates. */
function NotchTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    // On a phone the title shrinks with the screen so the longest one ("Award-Winning Project", 11.1 times its font size
    // wide) always leaves the card a stub of top edge and room for the notch's curves, down to a 320px screen.
    <h2 id={id} className="ds-display-md px-2 pb-1 text-ds-text max-sm:text-[min(1.5rem,calc((100vw-8rem)/11.1))]">
      {children}
    </h2>
  )
}

/** One line to the right of the notch so the top of a section card holds content, not blank room. */
function NotchAside({ children }: { children: ReactNode }) {
  return (
    <p className="ds-small mb-5 hidden max-w-[24rem] text-ds-muted-on-card lg:ml-auto lg:block lg:text-right">{children}</p>
  )
}

/** Hero headline: letters rise from a mask (intro only). Real text stays available to readers. */
function HeroTitle({ text }: { text: string }) {
  return (
    <h1 id="hero-title" className="ds-display-xl">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="block">
        {text.split(" ").map((word, w, arr) => (
          <span key={w}>
            <span className="inline-block whitespace-nowrap">
              {word.split("").map((ch, c) => (
                <span key={c} className="inline-block overflow-hidden pb-[0.1em] align-bottom">
                  <span data-gsap-hide="hero-char" className="inline-block">
                    {ch}
                  </span>
                </span>
              ))}
            </span>
            {w < arr.length - 1 ? " " : null}
          </span>
        ))}
      </span>
    </h1>
  )
}

/* ── page ────────────────────────────────────────────────────────────────── */

export function LandingPage() {
  return (
    <LandingMotion>
      <div className="min-h-screen overflow-x-clip bg-ds-page text-ds-text">
        {/* Header */}
        <header data-gsap-hide="hero-header" className={cn(container, "flex items-center gap-3 pt-4 md:gap-8 xl:pt-6")}>
          <Link href="/" aria-label="Al Habl, home" className="ds-focus -my-4 block w-[112px] shrink-0 rounded-md sm:w-[170px] md:-my-7 lg:w-[220px]">
            <Logo width={240} priority fluid />
          </Link>
          <NavPill label="Primary" size="lg" className="ml-auto min-w-0 justify-end">
            <div data-nav-links className="relative hidden items-center gap-8 xl:flex">
              {navLinks.map((l) => (
                <NavPillLink key={l.href} href={l.href} data-nav-link={l.href}>
                  {l.label}
                </NavPillLink>
              ))}
              <span data-nav-indicator aria-hidden="true" />
            </div>
            <div className="flex items-center gap-1 sm:gap-3">
              {/* wrapper owns the breakpoint: on phones Log in lives in the menu */}
              <span className="hidden sm:block">
                <Button href={ENTER} variant="outline" size="md" icon={<LogInIcon size={18} />}>
                  Log in
                </Button>
              </span>
              <InstallApp variant="nav" />
              <ThemeSwitch size="md" variant="ghost" />
              <MobileMenu links={navLinks} enterHref={ENTER} />
            </div>
          </NavPill>
        </header>

        <main className={cn(container, "flex flex-col gap-8 pb-16 pt-8 md:gap-14 md:pb-24")}>
          {/* Hero: what it is, who it is for, one action */}
          <section aria-labelledby="hero-title" className="grid gap-4 lg:grid-cols-12 lg:grid-rows-[1fr_auto] lg:gap-6">
            <Card
              data-gsap-hide="hero-card"
              data-hero-main
              className="flex flex-col justify-between gap-8 p-6 pb-24 sm:p-8 sm:pb-24 lg:col-span-7 lg:row-span-2 lg:p-10 lg:pb-24"
              notchPosition="bottom-left"
              notchTight
              notch={
                <Button href={ENTER} size="lg" icon={<ArrowRightIcon size={24} />} data-gsap-hide="hero-notch">
                  Start a circle
                </Button>
              }
            >
              <div className="flex flex-col gap-5">
                <p data-gsap-hide="hero-fade" className="ds-eyebrow uppercase text-ds-accent-text">
                  Daily Qur’an study circle
                </p>
                <HeroTitle text="Study one ayah a day, together." />
                <p data-gsap-hide="hero-fade" className="ds-body-lg max-w-[34rem] text-ds-muted-on-card">
                  Join a circle of four or five people. Each day you get one ayah, look at it through five lenses, and
                  share what you found with the others. A study librarian AI points to sources without taking over your
                  reflection.
                </p>
                <a
                  data-gsap-hide="hero-fade"
                  href="#how"
                  className="ds-focus ds-body-lg inline-flex min-h-11 w-fit items-center rounded-sm font-semibold underline underline-offset-[6px]"
                >
                  See how a day works
                </a>
              </div>
              {/* facts, not buttons: plain number + label pairs on a drawn rule */}
              <div data-gsap-hide="hero-fade">
                <span data-draw-line aria-hidden="true" className="block h-px w-full origin-left bg-ds-border" />
                <dl className="mt-5 grid grid-cols-3 gap-4">
                  {[
                    { big: "1 ayah", small: "every day" },
                    { big: "4–5 people", small: "in each circle" },
                    { big: "5 lenses", small: "to study it" },
                  ].map((t) => (
                    <div key={t.big}>
                      <dt className="ds-display-sm text-ds-accent-text sm:text-[1.5rem]">{t.big}</dt>
                      <dd className="ds-small mt-1 text-ds-muted-on-card">{t.small}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </Card>

            {/* the verse and the five lenses: the one paper tile in the hero */}
            <Card
              tone="inverse"
              data-gsap-hide="hero-card"
              data-hero-verse
              className="flex flex-col gap-4 border border-ds-ink/15 p-6 sm:p-8 lg:col-span-5"
            >
              <p lang="ar" dir="rtl" className="ds-arabic">
                {"وَاعْتَصِمُوا "}
                <span
                  data-sweep
                  className="text-ds-gold-700"
                  style={{
                    backgroundImage: "linear-gradient(currentColor, currentColor)",
                    backgroundRepeat: "no-repeat",
                    backgroundPosition: "100% 100%",
                    backgroundSize: "0% 3px",
                    paddingBottom: "0.1em",
                  }}
                >
                  {"بِحَبْلِ اللَّهِ"}
                </span>
                {" جَمِيعًا"}
              </p>
              <p data-gsap-hide="hero-fade" className="ds-display-sm">
                Hold firmly together to the rope of Allah
              </p>
              <ol data-gsap-hide="hero-fade" className="mt-1 flex flex-1 list-none flex-col border-t border-ds-ink/15">
                {lenses.map((l, i) => (
                  <li key={l} className="flex flex-1 items-center gap-4 border-b border-ds-ink/15 py-2">
                    <span className="ds-eyebrow w-5 text-ds-gold-700">{i + 1}</span>
                    <span className="ds-title font-medium">{l}</span>
                  </li>
                ))}
              </ol>
            </Card>

            {/* proof and sign-in, side by side */}
            <Card
              data-gsap-hide="hero-fade"
              className="grid sm:grid-cols-2 lg:col-span-5"
              aria-label="Recognition and sign-in"
            >
              <div className="flex flex-col justify-between gap-3 p-6 sm:p-7 sm:pr-6">
                <p className="ds-display-md text-ds-accent-text">2nd place</p>
                <p className="ds-small text-ds-muted-on-card">Qur’an Hackathon, among 450+ submissions.</p>
              </div>
              <div className="flex flex-col justify-between gap-3 border-t border-ds-border p-6 sm:border-l sm:border-t-0 sm:p-7">
                <p className="ds-title">Sign in with your Quran.Foundation account</p>
                <p className="ds-small text-ds-muted-on-card">No separate password to create.</p>
              </div>
            </Card>
          </section>

          {/* How it works */}
          <section id="how" aria-labelledby="how-title" className="scroll-mt-8">
            <Card className={sectionCard} notchPosition="top-left" notch={<NotchTitle id="how-title">How it works</NotchTitle>}>
              <NotchAside>One ayah, five lenses, and a circle that notices you.</NotchAside>
              <div className="grid gap-4 lg:grid-cols-[5fr_7fr] lg:gap-5">
                <Card tone="nested" radius="md" className="flex flex-col justify-between gap-6 p-6 lg:p-8">
                  <p className="ds-display-lg">
                    A gentle structure for <Accent>daily return</Accent>
                  </p>
                  <ol className="flex list-none flex-col border-t border-ds-border">
                    {daySteps.map((s) => (
                      <li key={s.when} className="grid grid-cols-[5rem_1fr] items-baseline gap-3 border-b border-ds-border py-3">
                        <span className="ds-eyebrow uppercase text-ds-accent-text">{s.when}</span>
                        <span className="ds-body">{s.what}</span>
                      </li>
                    ))}
                  </ol>
                </Card>
                <ul className="grid list-none gap-4 sm:grid-cols-2 lg:gap-5">
                  {howTiles.map((t) => (
                    <li key={t.title} className="contents">
                      <Card
                        tone={t.tone}
                        radius="md"
                        notchPosition="top-right"
                        notchTone="surface"
                        notch={<span className="ds-eyebrow px-3 text-ds-accent-text">{t.n}</span>}
                        className="flex h-full flex-col gap-3 p-6 pt-10"
                      >
                        <h3 className="ds-display-sm">{t.title}</h3>
                        <p className={cn("ds-body", t.tone === "inverse" ? "font-medium" : "text-ds-muted-on-card")}>{t.body}</p>
                      </Card>
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          </section>

          {/* Our vision: the card stays put; only the tiles inside it travel sideways (desktop) */}
          {/* plain block wrapper: ScrollTrigger cannot add pin spacing to a direct flex child */}
          <div>
            <section id="vision" aria-labelledby="vision-title" data-hscroll className="scroll-mt-8">
              <Card className={sectionCard} notchPosition="top-left" notch={<NotchTitle id="vision-title">Our vision</NotchTitle>}>
                <NotchAside>What we are building toward, and who it is for.</NotchAside>
                <div data-hscroll-viewport>
                  <ul data-hscroll-track className="grid list-none gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {visionTiles.map((t) => {
                      const Icon = t.icon
                      return (
                        <li key={t.title}>
                          <Card
                            data-tile
                            data-reveal-tile
                            tone="nested"
                            radius="md"
                            notchPosition="top-right"
                            notchTone="surface"
                            notch={<Icon size={26} className="mx-1.5 text-ds-accent-icon" />}
                            className="flex h-full flex-col gap-3 p-6 pt-10 sm:min-h-[16rem] lg:min-h-[20rem]"
                          >
                            <h3 className="ds-display-sm">{t.title}</h3>
                            <p className="ds-title text-ds-accent-text">{t.sub}</p>
                            <p className="ds-body-lg text-ds-muted-on-card">{t.body}</p>
                            <p aria-hidden="true" className="ds-display-xl mt-auto pt-2 text-ds-text-on-card/15">
                              {t.n}
                            </p>
                          </Card>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              </Card>
            </section>
          </div>

          {/* Statement, award and librarian stack over each other (desktop) */}
          <div data-stack className="flex flex-col gap-8 md:gap-14">
            {/* Statement */}
            <div data-stack-panel className="relative">
              <div data-stack-dim aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 bg-ds-page opacity-0" />
              <section aria-label="Our ambition">
                {/* One surface, like the mockup: the text on the left, the calligraphy and rope on the right,
                    the notch bottom-left. The illustration reaches the card's edges, so nothing sits empty. */}
                <Card
                  className="grid overflow-hidden lg:grid-cols-[1.3fr_1fr]"
                  notchPosition="bottom-left"
                  notch={
                    <p className="ds-lead px-5 py-2 italic text-ds-text">
                      <strong>Faith</strong> meets <strong>technology</strong>
                    </p>
                  }
                >
                  {/* The text keeps clear of the rope on its right below lg (the rope hangs at the card's right edge there) */}
                  <p data-words className="ds-lead pb-4 pl-6 pr-14 pt-8 sm:pl-8 sm:pr-16 lg:p-12 lg:pb-28">
                    <span
                      data-word
                      className="font-[family-name:var(--font-display)] text-[1.55em] font-medium leading-none text-ds-accent-text"
                    >
                      Al-Habl
                    </span>{" "}
                    {statement.map((seg, i) =>
                      seg.text.split(" ").map((w, j) => (
                        <span key={`${i}-${j}`}>
                          <span data-word className={cn(seg.bold && "font-bold", seg.italic && "italic")}>
                            {w}
                          </span>{" "}
                        </span>
                      ))
                    )}
                  </p>
                  {/* The rope hangs from the card's top edge (its top end is flush with the image), on desktop in the right column and
                      on a phone at the right edge beside the text, so it is anchored the same way everywhere and never floats. The
                      shaft sits about 28px from the edge; the picture's own empty margin is why the box reaches past the card (the
                      card clips it). */}
                  <Image
                    src={`${ASSETS}/rope 1.png`}
                    alt=""
                    aria-hidden="true"
                    width={190}
                    height={223}
                    className="pointer-events-none absolute -right-2.5 top-0 h-auto w-24 origin-top lg:right-[3%] lg:w-[clamp(96px,10vw,170px)]"
                  />
                  {/* Below lg the calligraphy is an ordinary block under the text, right-aligned under the rope, not a positioned
                      box. The Noto Nastaliq glyphs of this word are about 2.1 times the font size tall and 1.9 times wide, and they
                      overhang a normal line box (by half a font size and more), so the line height is 2.05 (the ink sits inside the
                      block) and the bottom padding is the notch's height plus a little (the ink stays clear of it). On lg it is back
                      in the right column, centred top to bottom with room to spare, so the card's edge never touches it (the ink
                      sits 0.055em above the middle of its line box, hence the small shift) and sized from the column's height
                      (a size container, so 36cqh is 36% of the card's height), not from the screen width: the card gets shorter on
                      a very wide screen, where a width-based size ran into its top and bottom edges. It is faded with opacity on
                      the whole word: a transparent text colour paints the places where letters overlap twice, which showed as
                      lighter dots. */}
                  <div aria-hidden="true" className="relative pb-16 lg:pb-0 lg:[container-type:size]">
                    <p
                      lang="ur"
                      dir="rtl"
                      className={cn(
                        nastaliq,
                        "pointer-events-none select-none pr-4 text-[clamp(4.5rem,21vw,6.5rem)] font-medium leading-[2.05] text-ds-text-on-card opacity-[0.15]",
                        "lg:absolute lg:right-[18%] lg:top-1/2 lg:translate-y-[calc(-50%+0.055em)] lg:p-0 lg:text-[min(9.5rem,36cqh)] lg:leading-[1.25]"
                      )}
                    >
                      {"الحبل"}
                    </p>
                  </div>
                </Card>
              </section>
            </div>

            {/* Award: the page's one gold highlight */}
            <div data-stack-panel className="relative">
              <div data-stack-dim aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 bg-ds-page opacity-0" />
              <section id="award" aria-labelledby="award-title" className="scroll-mt-8">
                <Card className={sectionCard} notchPosition="top-left" notch={<NotchTitle id="award-title">Award-Winning Project</NotchTitle>}>
                  <NotchAside>Recognition for the idea, and the platform it runs on.</NotchAside>
                  <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr] lg:gap-5">
                    <Card
                      tone="gold"
                      radius="md"
                      className="flex flex-col justify-between gap-4 p-6 sm:p-8"
                      notchPosition="top-right"
                      notchTone="surface"
                      notchClassName="max-sm:hidden"
                      notch={<p className="ds-display-sm whitespace-nowrap px-3 text-ds-accent-text">Qur&apos;an Hackathon Winner</p>}
                    >
                      {/* the headline: it takes the room left by the taller card beside this one, so nothing sits empty */}
                      <p className="my-auto font-[family-name:var(--font-display)] text-[clamp(2.75rem,8vw,7.5rem)] font-bold leading-none sm:pt-6">
                        2nd Place
                      </p>
                      <p className="ds-title sm:hidden">Qur&apos;an Hackathon Winner</p>
                      <p className="ds-display-md text-ds-ink">
                        Selected as the <span className="text-ds-white">2nd-place winner</span> among{" "}
                        <span className="text-ds-white">
                          <span data-count="450">450</span>+ submissions
                        </span>{" "}
                        and{" "}
                        <span className="text-ds-white">
                          <span data-count="670">670</span>+ builders
                        </span>{" "}
                        from around the world.
                      </p>
                    </Card>
                    <Card tone="inverse" radius="md" className="flex flex-col justify-between gap-5 p-6 sm:p-8">
                      <h3 className="ds-display-sm">Powered by Quran.Foundation</h3>
                      {/* the three current brand logos, each a link to its own site (they open in a new tab) */}
                      <ul className="flex list-none flex-col gap-3">
                        {partners.map((l) => (
                          <li key={l.href}>
                            <a
                              href={l.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ds-focus flex min-h-16 items-center justify-between gap-4 rounded-ds-inner border border-ds-ink/15 px-5 py-3 text-ds-ink no-underline transition-colors hover:bg-ds-ink/5"
                            >
                              <Image src={`${ASSETS}/${l.logo}`} alt={l.name} width={l.w} height={l.h} className="h-auto w-full max-w-44" />
                              <ExternalLinkIcon size={18} className="shrink-0 text-ds-muted" />
                              <span className="sr-only">(opens in a new tab)</span>
                            </a>
                          </li>
                        ))}
                      </ul>
                      <p className="ds-small">
                        <em>Al-Habl</em> runs on <strong><em>Quran.Foundation&apos;s</em></strong>{" "}open API ecosystem, bringing you
                        authentic Qur&apos;anic text, translations, and tools. Signing in links your account to Quran.com and
                        Quran Reflect, so your reflections and activity stay connected across the ecosystem.
                      </p>
                    </Card>
                  </div>
                </Card>
              </section>
            </div>

            {/* Study Librarian AI */}
            <div data-stack-panel className="relative">
              <section id="librarian" aria-labelledby="librarian-title" className="scroll-mt-8">
                <Card className={sectionCard} notchPosition="top-left" notch={<NotchTitle id="librarian-title">Study Librarian AI</NotchTitle>}>
                  <NotchAside>Help with sources, never a replacement for your reflection.</NotchAside>
                  <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr] lg:gap-5">
                    <Card tone="nested" radius="md" className="flex flex-col gap-5 p-6 sm:p-8">
                      <p className="ds-display-md">
                        <Accent>Ask grounded</Accent> questions without outsourcing your <Accent>reflection</Accent>
                      </p>
                      <p className="ds-body text-ds-muted-on-card">
                        Librarian AI helps you find the right ayah, tafsir, or topic to explore next, built on
                        Quran.Foundation&apos;s Qur&apos;an MCP, so every answer stays rooted in authentic sources, never
                        guesswork.
                      </p>
                      {/* an example question: the one paper tile in this section */}
                      <Card tone="inverse" radius="md" data-librarian-box className="mt-auto flex flex-col gap-2 p-5">
                        <h3 className="ds-eyebrow uppercase text-ds-gold-700">{LENS_LABELS.vocabulary} · example question</h3>
                        <p className="ds-title font-medium">Why is the image of the rope used here, and what do the scholars highlight about it?</p>
                      </Card>
                    </Card>
                    <div className="grid gap-4 lg:grid-rows-3 lg:gap-5">
                      {librarianBoxes.map((b) => (
                        <Card key={b.title} tone="nested" radius="md" data-librarian-box className="flex flex-col justify-center gap-1.5 p-5 sm:p-6">
                          <h3 className="ds-display-sm text-ds-accent-text">{b.title}</h3>
                          <p className="ds-body text-ds-muted-on-card">{b.body}</p>
                        </Card>
                      ))}
                    </div>
                  </div>
                </Card>
              </section>
            </div>
          </div>

          {/* FAQ: neutral rows; the open one is marked by the accent */}
          <section id="faq" aria-labelledby="faq-title" className="scroll-mt-8">
            <Card className={sectionCard} notchPosition="top-left" notch={<NotchTitle id="faq-title">Frequently asked</NotchTitle>}>
              <NotchAside>Short answers to the questions people ask first.</NotchAside>
              <div className="grid gap-3 lg:grid-cols-2 lg:gap-5">
                {[faqLeft, faqRight].map((col, i) => (
                  <div key={i} className="flex flex-col gap-3">
                    {col.map((f) => (
                      <Disclosure key={f.q} size="md" title={<span className="ds-title">{f.q}</span>}>
                        <p className="ds-small text-ds-muted-on-card">{f.a}</p>
                      </Disclosure>
                    ))}
                  </div>
                ))}
              </div>
            </Card>
          </section>

          {/* Closing call to action: the action sits in the notch */}
          <section aria-labelledby="cta-title">
            <Card
              className="flex flex-col gap-6 p-6 sm:p-8 lg:p-10"
              notch={
                <Button href={ENTER} size="lg" icon={<ArrowRightIcon size={24} />}>
                  Start a circle
                </Button>
              }
              notchTight
              notchClassName="max-md:hidden"
            >
              <div className="flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-7">
                  <span className="flex h-[112px] w-[112px] shrink-0 items-center justify-center rounded-full border border-ds-border bg-ds-card-nested">
                    <Logo alwaysWhite width={104} />
                  </span>
                  <div>
                    <h2 id="cta-title" className="ds-display-lg">Ready to Begin?</h2>
                    <p className="ds-body-lg mt-1.5 italic text-ds-muted-on-card">Helping You Hold Firm.</p>
                  </div>
                </div>
                <p lang="ar" dir="rtl" className="ds-arabic text-ds-accent-text">
                  {VERSE}
                </p>
              </div>
              {/* sits beside the notch, so the bottom of the card carries content too */}
              <p className="ds-body-lg flex items-end text-ds-muted-on-card md:min-h-[4.5rem] md:max-w-[34rem]">
                One ayah a day. A small circle that notices you. Five lenses to study it.
              </p>
              <div className="md:hidden">
                <Button href={ENTER} size="lg" icon={<ArrowRightIcon size={24} />}>
                  Start a circle
                </Button>
              </div>
            </Card>
          </section>
        </main>

        {/* Footer (full-bleed) */}
        <SiteFooter columns={footerColumns} />
      </div>
    </LandingMotion>
  )
}
