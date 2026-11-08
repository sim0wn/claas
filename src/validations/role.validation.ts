import * as z from "zod";

export const roleValidation = z.enum(["admin", "user"], {
  message: "Role must be admin or user.",
});
