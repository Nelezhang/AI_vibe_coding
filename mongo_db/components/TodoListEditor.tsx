"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/client-api";
import type { TodoList } from "@/lib/types";

type Props = { listId: string };

export function TodoListEditor({ listId }: Props) {
  const router = useRouter();
  const [list, setList] = useState<TodoList | null>(null);
  const [taskText, setTaskText] = useState("");
  const [editingTitle, setEditingTitle] = useState(false);
  const [title, setTitle] = useState("");
  const [editingTask, setEditingTask] = useState<string | null>(null);
  const [editedTaskText, setEditedTaskText] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<{ list: TodoList }>(`/api/lists/${listId}`)
      .then(({ list: loaded }) => {
        if (!active) return;
        setList(loaded);
        setTitle(loaded.title);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load this list.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [listId]);

  async function mutate(path: string, method: string, body?: unknown) {
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest<{ list: TodoList }>(path, {
        method,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      setList(response.list);
      setTitle(response.list.title);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The change could not be saved.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (await mutate(`/api/lists/${listId}/tasks`, "POST", { text: taskText })) {
      setTaskText("");
    }
  }

  async function saveTitle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (await mutate(`/api/lists/${listId}`, "PATCH", { title })) {
      setEditingTitle(false);
    }
  }

  async function saveTask(event: FormEvent<HTMLFormElement>, taskId: string) {
    event.preventDefault();
    if (await mutate(`/api/lists/${listId}/tasks/${taskId}`, "PATCH", { text: editedTaskText })) {
      setEditingTask(null);
    }
  }

  async function removeList() {
    if (!window.confirm(`Delete "${list?.title}" and all of its history?`)) return;
    setBusy(true);
    try {
      await apiRequest(`/api/lists/${listId}`, { method: "DELETE" });
      router.push("/");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The list could not be deleted.");
      setBusy(false);
    }
  }

  if (loading) return <p className="loading">Opening your list…</p>;
  if (!list) {
    return (
      <section className="empty-panel">
        <p className="eyebrow">Could not open this list</p>
        <h1>We cannot find it.</h1>
        <p>{error}</p>
        <Link className="button secondary" href="/">Back to lists</Link>
      </section>
    );
  }

  return (
    <>
      <Link className="back-link" href="/">← All lists</Link>
      <div className="list-heading">
        <div>
          <p className="eyebrow">A little progress adds up</p>
          {editingTitle ? (
            <form className="title-edit-form" onSubmit={(event) => void saveTitle(event)}>
              <input aria-label="List title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} required />
              <button className="button small" type="submit" disabled={busy}>Save</button>
              <button className="button secondary small" type="button" onClick={() => { setTitle(list.title); setEditingTitle(false); }}>Cancel</button>
            </form>
          ) : (
            <h1>{list.title}</h1>
          )}
          <p className="muted">{list.tasks.filter((task) => task.completed).length} of {list.tasks.length} complete</p>
        </div>
        <div className="heading-actions">
          {!editingTitle && <button className="button secondary" type="button" onClick={() => setEditingTitle(true)}>Rename list</button>}
          <Link className="button secondary" href={`/lists/${listId}/history`}>History</Link>
          <button className="button danger" type="button" onClick={() => void removeList()} disabled={busy}>Delete</button>
        </div>
      </div>
      <section className="panel task-panel">
        <form className="task-add-form" onSubmit={(event) => void addTask(event)}>
          <input aria-label="Task description" value={taskText} onChange={(event) => setTaskText(event.target.value)} placeholder="What would you like to do?" maxLength={500} required />
          <button className="button" type="submit" disabled={busy}>+ Add task</button>
        </form>
        {error && <p className="status-message error" role="alert">{error}</p>}
        {list.tasks.length ? (
          <div className="task-list">
            {list.tasks.map((task) => (
              <div className="task-row" key={task.id}>
                {editingTask === task.id ? (
                  <form className="task-edit-form" onSubmit={(event) => void saveTask(event, task.id)}>
                    <input aria-label="Edit task" value={editedTaskText} onChange={(event) => setEditedTaskText(event.target.value)} maxLength={500} required autoFocus />
                    <button className="button small" type="submit" disabled={busy}>Save</button>
                    <button className="button secondary small" type="button" onClick={() => setEditingTask(null)}>Cancel</button>
                  </form>
                ) : (
                  <>
                    <input
                      className="task-check"
                      type="checkbox"
                      aria-label={`Mark ${task.text} ${task.completed ? "incomplete" : "complete"}`}
                      checked={task.completed}
                      disabled={busy}
                      onChange={(event) => void mutate(`/api/lists/${listId}/tasks/${task.id}`, "PATCH", { completed: event.target.checked })}
                    />
                    <span className={`task-text${task.completed ? " completed" : ""}`}>{task.text}</span>
                    <div className="task-actions">
                      <button className="icon-button" type="button" aria-label={`Edit ${task.text}`} disabled={busy} onClick={() => { setEditingTask(task.id); setEditedTaskText(task.text); }}>✎</button>
                      <button className="icon-button danger" type="button" aria-label={`Remove ${task.text}`} disabled={busy} onClick={() => void mutate(`/api/lists/${listId}/tasks/${task.id}`, "DELETE")}>×</button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="task-empty">Nothing on the list yet. Add your first task above.</p>
        )}
      </section>
    </>
  );
}
