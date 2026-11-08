"use server";

import { headers as nextHeaders } from "next/headers";
import { forbidden, unauthorized } from "next/navigation";

import { auth } from "@/lib";
import {
  formatTerraformBlueprint,
  type TerraformDiagnostic,
  validateTerraformBlueprint,
} from "@/lib/terraform/diagnostics";

export type TerraformEditorResult = {
  diagnostics: TerraformDiagnostic[];
  formatted?: string;
  success: boolean;
};

export async function formatTerraformBlueprintAction(
  source: string,
): Promise<TerraformEditorResult> {
  await authorizeTerraformEditor();
  const formatted = formatTerraformBlueprint(source);
  const diagnostics = validateTerraformBlueprint(formatted);
  return {
    diagnostics,
    formatted,
    success: !diagnostics.some((item) => item.severity === "error"),
  };
}

export async function validateTerraformBlueprintAction(
  source: string,
): Promise<TerraformEditorResult> {
  await authorizeTerraformEditor();
  const diagnostics = validateTerraformBlueprint(source);
  return { diagnostics, success: !diagnostics.some((item) => item.severity === "error") };
}

async function authorizeTerraformEditor() {
  const headers = await nextHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();

  const organization = await auth.api.getOrganization({ headers });
  if (!organization) unauthorized();

  const { role } = await auth.api.getActiveMemberRole({ headers });
  if (role !== "owner" && role !== "admin" && session.user.role !== "admin") {
    forbidden();
  }

  return organization.id;
}
