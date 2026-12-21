import { T } from "@/components/lang-provider";
import { requireAdmin } from "@/lib/server/auth";
import { createUser } from "../../actions";
import { AdminHeader, Flash, type SearchParams } from "../../admin-ui";
import { UserForm } from "../user-form";

export default async function NewUser({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin("/admin/users/new");
  return (
    <>
      <AdminHeader title={<T pt="Novo utilizador" en="New user" />} current="/admin/users" isAdmin />
      <Flash query={await searchParams} />
      <UserForm action={createUser} />
    </>
  );
}
