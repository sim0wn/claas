import { cn } from "cn";
import { ChevronRight, School, Settings2 } from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import Link from "next/link";
import { unauthorized } from "next/navigation";
import { ReactNode } from "react";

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
import { auth } from "@/lib";

import { SignOutButton } from "./_components/sign-out-button";
import { UnsetOrganizationButton } from "./_components/unset-organization-button";

export default async function OrganizationsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const headers = await nextHeaders();

  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const currentOrganization = await auth.api.getOrganization({ headers });
  if (!currentOrganization) return children;

  const { role } = await auth.api.getActiveMemberRole({ headers });

  return (
    <div className="flex min-h-screen flex-col bg-muted/20">
      <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b bg-background/95 px-4 backdrop-blur supports-backdrop-filter:bg-background/60">
        <div className="flex items-center gap-2">
          <Link
            className="flex items-center gap-2 font-semibold text-foreground tracking-tight hover:opacity-90"
            href="/"
          >
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <School className="size-4" />
            </div>
            <span className="font-bold">CLaaS</span>
          </Link>

          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ChevronRight className="size-3.5 text-muted-foreground/60" />
            <Link
              className="font-medium text-foreground hover:underline"
              href={"/organizations/"}
            >
              {currentOrganization.name}
            </Link>
          </div>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger className="flex size-8 cursor-pointer items-center justify-center rounded-full outline-none hover:opacity-80">
            <Avatar className="size-8">
              <AvatarFallback
                className={cn(
                  "bg-primary/10 text-xs font-semibold uppercase text-primary",
                  {
                    "border-2 border-destructive":
                      role === "owner" || role === "admin",
                    "border-2 border-purple-600": session.user.role === "admin",
                  },
                )}
              >
                {session?.user.name.substring(0, 2)}
              </AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel>
                <p>
                  {session?.user.name} ({session?.user.email})
                </p>
                <p>
                  {role === "owner"
                    ? "Proprietário"
                    : role === "admin"
                      ? "Administrador"
                      : "Membro"}
                </p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <UnsetOrganizationButton />
              <Link
                className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-muted"
                href="/settings"
              >
                <Settings2 className="size-4" /> Configurações pessoais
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
