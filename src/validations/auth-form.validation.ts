import * as z from "zod";

export const redeemInviteValidation = z.object({
  token: z.string().min(1, "Invite token is required."),
});
