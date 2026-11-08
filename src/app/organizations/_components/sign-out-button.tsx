"use client";

import { LogOutIcon } from "lucide-react";

import { signOutAction } from "@/actions";
import { DropdownMenuItem } from "@/components/ui";

export function SignOutButton() {
  return (
    <DropdownMenuItem
      className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive"
      onSelect={signOutAction}
    >
      <LogOutIcon className="mr-2 size-4" />
      <span>Sign Out</span>
    </DropdownMenuItem>
  );
}
