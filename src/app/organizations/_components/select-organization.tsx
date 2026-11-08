"use client";

import { ArrowRightIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { Button } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export function SelectOrganization({
  organizationId,
}: {
  organizationId: string;
}) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const onClick = () => {
    startTransition(async () => {
      await authClient.organization.setActive({ organizationId });
      router.refresh();
    });
  };

  return (
    <Button
      className={"w-full"}
      disabled={isPending}
      onClick={onClick}
      variant="outline"
    >
      Acessar <ArrowRightIcon className="size-4" />
    </Button>
  );
}
