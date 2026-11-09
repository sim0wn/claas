import { headers } from "next/headers";
import { forbidden, unauthorized } from "next/navigation";
import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib";
import {
  formatTerraformBlueprint,
  validateTerraformBlueprint,
} from "@/lib/terraform/diagnostics";

const requestSchema = z.object({
  mode: z.enum(["format", "validate"]).default("validate"),
  source: z.string(),
});

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) unauthorized();
  const organization = await auth.api.getOrganization({ headers: await headers() });
  if (!organization) unauthorized();
  const { role } = await auth.api.getActiveMemberRole({ headers: await headers() });
  if (role !== "owner" && role !== "admin" && session.user.role !== "admin") {
    forbidden();
  }

  const parsed = requestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { diagnostics: [], error: "source deve ser uma string Terraform válida.", success: false },
      { status: 400 },
    );
  }

  const formatted =
    parsed.data.mode === "format"
      ? formatTerraformBlueprint(parsed.data.source)
      : undefined;
  const diagnostics = validateTerraformBlueprint(formatted ?? parsed.data.source);
  return NextResponse.json({
    diagnostics,
    formatted,
    organizationId: organization.id,
    success: !diagnostics.some((item) => item.severity === "error"),
  });
}
