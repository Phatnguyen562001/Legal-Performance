import type { Config } from "@netlify/functions";
import { asc, eq } from "drizzle-orm";

import { db } from "../../db/index.js";
import { categories, settings, subtasks, taskTypes, tasks } from "../../db/schema.js";

const SETTING_KEYS = new Set(["holidays", "theme", "analyticsConfiguration"]);

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

async function loadTasks() {
  const [taskRows, subtaskRows, initializationRows] = await Promise.all([
    db.select().from(tasks).orderBy(asc(tasks.position)),
    db.select().from(subtasks).orderBy(asc(subtasks.position)),
    db.select().from(settings).where(eq(settings.key, "__tasks_initialized")).limit(1),
  ]);
  if (taskRows.length === 0) return { found: initializationRows.length > 0, value: [] };

  const subtasksByTask = new Map<string, Array<Record<string, unknown>>>();
  for (const row of subtaskRows) {
    const list = subtasksByTask.get(row.taskId) || [];
    list.push({ ...(row.data as Record<string, unknown>), id: row.id, title: row.title, done: row.done });
    subtasksByTask.set(row.taskId, list);
  }

  return {
    found: true,
    value: taskRows.map((row) => ({
      ...(row.data as Record<string, unknown>),
      id: row.id,
      subtasks: subtasksByTask.get(row.id) || [],
    })),
  };
}

async function loadCategories() {
  const [categoryRows, typeRows, initializationRows] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.position)),
    db.select().from(taskTypes).orderBy(asc(taskTypes.position)),
    db.select().from(settings).where(eq(settings.key, "__categories_initialized")).limit(1),
  ]);
  if (categoryRows.length === 0) return { found: initializationRows.length > 0, value: [] };

  const typesByCategory = new Map<string, Array<Record<string, unknown>>>();
  for (const row of typeRows) {
    const list = typesByCategory.get(row.categoryId) || [];
    list.push({ ...(row.data as Record<string, unknown>), id: row.id, name: row.name });
    typesByCategory.set(row.categoryId, list);
  }

  return {
    found: true,
    value: categoryRows.map((row) => ({
      ...(row.data as Record<string, unknown>),
      id: row.id,
      name: row.name,
      subcategories: typesByCategory.get(row.id) || [],
    })),
  };
}

async function loadSetting(key: string) {
  const [row] = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  return row ? { found: true, value: row.value } : { found: false, value: null };
}

async function replaceTasks(value: unknown[]) {
  await db.transaction(async (tx) => {
    await tx.delete(subtasks);
    await tx.delete(tasks);
    await tx
      .insert(settings)
      .values({ key: "__tasks_initialized", value: true })
      .onConflictDoUpdate({ target: settings.key, set: { value: true } });

    if (value.length === 0) return;

    await tx.insert(tasks).values(
      value.map((item, position) => {
        const task = item as Record<string, unknown>;
        const { id, subtasks: nestedSubtasks, ...data } = task;
        return { id: String(id), position, data };
      })
    );

    const subtaskValues = value.flatMap((item) => {
      const task = item as Record<string, unknown>;
      const nestedSubtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
      return nestedSubtasks.map((item, position) => {
        const subtask = item as Record<string, unknown>;
        const { id, title, done, ...data } = subtask;
        return {
          id: String(id),
          taskId: String(task.id),
          position,
          title: String(title || ""),
          done: Boolean(done),
          data,
        };
      });
    });
    if (subtaskValues.length > 0) await tx.insert(subtasks).values(subtaskValues);
  });
}

async function replaceCategories(value: unknown[]) {
  await db.transaction(async (tx) => {
    await tx.delete(taskTypes);
    await tx.delete(categories);
    await tx
      .insert(settings)
      .values({ key: "__categories_initialized", value: true })
      .onConflictDoUpdate({ target: settings.key, set: { value: true } });

    if (value.length === 0) return;

    await tx.insert(categories).values(
      value.map((item, position) => {
        const category = item as Record<string, unknown>;
        const { id, name, subcategories: nestedTypes, ...data } = category;
        return { id: String(id), position, name: String(name || ""), data };
      })
    );

    const typeValues = value.flatMap((item) => {
      const category = item as Record<string, unknown>;
      const nestedTypes = Array.isArray(category.subcategories) ? category.subcategories : [];
      return nestedTypes.map((item, position) => {
        const taskType = item as Record<string, unknown>;
        const { id, name, ...data } = taskType;
        return {
          id: String(id),
          categoryId: String(category.id),
          position,
          name: String(name || ""),
          data,
        };
      });
    });
    if (typeValues.length > 0) await tx.insert(taskTypes).values(typeValues);
  });
}

async function saveSetting(key: string, value: unknown) {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } });
}

export default async function handler(req: Request) {
  try {
    const url = new URL(req.url);
    const key = url.searchParams.get("key");
    if (!key) return jsonError("A storage key is required.", 400);

    if (req.method === "GET") {
      if (key === "tasks") return Response.json(await loadTasks());
      if (key === "categories") return Response.json(await loadCategories());
      if (SETTING_KEYS.has(key)) return Response.json(await loadSetting(key));
      return jsonError("Unknown storage key.", 404);
    }

    if (req.method === "PUT") {
      const { value } = (await req.json()) as { value?: unknown };
      if (key === "tasks" || key === "categories") {
        if (!Array.isArray(value)) return jsonError("The stored value must be an array.", 400);
        if (key === "tasks") await replaceTasks(value);
        else await replaceCategories(value);
      } else if (SETTING_KEYS.has(key)) {
        await saveSetting(key, value ?? null);
      } else {
        return jsonError("Unknown storage key.", 404);
      }
      return Response.json({ ok: true });
    }

    return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, PUT" } });
  } catch (error) {
    console.error("Storage request failed", error);
    return jsonError("Storage request failed.", 500);
  }
}

export const config: Config = {
  path: "/api/storage",
};
