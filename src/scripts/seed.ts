import { and, eq } from "drizzle-orm";

import { database } from "@/lib/database";
import { syncLabBlueprint } from "@/lib/lab/sync-blueprint";
import { syncLabFiles } from "@/lib/lab/sync-files";
import {
  assertion,
  cloudCredential,
  course,
  deployment,
  deploymentLog,
  deploymentOutput,
  discussionComment,
  discussionThread,
  enrollment,
  evaluation,
  hint,
  hintView,
  invitation,
  lab,
  learningObjective,
  lesson,
  member,
  organization,
  labSubmission as submission,
  user,
} from "@/schema";

async function seed() {
  console.info("🌱 Starting CLaaS database seeding...");

  // 1. Create users
  console.info("Creating users...");

  const usersData = [
    {
      email: "admin@claas.dev",
      emailVerified: true,
      fullName: "Alex Rivera",
      role: "admin",
    },
    {
      email: "professor@claas.dev",
      emailVerified: true,
      fullName: "Dr. Eleanor Vance",
      role: "professor",
    },
    {
      email: "student1@claas.dev",
      emailVerified: true,
      fullName: "Lucas Silva",
      role: "student",
    },
    {
      email: "student2@claas.dev",
      emailVerified: true,
      fullName: "Maria Santos",
      role: "student",
    },
  ];

  const createdUsers: Record<string, typeof user.$inferSelect> = {};

  for (const userData of usersData) {
    const existingUsers = await database
      .select()
      .from(user)
      .where(eq(user.email, userData.email));

    if (existingUsers.length > 0) {
      createdUsers[userData.email] = existingUsers[0];
      continue;
    }

    const [createdUser] = await database
      .insert(user)
      .values(userData)
      .returning();

    createdUsers[userData.email] = createdUser;
  }

  // 2. Create organization
  console.info("Creating institution organization...");

  const existingOrganizations = await database
    .select()
    .from(organization)
    .where(eq(organization.slug, "metro-cloud"));

  let organizationRecord: typeof organization.$inferSelect;

  if (existingOrganizations.length > 0) {
    organizationRecord = existingOrganizations[0];
  } else {
    const [createdOrganization] = await database
      .insert(organization)
      .values({
        currentSpend: 1250, // $12.50
        description:
          "Department of Computer Science & Cloud Engineering — Multi-Cloud Hands-on Laboratory.",
        maxConcurrentLabs: 25,
        monthlyBudget: 1500, // $1500.00
        name: "Metropolitan Institute of Cloud Computing",
        slug: "metro-cloud",
      })
      .returning();

    organizationRecord = createdOrganization;
  }

  // 2.1 Create cloud credential
  console.info("Creating cloud credential...");

  const existingCredentials = await database
    .select()
    .from(cloudCredential)
    .where(
      and(
        eq(cloudCredential.organizationId, organizationRecord.id),
        eq(cloudCredential.name, "Primary AWS Sandbox"),
      ),
    );

  let defaultCredential: typeof cloudCredential.$inferSelect;

  if (existingCredentials.length > 0) {
    defaultCredential = existingCredentials[0];
  } else {
    const [createdCredential] = await database
      .insert(cloudCredential)
      .values({
        accessKeyId: "AKIAIOSFODNN7EXAMPLE",
        isActive: true,
        name: "Primary AWS Sandbox",
        organizationId: organizationRecord.id,
        provider: "aws",
        region: "us-east-1",
        secretKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
      })
      .returning();

    defaultCredential = createdCredential;
  }

  // 3. Create organization members
  console.info("Creating institution memberships...");

  const memberRoles = [
    { email: "admin@claas.dev", role: "admin" },
    { email: "professor@claas.dev", role: "professor" },
    { email: "student1@claas.dev", role: "student" },
    { email: "student2@claas.dev", role: "student" },
  ];

  const createdMembers: Record<string, typeof member.$inferSelect> = {};

  for (const memberRole of memberRoles) {
    const currentUser = createdUsers[memberRole.email];

    const existingMembers = await database
      .select()
      .from(member)
      .where(
        and(
          eq(member.userId, currentUser.id),
          eq(member.organizationId, organizationRecord.id),
        ),
      );

    if (existingMembers.length > 0) {
      createdMembers[memberRole.email] = existingMembers[0];
      continue;
    }

    const [createdMember] = await database
      .insert(member)
      .values({
        organizationId: organizationRecord.id,
        role: memberRole.role,
        userId: currentUser.id,
      })
      .returning();

    createdMembers[memberRole.email] = createdMember;
  }

  // 4. Create pending invitation
  console.info("Creating sample pending invitation...");

  const existingInvitations = await database
    .select()
    .from(invitation)
    .where(eq(invitation.email, "alex.newstudent@institution.edu"));

  if (existingInvitations.length === 0) {
    await database.insert(invitation).values({
      email: "alex.newstudent@institution.edu",
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      invitedByUserId: createdUsers["professor@claas.dev"].id,
      inviterId: createdUsers["professor@claas.dev"].id,
      organizationId: organizationRecord.id,
      role: "student",
      status: "pending",
      token: "demo-invitation-token-sample-12345",
    });
  }

  // 5. Create courses and curriculum
  console.info("Creating courses, lessons, and labs...");

  const existingCourses = await database
    .select()
    .from(course)
    .where(
      and(
        eq(course.organizationId, organizationRecord.id),
        eq(course.code, "CS-401"),
      ),
    );

  let courseRecord: typeof course.$inferSelect;

  if (existingCourses.length > 0) {
    courseRecord = existingCourses[0];
  } else {
    const [createdCourse] = await database
      .insert(course)
      .values({
        code: "CS-401",
        description:
          "Foundational principles of cloud computing, Terraform infrastructure as code, virtual networks, and scalable workloads on AWS.",
        organizationId: organizationRecord.id,
        title: "AWS & Cloud Infrastructure Fundamentals",
      })
      .returning();

    courseRecord = createdCourse;
  }

  // Lesson 1
  const existingLessons = await database
    .select()
    .from(lesson)
    .where(and(eq(lesson.courseId, courseRecord.id), eq(lesson.orderIndex, 1)));

  let lessonRecord: typeof lesson.$inferSelect;

  if (existingLessons.length > 0) {
    lessonRecord = existingLessons[0];
  } else {
    const [createdLesson] = await database
      .insert(lesson)
      .values({
        courseId: courseRecord.id,
        description:
          "Deploying and managing Amazon VPCs, security groups, subnets, and EC2 instances.",
        orderIndex: 1,
        title: "Virtual Machines & VPC Networking",
      })
      .returning();

    lessonRecord = createdLesson;
  }

  // Lab 1: Shared
  const existingSharedLabs = await database
    .select()
    .from(lab)
    .where(eq(lab.lessonId, lessonRecord.id));

  let sharedLab: typeof lab.$inferSelect;

  if (existingSharedLabs.length > 0) {
    sharedLab = existingSharedLabs[0];
  } else {
    const [createdLab] = await database
      .insert(lab)
      .values({
        blueprint: `terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

resource "aws_vpc" "main" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_hostnames = true
  tags = { Name = "CLaaS-Lab-VPC" }
}

resource "aws_subnet" "public" {
  vpc_id                  = aws_vpc.main.id
  cidr_block              = "10.0.1.0/24"
  map_public_ip_on_launch = true
}

resource "aws_instance" "cluster_node" {
  ami           = "ami-0c55b159cbfafe1f0"
  instance_type = "t3.medium"
  subnet_id     = aws_subnet.public.id
  tags = { Name = "Shared-Class-Cluster" }
}

output "ip_address" {
  description = "Endereço IP público da instância."
  value       = "54.210.14.88"
}

output "endpoint_url" {
  description = "URL de acesso ao serviço publicado."
  value       = "http://54.210.14.88:8080"
}`,
        cloudCredentialId: defaultCredential.id,
        description:
          "In this shared lab, professors and students explore a shared high-availability compute cluster with load balanced ingress.",
        difficulty: "standard",
        estimatedHourlyCost: 35,
        isShared: true,
        lessonId: lessonRecord.id,
        orderIndex: 1,
        title: "High-Availability Microservices Cluster",
        ttlMinutes: 180,
      })
      .returning();

    sharedLab = createdLab;
    await seedLabContent(
      createdLab,
      "#!/bin/bash\nsudo apt update && sudo apt install -y nginx nodejs\nsudo systemctl restart nginx",
    );
  }

  // Lab 1 learning objectives
  const sharedLabObjectives = [
    {
      description:
        "Verify VPC CIDR block and public subnet route table routing.",
      orderIndex: 1,
    },
    {
      description: "Inspect ingress security group rules on port 8080 and 22.",
      orderIndex: 2,
    },
    {
      description:
        "Test live health check response from cluster node endpoint.",
      orderIndex: 3,
    },
  ];

  for (const objective of sharedLabObjectives) {
    const existingObjective = await database
      .select()
      .from(learningObjective)
      .where(
        and(
          eq(learningObjective.labId, sharedLab.id),
          eq(learningObjective.orderIndex, objective.orderIndex),
        ),
      );

    if (existingObjective.length === 0) {
      await database.insert(learningObjective).values({
        description: objective.description,
        labId: sharedLab.id,
        orderIndex: objective.orderIndex,
      });
    }
  }

  // Lab 1 hints
  const sharedLabHintsData = [
    {
      content:
        "Check whether the security group attached to the instance permits HTTP traffic on port 8080.",
      tier: 1,
      title: "Tier 1: Ingress Security",
    },
    {
      content:
        "Run curl in the terminal simulator to verify the nginx reverse proxy status.",
      tier: 2,
      title: "Tier 2: Service Verification",
    },
    {
      content:
        "Ensure upstream server block in /etc/nginx/sites-available/default points to 127.0.0.1:8080.",
      tier: 3,
      title: "Tier 3: Solution Walkthrough",
    },
  ];

  const sharedLabHints: (typeof hint.$inferSelect)[] = [];

  for (const hintData of sharedLabHintsData) {
    const existingHints = await database
      .select()
      .from(hint)
      .where(and(eq(hint.labId, sharedLab.id), eq(hint.tier, hintData.tier)));

    if (existingHints.length > 0) {
      sharedLabHints.push(existingHints[0]);
      continue;
    }

    const [createdHint] = await database
      .insert(hint)
      .values({
        content: hintData.content,
        labId: sharedLab.id,
        tier: hintData.tier,
        title: hintData.title,
      })
      .returning();

    sharedLabHints.push(createdHint);
  }

  // Lab 1 assertions
  const sharedLabAssertionsData = [
    {
      command: "curl -s -o /dev/null -w '%{http_code}' http://localhost:8080",
      expectedOutput: "200",
      name: "HTTP 8080 Health Check Probe",
      orderIndex: 1,
      points: 40,
    },
    {
      command: "systemctl is-active nginx",
      expectedOutput: "active",
      name: "Web Server Daemon Active",
      orderIndex: 2,
      points: 30,
    },
    {
      command: "netstat -tuln | grep 8080",
      expectedOutput: "LISTEN",
      name: "Port 8080 TCP Listener",
      orderIndex: 3,
      points: 30,
    },
  ];

  const sharedLabAssertions: (typeof assertion.$inferSelect)[] = [];

  for (const assertionData of sharedLabAssertionsData) {
    const existingAssertions = await database
      .select()
      .from(assertion)
      .where(
        and(
          eq(assertion.labId, sharedLab.id),
          eq(assertion.orderIndex, assertionData.orderIndex),
        ),
      );

    if (existingAssertions.length > 0) {
      sharedLabAssertions.push(existingAssertions[0]);
      continue;
    }

    const [createdAssertion] = await database
      .insert(assertion)
      .values({
        command: assertionData.command,
        expectedOutput: assertionData.expectedOutput,
        labId: sharedLab.id,
        name: assertionData.name,
        orderIndex: assertionData.orderIndex,
        points: assertionData.points,
      })
      .returning();

    sharedLabAssertions.push(createdAssertion);
  }

  // Lab 2: Individual
  const existingIndividualLabs = await database
    .select()
    .from(lab)
    .where(and(eq(lab.lessonId, lessonRecord.id), eq(lab.isShared, false)));

  let individualLab: typeof lab.$inferSelect;

  if (existingIndividualLabs.length > 0) {
    individualLab = existingIndividualLabs[0];
  } else {
    const [createdLab] = await database
      .insert(lab)
      .values({
        blueprint: `terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

resource "aws_instance" "student_proxy" {
  ami           = "ami-0c55b159cbfafe1f0"
  instance_type = "t3.small"
  tags = { Name = "Student-Proxy-Sandbox" }
}`,
        cloudCredentialId: defaultCredential.id,
        description:
          "Configure your own dedicated reverse proxy and SSL termination gateway with automated test assertions.",
        difficulty: "guided",
        estimatedHourlyCost: 20,
        isShared: false,
        lessonId: lessonRecord.id,
        orderIndex: 1,
        title: "Reverse Proxy & Load Balancer Configuration",
        ttlMinutes: 120,
      })
      .returning();

    individualLab = createdLab;
    await seedLabContent(
      createdLab,
      "#!/bin/bash\nsudo apt update && sudo apt install -y nginx\nsudo systemctl enable nginx && sudo systemctl start nginx",
    );
  }

  // Lab 2 learning objectives
  const individualLabObjectives = [
    {
      description: "Provision an isolated EC2 Linux VM with public IP.",
      orderIndex: 1,
    },
    {
      description:
        "Configure NGINX reverse proxy forwarding to local application.",
      orderIndex: 2,
    },
  ];

  for (const objective of individualLabObjectives) {
    const existingObjective = await database
      .select()
      .from(learningObjective)
      .where(
        and(
          eq(learningObjective.labId, individualLab.id),
          eq(learningObjective.orderIndex, objective.orderIndex),
        ),
      );

    if (existingObjective.length === 0) {
      await database.insert(learningObjective).values({
        description: objective.description,
        labId: individualLab.id,
        orderIndex: objective.orderIndex,
      });
    }
  }

  // Lab 2 hints
  const individualLabHintsData = [
    {
      content:
        "Edit /etc/nginx/conf.d/proxy.conf and configure proxy_pass http://localhost:3000;",
      tier: 1,
      title: "Tier 1: Proxy Pass",
    },
    {
      content: "Restart the web service using sudo systemctl restart nginx.",
      tier: 2,
      title: "Tier 2: Service Reload",
    },
  ];

  for (const hintData of individualLabHintsData) {
    const existingHints = await database
      .select()
      .from(hint)
      .where(
        and(eq(hint.labId, individualLab.id), eq(hint.tier, hintData.tier)),
      );

    if (existingHints.length === 0) {
      await database.insert(hint).values({
        content: hintData.content,
        labId: individualLab.id,
        tier: hintData.tier,
        title: hintData.title,
      });
    }
  }

  // Lab 2 assertions
  const individualLabAssertionsData = [
    {
      command: "curl -s http://localhost:80",
      expectedOutput: "Welcome to nginx",
      name: "Reverse Proxy Ingress Check",
      orderIndex: 1,
      points: 50,
    },
    {
      command: "systemctl is-active nginx",
      expectedOutput: "active",
      name: "NGINX Daemon Status",
      orderIndex: 2,
      points: 50,
    },
  ];

  for (const assertionData of individualLabAssertionsData) {
    const existingAssertions = await database
      .select()
      .from(assertion)
      .where(
        and(
          eq(assertion.labId, individualLab.id),
          eq(assertion.orderIndex, assertionData.orderIndex),
        ),
      );

    if (existingAssertions.length === 0) {
      await database.insert(assertion).values({
        command: assertionData.command,
        expectedOutput: assertionData.expectedOutput,
        labId: individualLab.id,
        name: assertionData.name,
        orderIndex: assertionData.orderIndex,
        points: assertionData.points,
      });
    }
  }

  // 6. Create enrollments
  console.info("Enrolling students in course...");

  const studentsToEnroll = [
    createdMembers["student1@claas.dev"],
    createdMembers["student2@claas.dev"],
  ];

  const createdEnrollments: Record<string, typeof enrollment.$inferSelect> = {};

  for (const studentMember of studentsToEnroll) {
    const existingEnrollments = await database
      .select()
      .from(enrollment)
      .where(
        and(
          eq(enrollment.courseId, courseRecord.id),
          eq(enrollment.memberId, studentMember.id),
        ),
      );

    if (existingEnrollments.length > 0) {
      createdEnrollments[studentMember.id] = existingEnrollments[0];
      continue;
    }

    const [createdEnrollment] = await database
      .insert(enrollment)
      .values({
        courseId: courseRecord.id,
        memberId: studentMember.id,
      })
      .returning();

    createdEnrollments[studentMember.id] = createdEnrollment;
  }

  // 7. Create active deployment for shared lab
  console.info("Creating sample shared deployment...");

  const existingDeployments = await database
    .select()
    .from(deployment)
    .where(
      and(
        eq(deployment.labId, sharedLab.id),
        eq(deployment.organizationId, organizationRecord.id),
      ),
    );

  let activeSharedDeployment: typeof deployment.$inferSelect;

  if (existingDeployments.length > 0) {
    activeSharedDeployment = existingDeployments[0];
  } else {
    const [createdDeployment] = await database
      .insert(deployment)
      .values({
        costAccumulated: 35,
        enrollmentId:
          createdEnrollments[createdMembers["student1@claas.dev"].id]?.id,
        expiresAt: new Date(Date.now() + 180 * 60 * 1000),
        labId: sharedLab.id,
        memberId: null,
        organizationId: organizationRecord.id,
        startedAt: new Date(),
        status: "running",
      })
      .returning();

    activeSharedDeployment = createdDeployment;
  }

  const existingDeploymentOutputs = await database
    .select()
    .from(deploymentOutput)
    .where(eq(deploymentOutput.deploymentId, activeSharedDeployment.id));
  if (existingDeploymentOutputs.length === 0) {
    await database.insert(deploymentOutput).values([
      {
        deploymentId: activeSharedDeployment.id,
        description: "Endereço IP público da instância.",
        key: "ip_address",
        sensitive: false,
        type: "string",
        value: "54.210.14.88",
      },
      {
        deploymentId: activeSharedDeployment.id,
        description: "URL de acesso ao serviço publicado.",
        key: "endpoint_url",
        sensitive: false,
        type: "string",
        value: "http://54.210.14.88:8080",
      },
      {
        deploymentId: activeSharedDeployment.id,
        description: "Comando para acessar a instância via SSH.",
        key: "ssh_command",
        sensitive: false,
        type: "string",
        value: "ssh -i id_claas.pem ubuntu@54.210.14.88",
      },
    ]);
  }

  // Deployment logs
  const existingDeploymentLogs = await database
    .select()
    .from(deploymentLog)
    .where(eq(deploymentLog.deploymentId, activeSharedDeployment.id));

  if (existingDeploymentLogs.length === 0) {
    const deploymentLogsData = [
      {
        message: "Terraform workspace initialized.",
        phase: "plan",
        status: "info",
      },
      {
        message: "Plan: 3 resources to add (VPC, Subnet, EC2).",
        phase: "plan",
        status: "info",
      },
      {
        message: "aws_vpc.main: Created.",
        phase: "apply",
        status: "success",
      },
      {
        message: "Lab cluster is online at http://54.210.14.88:8080",
        phase: "apply",
        status: "success",
      },
    ];

    for (const logData of deploymentLogsData) {
      await database.insert(deploymentLog).values({
        deploymentId: activeSharedDeployment.id,
        message: logData.message,
        phase: logData.phase,
        status: logData.status,
      });
    }
  }

  // 8. Create sample submission
  console.info("Creating sample submission...");

  const studentMember = createdMembers["student1@claas.dev"];
  const studentEnrollment = createdEnrollments[studentMember.id];

  const existingSubmissions = await database
    .select()
    .from(submission)
    .where(
      and(
        eq(submission.labId, sharedLab.id),
        eq(submission.memberId, studentMember.id),
      ),
    );

  let studentSubmission: typeof submission.$inferSelect;

  if (existingSubmissions.length > 0) {
    studentSubmission = existingSubmissions[0];
  } else {
    const [createdSubmission] = await database
      .insert(submission)
      .values({
        deploymentId: activeSharedDeployment.id,
        enrollmentId: studentEnrollment?.id,
        feedbackNotes:
          "Excellent architecture review and thorough test assertion passing!",
        labId: sharedLab.id,
        memberId: studentMember.id,
        reflectionNotes:
          "I verified the security group ingress port 8080 and validated HTTP payload returns healthy status from the backend node.",
        score: 100,
        status: "passed",
        submittedAt: new Date(),
      })
      .returning();

    studentSubmission = createdSubmission;
  }

  // Hints viewed by student 1
  if (sharedLabHints.length > 0) {
    const existingHintViews = await database
      .select()
      .from(hintView)
      .where(
        and(
          eq(hintView.enrollmentId, studentEnrollment.id),
          eq(hintView.hintId, sharedLabHints[0].id),
        ),
      );

    if (existingHintViews.length === 0) {
      await database.insert(hintView).values({
        enrollmentId: studentEnrollment.id,
        hintId: sharedLabHints[0].id,
      });
    }
  }

  // Evaluations for student 1
  for (const labAssertion of sharedLabAssertions) {
    const existingEvaluations = await database
      .select()
      .from(evaluation)
      .where(
        and(
          eq(evaluation.submissionId, studentSubmission.id),
          eq(evaluation.assertionId, labAssertion.id),
        ),
      );

    if (existingEvaluations.length > 0) {
      continue;
    }

    let output = "Assertion check completed successfully.";

    if (labAssertion.name.includes("HTTP")) {
      output = "HTTP/1.1 200 OK (Match: 200)";
    } else if (labAssertion.name.includes("Daemon")) {
      output = "nginx.service is active (running)";
    } else if (labAssertion.name.includes("Port")) {
      output = "tcp 0 0 0.0.0.0:8080 0.0.0.0:* LISTEN";
    }

    await database.insert(evaluation).values({
      assertionId: labAssertion.id,
      executedAt: new Date(),
      output,
      passed: true,
      pointsAwarded: labAssertion.points,
      submissionId: studentSubmission.id,
    });
  }

  // 9. Create sample discussion thread and comment
  console.info("Creating sample discussion thread...");

  const existingDiscussionThreads = await database
    .select()
    .from(discussionThread)
    .where(eq(discussionThread.labId, sharedLab.id));

  if (existingDiscussionThreads.length === 0) {
    const [createdThread] = await database
      .insert(discussionThread)
      .values({
        content:
          "When running curl against port 8080, does the security group rule require TCP or UDP?",
        labId: sharedLab.id,
        memberId: studentMember.id,
        title: "Security group ingress rule question",
      })
      .returning();

    await database.insert(discussionComment).values({
      content:
        "HTTP runs over TCP, so you should specify protocol = 'tcp' and from_port = 8080, to_port = 8080 in your Terraform security group rule.",
      memberId: createdMembers["professor@claas.dev"].id,
      threadId: createdThread.id,
    });
  }

  console.info("✅ Database seeded successfully!");
}

/**
 * Envia blueprint e script de exemplo ao Blob e limpa a coluna legada `blueprint`.
 * Sem armazenamento configurado, apenas avisa (o blueprint fica na coluna legada
 * até `bun run db:migrate-lab-content`).
 */
async function seedLabContent(
  created: typeof lab.$inferSelect,
  script: string,
) {
  try {
    await syncLabBlueprint(created.id, created.blueprint ?? "");
    await syncLabFiles(created.id, [
      { content: script, kind: "bash", name: "setup.sh" },
    ]);
    await database
      .update(lab)
      .set({ blueprint: null })
      .where(eq(lab.id, created.id));
  } catch (error) {
    console.warn(
      "⚠️  Blueprint/arquivos não foram enviados (Vercel Blob configurado?):",
      error instanceof Error ? error.message : error,
    );
  }
}

seed()
  .catch((error) => {
    console.error("❌ Seeding failed:", error);
    process.exit(1);
  })
  .then(() => {
    process.exit(0);
  });
