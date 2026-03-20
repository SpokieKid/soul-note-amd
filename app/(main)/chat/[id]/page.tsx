export const dynamic = "force-static";
export const revalidate = 0;

import ChatDetailPage from "./client";

export function generateStaticParams() {
  return [];
}

export default function Page() {
  return <ChatDetailPage />;
}
