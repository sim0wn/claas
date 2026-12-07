import { LayoutGridIcon, Settings2Icon } from "lucide-react";
import Link from "next/link";

import {
  Avatar,
  AvatarFallback,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui";
import { requireSession } from "@/lib/authorization";

import { SignOutButton } from "./organizations/_components/sign-out-button";

export default async function ProtectedLayout({
  breadcrumbs,
  children,
}: LayoutProps<"/">) {
  const { isGlobalAdmin, user } = await requireSession();

  return (
    <div className="flex min-h-screen flex-col bg-muted/20">
      <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b bg-background/95 px-4 backdrop-blur supports-backdrop-filter:bg-background/60">
        {breadcrumbs}
        <DropdownMenu>
          <DropdownMenuTrigger className="flex size-8 cursor-pointer items-center justify-center rounded-full outline-none hover:opacity-80">
            <Avatar className="size-8">
              <AvatarFallback
                className={
                  isGlobalAdmin
                    ? "border-2 border-purple-600 bg-primary/10 text-xs font-semibold uppercase text-primary"
                    : "bg-primary/10 text-xs font-semibold uppercase text-primary"
                }
              >
                {user.name.substring(0, 2)}
              </AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel>
                <p>
                  {user.name} ({user.email})
                </p>
                {isGlobalAdmin && <p>Administrador global</p>}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <Link
                className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-muted"
                href="/organizations"
              >
                <LayoutGridIcon className="size-4" /> Alternar instituição
              </Link>
              <Link
                className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-muted"
                href="/profile"
              >
                <Settings2Icon className="size-4" /> Configurações pessoais
              </Link>
              <DropdownMenuSeparator />
              <SignOutButton />
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      {children}
    </div>
  );
}
