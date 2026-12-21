"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { OrderStatus, Role, ShippingZone } from "@prisma/client";
import { audit } from "@/lib/server/audit";
import { requireAdmin, requireStaff } from "@/lib/server/auth";
import { INVOICE_SENT_ACTION } from "@/lib/server/withdrawal";
import { notify } from "@/lib/server/notifications";
import { hashPassword, MIN_PASSWORD_LENGTH } from "@/lib/server/password";
import { prisma } from "@/lib/server/prisma";
import { checkRoleChange, ROLES } from "@/lib/server/roles";
import { revokeSessions } from "@/lib/server/session";
import {
  freeShippingKey,
  saveSetting,
  SETTING_EXTRA_KG,
  SETTING_FALLBACK_COST,
  ZONES,
} from "@/lib/server/shipping";
import { releaseStock } from "@/lib/server/stock";
import { CARRIER_IDS } from "@/lib/shop/carriers";
import { toCents } from "@/lib/shop/money";
import { normalizePhone } from "@/lib/shop/validation";

// Every action re-checks the role: a guard on the page does not protect the
// actions it renders. Errors come back to the page as ?error=… (staff only),
// written "português | English" and split by Flash.

const ORDER_STATUSES: OrderStatus[] = [
  "PENDING",
  "PAID",
  "PREPARING",
  "READY_FOR_PICKUP",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
];

function back(path: string, params: Record<string, string>): never {
  const query = new URLSearchParams(params).toString();
  redirect(`${path}?${query}`);
}

const firstError = (error: z.ZodError) => error.issues[0]?.message ?? "Dados inválidos. | Invalid data.";
const entries = (form: FormData) => Object.fromEntries(form.entries());
const isChecked = (form: FormData, key: string) => form.get(key) === "on";

// --- Orders (ADMIN + STAFF) ---------------------------------------------------

export async function setOrderStatus(form: FormData) {
  const actor = await requireStaff();
  const id = String(form.get("id") ?? "");
  const path = `/admin/orders/${id}`;
  const status = String(form.get("status") ?? "") as OrderStatus;
  if (!ORDER_STATUSES.includes(status)) back(path, { error: "Estado inválido. | Invalid status." });

  const before = await prisma.order.findUnique({ where: { id }, include: { lines: true } });
  if (!before) back("/admin/orders", { error: "Encomenda não encontrada. | Order not found." });

  // SHIPPED needs a carrier and tracking code, or the shipping email goes out
  // without the one thing it is for. The shipping form does both in one step.
  if (status === "SHIPPED" && !before.trackingCode) {
    back(path, { error: "Para marcar como enviada, use o formulário de expedição com a transportadora e o código de rastreio. | To mark as shipped, use the shipment form with the carrier and tracking code." });
  }

  const releasing = ["CANCELLED", "FAILED"].includes(status) && !["CANCELLED", "FAILED"].includes(before.status);
  const order = await prisma.$transaction(async (tx) => {
    // Cancelling returns the stock, or a cancelled order keeps blocking bottles.
    if (releasing) await releaseStock(tx, before.lines);
    return tx.order.update({
      where: { id },
      data: { status, deliveredAt: status === "DELIVERED" ? new Date() : before.deliveredAt },
    });
  });

  await audit(actor, "ORDER_STATUS", id, { number: before.number, from: before.status, to: status });

  if (status === "READY_FOR_PICKUP" && before.status !== "READY_FOR_PICKUP") {
    await notify("READY_FOR_PICKUP", { order });
  }

  revalidatePath(path);
  back(path, { ok: "Estado atualizado. | Status updated." });
}

const shipSchema = z.object({
  carrier: z.enum(CARRIER_IDS as [string, ...string[]], { message: "Escolha a transportadora. | Choose the carrier." }),
  // No spaces: a code copied from the carrier's site usually has them and then finds nothing.
  trackingCode: z
    .string()
    .trim()
    .min(3, "Indique o código de rastreio. | Enter the tracking code.")
    .max(60)
    .transform((v) => v.replace(/\s+/g, "")),
});

/** Carrier + tracking code + SHIPPED + customer notified, in one step on purpose. */
export async function shipOrder(form: FormData) {
  const actor = await requireStaff();
  const id = String(form.get("id") ?? "");
  const path = `/admin/orders/${id}`;
  const parsed = shipSchema.safeParse(entries(form));
  if (!parsed.success) back(path, { error: firstError(parsed.error) });

  const before = await prisma.order.findUnique({ where: { id } });
  if (!before) back("/admin/orders", { error: "Encomenda não encontrada. | Order not found." });

  const order = await prisma.order.update({
    where: { id },
    data: {
      carrier: parsed.data.carrier,
      trackingCode: parsed.data.trackingCode,
      status: "SHIPPED",
      shippedAt: before.shippedAt ?? new Date(),
    },
  });

  await audit(actor, "ORDER_SHIPPED", id, { number: order.number, ...parsed.data });
  // Never throws: an SMS failure must not undo the shipment.
  await notify("ORDER_SHIPPED", { order });

  revalidatePath(path);
  back(path, { ok: "Expedição registada e cliente avisado. | Shipment recorded and customer notified." });
}

// --- Admin only ----------------------------------------------------------------

/**
 * Records a refund made OUTSIDE the shop: in the Ifthenpay backoffice (MB WAY,
 * card) or by bank transfer (Multibanco). Recording only: no money moves here.
 * shortcut: manual until Ifthenpay's refund API (POST /v2/payments/refund) is
 * tested with their test keys; its sample reply does not say what success is.
 */
export async function refundOrder(form: FormData) {
  const actor = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const path = `/admin/orders/${id}`;

  const payment = await prisma.payment.findFirst({
    where: { orderId: id, status: { in: ["PAID", "PARTIALLY_REFUNDED"] } },
    orderBy: { createdAt: "desc" },
  });
  if (!payment) back(path, { error: "Esta encomenda não tem um pagamento concluído. | This order has no completed payment." });

  const remaining = payment.amountCents - payment.refundedCents;
  const raw = String(form.get("amount") ?? "").trim();
  const requested = raw ? toCents(raw) : remaining;
  if (!Number.isFinite(requested) || requested <= 0) back(path, { error: "Montante inválido. | Invalid amount." });
  const refunded = payment.refundedCents + Math.min(requested, remaining);
  const status = refunded >= payment.amountCents ? "REFUNDED" : "PARTIALLY_REFUNDED";

  await prisma.$transaction([
    prisma.payment.update({ where: { id: payment.id }, data: { status, refundedCents: refunded } }),
    ...(status === "REFUNDED" ? [prisma.order.update({ where: { id }, data: { status: "REFUNDED" } })] : []),
  ]);
  await audit(actor, "PAYMENT_REFUND", id, { paymentId: payment.id, amount: refunded - payment.refundedCents });
  revalidatePath(path);
  back(path, { ok: "Reembolso registado. | Refund recorded." });
}

/**
 * Invoices are issued by hand in ATOMgest and emailed to the customer. This
 * only records that it was done, so the order list shows what is missing.
 */
export async function markInvoiceSent(form: FormData) {
  const actor = await requireStaff();
  const id = String(form.get("id") ?? "");
  const path = `/admin/orders/${id}`;
  const number = String(form.get("invoiceNumber") ?? "").trim().slice(0, 40);
  if (!number) back(path, { error: "Indique o número da fatura. | Enter the invoice number." });
  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) back(path, { error: "Encomenda não encontrada. | Order not found." });

  await audit(actor, INVOICE_SENT_ACTION, id, { number: order.number, invoiceNumber: number });
  revalidatePath(path);
  back(path, { ok: `Fatura ${number} registada como enviada. | Invoice ${number} recorded as sent.` });
}

// --- Products ------------------------------------------------------------------

const productSchema = z.object({
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/, "Use apenas minúsculas, números e hífens no identificador. | Use only lowercase letters, numbers and hyphens in the identifier."),
  name: z.string().trim().min(2, "Indique o nome. | Enter the name.").max(120),
  nameEn: z.string().trim().min(2, "Indique o nome em inglês. | Enter the English name.").max(120),
  volume: z.string().trim().min(1, "Indique o volume. | Enter the volume.").max(40),
  price: z.string().trim().regex(/^\d+([.,]\d{1,2})?$/, "Preço inválido (ex.: 9,50). | Invalid price (e.g. 9.50)."),
  weightGrams: z.coerce.number().int().min(1, "Indique o peso em gramas. | Enter the weight in grams.").max(50000),
  stock: z.coerce.number().int().min(0, "O stock não pode ser negativo. | Stock cannot be negative.").max(1_000_000).default(0),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
});

function productData(form: FormData) {
  const parsed = productSchema.safeParse(entries(form));
  if (!parsed.success) return { error: firstError(parsed.error) } as const;
  const d = parsed.data;
  return {
    data: {
      slug: d.slug,
      name: d.name,
      nameEn: d.nameEn,
      volume: d.volume,
      priceCents: toCents(d.price),
      weightGrams: d.weightGrams,
      stock: d.stock,
      sortOrder: d.sortOrder,
      available: isChecked(form, "available"),
      manageStock: isChecked(form, "manageStock"),
    },
  } as const;
}

export async function createProduct(form: FormData) {
  const actor = await requireAdmin();
  const result = productData(form);
  if ("error" in result) back("/admin/products/new", { error: result.error! });
  if (await prisma.product.findUnique({ where: { slug: result.data.slug } })) {
    back("/admin/products/new", { error: "Já existe um produto com esse identificador. | A product with that identifier already exists." });
  }
  const product = await prisma.product.create({ data: result.data });
  await audit(actor, "PRODUCT_CREATED", product.id, { slug: product.slug });
  revalidatePath("/product");
  back("/admin/products", { ok: "Produto criado. | Product created." });
}

export async function updateProduct(form: FormData) {
  const actor = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const result = productData(form);
  if ("error" in result) back(`/admin/products/${id}`, { error: result.error! });

  const before = await prisma.product.findUnique({ where: { id } });
  if (!before) back("/admin/products", { error: "Produto não encontrado. | Product not found." });
  const clash = await prisma.product.findFirst({ where: { slug: result.data.slug, id: { not: id } } });
  if (clash) back(`/admin/products/${id}`, { error: "Já existe outro produto com esse identificador. | Another product already has that identifier." });

  await prisma.product.update({ where: { id }, data: result.data });
  await audit(actor, "PRODUCT_UPDATED", id, {
    slug: result.data.slug,
    price: before.priceCents === result.data.priceCents ? undefined : { from: before.priceCents, to: result.data.priceCents },
    stock: before.stock === result.data.stock ? undefined : { from: before.stock, to: result.data.stock },
  });
  revalidatePath("/product");
  back("/admin/products", { ok: "Produto guardado. Os preços só afetam encomendas novas. | Product saved. Prices only affect new orders." });
}

export async function deleteProduct(form: FormData) {
  const actor = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const product = await prisma.product.findUnique({ where: { id }, include: { _count: { select: { lines: true } } } });
  if (!product) back("/admin/products", { error: "Produto não encontrado. | Product not found." });

  if (product._count.lines > 0) {
    // Already sold: taken off sale but kept for the order history.
    await prisma.product.update({ where: { id }, data: { available: false } });
  } else {
    await prisma.product.delete({ where: { id } });
  }
  await audit(actor, "PRODUCT_REMOVED", id, { slug: product.slug, kept: product._count.lines > 0 });
  revalidatePath("/product");
  back("/admin/products", { ok: product._count.lines > 0 ? "O produto já foi vendido: foi retirado da loja em vez de apagado. | This product has already been sold: it was removed from the shop instead of deleted." : "Produto apagado. | Product deleted." });
}

// --- Users ----------------------------------------------------------------------

const userSchema = z.object({
  name: z.string().trim().min(2, "Indique o nome. | Enter the name.").max(120),
  email: z.string().trim().toLowerCase().email("Email inválido. | Invalid email."),
  role: z.enum(ROLES as [Role, ...Role[]]),
  phone: z.string().trim().max(40).optional().default(""),
  password: z.string().max(200).optional().default(""),
});

export async function createUser(form: FormData) {
  const actor = await requireAdmin();
  const parsed = userSchema.safeParse(entries(form));
  if (!parsed.success) back("/admin/users/new", { error: firstError(parsed.error) });
  const d = parsed.data;
  if (d.role === "ADMIN") back("/admin/users/new", { error: "Não é possível criar contas de administrador. | Administrator accounts cannot be created here." });
  if (d.password.length < MIN_PASSWORD_LENGTH) back("/admin/users/new", { error: `A password tem de ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres. | The password must have at least ${MIN_PASSWORD_LENGTH} characters.` });
  if (await prisma.user.findUnique({ where: { email: d.email } })) back("/admin/users/new", { error: "Já existe uma conta com este email. | An account with this email already exists." });

  const user = await prisma.user.create({
    data: { name: d.name, email: d.email, role: d.role, phone: normalizePhone(d.phone), passwordHash: await hashPassword(d.password), emailVerifiedAt: new Date() },
  });
  await audit(actor, "USER_CREATED", user.id, { email: user.email, role: user.role });
  back("/admin/users", { ok: "Utilizador criado. | User created." });
}

export async function updateUser(form: FormData) {
  const actor = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const path = `/admin/users/${id}`;
  const parsed = userSchema.safeParse(entries(form));
  if (!parsed.success) back(path, { error: firstError(parsed.error) });
  const d = parsed.data;
  if (d.password && d.password.length < MIN_PASSWORD_LENGTH) back(path, { error: `A password tem de ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres. | The password must have at least ${MIN_PASSWORD_LENGTH} characters.` });

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) back("/admin/users", { error: "Utilizador não encontrado. | User not found." });
  const active = form.get("active") === "1";

  const roleError = await checkRoleChange({ target, newRole: d.role, newActive: active, actorId: actor.id });
  if (roleError) back(path, { error: roleError });
  if (await prisma.user.findFirst({ where: { email: d.email, id: { not: id } } })) back(path, { error: "Já existe outra conta com este email. | Another account already uses this email." });

  const passwordHash = d.password ? await hashPassword(d.password) : undefined;
  await prisma.user.update({
    where: { id },
    data: { name: d.name, email: d.email, role: d.role, phone: normalizePhone(d.phone), active, ...(passwordHash ? { passwordHash } : {}) },
  });

  // Open sessions were authorised under the old role/password/state.
  if (passwordHash || !active || target.role !== d.role) await revokeSessions(id);

  await audit(actor, "USER_UPDATED", id, {
    email: d.email,
    role: target.role === d.role ? undefined : { from: target.role, to: d.role },
    active: target.active === active ? undefined : active,
    passwordChanged: passwordHash ? true : undefined,
  });
  back("/admin/users", { ok: "Utilizador guardado. | User saved." });
}

/** One-click role change from the list. Same rules as the edit form. */
export async function setUserRole(form: FormData) {
  const actor = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const role = String(form.get("role") ?? "") as Role;
  if (!ROLES.includes(role)) back("/admin/users", { error: "Papel inválido. | Invalid role." });

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) back("/admin/users", { error: "Utilizador não encontrado. | User not found." });
  const roleError = await checkRoleChange({ target, newRole: role, newActive: target.active, actorId: actor.id });
  if (roleError) back("/admin/users", { error: roleError });

  if (target.role !== role) {
    await prisma.user.update({ where: { id }, data: { role } });
    await revokeSessions(id);
    await audit(actor, "USER_ROLE", id, { email: target.email, from: target.role, to: role });
  }
  back("/admin/users", { ok: "Papel atualizado. | Role updated." });
}

export async function deleteUser(form: FormData) {
  const actor = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const target = await prisma.user.findUnique({ where: { id }, include: { _count: { select: { orders: true } } } });
  if (!target) back("/admin/users", { error: "Utilizador não encontrado. | User not found." });

  // Deleting takes an admin out just like demoting, so the same guard applies.
  const roleError = await checkRoleChange({ target, newRole: target.role, newActive: false, actorId: actor.id });
  if (roleError) back("/admin/users", { error: target.id === actor.id ? "Não pode apagar a sua própria conta. | You cannot delete your own account." : roleError });

  if (target._count.orders > 0) {
    // Deleting would orphan the order history: deactivate instead.
    await prisma.user.update({ where: { id }, data: { active: false } });
  } else {
    await prisma.user.delete({ where: { id } });
  }
  await revokeSessions(id).catch(() => {});
  await audit(actor, "USER_REMOVED", id, { email: target.email, deactivated: target._count.orders > 0 });
  back("/admin/users", { ok: target._count.orders > 0 ? "A conta tem encomendas: foi desativada em vez de apagada. | The account has orders: it was deactivated instead of deleted." : "Utilizador apagado. | User deleted." });
}

// --- Shipping settings -----------------------------------------------------------

const money = z.string().trim().regex(/^\d+([.,]\d{1,2})?$/, "Valor inválido (ex.: 5,00). | Invalid amount (e.g. 5.00).");

export async function saveShippingSettings(form: FormData) {
  const actor = await requireAdmin();
  const schema = z.object({
    fallbackCost: money,
    extraPerKg: money,
    ...Object.fromEntries(ZONES.map((zone) => [`free${zone}`, money.or(z.literal(""))])),
  });
  const parsed = schema.safeParse(entries(form));
  if (!parsed.success) back("/admin/settings", { error: firstError(parsed.error) });
  const d = parsed.data;

  await saveSetting(SETTING_FALLBACK_COST, toCents(d.fallbackCost), "Custo de envio de recurso, usado quando não há escalões.");
  await saveSetting(SETTING_EXTRA_KG, toCents(d.extraPerKg), "Suplemento por quilo acima do escalão mais alto.");
  for (const zone of ZONES) {
    const value = (d as Record<string, string>)[`free${zone}`];
    await saveSetting(freeShippingKey(zone), value ? toCents(value) : 0, `Compra mínima para envio grátis (${zone}). 0 = desligado.`);
  }
  await audit(actor, "SHIPPING_SETTINGS", null, d);
  back("/admin/settings", { ok: "Definições guardadas. Só afetam encomendas novas. | Settings saved. They only affect new orders." });
}

export async function saveShippingRate(form: FormData) {
  const actor = await requireAdmin();
  const schema = z.object({
    zone: z.enum(ZONES as [ShippingZone, ...ShippingZone[]]),
    maxWeightGrams: z.coerce.number().int().min(1, "Indique o peso máximo. | Enter the maximum weight.").max(100000),
    cost: money,
  });
  const parsed = schema.safeParse(entries(form));
  if (!parsed.success) back("/admin/settings", { error: firstError(parsed.error) });
  const { zone, maxWeightGrams } = parsed.data;
  const costCents = toCents(parsed.data.cost);

  // Same zone + weight is a correction of that bracket, not a new row.
  await prisma.shippingRate.upsert({
    where: { zone_maxWeightGrams: { zone, maxWeightGrams } },
    update: { costCents, active: true },
    create: { zone, maxWeightGrams, costCents },
  });
  await audit(actor, "SHIPPING_RATE_SAVED", null, { zone, maxWeightGrams, costCents });
  back("/admin/settings", { ok: "Escalão guardado. | Bracket saved." });
}

export async function deleteShippingRate(form: FormData) {
  const actor = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const rate = await prisma.shippingRate.findUnique({ where: { id } });
  if (!rate) back("/admin/settings", { error: "Escalão não encontrado. | Bracket not found." });
  await prisma.shippingRate.delete({ where: { id } });
  await audit(actor, "SHIPPING_RATE_DELETED", id, { zone: rate.zone, maxWeightGrams: rate.maxWeightGrams });
  back("/admin/settings", { ok: "Escalão apagado. | Bracket deleted." });
}
