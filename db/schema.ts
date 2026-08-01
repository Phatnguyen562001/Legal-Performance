import { boolean, integer, jsonb, pgTable, text } from "drizzle-orm/pg-core";

export const tasks = pgTable("tasks", {
  id: text().primaryKey(),
  position: integer().notNull(),
  data: jsonb().notNull(),
});

export const subtasks = pgTable("subtasks", {
  id: text().primaryKey(),
  taskId: text("task_id")
    .notNull()
    .references(() => tasks.id, { onDelete: "cascade" }),
  position: integer().notNull(),
  title: text().notNull(),
  done: boolean().notNull(),
  data: jsonb().notNull(),
});

export const categories = pgTable("categories", {
  id: text().primaryKey(),
  position: integer().notNull(),
  name: text().notNull(),
  data: jsonb().notNull(),
});

export const taskTypes = pgTable("task_types", {
  id: text().primaryKey(),
  categoryId: text("category_id")
    .notNull()
    .references(() => categories.id, { onDelete: "cascade" }),
  position: integer().notNull(),
  name: text().notNull(),
  data: jsonb().notNull(),
});

export const settings = pgTable("settings", {
  key: text().primaryKey(),
  value: jsonb().notNull(),
});
