import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { betterAuth } from "better-auth/minimal";
import { nextCookies } from "better-auth/next-js";
import { admin, magicLink, organization } from "better-auth/plugins";
import { jsx } from "react/jsx-runtime";

import { MagicLinkMail } from "@/components/mails";
import { InviteMail } from "@/components/mails/invite-mail";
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

import { database } from "./database";
import { createLogger } from "./logger";
import { resend } from "./resend";

const env = getEnv();
const log = createLogger("auth");

export const auth = betterAuth({
  advanced: {
    database: {
      generateId: false,
    },
  },
  appName: "CLaaS",
  baseURL: env.VERCEL_URL ? `https://${env.VERCEL_URL}` : env.BETTER_AUTH_URL,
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
      async sendMagicLink({ email: to, metadata, url: magicLink }) {
        if (process.env.NODE_ENV === "development") {
          log.debug({ magicLink, to }, "magic link generated");
        }
        try {
          await resend.emails.send({
            from: "CLaaS <noreply@claas.sim0wn.rocks>",
            react: jsx(metadata?.organization ? InviteMail : MagicLinkMail, {
              magicLink,
              ...metadata,
            }),
            subject: "Your CLaaS Magic Link",
            to,
          });
        } catch (err) {
          log.error({ err }, "failed to send email via Resend");
        }
      },
    }),
    nextCookies(),
    organization({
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
    }),
  ],
  secret: env.BETTER_AUTH_SECRET,
  user: {
    fields: {
      name: "fullName",
    },
  },
});
