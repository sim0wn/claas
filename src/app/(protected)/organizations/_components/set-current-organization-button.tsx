"use client";

import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export function SetCurrentOrganizationButton({ id }: { id: string }) {
  const onClick = async () => {
    await authClient.organization.setActive({
      organizationId: id,
    });
  };

  return (
    <Button className={"w-full"} onClick={onClick} variant="outline">
      Acessar <ArrowRight className="size-4" />
    </Button>
  );
}
