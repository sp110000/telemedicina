import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { twoFactor } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { db, schema } from "@/db";
import { enviarCorreo } from "./correo";

// Solo el personal (médico y administrador). Los pacientes entran con enlaces de un solo uso: sesion-paciente.ts.
export const auth = betterAuth({
  appName: "Telemedicina",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification, twoFactor: schema.twoFactor, rateLimit: schema.rateLimit } }),
  user: { additionalFields: { role: { type: "string", input: false, defaultValue: "" } } },
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 12,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 60 * 60 * 24,
    sendResetPassword: async ({ user, token }) => {
      // El token va después de «#»: no llega a los registros del servidor.
      await enviarCorreo({ para: user.email, asunto: "Define tu contraseña",
        texto: `Hola, ${user.name}.\n\nDefine tu contraseña con este enlace (vence en 24 horas):\n${process.env.BETTER_AUTH_URL}/restablecer#token=${token}\n\nSi no lo pediste, ignora este mensaje.` });
    },
  },
  session: { expiresIn: 60 * 60 * 12, updateAge: 60 * 60 },
  rateLimit: { enabled: true, storage: "database", window: 60, max: 100,
    customRules: { "/sign-in/email": { window: 300, max: 5 }, "/request-password-reset": { window: 900, max: 3 }, "/reset-password": { window: 900, max: 5 }, "/two-factor/verify-totp": { window: 300, max: 5 }, "/two-factor/verify-backup-code": { window: 900, max: 5 } } },
  advanced: { ipAddress: { ipAddressHeaders: ["x-forwarded-for"] } },
  plugins: [twoFactor({ issuer: "Telemedicina HC" }), nextCookies()],
});
export type Rol = "medico" | "admin";
export const roles = (u: object) => ((u as { role?: string }).role ?? "").split(",").filter(Boolean) as Rol[];
