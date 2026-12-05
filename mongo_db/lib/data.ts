import {
  ObjectId,
  type Collection,
  type Db,
  type WithId,
} from "mongodb";
import { getDatabase } from "./mongodb";
import type { ListSnapshot, Preferences, Task, TodoList } from "./types";
import { DEFAULT_PREFERENCES } from "./types";

type StoredTask = Omit<Task, "createdAt"> & { createdAt: Date };
type StoredList = {
  title: string;
  tasks: StoredTask[];
  createdAt: Date;
  updatedAt: Date;
};
type StoredSnapshot = {
  listId: ObjectId;
  title: string;
  tasks: StoredTask[];
  savedAt: Date;
};
type StoredPreferences = {
  _id: string;
  font: Preferences["font"];
  color: Preferences["color"];
  updatedAt: Date;
};

async function lists(db: Db): Promise<Collection<StoredList>> {
  return db.collection<StoredList>("todoLists");
}

export function parseObjectId(value: string): ObjectId | null {
  return /^[a-f\d]{24}$/i.test(value) ? new ObjectId(value) : null;
}

export function serializeTask(task: StoredTask): Task {
  return { ...task, createdAt: task.createdAt.toISOString() };
}

export function serializeList(list: WithId<StoredList>): TodoList {
  return {
    id: list._id.toHexString(),
    title: list.title,
    tasks: list.tasks.map(serializeTask),
    createdAt: list.createdAt.toISOString(),
    updatedAt: list.updatedAt.toISOString(),
  };
}

function serializeSnapshot(snapshot: WithId<StoredSnapshot>): ListSnapshot {
  return {
    id: snapshot._id.toHexString(),
    listId: snapshot.listId.toHexString(),
    title: snapshot.title,
    tasks: snapshot.tasks.map(serializeTask),
    savedAt: snapshot.savedAt.toISOString(),
  };
}

export async function getLists(): Promise<TodoList[]> {
  const db = await getDatabase();
  const found = await (await lists(db)).find().sort({ updatedAt: -1 }).toArray();
  return found.map(serializeList);
}

export async function getList(id: ObjectId): Promise<TodoList | null> {
  const db = await getDatabase();
  const found = await (await lists(db)).findOne({ _id: id });
  return found ? serializeList(found) : null;
}

export async function createList(title: string): Promise<TodoList> {
  const db = await getDatabase();
  const now = new Date();
  const list: StoredList = { title, tasks: [], createdAt: now, updatedAt: now };
  const result = await (await lists(db)).insertOne(list);
  return serializeList({ ...list, _id: result.insertedId });
}

async function saveSnapshot(db: Db, list: WithId<StoredList>): Promise<void> {
  await db.collection<StoredSnapshot>("listHistory").insertOne({
    listId: list._id,
    title: list.title,
    tasks: list.tasks,
    savedAt: new Date(),
  });
}

export async function updateList(
  id: ObjectId,
  change: { title?: string; tasks?: Task[] },
): Promise<TodoList | null> {
  const db = await getDatabase();
  const collection = await lists(db);
  const current = await collection.findOne({ _id: id });
  if (!current) return null;
  await saveSnapshot(db, current);
  const update: Partial<StoredList> = { updatedAt: new Date() };
  if (change.title !== undefined) update.title = change.title;
  if (change.tasks !== undefined) {
    update.tasks = change.tasks.map((task) => ({
      ...task,
      createdAt: new Date(task.createdAt),
    }));
  }
  await collection.updateOne({ _id: id }, { $set: update });
  const updated = await collection.findOne({ _id: id });
  return updated ? serializeList(updated) : null;
}

export async function addTask(id: ObjectId, task: Task): Promise<TodoList | null> {
  const db = await getDatabase();
  const collection = await lists(db);
  const current = await collection.findOne({ _id: id });
  if (!current) return null;
  await saveSnapshot(db, current);
  await collection.updateOne(
    { _id: id },
    {
      $push: {
        tasks: {
          ...task,
          createdAt: new Date(task.createdAt),
        },
      },
      $set: { updatedAt: new Date() },
    },
  );
  const updated = await collection.findOne({ _id: id });
  return updated ? serializeList(updated) : null;
}

export async function changeTask(
  listId: ObjectId,
  taskId: string,
  change: { text?: string; completed?: boolean },
  remove = false,
): Promise<TodoList | null> {
  const db = await getDatabase();
  const collection = await lists(db);
  const current = await collection.findOne({ _id: listId });
  if (!current) return null;
  if (!current.tasks.some((task) => task.id === taskId)) return null;
  await saveSnapshot(db, current);
  const tasks = remove
    ? current.tasks.filter((task) => task.id !== taskId)
    : current.tasks.map((task) => (task.id === taskId ? { ...task, ...change } : task));
  await collection.updateOne(
    { _id: listId },
    { $set: { tasks, updatedAt: new Date() } },
  );
  const updated = await collection.findOne({ _id: listId });
  return updated ? serializeList(updated) : null;
}

export async function deleteList(id: ObjectId): Promise<boolean> {
  const db = await getDatabase();
  const collection = await lists(db);
  const current = await collection.findOne({ _id: id }, { projection: { _id: 1 } });
  if (!current) return false;
  await db.collection("listHistory").deleteMany({ listId: id });
  const result = await collection.deleteOne({ _id: id });
  return result.deletedCount === 1;
}

export async function getHistory(listId: ObjectId): Promise<ListSnapshot[]> {
  const db = await getDatabase();
  const snapshots = await db
    .collection<StoredSnapshot>("listHistory")
    .find({ listId })
    .sort({ savedAt: -1 })
    .toArray();
  return snapshots.map(serializeSnapshot);
}

export async function getPreferences(): Promise<Preferences> {
  const db = await getDatabase();
  const preferences = await db.collection<StoredPreferences>("preferences").findOne({
    _id: "default",
  });
  if (!preferences) return DEFAULT_PREFERENCES;
  return {
    font: preferences.font,
    color: preferences.color,
    updatedAt: preferences.updatedAt.toISOString(),
  };
}

export async function savePreferences(
  values: Pick<Preferences, "font" | "color">,
): Promise<Preferences> {
  const db = await getDatabase();
  const updatedAt = new Date();
  await db.collection<StoredPreferences>("preferences").updateOne(
    { _id: "default" },
    { $set: { ...values, updatedAt } },
    { upsert: true },
  );
  return { ...values, updatedAt: updatedAt.toISOString() };
}

export async function searchTasks(terms: string[]): Promise<
  { task: Task; listId: string; listTitle: string; score: number }[]
> {
  const db = await getDatabase();
  const cleanTerms = [...new Set(terms.map((term) => term.trim()).filter(Boolean))].slice(0, 8);
  if (cleanTerms.length === 0) return [];
  const listsFound = await (await lists(db)).find().toArray();
  const results: { task: Task; listId: string; listTitle: string; score: number }[] = [];
  for (const list of listsFound) {
    for (const task of list.tasks) {
      const haystack = `${task.text} ${list.title}`.toLocaleLowerCase();
      const matched = cleanTerms.filter((term) => haystack.includes(term.toLocaleLowerCase()));
      if (matched.length) {
        results.push({
          task: serializeTask(task),
          listId: list._id.toHexString(),
          listTitle: list.title,
          score: matched.length,
        });
      }
    }
  }
  return results.sort((a, b) => b.score - a.score).slice(0, 30);
}
