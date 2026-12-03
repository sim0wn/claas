"use client";

import { SchoolIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { DropdownMenuItem } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export function UnsetOrganizationButton() {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const unsetOrganizationAction = () => {
    startTransition(() => {
      authClient.organization.setActive({ organizationId: null });
      router.replace("/organizations");
    });
  };
  return (
    <DropdownMenuItem disabled={isPending} onClick={unsetOrganizationAction}>
      <SchoolIcon /> Alternar instituição
    </DropdownMenuItem>
  );
}
