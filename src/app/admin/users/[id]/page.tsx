import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { updateUser } from "../../actions";
import { AdminHeader, Flash, type SearchParams } from "../../admin-ui";
import { UserForm } from "../user-form";

export default async function EditUser({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const { id } = await params;
  await requireAdmin(`/admin/users/${id}`);
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) notFound();
  return (
    <>
      <AdminHeader title={user.name} current="/admin/users" isAdmin />
      <Flash query={await searchParams} />
      <UserForm user={user} action={updateUser} />
    </>
  );
}
