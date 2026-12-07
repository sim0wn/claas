"use client";

import { useEffect } from "react";

import { authClient } from "@/lib/auth-client";

/**
 * Mantém `session.activeOrganizationId` igual à organização da URL, de modo que
 * a listagem de instituições destaque a última organização acessada.
 */
export function ActiveOrganizationSync({
  activeOrganizationId,
  organizationId,
}: {
  activeOrganizationId: null | string;
  organizationId: string;
}) {
  useEffect(() => {
    if (activeOrganizationId === organizationId) return;
    void authClient.organization.setActive({ organizationId });
  }, [activeOrganizationId, organizationId]);

  return null;
}
