// @vitest-environment node
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createBill, deleteBill, getBill, payBill, undoBillPayment } from "@/features/bills";
import { createLead, deleteLead } from "@/features/crm";
import {
  createAccount,
  createCategory,
  deleteAccount,
  deleteCategory,
  listAccounts,
  listCategories,
} from "@/features/finance";
import { createInvoice, deleteInvoice, getInvoice, sendInvoice } from "@/features/invoices";
import {
  createProject,
  createTask,
  deleteProject,
  getProject,
  invoiceUnbilledTime,
  logTime,
  pageTime,
  setRate,
  updateTime,
} from "@/features/projects";
import { eq } from "drizzle-orm";
import { parsePage } from "@/lib/pagination";
import { leads } from "@/server/db/schema";
import type { Database } from "@/server/db";
import type { TenantContext } from "@/server/tenancy/context";
import { createClient, deleteClient, getClient } from "./service";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn(async () => true), appUrl: (p: string) => p }));
vi.mock("@/server/storage", () => ({
  storeFile: vi.fn(async (tenantId: string) => `${tenantId}/${crypto.randomUUID()}`),
  removeFile: vi.fn(async () => undefined),
  loadFile: vi.fn(async () => Buffer.from("")),
}));

let database: Database;
let ctx: TenantContext;
let bank: string;
let expense: string;

const item = { description: "Website", quantity: "1", unitPriceMinor: "50000", taxRateBp: 0 };
const project = {
  description: "",
  status: "active",
  startDate: null,
  dueDate: null,
  budgetMinor: 0n,
  custom: {},
  templateId: null,
};

const leadRow = async (id: string) => (await database.select().from(leads).where(eq(leads.id, id)))[0];

const newClient = (name: string) =>
  createClient(database, ctx, {
    name,
    email: "",
    phone: "",
    website: "",
    address: "",
    notes: "",
    status: "active",
    custom: {},
  });

const draft = (clientId: string) =>
  createInvoice(database, ctx, {
    clientId,
    issueDate: "2026-07-01",
    dueDate: "2026-07-15",
    items: [item],
    notes: "",
    custom: {},
  });

beforeAll(async () => {
  const { createTestDb, setupTenant } = await import("@/server/testing/db");
  database = await createTestDb();
  ({ ctx } = await setupTenant(database, "del"));
  bank = await createAccount(database, ctx, {
    name: "Bank",
    type: "bank",
    currency: "AUD",
    openingBalanceMinor: 1_000_000n,
  });
  await createCategory(database, ctx, { kind: "expense", name: "Software" });
  const software = (await listCategories(database, ctx.tenant.id)).find((c) => c.name === "Software");
  if (!software) throw new Error("no category");
  expense = software.id;
  // Time needs a bill rate to become invoice lines.
  await setRate(database, ctx, { membershipId: ctx.membership.id, costRateMinor: 0n, billRateMinor: 10000n });
});

describe("deleting clients", () => {
  it("deletes a client nothing refers to and unlinks its leads", async () => {
    const id = await newClient("Typo Ltd");
    const leadId = await createLead(database, ctx, {
      name: "Jo",
      company: "Typo Ltd",
      email: "",
      phone: "",
      source: "",
      stage: "new",
      valueMinor: 0n,
      notes: "",
      ownerMembershipId: null,
      custom: {},
    });
    await database.update(leads).set({ clientId: id }).where(eq(leads.id, leadId));

    expect(await deleteClient(database, ctx, id)).toBe("Typo Ltd");
    expect(await getClient(database, ctx, "all", id)).toBeNull();
    expect((await leadRow(leadId))?.clientId).toBeNull();
  });

  it("keeps a client that has invoices until they are gone", async () => {
    const id = await newClient("Busy Co");
    const invoiceId = await draft(id);
    await expect(deleteClient(database, ctx, id)).rejects.toThrow(/Inactive/);
    await deleteInvoice(database, ctx, invoiceId);
    await deleteClient(database, ctx, id);
    expect(await getClient(database, ctx, "all", id)).toBeNull();
  });
});

describe("deleting invoices and projects", () => {
  it("deletes drafts only, and frees the time billed on them", async () => {
    const clientId = await newClient("Acme");
    const sent = await draft(clientId);
    await sendInvoice(database, ctx, sent);
    await expect(deleteInvoice(database, ctx, sent)).rejects.toThrow(/Void/);

    const projectId = await createProject(database, ctx, { ...project, name: "Site", clientId });
    await createTask(database, ctx, "all", projectId, {
      title: "Homepage",
      description: "",
      status: "todo",
      assigneeMembershipId: null,
      dueDate: null,
      clientVisible: false,
      needsApproval: false,
    });
    await logTime(database, ctx, "all", {
      projectId,
      taskId: null,
      membershipId: null,
      date: "2026-07-01",
      minutes: 60,
      note: "",
      billable: true,
    });
    const invoiceId = await invoiceUnbilledTime(database, ctx, "all", projectId, "2026-07-31");
    await expect(deleteProject(database, ctx, "all", projectId)).rejects.toThrow(/invoice/);

    await deleteInvoice(database, ctx, invoiceId);
    expect(await getInvoice(database, ctx.tenant.id, invoiceId)).toBeNull();
    const time = await pageTime(
      database,
      ctx,
      "all",
      { projectId, from: "2026-01-01", to: "2026-12-31" },
      parsePage({}),
    );
    expect(time.rows.map((r) => r.entry.invoiceId)).toEqual([null]);

    expect(await deleteProject(database, ctx, "all", projectId)).toBe("Site");
    expect(await getProject(database, ctx, "all", projectId)).toBeNull();
  });

  it("corrects unbilled time only", async () => {
    const clientId = await newClient("Timed Co");
    const projectId = await createProject(database, ctx, { ...project, name: "Timed", clientId });
    const log = () =>
      logTime(database, ctx, "all", {
        projectId,
        taskId: null,
        membershipId: null,
        date: "2026-07-02",
        minutes: 30,
        note: "",
        billable: true,
      });
    await log();
    const [first] = (
      await pageTime(database, ctx, "all", { projectId, from: "2026-01-01", to: "2026-12-31" }, parsePage({}))
    ).rows;
    if (!first) throw new Error("no entry");
    await updateTime(database, ctx, "all", first.entry.id, {
      date: "2026-07-03",
      minutes: 45,
      note: "Fixed",
      billable: false,
    });
    const [edited] = (
      await pageTime(database, ctx, "all", { projectId, from: "2026-01-01", to: "2026-12-31" }, parsePage({}))
    ).rows;
    expect(edited?.entry).toMatchObject({ date: "2026-07-03", minutes: 45, note: "Fixed", billable: false });
    await expect(
      updateTime(database, ctx, "all", first.entry.id, {
        date: "2026-07-03",
        minutes: 0,
        note: "",
        billable: true,
      }),
    ).rejects.toThrow();

    await updateTime(database, ctx, "all", first.entry.id, {
      date: "2026-07-03",
      minutes: 45,
      note: "",
      billable: true,
    });
    await invoiceUnbilledTime(database, ctx, "all", projectId, "2026-07-31");
    await expect(
      updateTime(database, ctx, "all", first.entry.id, {
        date: "2026-07-04",
        minutes: 10,
        note: "",
        billable: true,
      }),
    ).rejects.toThrow(/invoice|billed/i);
  });
});

describe("deleting bills, accounts and categories", () => {
  const bill = {
    supplier: "Canva",
    reference: "",
    issueDate: "2026-03-01",
    dueDate: "2026-03-15",
    currency: "AUD",
    totalMinor: 11000n,
    taxMinor: 0n,
    notes: "",
  };

  it("deletes a bill that was never paid, and voids the rest", async () => {
    const unpaid = await createBill(database, ctx, { ...bill, categoryId: expense });
    expect(await deleteBill(database, ctx, unpaid)).toBe("Canva");
    expect(await getBill(database, ctx.tenant.id, unpaid)).toBeNull();

    const paid = await createBill(database, ctx, { ...bill, categoryId: expense });
    await payBill(database, ctx, paid, { amountMinor: 1000n, date: "2026-03-02", accountId: bank });
    const paymentId = (await getBill(database, ctx.tenant.id, paid))?.payments[0]?.id ?? "";
    await undoBillPayment(database, ctx, paid, paymentId, "2026-03-03", "");
    await expect(deleteBill(database, ctx, paid)).rejects.toThrow(/Void/);
  });

  it("deletes accounts and categories only while unused", async () => {
    const spare = await createAccount(database, ctx, {
      name: "Spare",
      type: "cash",
      currency: "AUD",
      openingBalanceMinor: 0n,
    });
    expect(await deleteAccount(database, ctx, spare)).toBe("Spare");
    expect((await listAccounts(database, ctx.tenant.id, true)).map((a) => a.id)).not.toContain(spare);
    await expect(deleteAccount(database, ctx, bank)).rejects.toThrow(/Archive/);

    await createCategory(database, ctx, { kind: "expense", name: "Unused" });
    const unused = (await listCategories(database, ctx.tenant.id)).find((c) => c.name === "Unused");
    if (!unused) throw new Error("no category");
    expect(await deleteCategory(database, ctx, unused.id)).toBe("Unused");
    await expect(deleteCategory(database, ctx, expense)).rejects.toThrow(/Archive/);
  });
});

describe("deleting leads", () => {
  it("removes the lead for good", async () => {
    const id = await createLead(database, ctx, {
      name: "Gone",
      company: "",
      email: "",
      phone: "",
      source: "",
      stage: "new",
      valueMinor: 0n,
      notes: "",
      ownerMembershipId: null,
      custom: {},
    });
    expect(await deleteLead(database, ctx, "all", id)).toBe("Gone");
    expect(await leadRow(id)).toBeUndefined();
  });
});
