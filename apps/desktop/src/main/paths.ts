import { realpathSync, statSync } from "node:fs";
import { resolve, relative, isAbsolute, sep } from "node:path";
import { check, identifier, record } from "./validation";
export function appRequest(input: unknown) {
  check(
    record(input) &&
      identifier(input.id) &&
      identifier(input.workspaceId) &&
      identifier(input.canvasId),
  );
  return {
    id: input.id,
    workspaceId: input.workspaceId,
    canvasId: input.canvasId,
  };
}
export function localPath(root: string, path: unknown, directory = true) {
  check(
    typeof path === "string" &&
      path.length < 4096 &&
      !isAbsolute(path) &&
      !path.includes(":") &&
      !path.includes("\0"),
  );
  const base = realpathSync(root);
  const full = realpathSync(resolve(base, path));
  const rel = relative(base, full);
  check(
    !isAbsolute(rel) &&
      !rel
        .split(sep)
        .some((part) =>
          ["..", ".omniflow", ".git"].includes(part.toLowerCase()),
        ),
  );
  const stat = statSync(full);
  check(directory ? stat.isDirectory() : stat.isFile());
  return full;
}
