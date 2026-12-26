import type { Server } from "node:http";
export function parseAllowlist(text: string): Set<string>;
export function isAllowed(authority: string | undefined, allowlist: Set<string>): boolean;
export function createProxy(allowlist: Set<string>, log?: (line: string) => void): Server;
