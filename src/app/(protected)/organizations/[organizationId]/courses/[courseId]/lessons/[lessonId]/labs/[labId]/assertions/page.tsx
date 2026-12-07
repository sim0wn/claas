import { and, desc, eq } from "drizzle-orm";
import { CheckCircle, XCircle } from "lucide-react";

import { deleteAssertionAction } from "@/actions";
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
import { requireLabRoute } from "@/lib/authorization";
import { database } from "@/lib/database";
import {
  assertion as assertionTable,
  evaluation as evaluationTable,
  labSubmission as labSubmissionTable,
} from "@/schema";

import { AssertionFormDialog } from "../_components/assertion-form-dialog";
import { DeleteLabContentForm } from "../_components/delete-lab-content-form";

export default async function AssertionsPage({
  params,
}: PageProps<"/organizations/[organizationId]/courses/[courseId]/lessons/[lessonId]/labs/[labId]/assertions">) {
  const { courseId, labId, lessonId, organizationId } = await params;
  const {
    isStaff,
    labId: lab,
    member,
  } = await requireLabRoute(organizationId, courseId, lessonId, labId);
  const assertions = await database
    .select()
    .from(assertionTable)
    .leftJoin(
      evaluationTable,
      eq(evaluationTable.assertionId, assertionTable.id),
    )
    .where(eq(assertionTable.labId, lab));
  const [currentSubmission] = member
    ? await database
        .select()
        .from(labSubmissionTable)
        .where(
          and(
            eq(labSubmissionTable.labId, lab),
            eq(labSubmissionTable.memberId, member.id),
          ),
        )
        .orderBy(desc(labSubmissionTable.submittedAt))
        .limit(1)
    : [];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Validações</CardTitle>
        <CardDescription>
          <i>Scripts</i> executados para avaliar o progresso no laboratório.
        </CardDescription>
        {isStaff && <AssertionFormDialog labId={lab} />}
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
                <ItemActions>
                  {isStaff ? (
                    <>
                      <AssertionFormDialog assertion={Assertion} labId={lab} />
                      <DeleteLabContentForm
                        action={deleteAssertionAction}
                        id={Assertion.id}
                        success="Teste excluído."
                      />
                    </>
                  ) : null}
                  {Assertion.points} pontos
                </ItemActions>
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
