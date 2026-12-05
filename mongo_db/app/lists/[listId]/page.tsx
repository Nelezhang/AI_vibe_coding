import { TodoListEditor } from "@/components/TodoListEditor";

export default async function TodoListPage({
  params,
}: {
  params: Promise<{ listId: string }>;
}) {
  const { listId } = await params;
  return <TodoListEditor listId={listId} />;
}
