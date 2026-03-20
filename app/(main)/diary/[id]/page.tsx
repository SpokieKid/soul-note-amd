export const dynamic = "force-static";
export const revalidate = 0;

import DiaryDetailPage from "./client";

export function generateStaticParams() {
  return [];
}

export default function Page() {
  return <DiaryDetailPage />;
}
