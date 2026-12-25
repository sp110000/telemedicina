// Next espera este global cuando se carga desde un servidor propio. Va de primero en servidor.ts.
import { AsyncLocalStorage } from "node:async_hooks";
(globalThis as { AsyncLocalStorage?: unknown }).AsyncLocalStorage ??= AsyncLocalStorage;
