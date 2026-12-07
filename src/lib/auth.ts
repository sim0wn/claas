import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { betterAuth } from "better-auth/minimal";
import { nextCookies } from "better-auth/next-js";
import { admin, magicLink, organization } from "better-auth/plugins";
import { jsx } from "react/jsx-runtime";

import { InvitationMail, MagicLinkMail } from "@/components/mails";
import { getEnv } from "@/config";
import {
  account,
  invitation,
  member,
  organization as organizationTable,
  session,
  user,
  verification,
} from "@/schema";

import { getAppUrl } from "./app-url";
import { database } from "./database";
import { createLogger } from "./logger";
import { sendMail, singleLine } from "./mail";
import { formatMailDate, formatTimeLeft } from "./mail-format";
import { organizationRole } from "./organization-roles";

const env = getEnv();
const log = createLogger("auth");

const MAGIC_LINK_TTL_SECONDS = 5 * 60;
const INVITATION_TTL_SECONDS = 48 * 60 * 60;

export const auth = betterAuth({
  advanced: {
    database: {
      generateId: false,
    },
  },
  appName: "CLaaS",
  baseURL: getAppUrl(),
  database: drizzleAdapter(database, {
    provider: "pg",
    schema: {
      account,
      Invitation: invitation,
      Member: member,
      Organization: organizationTable,
      session,
      user,
      verification,
    },
  }),
  plugins: [
    admin(),
    magicLink({
      expiresIn: MAGIC_LINK_TTL_SECONDS,
      async sendMagicLink({ email: to, url: magicLink }) {
        if (process.env.NODE_ENV === "development") {
          log.debug({ magicLink, to }, "magic link generated");
        }
        try {
          await sendMail({
            react: jsx(MagicLinkMail, {
              expiresInMinutes: MAGIC_LINK_TTL_SECONDS / 60,
              magicLink,
            }),
            subject: "Seu link de acesso ao CLaaS",
            to,
          });
        } catch (err) {
          log.error({ err }, "failed to send magic link");
        }
      },
    }),
    nextCookies(),
    organization({
      invitationExpiresIn: INVITATION_TTL_SECONDS,
      requireEmailVerificationOnInvitation: true,
      schema: {
        invitation: {
          additionalFields: {
            invitedByUserId: {
              required: false,
              type: "string",
            },
            token: {
              required: false,
              type: "string",
            },
            updatedAt: {
              required: false,
              type: "date",
            },
          },
          modelName: "Invitation",
        },
        member: {
          additionalFields: {
            updatedAt: {
              required: false,
              type: "date",
            },
          },
          modelName: "Member",
        },
        organization: {
          additionalFields: {
            currentSpend: {
              defaultValue: 0,
              required: false,
              type: "number",
            },
            description: {
              required: false,
              type: "string",
            },
            maxConcurrentLabs: {
              defaultValue: 20,
              required: false,
              type: "number",
            },
            monthlyBudget: {
              defaultValue: 1000,
              required: false,
              type: "number",
            },
            reservedSpend: {
              default: 0,
              required: true,
              type: "number",
            },
            updatedAt: {
              required: false,
              type: "date",
            },
          },
          modelName: "Organization",
        },
        session: {
          fields: {
            activeOrganizationId: "activeOrganizationId",
            activeTeamId: "activeTeamId",
          },
        },
      },
      async sendInvitationEmail({
        email,
        id,
        invitation,
        inviter,
        organization,
      }) {
        const acceptUrl = `${getAppUrl()}/organizations/invitation/${id}`;
        if (process.env.NODE_ENV === "development") {
          log.debug({ acceptUrl, email }, "invitation link generated");
        }
        const role = organizationRole(invitation.role);
        const inviterName = singleLine(inviter.user.name || inviter.user.email);
        const expiresAt = new Date(invitation.expiresAt);
        await sendMail({
          react: jsx(InvitationMail, {
            acceptUrl,
            expiresAt: formatMailDate(expiresAt),
            expiresIn: formatTimeLeft(expiresAt),
            inviteeEmail: email,
            inviterEmail: inviter.user.email,
            inviterName,
            organizationName: organization.name,
            roleDescription: role.description,
            roleLabel: role.label,
          }),
          subject: `${inviterName} convidou você para ${singleLine(organization.name)} no CLaaS`,
          to: email,
        });
      },
    }),
  ],
  secret: env.BETTER_AUTH_SECRET,
  user: {
    fields: {
      name: "fullName",
    },
  },
});
