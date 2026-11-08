import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ReactNode } from "react";
import * as z from "zod";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { database } from "@/lib";
import { lab as labTable } from "@/schema";

import { DeploymentInfo } from "./_components/deployment-info";
import { LabTabMenu } from "./_components/lab-tab-menu";

export default async function LabLayout({
  children,
  params,
}: {
  children: ReactNode;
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
  const records = await database
    .select()
    .from(labTable)
    .where(eq(labTable.id, labId));

  if (records.length === 0) notFound();

  const [lab] = records;

  return (
    <div className="container mx-auto flex-1 p-4 md:p-8 flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{lab.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <DeploymentInfo
            courseId={courseId}
            labId={lab.id}
            lessonId={lessonId}
          />
        </CardContent>
      </Card>
      {/* Main Tabs */}
      <LabTabMenu courseId={courseId} labId={labId} lessonId={lessonId}>
        {children}
      </LabTabMenu>
    </div>
  );
}
