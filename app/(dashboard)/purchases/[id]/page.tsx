import PurchaseDetailsClient from "./PurchaseDetailsClient";

// The id comes from the URL and the data comes from the API,
// so this screen must render on each request.
export const instant = false;

export default async function PurchaseDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <PurchaseDetailsClient id={id} />;
}
