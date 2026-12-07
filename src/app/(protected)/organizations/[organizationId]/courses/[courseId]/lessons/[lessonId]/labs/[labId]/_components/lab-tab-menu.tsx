"use client";

import {
  Lightbulb,
  ListChecks,
  MessageSquare,
  Sparkles,
  TerminalIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ReactNode, useState } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { labPath, type LabTab } from "@/lib/paths";

export function LabTabMenu({ children }: { children: ReactNode }) {
  const { courseId, labId, lessonId, organizationId } = useParams<{
    courseId: string;
    labId: string;
    lessonId: string;
    organizationId: string;
  }>();
  const href = (tab?: LabTab) =>
    labPath(
      {
        courseId,
        labId: Number(labId),
        lessonId: Number(lessonId),
        organizationId,
      },
      tab,
    );
  const [currentTab, setCurrentTab] = useState<string>("overview");
  return (
    <Tabs
      onValueChange={(newTab) => {
        setCurrentTab(newTab);
      }}
    >
      <TabsList>
        <TabsTrigger
          nativeButton={false}
          render={<Link href={href()} />}
          value="overview"
        >
          <ListChecks className="mr-1.5 size-3.5" /> Visão Geral
        </TabsTrigger>
        <TabsTrigger
          nativeButton={false}
          render={<Link href={href("terminal")} />}
          value="environment"
        >
          <TerminalIcon className="mr-1.5 size-3.5" /> Terminal
        </TabsTrigger>
        <TabsTrigger
          nativeButton={false}
          render={<Link href={href("assertions")}></Link>}
          value="tests"
        >
          <Sparkles className="mr-1.5 size-3.5" /> Testes
        </TabsTrigger>
        <TabsTrigger
          nativeButton={false}
          render={<Link href={href("hints")} />}
          value="hints"
        >
          <Lightbulb className="mr-1.5 size-3.5" /> Dicas
        </TabsTrigger>
        <TabsTrigger
          nativeButton={false}
          render={<Link href={href("forum")} />}
          value="discussion"
        >
          <MessageSquare className="mr-1.5 size-3.5" /> Fórum
        </TabsTrigger>
      </TabsList>
      <TabsContent value={currentTab}>{children}</TabsContent>
    </Tabs>
  );
}
