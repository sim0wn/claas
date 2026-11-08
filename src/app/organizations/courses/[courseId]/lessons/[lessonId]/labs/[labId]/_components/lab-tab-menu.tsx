"use client";

import {
  Lightbulb,
  ListChecks,
  MessageSquare,
  Send,
  Sparkles,
  TerminalIcon,
} from "lucide-react";
import Link from "next/link";
import { ReactNode, useState } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";

export function LabTabMenu({
  children,
  courseId,
  labId,
  lessonId,
}: {
  children: ReactNode;
  courseId: string;
  labId: number;
  lessonId: number;
}) {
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
          render={
            <Link
              href={`/organizations/courses/${courseId}/lessons/${lessonId}/labs/${labId}/`}
            />
          }
          value="overview"
        >
          <ListChecks className="mr-1.5 size-3.5" /> Visão Geral
        </TabsTrigger>
        <TabsTrigger
          nativeButton={false}
          render={
            <Link
              href={`/organizations/courses/${courseId}/lessons/${lessonId}/labs/${labId}/terminal`}
            />
          }
          value="environment"
        >
          <TerminalIcon className="mr-1.5 size-3.5" /> Terminal
        </TabsTrigger>
        <TabsTrigger
          nativeButton={false}
          render={
            <Link
              href={`/organizations/courses/${courseId}/lessons/${lessonId}/labs/${labId}/assertions`}
            ></Link>
          }
          value="tests"
        >
          <Sparkles className="mr-1.5 size-3.5" /> Testes
        </TabsTrigger>
        <TabsTrigger
          nativeButton={false}
          render={
            <Link
              href={`/organizations/courses/${courseId}/lessons/${lessonId}/labs/${labId}/hints`}
            />
          }
          value="hints"
        >
          <Lightbulb className="mr-1.5 size-3.5" /> Dicas
        </TabsTrigger>
        <TabsTrigger
          nativeButton={false}
          render={
            <Link
              href={`/organizations/courses/${courseId}/lessons/${lessonId}/labs/${labId}/submission`}
            />
          }
          value="submission"
        >
          <Send className="mr-1.5 size-3.5" /> Submissão
        </TabsTrigger>
        <TabsTrigger
          nativeButton={false}
          render={
            <Link
              href={`/organizations/courses/${courseId}/lessons/${lessonId}/labs/${labId}/forum`}
            />
          }
          value="discussion"
        >
          <MessageSquare className="mr-1.5 size-3.5" /> Fórum
        </TabsTrigger>
      </TabsList>
      <TabsContent value={currentTab}>{children}</TabsContent>
    </Tabs>
  );
}
