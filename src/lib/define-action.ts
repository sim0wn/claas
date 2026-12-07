import "server-only";
import { unstable_rethrow } from "next/navigation";
import * as z from "zod";

import { type ActionResult, fail } from "./action-result";
import { requireSession, type SessionContext } from "./authorization";
import { createLogger } from "./logger";

const log = createLogger("action");

export const GENERIC_ERROR = "Não foi possível concluir a operação.";

type Handler<S extends z.ZodType, R extends ActionResult<unknown>> = (
  input: z.output<S>,
  context: SessionContext,
) => Promise<R>;

type Outcome<R> = R | ReturnType<typeof fail>;

type PublicHandler<S extends z.ZodType, R extends ActionResult<unknown>> = (
  input: z.output<S>,
) => Promise<R>;

/**
 * Cria uma Server Action compatível com `useActionState`:
 * `(estadoAnterior, formData) => Promise<ActionResult>`.
 *
 * - valida o FormData com Zod (mensagens de validação são devolvidas ao cliente);
 * - garante a sessão no servidor (nenhum dado de sessão vem do formulário);
 * - qualquer outro erro é registrado no servidor e devolvido de forma genérica.
 */
export function defineAction<
  S extends z.ZodType,
  R extends ActionResult<unknown>,
>(name: string, schema: S, handler: Handler<S, R>) {
  return buildAction(name, schema, async (input) =>
    handler(input, await requireSession()),
  );
}

/** Igual a `defineAction`, para ações que não exigem sessão (ex.: login). */
export function definePublicAction<
  S extends z.ZodType,
  R extends ActionResult<unknown>,
>(name: string, schema: S, handler: PublicHandler<S, R>) {
  return buildAction(name, schema, handler);
}

function buildAction<S extends z.ZodType, R extends ActionResult<unknown>>(
  name: string,
  schema: S,
  run: PublicHandler<S, R>,
) {
  return async function action(
    _previousState: null | Outcome<R>,
    formData: FormData,
  ): Promise<Outcome<R>> {
    try {
      const parsed = schema.safeParse(formDataToObject(formData));
      if (!parsed.success) {
        return fail(
          "Verifique os campos informados.",
          z.flattenError(parsed.error as z.ZodError).fieldErrors as Record<
            string,
            string[]
          >,
        );
      }
      return await run(parsed.data);
    } catch (error) {
      unstable_rethrow(error);
      log.error({ action: name, err: error }, "server action failed");
      return fail(GENERIC_ERROR);
    }
  };
}

function formDataToObject(formData: FormData): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const key of new Set(formData.keys())) {
    const values = formData.getAll(key);
    result[key] = values.length > 1 ? values : values[0];
  }
  return result;
}
