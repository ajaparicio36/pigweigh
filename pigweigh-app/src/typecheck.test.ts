import { exec } from "node:child_process";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";

const execAsync = promisify(exec);

describe("typecheck", () => {
  it("passes TypeScript compilation", async () => {
    await expect(execAsync("pnpm tsc --noEmit")).resolves.not.toThrow();
  }, 30000);
});
