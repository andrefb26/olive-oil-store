import type { Metadata } from "next";
import { requireStaff } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Painel · Lagar de Azeite de Cossourado", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Each page and action checks again; this only avoids rendering the frame.
  await requireStaff("/admin");
  return <div className="shop-page admin-page">{children}</div>;
}
