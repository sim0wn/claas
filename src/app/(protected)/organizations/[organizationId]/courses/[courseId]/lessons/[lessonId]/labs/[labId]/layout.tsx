import { and, eq } from "drizzle-orm";

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { requireLabRoute } from "@/lib/authorization";
import { database } from "@/lib/database";
import {
  cloudCredential as cloudCredentialTable,
  lab as labTable,
} from "@/schema";

import { EditLabDialog } from "../../_components/edit-lab-dialog";
import { DeploymentInfo } from "./_components/deployment-info";
import { LabTabMenu } from "./_components/lab-tab-menu";

export default async function LabLayout({
  children,
  params,
}: LayoutProps<"/organizations/[organizationId]/courses/[courseId]/lessons/[lessonId]/labs/[labId]">) {
  const { courseId, labId, lessonId, organizationId } = await params;
  const route = await requireLabRoute(
    organizationId,
    courseId,
    lessonId,
    labId,
  );
  const { isStaff } = route;

  const [Lab] = await database
    .select()
    .from(labTable)
    .where(eq(labTable.id, route.labId));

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
            eq(cloudCredentialTable.organizationId, organizationId),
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
                lab={Lab}
                labId={Lab.id}
                lessonId={Lab.lessonId}
              />
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          <DeploymentInfo labId={Lab.id} organizationId={organizationId} />
        </CardContent>
      </Card>
      {/* Main Tabs */}
      <LabTabMenu>{children}</LabTabMenu>
    </div>
  );
}
