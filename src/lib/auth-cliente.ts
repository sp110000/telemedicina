"use client";
import { createAuthClient } from "better-auth/react";
import { twoFactorClient } from "better-auth/client/plugins";

export const authCliente = createAuthClient({
  plugins: [twoFactorClient({ onTwoFactorRedirect: () => { window.location.href = "/ingresar/dos-pasos"; } })],
});
