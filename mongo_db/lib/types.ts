export type Task = {
  id: string;
  text: string;
  completed: boolean;
  createdAt: string;
};

export type TodoList = {
  id: string;
  title: string;
  tasks: Task[];
  createdAt: string;
  updatedAt: string;
};

export type ListSnapshot = {
  id: string;
  listId: string;
  title: string;
  tasks: Task[];
  savedAt: string;
};

export type Preferences = {
  font: "system" | "serif" | "mono";
  color: "sage" | "ocean" | "plum";
  updatedAt: string;
};

export type SearchResult = {
  task: Task;
  listId: string;
  listTitle: string;
};

export type ApiError = {
  error: string;
};

export const DEFAULT_PREFERENCES: Preferences = {
  font: "system",
  color: "sage",
  updatedAt: new Date(0).toISOString(),
};

