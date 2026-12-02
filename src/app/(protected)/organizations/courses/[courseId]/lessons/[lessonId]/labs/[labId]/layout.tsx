import { and, eq } from "drizzle-orm";
import { headers as nextHeaders } from "next/headers";
import { notFound } from "next/navigation";
import { ReactNode } from "react";
import * as z from "zod";

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { auth, database } from "@/lib";
import {
  cloudCredential as cloudCredentialTable,
  course as courseTable,
  lab as labTable,
  lesson as lessonTable,
} from "@/schema";

import { EditLabDialog } from "../../_components/edit-lab-dialog";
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
  const headers = await nextHeaders();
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
    .innerJoin(lessonTable, eq(lessonTable.id, labTable.lessonId))
    .innerJoin(courseTable, eq(courseTable.id, lessonTable.courseId))
    .where(
      and(
        eq(labTable.id, labId),
        eq(lessonTable.id, lessonId),
        eq(courseTable.id, courseId),
      ),
    );

  if (records.length === 0) notFound();

  const [{ Course, Lab, Lesson }] = records;

  const activeOrganization = await auth.api.getOrganization({ headers });
  const member = await auth.api.getActiveMember({ headers });

  if (!activeOrganization || !member) notFound();

  const isStaff = member.role === "owner" || member.role === "admin";

  const cloudCredentials = isStaff
    ? await database
        .select({
          id: cloudCredentialTable.id,
          isActive: cloudCredentialTable.isActive,
          name: cloudCredentialTable.name,
          provider: cloudCredentialTable.provider,
          region: cloudCredentialTable.region,
        })
        .from(cloudCredentialTable)
        .where(
          and(
            eq(cloudCredentialTable.organizationId, activeOrganization.id),
            eq(cloudCredentialTable.isActive, true),
          ),
        )
    : [];

  return (
    <div className="container mx-auto flex-1 p-4 md:p-8 flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{Lab.title}</CardTitle>
          <CardDescription>{Lab.description}</CardDescription>
          {isStaff && (
            <CardAction>
              <EditLabDialog
                cloudCredentials={cloudCredentials}
                courseId={Course.id}
                lab={Lab}
                labId={Lab.id}
                lessonId={Lesson.id}
              />
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          <DeploymentInfo
            courseId={Course.id}
            labId={Lab.id}
            lessonId={Lesson.id}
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
