import { ChevronRight, School } from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import Link from "next/link";
import { unauthorized } from "next/navigation";
import { ReactNode } from "react";

import {
  Avatar,
  AvatarFallback,
  Badge,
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

const RoleBadge = ({ role }: { role?: null | string }) => {
  if (!role) return null;
  switch (role) {
    case "admin":
      return <Badge variant={"destructive"}>Administrador</Badge>;
    default:
      return <Badge variant={"default"}>Membro</Badge>;
  }
};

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

        <div className="flex items-center gap-3">
          <RoleBadge role={session.user.role} />

          <DropdownMenu>
            <DropdownMenuTrigger className="flex size-8 cursor-pointer items-center justify-center rounded-full outline-none hover:opacity-80">
              <Avatar className="size-8">
                <AvatarFallback className="bg-primary/10 text-xs font-semibold uppercase text-primary">
                  {session?.user.name.substring(0, 2)}
                </AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuGroup>
                <DropdownMenuLabel>
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">
                      {session?.user.name}
                    </p>
                    <p className="text-xs leading-none text-muted-foreground">
                      {session?.user.email}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <UnsetOrganizationButton />
                <DropdownMenuSeparator />
                <SignOutButton />
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      {children}
    </div>
  );
}
