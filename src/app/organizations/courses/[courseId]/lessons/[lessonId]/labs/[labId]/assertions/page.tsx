import { and, desc, eq } from "drizzle-orm";
import { CheckCircle, XCircle } from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import * as z from "zod";

import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
  Trace,
  TraceDescription,
  TraceLine,
  TraceTitle,
} from "@/components/ui";
import { auth, database } from "@/lib";
import {
  assertion as assertionTable,
  evaluation as evaluationTable,
  labSubmission as labSubmissionTable,
} from "@/schema";

export default async function AssertionsPage({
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
  const assertions = await database
    .select()
    .from(assertionTable)
    .leftJoin(
      evaluationTable,
      eq(evaluationTable.assertionId, assertionTable.id),
    )
    .where(eq(assertionTable.labId, labId));
  const [currentSubmission] = await database
    .select()
    .from(labSubmissionTable)
    .where(
      and(
        eq(labSubmissionTable.labId, labId),
        eq(labSubmissionTable.memberId, member.id),
      ),
    )
    .orderBy(desc(labSubmissionTable.submittedAt))
    .limit(1);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Validações</CardTitle>
        <CardDescription>
          <i>Scripts</i> executados para avaliar o progresso no laboratório.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {currentSubmission?.score !== undefined && (
          <div className="rounded-lg border bg-muted/40 p-4 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-muted-foreground uppercase">
                Última pontuação
              </span>
              <p className="text-3xl font-extrabold text-foreground mt-0.5">
                {currentSubmission.score} / 100
              </p>
            </div>
            <Badge
              variant={currentSubmission.score >= 70 ? "default" : "secondary"}
            >
              {currentSubmission.score >= 70 ? "Aprovado" : "Em progresso"}
            </Badge>
          </div>
        )}

        <ItemGroup>
          {assertions.map(({ Assertion, Evaluation }) => {
            return (
              <Item key={Assertion.id}>
                <ItemMedia variant={"icon"}>
                  {Evaluation?.passed ? (
                    <CheckCircle className="size-4 text-emerald-600" />
                  ) : (
                    <XCircle className="size-4 text-red-500" />
                  )}
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{Assertion.name}</ItemTitle>
                  <ItemDescription>
                    <Trace>
                      <TraceLine>
                        <TraceTitle>{Assertion.command}</TraceTitle>
                        <TraceDescription>
                          {Evaluation && Evaluation?.output}
                        </TraceDescription>
                      </TraceLine>
                    </Trace>
                  </ItemDescription>
                </ItemContent>
                <ItemActions>{Assertion.points} pontos</ItemActions>
              </Item>
            );
          })}
        </ItemGroup>
      </CardContent>
      <CardFooter>
        {/* <Button disabled={testing || !isRunning} onClick={handleRunTests}> */}
        {/*   {testing ? ( */}
        {/*     <> */}
        {/*       <Loader2 className="mr-1.5 size-4 animate-spin" /> Executing */}
        {/*       Tests... */}
        {/*     </> */}
        {/*   ) : ( */}
        {/*     <> */}
        {/*       <Sparkles className="mr-1.5 size-4" /> Run Automated Tests */}
        {/*     </> */}
        {/*   )} */}
        {/* </Button> */}
      </CardFooter>
    </Card>
  );
}
