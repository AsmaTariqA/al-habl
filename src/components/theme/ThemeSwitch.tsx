"use client"

import { IconButton, MoonIcon, SunIcon } from "@/components/ui"
import type { IconButtonProps } from "@/components/ui/IconButton"
import { useTheme } from "./ThemeProvider"

/**
 * Design-system theme toggle: a round IconButton showing the current theme's icon.
 * The icon is switched by CSS (the `.theme-dark` class on <html>), not by React state,
 * because the server cannot know the stored theme and a state-driven icon would
 * cause a hydration mismatch.
 */
export function ThemeSwitch({
  variant = "paper",
  size = "lg",
  className,
}: Pick<IconButtonProps, "variant" | "size" | "className">) {
  const { toggleTheme } = useTheme()

  return (
    <IconButton label="Switch theme" variant={variant} size={size} className={className} onClick={toggleTheme}>
      <SunIcon size={28} className="[.theme-dark_&]:hidden" />
      <MoonIcon size={28} className="hidden [.theme-dark_&]:block" />
    </IconButton>
  )
}
