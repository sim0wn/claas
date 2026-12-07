import { NextResponse } from "next/server";
import * as z from "zod";

import { requireMembership } from "@/lib/authorization";
import {
  formatTerraformBlueprint,
  validateTerraformBlueprint,
} from "@/lib/terraform/diagnostics";

const requestSchema = z.object({
  mode: z.enum(["format", "validate"]).default("validate"),
  organizationId: z.uuid(),
  source: z.string(),
});

/** Formata/valida um blueprint Terraform. Leitura pura: sem efeitos colaterais. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Requisição inválida.", success: false },
      { status: 400 },
    );
  }

  const { mode, organizationId, source } = parsed.data;
  await requireMembership(organizationId, true);

  const formatted =
    mode === "format" ? formatTerraformBlueprint(source) : undefined;
  const diagnostics = validateTerraformBlueprint(formatted ?? source);
  return NextResponse.json({
    diagnostics,
    formatted,
    success: !diagnostics.some((item) => item.severity === "error"),
  });
}
