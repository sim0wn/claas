import { NextResponse } from "next/server";

import { requireLabAccess } from "@/lib/authorization";
import { loadLabFiles } from "@/lib/lab/sync-files";
import { createLogger } from "@/lib/logger";

const log = createLogger("lab-files-route");

/** Arquivos de inicialização de um laboratório. Somente professores (staff). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ labId: string }> },
) {
  const labId = Number((await params).labId);
  if (!Number.isInteger(labId) || labId <= 0) {
    return NextResponse.json(
      { error: "Requisição inválida." },
      { status: 400 },
    );
  }

  await requireLabAccess(labId, { staff: true });

  try {
    return NextResponse.json({ files: await loadLabFiles(labId) });
  } catch (error) {
    log.error({ err: error, labId }, "failed to load lab files");
    return NextResponse.json(
      { error: "Não foi possível carregar os arquivos." },
      { status: 500 },
    );
  }
}
