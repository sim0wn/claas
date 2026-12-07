import { and, asc, eq, inArray } from "drizzle-orm";
import { Lightbulb } from "lucide-react";

import { deleteHintAction } from "@/actions";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui";
import { requireLabRoute } from "@/lib/authorization";
import { database } from "@/lib/database";
import {
  enrollment as enrollmentTable,
  hint as hintTable,
  hintView as hintViewTable,
} from "@/schema";

import { DeleteLabContentForm } from "../_components/delete-lab-content-form";
import { HintFormDialog } from "../_components/hint-form-dialog";
import { ViewHintForm } from "../_components/view-hint-form";

export default async function HintsPage({
  params,
}: PageProps<"/organizations/[organizationId]/courses/[courseId]/lessons/[lessonId]/labs/[labId]/hints">) {
  const { courseId, labId, lessonId, organizationId } = await params;
  const {
    isStaff,
    labId: lab,
    member,
  } = await requireLabRoute(organizationId, courseId, lessonId, labId);

  const hints = await database
    .select()
    .from(hintTable)
    .where(eq(hintTable.labId, lab))
    .orderBy(asc(hintTable.tier));

  const unlocked = new Set<number>();
  if (member && hints.length > 0) {
    const views = await database
      .select({ hintId: hintViewTable.hintId })
      .from(hintViewTable)
      .innerJoin(
        enrollmentTable,
        eq(enrollmentTable.id, hintViewTable.enrollmentId),
      )
      .where(
        and(
          eq(enrollmentTable.memberId, member.id),
          inArray(
            hintViewTable.hintId,
            hints.map((hint) => hint.id),
          ),
        ),
      );
    for (const { hintId } of views) unlocked.add(hintId);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dicas progressivas</CardTitle>
        <CardDescription>
          Se precisar de ajuda, pode desbloquear dicas progressivamente. As
          dicas são documentadas para auxiliar os instrutores a fornecerem
          orientações direcionadas.
        </CardDescription>
        {isStaff && <HintFormDialog labId={lab} />}
      </CardHeader>
      <CardContent>
        <ItemGroup>
          {hints.map((hint) => {
            const isUnlocked = unlocked.has(hint.id);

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
                      <HintFormDialog hint={hint} labId={lab} />
                      <DeleteLabContentForm
                        action={deleteHintAction}
                        id={hint.id}
                        success="Dica excluída."
                      />
                    </>
                  ) : isUnlocked ? (
                    <Badge
                      className="text-emerald-600 border-emerald-500/30"
                      variant="outline"
                    >
                      Desbloqueada
                    </Badge>
                  ) : (
                    <ViewHintForm hintId={hint.id} />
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
