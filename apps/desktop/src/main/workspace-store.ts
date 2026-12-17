import { applyTextCommand } from "@omniflow/core";
import { randomUUID } from "node:crypto";
import {
  lstatSync,
  copyFileSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { basename, isAbsolute, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Defaults, Navigation, Session } from "../workspace";
import {
  check,
  identifier,
  name,
  navigation,
  record,
  validateDocument,
  WorkspaceError,
} from "./validation";

type Entry = { id: string; path: string; canvasId: string };
const stat = (path: string) => lstatSync(path, { throwIfNoEntry: false });
function regular(path: string) {
  const info = stat(path);
  check(info?.isFile() && info.nlink === 1);
}
function read(path: string): unknown {
  regular(path);
  return JSON.parse(readFileSync(path, "utf8"));
}
function directory(path: string) {
  check(isAbsolute(path) && stat(path)?.isDirectory());
  return realpathSync.native(path);
}
function metadata(path: string) {
  check(directory(path) === path);
  const folder = join(path, ".omniflow");
  check(directory(folder) === folder);
  const meta = read(join(folder, "workspace.json"));
  check(record(meta) && identifier(meta.id));
  check(meta.version === 1, "version");
  const file = join(folder, "workspace.db");
  regular(file);
  for (const suffix of ["-journal", "-wal", "-shm"])
    if (stat(file + suffix)) regular(file + suffix);
  const workspaceLines = meta.workspaceLines;
  check(workspaceLines === undefined || typeof workspaceLines === "boolean");
  return { id: meta.id, file, meta, workspaceLines };
}
function database<T>(
  file: string,
  use: (db: DatabaseSync) => T,
  readOnly = false,
) {
  const db = new DatabaseSync(file, { readOnly });
  try {
    db.exec("PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=300");
    return use(db);
  } finally {
    db.close();
  }
}
function transaction<T>(db: DatabaseSync, action: () => T) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = action();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
function verify(db: DatabaseSync, id: string) {
  check(db.prepare("PRAGMA user_version").get()?.user_version === 1, "version");
  check(db.prepare("SELECT id FROM workspace").get()?.id === id);
}
function insertCanvas(db: DatabaseSync, defaults: Defaults) {
  const id = randomUUID();
  const names = new Set(
    db
      .prepare("SELECT name FROM canvases")
      .all()
      .map((row) => row.name),
  );
  const base = defaults.zh ? "未命名画布" : "Untitled canvas";
  let title = base;
  for (let i = 2; names.has(title); i++) title = `${base} ${i}`;
  const nodes = [
    {
      id: "sample",
      position: { x: 0, y: 0 },
      text: defaults.zh ? "从一个想法开始" : "Start with an idea",
    },
  ];
  const history = { current: { id, name: title, nodes }, past: [], future: [] };
  db.prepare("INSERT INTO canvases VALUES (?, ?, 0, ?, ?)").run(
    id,
    title,
    JSON.stringify(history),
    defaults.background,
  );
  return id;
}
function create(path: string, defaults: Defaults) {
  const folder = join(path, ".omniflow");
  check(!stat(folder), "exists");
  mkdirSync(folder);
  const id = randomUUID();
  database(join(folder, "workspace.db"), (db) =>
    transaction(db, () => {
      db.exec(`PRAGMA user_version=1;
      CREATE TABLE workspace(id TEXT PRIMARY KEY) STRICT;
      CREATE TABLE canvases(id TEXT PRIMARY KEY, name TEXT NOT NULL, revision INTEGER NOT NULL, history TEXT NOT NULL, background TEXT NOT NULL) STRICT;`);
      db.prepare("INSERT INTO workspace VALUES (?)").run(id);
      insertCanvas(db, defaults);
    }),
  );
  writeFileSync(
    join(folder, "workspace.json"),
    JSON.stringify({ version: 1, id }),
    { flag: "wx" },
  );
}
function load(db: DatabaseSync, workspaceId: string, selected?: string) {
  const canvases = db
    .prepare("SELECT id,name FROM canvases ORDER BY rowid")
    .all()
    .map(({ id, name: title }) => {
      check(identifier(id) && name(title));
      return { id, name: title };
    });
  const canvasId = selected ?? canvases[0]?.id;
  check(canvasId);
  const row = db
    .prepare("SELECT revision,history,background,name FROM canvases WHERE id=?")
    .get(canvasId);
  check(row && typeof row.history === "string");
  const document: unknown = {
    workspaceId,
    canvasId,
    revision: row.revision,
    background: row.background,
    history: JSON.parse(row.history),
  };
  validateDocument(document);
  check(document.history.current.name === row.name);
  return { canvases, document };
}

// A writer holds BEGIN IMMEDIATE while a second connection reads the committed image.
function protectWorkspace(path: string, id: string, file: string) {
  const root = join(path, ".omniflow-backups");
  if (!stat(root)) mkdirSync(root);
  check(directory(root) === root);
  const target = join(root, "before-0.2-" + id);
  const existing = !!stat(target);
  const copy = existing ? target : join(root, ".pending-" + randomUUID());
  if (!existing) {
    mkdirSync(copy);
    const folder = join(copy, ".omniflow");
    mkdirSync(folder);
    database(file, (db) =>
      db.prepare("VACUUM INTO ?").run(join(folder, "workspace.db")),
    );
    copyFileSync(
      join(path, ".omniflow", "workspace.json"),
      join(folder, "workspace.json"),
    );
    writeFileSync(
      join(copy, "backup.json"),
      JSON.stringify({ id, sourceSchema: 1, created: Date.now() }),
      { flush: true, flag: "wx" },
    );
  }
  const info = metadata(copy);
  check(info.id === id);
  database(
    info.file,
    (db) => {
      verify(db, id);
      check(
        db.prepare("PRAGMA integrity_check").get()?.integrity_check === "ok",
      );
      for (const canvas of load(db, id).canvases) load(db, id, canvas.id);
      if (
        db.prepare("SELECT 1 FROM sqlite_schema WHERE name='snapshots'").get()
      ) {
        for (const row of db
          .prepare("SELECT canvas,content,background FROM snapshots")
          .iterate()) {
          check(typeof row.content === "string");
          validateDocument({
            workspaceId: id,
            canvasId: row.canvas,
            revision: 0,
            background: row.background,
            history: { current: JSON.parse(row.content), past: [], future: [] },
          });
        }
      }
    },
    true,
  );
  if (!existing) renameSync(copy, target);
}
// The first entry is the last successful selection. Only main-process dialogs supply paths.
export class WorkspaceStore {
  private entries: Entry[] = [];
  private readonly registry: string;
  private readonly defaultPath: string;
  private revision?: number;
  constructor(userData: string) {
    this.registry = join(userData, "workspaces.v1.json");
    this.defaultPath = join(directory(userData), "default-workspace");
  }
  private protectedFiles = new Set<string>();
  private write<T>(
    db: DatabaseSync,
    path: string,
    id: string,
    file: string,
    action: () => T,
  ) {
    return transaction(db, () => {
      verify(db, id);
      if (!this.protectedFiles.has(file)) {
        protectWorkspace(path, id, file);
        this.protectedFiles.add(file);
      }
      return action();
    });
  }
  private restore() {
    if (!stat(this.registry)) return;
    const data = read(this.registry);
    check(Array.isArray(data));
    this.entries = data.map((entry: unknown) => {
      check(
        record(entry) &&
          identifier(entry.id) &&
          identifier(entry.canvasId) &&
          typeof entry.path === "string" &&
          isAbsolute(entry.path),
      );
      return { id: entry.id, canvasId: entry.canvasId, path: entry.path };
    });
  }
  private select(
    path: string,
    target?: string,
    add?: Defaults,
    fallback = false,
  ): Session {
    const { id, file, workspaceLines } = metadata(path);
    const known = this.entries.find(
      (item) => item.id === id || item.path === path,
    );
    check(!known || (known.id === id && known.path === path), "conflict");
    const snapshot = database(
      file,
      (db) => {
        verify(db, id);
        if (add)
          return this.write(db, path, id, file, () =>
            load(db, id, insertCanvas(db, add)),
          );
        return load(db, id, target ?? known?.canvasId);
      },
      !add,
    );
    const entry = { id, path, canvasId: snapshot.document.canvasId };
    const entries = [entry, ...this.entries.filter((item) => item.id !== id)];
    const temp = this.registry + "." + randomUUID();
    writeFileSync(temp, JSON.stringify(entries), { flag: "wx", flush: true });
    renameSync(temp, this.registry);
    this.entries = entries;
    this.revision = snapshot.document.revision;
    const workspaces = entries.map(({ id, path }) => ({
      id,
      name: basename(path) || path,
      isDefault: path === this.defaultPath,
    }));
    return { ...snapshot, workspaces, fallback, workspaceLines };
  }
  navigate(request: Navigation, chosen?: string): Session | null {
    navigation(request);
    if (request.type === "start") {
      this.restore();
      const recent = this.entries[0];
      if (recent) {
        try {
          return this.select(recent.path);
        } catch (error) {
          if (recent.path === this.defaultPath) throw error;
        }
      }
      const path = this.defaultPath;
      if (!this.entries.some((item) => item.path === path)) {
        if (!stat(path)) mkdirSync(path);
        check(directory(path) === path);
        if (!stat(join(path, ".omniflow"))) create(path, request);
      }
      return this.select(path, undefined, undefined, !!recent);
    }
    if (request.type === "open" || request.type === "create") {
      if (!chosen) return null;
      const path = directory(chosen);
      if (request.type === "create") create(path, request);
      return this.select(path);
    }
    const entry =
      request.type === "workspace"
        ? this.entries.find((item) => item.id === request.id)
        : this.entries[0];
    check(entry && this.revision !== undefined);
    if (request.type === "workspaceLines") {
      const { id, file } = metadata(entry.path);
      check(id === entry.id && id === request.workspaceId, "conflict");
      database(file, (db) =>
        this.write(db, entry.path, id, file, () => {
          const current = metadata(entry.path);
          check(
            current.id === id &&
              (current.workspaceLines ?? null) === request.previous,
            "conflict",
          );
          if (request.value === request.previous) return;
          const target = join(entry.path, ".omniflow", "workspace.json");
          const temp = target + "." + randomUUID();
          const next = {
            ...current.meta,
            workspaceLines: request.value ?? undefined,
          };
          writeFileSync(temp, JSON.stringify(next), {
            flag: "wx",
            flush: true,
          });
          renameSync(temp, target);
        }),
      );
      return this.select(entry.path, entry.canvasId);
    }
    if (request.type === "renameCanvas") {
      check(
        entry.id === request.workspaceId &&
          request.id !== entry.canvasId &&
          identifier(request.id) &&
          name(request.name),
      );
      const { file, id } = metadata(entry.path);
      check(id === entry.id, "conflict");
      database(file, (db) =>
        this.write(db, entry.path, id, file, () => {
          const { document } = load(db, id, request.id);
          check(document.history.current.name === request.previous, "conflict");
          const history = applyTextCommand(document.history, {
            type: "rename",
            name: request.name,
          });
          if (history !== document.history)
            this.persist(db, { ...document, history });
        }),
      );
      return this.select(entry.path, entry.canvasId);
    }
    if (request.type === "recover") {
      const { file, id } = metadata(entry.path);
      check(id === entry.id, "conflict");
      const copy = database(file, (db) =>
        this.write(db, entry.path, id, file, () => {
          const row = db
            .prepare(
              "SELECT content,background FROM snapshots WHERE canvas=? AND id=?",
            )
            .get(entry.canvasId, request.id);
          check(row && typeof row.content === "string");
          const current = JSON.parse(row.content);
          const doc: unknown = {
            workspaceId: id,
            canvasId: entry.canvasId,
            revision: 0,
            background: row.background,
            history: { current, past: [], future: [] },
          };
          validateDocument(doc);
          const canvasId = randomUUID();
          const title =
            doc.history.current.name.slice(0, 216) +
            (request.zh ? " · 恢复副本 " : " · Recovered ") +
            canvasId.slice(0, 8);
          const history = {
            ...doc.history,
            current: { ...doc.history.current, id: canvasId, name: title },
          };
          db.prepare("INSERT INTO canvases VALUES (?, ?, 0, ?, ?)").run(
            canvasId,
            title,
            JSON.stringify(history),
            doc.background,
          );
          load(db, id, canvasId);
          return canvasId;
        }),
      );
      return this.select(entry.path, copy);
    }
    return this.select(
      entry.path,
      request.type === "canvas" ? request.id : undefined,
      request.type === "newCanvas" ? request : undefined,
    );
  }
  snapshots(canvas: unknown) {
    const entry = this.entries[0];
    check(entry && entry.canvasId === canvas && this.revision !== undefined);
    const { file, id } = metadata(entry.path);
    check(id === entry.id, "conflict");
    return database(
      file,
      (db) => {
        verify(db, id);
        if (
          !db
            .prepare("SELECT 1 FROM sqlite_schema WHERE name='snapshots'")
            .get()
        )
          return [];
        return db
          .prepare(
            "SELECT id,created,json_array_length(content,'$.nodes') AS count FROM snapshots WHERE canvas=? ORDER BY rowid DESC LIMIT 30",
          )
          .all(entry.canvasId)
          .map((row) => {
            check(
              identifier(row.id) &&
                typeof row.created === "number" &&
                typeof row.count === "number",
            );
            return { id: row.id, time: row.created, count: row.count };
          });
      },
      true,
    );
  }
  search(workspaceId: unknown) {
    const entry = this.entries[0];
    check(entry && this.revision !== undefined && workspaceId === entry.id);
    const { file, id } = metadata(entry.path);
    check(id === entry.id, "conflict");
    return database(
      file,
      (db) => {
        verify(db, id);
        return db
          .prepare(
            "SELECT id,name,json_extract(history,'$.current.nodes') AS nodes FROM canvases WHERE id<>? ORDER BY rowid",
          )
          .all(entry.canvasId)
          .map((row) => {
            check(
              typeof row.id === "string" &&
                typeof row.name === "string" &&
                typeof row.nodes === "string",
            );
            const items: unknown = JSON.parse(row.nodes);
            check(Array.isArray(items));
            const nodes = items.map((item) => {
              check(
                record(item) &&
                  typeof item.id === "string" &&
                  typeof item.text === "string" &&
                  (item.groupId === undefined ||
                    typeof item.groupId === "string"),
              );
              return { id: item.id, text: item.text, groupId: item.groupId };
            });
            return { id: row.id, name: row.name, nodes };
          });
      },
      true,
    );
  }
  private persist(
    db: DatabaseSync,
    value: import("../workspace").DocumentState,
  ) {
    db.exec(
      "CREATE TABLE IF NOT EXISTS snapshots(id TEXT PRIMARY KEY,canvas TEXT NOT NULL,created INTEGER NOT NULL,content TEXT NOT NULL,background TEXT NOT NULL) STRICT; CREATE INDEX IF NOT EXISTS snapshot_canvas ON snapshots(canvas)",
    );
    db.prepare(
      "INSERT INTO snapshots SELECT ?,id,?,json_extract(history,'$.current'),background FROM canvases WHERE id=? AND revision=?",
    ).run(randomUUID(), Date.now(), value.canvasId, value.revision);
    db.prepare(
      "DELETE FROM snapshots WHERE canvas=? AND rowid NOT IN (SELECT rowid FROM snapshots WHERE canvas=? ORDER BY rowid DESC LIMIT 30)",
    ).run(value.canvasId, value.canvasId);
    const result = db
      .prepare(
        `UPDATE canvases SET name=?,history=?,background=?,revision=revision+1
        WHERE id=? AND revision=?`,
      )
      .run(
        value.history.current.name,
        JSON.stringify(value.history),
        value.background,
        value.canvasId,
        value.revision,
      );
    if (result.changes !== 1) throw new WorkspaceError("conflict");
  }
  appContext(target: import("../workspace").TerminalTarget, type: string) {
    const entry = this.entries[0];
    check(
      entry &&
        entry.id === target.workspaceId &&
        entry.canvasId === target.canvasId,
      "conflict",
    );
    const { file, id } = metadata(entry.path);
    check(id === entry.id, "conflict");
    return database(
      file,
      (db) => {
        verify(db, id);
        const { document } = load(db, id, entry.canvasId);
        check(document.revision === this.revision, "conflict");
        const node = document.history.current.nodes.find(
          (n) => n.id === target.id,
        );
        check(node?.app?.type === type && node.app.version === 1);
        return {
          root: entry.path,
          node,
          nodes: document.history.current.nodes,
        };
      },
      true,
    );
  }
  save(value: unknown) {
    validateDocument(value);
    const entry = this.entries[0];
    check(
      entry &&
        value.workspaceId === entry.id &&
        value.canvasId === entry.canvasId,
    );
    check(value.revision === this.revision, "conflict");
    const { file, id } = metadata(entry.path);
    check(id === entry.id, "conflict");
    database(file, (db) =>
      this.write(db, entry.path, id, file, () => {
        this.persist(db, value);
      }),
    );
    return (this.revision = value.revision + 1);
  }
}
