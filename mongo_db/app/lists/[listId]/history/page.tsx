import { HistoryList } from "@/components/HistoryList";

export default async function ListHistoryPage({
  params,
}: {
  params: Promise<{ listId: string }>;
}) {
  const { listId } = await params;
  return <HistoryList listId={listId} />;
}
