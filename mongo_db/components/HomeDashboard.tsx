"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type MouseEvent } from "react";
import { apiRequest } from "@/lib/client-api";
import type { SearchResult, TodoList } from "@/lib/types";

export function HomeDashboard() {
  const [lists, setLists] = useState<TodoList[]>([]);
  const [title, setTitle] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchMode, setSearchMode] = useState<"ai" | "basic" | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [searchMessage, setSearchMessage] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<{ lists: TodoList[] }>("/api/lists")
      .then((response) => {
        if (active) setLists(response.lists);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load your lists.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function createList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest<{ list: TodoList }>("/api/lists", {
        method: "POST",
        body: JSON.stringify({ title }),
      });
      setLists((current) => [response.list, ...current]);
      setTitle("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create the list.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteList(event: MouseEvent<HTMLButtonElement>, id: string, name: string) {
    event.preventDefault();
    event.stopPropagation();
    if (!window.confirm(`Delete "${name}" and its history?`)) return;
    setBusy(true);
    try {
      await apiRequest(`/api/lists/${id}`, { method: "DELETE" });
      setLists((current) => current.filter((list) => list.id !== id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete the list.");
    } finally {
      setBusy(false);
    }
  }

  async function search(mode: "ai" | "basic") {
    setBusy(true);
    setError("");
    setSearchMessage("");
    setResults([]);
    setSearchMode(mode);
    try {
      const response = await apiRequest<{ results: SearchResult[] }>(
        `/api/search/${mode}`,
        { method: "POST", body: JSON.stringify({ query }) },
      );
      setResults(response.results);
      setSearchMessage(response.results.length ? "" : "No matching tasks found.");
    } catch (reason) {
      setSearchMessage(reason instanceof Error ? reason.message : "Search is unavailable.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="dashboard-hero">
        <p className="eyebrow">A little more focus, every day</p>
        <h1>Make room for what matters.</h1>
        <p className="lead">Gather your tasks, find a gentle rhythm, and keep track of how your plans change.</p>
        <div className="hero-actions">
          <a className="button secondary" href="#your-lists">Explore your lists ↓</a>
        </div>
        <form className="search-panel" onSubmit={(event) => { event.preventDefault(); void search("ai"); }}>
          <input
            aria-label="Search tasks in natural language"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try “things to prepare for class”…"
            maxLength={200}
            required
          />
          <div className="search-controls">
            <button className="button" type="submit" disabled={busy}>
              {busy && searchMode === "ai" ? "Searching…" : "✦ AI search"}
            </button>
            <button
              className="button secondary"
              type="button"
              disabled={busy || !query.trim()}
              onClick={() => void search("basic")}
            >
              Basic search
            </button>
          </div>
        </form>
        <p className="search-note">AI search understands meaning. Basic search matches words directly.</p>
        {(searchMessage || results.length > 0) && (
          <div className="search-results" aria-live="polite">
            {searchMessage && <p className={searchMessage.startsWith("No matching") ? "status-message" : "status-message error"}>{searchMessage}</p>}
            {results.map((result) => (
              <div className="result-row" key={`${result.listId}-${result.task.id}`}>
                <span>
                  {result.task.text}
                  <span className="result-list">{result.listTitle}</span>
                </span>
                <Link href={`/lists/${result.listId}`}>Open list →</Link>
              </div>
            ))}
          </div>
        )}
      </section>

      <section id="your-lists">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Your workspace</p>
            <h2>Your lists</h2>
          </div>
          <span className="muted">{lists.length} {lists.length === 1 ? "list" : "lists"}</span>
        </div>
        <form className="task-add-form" onSubmit={(event) => void createList(event)}>
          <input
            aria-label="New list title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Name a new list…"
            maxLength={100}
            required
          />
          <button className="button" type="submit" disabled={busy}>+ New list</button>
        </form>
        {error && <p className="status-message error" role="alert">{error}</p>}
        {loading ? (
          <p className="loading">Loading your lists…</p>
        ) : lists.length ? (
          <div className="list-grid">
            {lists.map((list) => {
              const remaining = list.tasks.filter((task) => !task.completed).length;
              return (
                <article className="list-card" key={list.id}>
                  <div className="card-topline">
                    <span className="card-symbol" aria-hidden="true">☷</span>
                    <button
                      className="icon-button danger"
                      type="button"
                      aria-label={`Delete ${list.title}`}
                      disabled={busy}
                      onClick={(event) => void deleteList(event, list.id, list.title)}
                    >×</button>
                  </div>
                  <Link className="list-card-link" href={`/lists/${list.id}`}>
                    <h3>{list.title}</h3>
                    <p className="task-count">{remaining} to do · {list.tasks.length} total</p>
                    <span className="card-arrow" aria-hidden="true">Open list ↗</span>
                  </Link>
                </article>
              );
            })}
          </div>
        ) : (
          <section className="empty-panel">
            <h2>Your first list is a blank page.</h2>
            <p>Create a list above, then start adding small steps.</p>
          </section>
        )}
      </section>
    </>
  );
}
