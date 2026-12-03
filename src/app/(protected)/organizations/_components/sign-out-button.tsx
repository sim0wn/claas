"use client";

import { LogOutIcon } from "lucide-react";

import { DropdownMenuItem } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const signOutAction = async () => {
    await authClient.signOut({ callbackURL: "/" });
  };
  return (
    <DropdownMenuItem
      className="text-destructive focus:bg-destructive/10 focus:text-destructive"
      onClick={signOutAction}
    >
      <LogOutIcon className="mr-2 size-4" /> Encerrar sessão
    </DropdownMenuItem>
  );
}
