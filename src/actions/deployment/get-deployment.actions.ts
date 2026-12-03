"use server";

import { and, eq } from "drizzle-orm";
import { headers as nextHeaders } from "next/headers";
import { unauthorized } from "next/navigation";
import * as z from "zod";

import { auth, database } from "@/lib";
import {
  deploymentOutput as deploymentOutputTable,
  deployment as deploymentTable,
} from "@/schema";

const getDeploymentValidation = z.object({ labId: z.coerce.number() });

export async function getDeploymentAction(
  _prevState: unknown,
  formData: FormData,
) {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const { labId } = getDeploymentValidation.parse({
    labId: formData.get("labId"),
  });

  const member = await auth.api.getActiveMember({ headers });
  const organization = await auth.api.getOrganization({ headers });
  if (!member || !organization) {
    return { error: "Nenhuma organização ativa.", success: false };
  }

  const deploymentRecords = await database
    .select()
    .from(deploymentTable)
    .where(
      and(
        eq(deploymentTable.labId, labId),
        eq(deploymentTable.organizationId, organization.id),
      ),
    );

  const visibleRecords = deploymentRecords.filter(
    (record) => record.memberId === null || record.memberId === member.id,
  );
  if (visibleRecords.length === 0) {
    return { error: "Deployment não encontrado.", success: false };
  }

  return {
    data: await Promise.all(
      visibleRecords.map(async (record) => ({
        ...record,
        outputs: await database
          .select()
          .from(deploymentOutputTable)
          .where(eq(deploymentOutputTable.deploymentId, record.id))
          .then((outputs) => outputs.filter((output) => !output.sensitive)),
      })),
    ),
    success: true,
  };
}
