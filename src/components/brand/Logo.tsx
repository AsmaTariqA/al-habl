import Image from "next/image"

const ASSETS = "/assests/landing_page_assests"

/** Wordmark: dark on a light page, white on a dark page (or always white on an ink card). */
export function Logo({
  alwaysWhite = false,
  width = 122,
  priority = false,
  fluid = false,
}: {
  alwaysWhite?: boolean
  width?: number
  priority?: boolean
  /** fill the parent's width (the parent sets the size per breakpoint) */
  fluid?: boolean
}) {
  const height = Math.round((width * 170) / 244)
  const sizeStyle = fluid ? { width: "100%", height: "auto" } : { width, height }
  return (
    <>
      {!alwaysWhite && (
        <Image
          src={`${ASSETS}/logo 1.png`}
          alt="Al Habl"
          width={width}
          height={height}
          priority={priority}
          style={sizeStyle}
          className="[.theme-dark_&]:hidden"
        />
      )}
      <Image
        src={`${ASSETS}/logowhite.png`}
        alt={alwaysWhite ? "Al Habl" : ""}
        aria-hidden={alwaysWhite ? undefined : true}
        width={width}
        height={height}
        priority={priority}
        style={sizeStyle}
        className={alwaysWhite ? "" : "hidden [.theme-dark_&]:block"}
      />
    </>
  )
}
