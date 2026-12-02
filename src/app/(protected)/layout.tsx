import { cn } from "cn";
import { SchoolIcon, Settings2Icon } from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import Link from "next/link";
import { unauthorized } from "next/navigation";
import { ReactNode } from "react";

import {
  Avatar,
  AvatarFallback,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui";
import { auth } from "@/lib";

import { SignOutButton } from "./organizations/_components/sign-out-button";
import { UnsetOrganizationButton } from "./organizations/_components/unset-organization-button";

export default async function OrganizationsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const headers = await nextHeaders();

  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const activeOrganization = await auth.api.getOrganization({ headers });
  const role = await getOrganizationRole(headers);

  return (
    <div className="flex min-h-screen flex-col bg-muted/20">
      <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b bg-background/95 px-4 backdrop-blur supports-backdrop-filter:bg-background/60">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink
                className="flex items-center gap-2 font-semibold text-foreground tracking-tight hover:opacity-90"
                href="/"
              >
                <div className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <SchoolIcon className="size-4" />
                </div>
                <span className="font-bold">CLaaS</span>
              </BreadcrumbLink>
            </BreadcrumbItem>
            {activeOrganization && (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbLink
                    className="font-medium text-foreground hover:underline"
                    href={"/organizations/"}
                  >
                    {activeOrganization.name}
                  </BreadcrumbLink>
                </BreadcrumbItem>
              </>
            )}
          </BreadcrumbList>
        </Breadcrumb>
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
                {activeOrganization && (
                  <p>
                    {role === "owner"
                      ? "Proprietário"
                      : role === "admin"
                        ? "Administrador"
                        : "Membro"}
                  </p>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <UnsetOrganizationButton />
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

async function getOrganizationRole(headers: Headers) {
  try {
    const { role } = await auth.api.getActiveMemberRole({ headers });
    return role;
  } catch {
    return null;
  }
}
