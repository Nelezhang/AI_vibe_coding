"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/client-api";
import type { ListSnapshot } from "@/lib/types";

export function HistoryList({ listId }: { listId: string }) {
  const [history, setHistory] = useState<ListSnapshot[]>([]);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ history: ListSnapshot[] }>(`/api/lists/${listId}/history`),
      apiRequest<{ list: { title: string } }>(`/api/lists/${listId}`),
    ])
      .then(([historyResponse, listResponse]) => {
        if (!active) return;
        setHistory(historyResponse.history);
        setTitle(listResponse.list.title);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load history.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [listId]);

  if (loading) return <p className="loading">Loading list history…</p>;
  if (error) {
    return (
      <section className="empty-panel">
        <p className="eyebrow">History unavailable</p>
        <h1>We cannot load this history.</h1>
        <p>{error}</p>
        <Link className="button secondary" href={`/lists/${listId}`}>Back to list</Link>
      </section>
    );
  }

  return (
    <>
      <Link className="back-link" href={`/lists/${listId}`}>← Back to {title}</Link>
      <p className="eyebrow">Saved before each change</p>
      <h1>List history</h1>
      <p className="lead">Review earlier versions of <strong>{title}</strong>. History is saved automatically when you make a change.</p>
      <div className="section-heading"><h2>Earlier versions</h2><span className="muted">{history.length} saved</span></div>
      {history.length ? (
        <div className="history-list">
          {history.map((snapshot) => (
            <article className="history-card" key={snapshot.id}>
              <h2>{snapshot.title}</h2>
              <time dateTime={snapshot.savedAt}>{new Date(snapshot.savedAt).toLocaleString()}</time>
              {snapshot.tasks.length ? (
                <ul className="history-tasks">
                  {snapshot.tasks.map((task) => <li className={task.completed ? "done" : ""} key={task.id}>{task.text}</li>)}
                </ul>
              ) : <p className="status-message">This version had no tasks.</p>}
            </article>
          ))}
        </div>
      ) : (
        <section className="empty-panel">
          <h2>No earlier versions yet.</h2>
          <p>After you change this list, its previous version will appear here.</p>
        </section>
      )}
    </>
  );
}
