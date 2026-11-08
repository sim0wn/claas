import { Resend } from "resend";

import { getEnv } from "@/config";

const env = getEnv();

export const resend = new Resend(env.RESEND_API_KEY);
