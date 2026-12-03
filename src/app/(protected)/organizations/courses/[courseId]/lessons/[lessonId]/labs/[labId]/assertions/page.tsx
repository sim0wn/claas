import { and, desc, eq } from "drizzle-orm";
import { CheckCircle, XCircle } from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import { notFound, unauthorized } from "next/navigation";
import * as z from "zod";

import { deleteAssertionAction } from "@/actions";
import {
  Badge,
  Button,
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
  course as courseTable,
  evaluation as evaluationTable,
  labSubmission as labSubmissionTable,
  lab as labTable,
  lesson as lessonTable,
} from "@/schema";

import { AssertionFormDialog } from "../_components/assertion-form-dialog";

export default async function AssertionsPage({
  params,
}: {
  params: Promise<{ courseId: string; labId: string; lessonId: string }>;
}) {
  const awaitedParams = await params;
  const headers = await nextHeaders();
  const { courseId, labId, lessonId } = z
    .object({
      courseId: z.uuid(),
      labId: z.string().transform(Number),
      lessonId: z.string().transform(Number),
    })
    .parse(awaitedParams);
  const session = await auth.api.getSession({ headers });
  if (!session) unauthorized();
  const organization = await auth.api.getOrganization({ headers });
  if (!organization) notFound();
  const member = await auth.api.getActiveMember({ headers });
  if (!member) unauthorized();
  const isStaff =
    member.role === "owner" ||
    member.role === "admin" ||
    session.user.role === "admin";
  const [lab] = await database
    .select({ id: labTable.id })
    .from(labTable)
    .innerJoin(lessonTable, eq(lessonTable.id, labTable.lessonId))
    .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
    .where(
      and(
        eq(labTable.id, labId),
        eq(lessonTable.id, lessonId),
        eq(courseTable.id, courseId),
        eq(courseTable.organizationId, organization.id),
      ),
    );
  if (!lab) notFound();
  const assertions = await database
    .select()
    .from(assertionTable)
    .leftJoin(
      evaluationTable,
      eq(evaluationTable.assertionId, assertionTable.id),
    )
    .where(eq(assertionTable.labId, lab.id));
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
        {isStaff && (
          <AssertionFormDialog
            courseId={courseId}
            labId={lab.id}
            lessonId={lessonId}
          />
        )}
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
                      <AssertionFormDialog
                        assertion={Assertion}
                        courseId={courseId}
                        labId={lab.id}
                        lessonId={lessonId}
                      />
                      <form action={deleteAssertionAction}>
                        <input name="courseId" type="hidden" value={courseId} />
                        <input name="labId" type="hidden" value={lab.id} />
                        <input name="lessonId" type="hidden" value={lessonId} />
                        <input name="id" type="hidden" value={Assertion.id} />
                        <Button type="submit" variant="destructive">
                          Excluir
                        </Button>
                      </form>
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
