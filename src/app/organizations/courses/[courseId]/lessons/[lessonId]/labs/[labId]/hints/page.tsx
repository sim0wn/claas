import { and, asc, eq, isNull, or } from "drizzle-orm";
import { EyeIcon, Lightbulb } from "lucide-react";
import { headers as nextHeaders } from "next/headers";
import { unauthorized } from "next/navigation";
import * as z from "zod";

import { hintViewAction } from "@/actions";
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

  const member = await auth.api.getActiveMember({ headers });

  const hints = await database
    .select()
    .from(hintTable)
    .innerJoin(labTable, eq(labTable.id, hintTable.labId))
    .innerJoin(lessonTable, eq(lessonTable.id, labTable.lessonId))
    .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
    .leftJoin(hintViewTable, eq(hintViewTable.hintId, hintTable.id))
    .leftJoin(
      enrollmentTable,
      eq(enrollmentTable.id, hintViewTable.enrollmentId),
    )
    .leftJoin(memberTable, eq(memberTable.id, enrollmentTable.memberId))
    .where(
      and(
        eq(labTable.id, labId),
        eq(courseTable.id, courseId),
        eq(lessonTable.id, lessonId),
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
      </CardHeader>
      <CardContent>
        <ItemGroup>
          {hints.map(({ Course, Hint, HintView }) => {
            const isUnlocked = HintView?.id === null;

            return (
              <Item
                className="rounded-lg border bg-card p-4 space-y-2 transition-all"
                key={Hint.tier}
              >
                <ItemMedia variant="icon">
                  <Lightbulb
                    className={`size-4 ${
                      isUnlocked ? "text-amber-500" : "text-muted-foreground"
                    }`}
                  />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{Hint.title}</ItemTitle>
                  <ItemDescription>
                    {isUnlocked ? (
                      Hint.content
                    ) : (
                      <>
                        Clique em &quot;Revelar&quot; para desbloquear esta
                        dica.
                      </>
                    )}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  {isUnlocked ? (
                    <Badge
                      className="text-emerald-600 border-emerald-500/30"
                      variant="outline"
                    >
                      Desbloqueada
                    </Badge>
                  ) : (
                    <form action={hintViewAction}>
                      <Input
                        name="enrollmentId"
                        type="hidden"
                        value={Course.id}
                      />
                      <Input name="hintId" type="hidden" value={Hint.id} />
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
