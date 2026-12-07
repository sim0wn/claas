import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";

import { database } from "@/lib/database";
import { organizationPath } from "@/lib/paths";
import { invitation, member } from "@/schema";

export const membersPath = (organizationId: string) =>
  `${organizationPath(organizationId)}/members`;

export async function getInvitationOrganizationId(invitationId: string) {
  const [row] = await database
    .select({ organizationId: invitation.organizationId })
    .from(invitation)
    .where(eq(invitation.id, invitationId));
  if (!row) notFound();
  return row.organizationId;
}

export async function getMemberOrganizationId(memberId: string) {
  const [row] = await database
    .select({ organizationId: member.organizationId })
    .from(member)
    .where(eq(member.id, memberId));
  if (!row) notFound();
  return row.organizationId;
}
