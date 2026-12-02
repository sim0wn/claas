import { and, asc, eq, isNull, or } from "drizzle-orm";
import { EyeIcon, Lightbulb } from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import { notFound, unauthorized } from "next/navigation";
import * as z from "zod";

import { deleteHintAction, hintViewAction } from "@/actions";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui";
import { auth, database } from "@/lib";
import {
  course as courseTable,
  enrollment as enrollmentTable,
  hint as hintTable,
  hintView as hintViewTable,
  lab as labTable,
  lesson as lessonTable,
  member as memberTable,
} from "@/schema";

import { HintFormDialog } from "../_components/hint-form-dialog";

export default async function HintsPage({
  params,
}: {
  params: Promise<{ courseId: string; labId: string; lessonId: string }>;
}) {
  const awaitedParams = await params;
  const { courseId, labId, lessonId } = z
    .object({
      courseId: z.uuid(),
      labId: z.string().transform(Number),
      lessonId: z.string().transform(Number),
    })
    .parse(awaitedParams);

  const headers = await nextHeaders();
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

  const hints = isStaff
    ? await database
        .select({ Hint: hintTable })
        .from(hintTable)
        .where(eq(hintTable.labId, lab.id))
        .orderBy(asc(hintTable.tier))
    : await database
        .select()
        .from(hintTable)
        .leftJoin(hintViewTable, eq(hintViewTable.hintId, hintTable.id))
        .leftJoin(
          enrollmentTable,
          eq(enrollmentTable.id, hintViewTable.enrollmentId),
        )
        .leftJoin(memberTable, eq(memberTable.id, enrollmentTable.memberId))
        .where(
          and(
            eq(hintTable.labId, lab.id),
            or(eq(memberTable.id, member.id), isNull(hintViewTable.id)),
          ),
        )
        .orderBy(asc(hintTable.tier));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dicas progressivas</CardTitle>
        <CardDescription>
          Se precisar de ajuda, pode desbloquear dicas progressivamente. As
          dicas são documentadas para auxiliar os instrutores a fornecerem
          orientações direcionadas.
        </CardDescription>
        {isStaff && (
        <HintFormDialog
          courseId={courseId}
          labId={lab.id}
          lessonId={lessonId}
        />
        )}
      </CardHeader>
      <CardContent>
        <ItemGroup>
        {hints.map((item) => {
          const hint = item.Hint;
          const hintView = (
            item as { HintView?: null | { id: null | number } }
          ).HintView;
          const isUnlocked = hintView?.id === null;

          return (
              <Item
                className="rounded-lg border bg-card p-4 space-y-2 transition-all"
                key={hint.id}
              >
                <ItemMedia variant="icon">
                  <Lightbulb
                    className={`size-4 ${
                      isUnlocked ? "text-amber-500" : "text-muted-foreground"
                    }`}
                  />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{hint.title}</ItemTitle>
                  <ItemDescription>
                    {isStaff || isUnlocked ? (
                      hint.content
                    ) : (
                      <>
                        Clique em &quot;Revelar&quot; para desbloquear esta
                        dica.
                      </>
                    )}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  {isStaff ? (
                    <>
                      <HintFormDialog
                        courseId={courseId}
                        hint={hint}
                        labId={lab.id}
                        lessonId={lessonId}
                      />
                      <form action={deleteHintAction}>
                        <input name="courseId" type="hidden" value={courseId} />
                        <input name="labId" type="hidden" value={lab.id} />
                        <input name="lessonId" type="hidden" value={lessonId} />
                        <input name="id" type="hidden" value={hint.id} />
                        <Button type="submit" variant="destructive">
                          Excluir
                        </Button>
                      </form>
                    </>
                  ) : isUnlocked ? (
                    <Badge
                      className="text-emerald-600 border-emerald-500/30"
                      variant="outline"
                    >
                      Desbloqueada
                    </Badge>
                  ) : (
                    <form action={hintViewAction}>
                      <Input name="courseId" type="hidden" value={courseId} />
                      <Input name="hintId" type="hidden" value={hint.id} />
                      <Button type="submit" variant="outline">
                        <EyeIcon /> Revelar
                      </Button>
                    </form>
                  )}
                </ItemActions>
              </Item>
            );
          })}
        </ItemGroup>
      </CardContent>
    </Card>
  );
}
