"use client"

import { LogInIcon, LogOutIcon } from "lucide-react"

import type { Account } from "@/lib/leaderboard"
import { Button, buttonVariants } from "@/components/ui/button"
import { signOut } from "@/components/game/use-account"

export function AccountButton({
  account,
  from = "/",
}: {
  account: Account | null
  from?: string
}) {
  if (!account) return null
  if (!account.user)
    return (
      // A plain link: this redirects to Trackmania, so it must not be prefetched
      <a
        href={`/api/auth/login?from=${from}`}
        aria-label="Sign in with Trackmania"
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        <LogInIcon aria-hidden="true" />
        <span className="hidden sm:inline">Sign in</span>
      </a>
    )
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label={`Sign out ${account.user.name}`}
      title={`Sign out ${account.user.name}`}
      onClick={signOut}
    >
      <span className="hidden max-w-28 truncate sm:inline">
        {account.user.name}
      </span>
      <LogOutIcon aria-hidden="true" />
    </Button>
  )
}
