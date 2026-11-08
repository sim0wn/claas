import { and, eq } from "drizzle-orm";
import { Star } from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import * as z from "zod";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Field,
  FieldLabel,
  Textarea,
} from "@/components/ui";
import { auth, database } from "@/lib";
import { labSubmission as labSubmisionTable, lab as labTable } from "@/schema";

export default async function SubmissionPage({
  params,
}: {
  params: Promise<{ labId: string }>;
}) {
  const awaitedParams = await params;
  const headers = await nextHeaders();
  const { labId } = z
    .object({ labId: z.string().transform(Number) })
    .parse(awaitedParams);
  const member = await auth.api.getActiveMember({ headers });
  const labSubmissionRecords = await database
    .select()
    .from(labSubmisionTable)
    .innerJoin(labTable, eq(labTable.id, labSubmisionTable.labId))
    .where(
      and(eq(labTable.id, labId), eq(labSubmisionTable.memberId, member.id)),
    );
  const LabSubmission =
    labSubmissionRecords.length > 0
      ? labSubmissionRecords[0].LabSubmission
      : Object.create(null);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Submeter para avaliação</CardTitle>
        <CardDescription>
          Reflita e comente sobre a atividade prática realizada.
        </CardDescription>
      </CardHeader>
      <form>
        <CardContent className="space-y-4">
          {LabSubmission.feedbackNotes && (
            <Alert className="border-primary/30 bg-primary/5">
              <Star className="size-4 text-primary" />
              <AlertTitle>
                Avaliação do instrutor e <i>feedback</i>
              </AlertTitle>
              <AlertDescription className="text-xs space-y-1">
                <p className="font-bold text-sm">
                  Pontuação: {LabSubmission.score} / 100
                </p>
                <p>{LabSubmission.feedbackNotes}</p>
              </AlertDescription>
            </Alert>
          )}

          <Field>
            <FieldLabel htmlFor="reflection">Reflexões</FieldLabel>
            <Textarea
              id="reflection"
              name="reflectionNotes"
              placeholder="Descreva como você configurou a infraestrutura, os passos de solução de problemas que você tomou e os conceitos-chave aprendidos..."
              required
              rows={5}
            />
          </Field>
        </CardContent>
        <CardFooter className="flex justify-between items-center">
          <Badge className="bg-muted/50 text-muted-foreground">
            {LabSubmission?.status}
          </Badge>
          <Button type="submit">Enviar</Button>
        </CardFooter>
      </form>
    </Card>
  );
}
