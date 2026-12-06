"use client"

import { useState } from "react"

/**
 * The picture inside an Avatar. Client-only so it can notice a failed load; the Avatar itself stays a plain server-safe
 * component. When the image can't be loaded (expired link, blocked host) the first-letter fallback shows instead.
 */
export function AvatarImage({ src, name, fallback }: { src: string; name: string; fallback: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <span aria-hidden={name ? undefined : true}>{fallback}</span>
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name} className="h-full w-full object-cover" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
  )
}
