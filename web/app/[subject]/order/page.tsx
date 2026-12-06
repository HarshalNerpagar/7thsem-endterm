import type { Metadata } from "next";

import { getHubSubject } from "@/components/hub/data";
import { OrderStepper } from "@/components/hub/order-stepper";
import { getSubjects } from "@/lib/content";

export const dynamicParams = false;
export function generateStaticParams() {
  return getSubjects().map((s) => ({ subject: s.id }));
}

export const metadata: Metadata = { title: "Best order" };

// Best order for marks (Learn's default view), from subject.recommendedOrder.
export default async function OrderPage({ params }: PageProps<"/[subject]/order">) {
  const { subject } = await params;
  return <OrderStepper subject={getHubSubject(subject)} />;
}
