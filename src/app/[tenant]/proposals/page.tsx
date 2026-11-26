import Link from "next/link";
import { FilterBar, FilterSearch, FilterSelect, param } from "@/components/data/filter-bar";
import { formatters } from "@/components/data/format";
import { NoResults } from "@/components/data/no-results";
import { Pagination } from "@/components/data/pagination";
import { RowActions } from "@/components/data/row-actions";
import { EmptyState, PageHeader } from "@/components/layout/page";
import { ButtonLink } from "@/components/ui/button-link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  deleteProposalAction,
  pageProposals,
  proposalDisplayStatus,
  ProposalStatusBadge,
} from "@/features/proposals";
import { t } from "@/i18n";
import { today } from "@/lib/dates";
import { tenantHref } from "@/lib/href";
import { keepSize, parsePage } from "@/lib/pagination";
import { normaliseSearch } from "@/lib/search";
import { requireTenantPermission } from "@/server/auth/session";
import { db } from "@/server/db";
import { clientOptions } from "@/server/options";
import { hasPermission } from "@/server/tenancy/context";

const STATUSES = ["draft", "sent", "expired", "accepted", "declined"] as const;

export default async function ProposalsPage({ params, searchParams }: PageProps<"/[tenant]/proposals">) {
  const { tenant } = await params;
  const sp = await searchParams;
  const { ctx } = await requireTenantPermission(tenant, "proposals.read");
  const f = formatters(ctx);
  const clientParam = param(sp, "client");
  const clientId = /^[0-9a-f-]{36}$/.test(clientParam) ? clientParam : undefined;
  const statusParam = param(sp, "status");
  const status = STATUSES.find((s) => s === statusParam);
  const q = normaliseSearch(param(sp, "q"));
  const page = parsePage(sp);
  const path = tenantHref(tenant, "proposals");
  const now = today(ctx.tenant.settings.timezone);
  const canWrite = hasPermission(ctx, "proposals.write");
  const database = db();
  const [found, clients] = await Promise.all([
    pageProposals(database, ctx.tenant.id, { clientId, status, q, today: now }, page),
    clientOptions(database, ctx.tenant.id),
  ]);
  const visible = found.rows;

  return (
    <div className="grid gap-4">
      <PageHeader
        title={t("proposals.title")}
        description={t("proposals.sub")}
        actions={
          hasPermission(ctx, "proposals.write") ? (
            <ButtonLink href={tenantHref(tenant, "proposals/new")}>{t("proposals.new")}</ButtonLink>
          ) : null
        }
        className="mb-2"
      />
      <FilterBar keep={keepSize(page)}>
        <FilterSelect
          name="status"
          label={t("form.status")}
          value={status}
          options={STATUSES.map((s) => ({ value: s, label: t(`proposals.status.${s}`) }))}
        />
        <FilterSelect name="client" label={t("team.client")} value={clientId} options={clients} />
        <FilterSearch value={q} />
      </FilterBar>
      {visible.length === 0 ? (
        q ? (
          <NoResults q={q} path={path} searchParams={sp} />
        ) : (
          <EmptyState title={t("proposals.none")} />
        )
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("invoices.number")}</TableHead>
              <TableHead>{t("proposals.titleField")}</TableHead>
              <TableHead className="hidden md:table-cell">{t("team.client")}</TableHead>
              <TableHead className="hidden sm:table-cell">{t("form.status")}</TableHead>
              <TableHead className="text-right">{t("items.total")}</TableHead>
              <TableHead className="w-10">
                <span className="sr-only">{t("rows.actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map(({ proposal: p, clientName }) => (
              <TableRow key={p.id}>
                <TableCell className="whitespace-nowrap">
                  <Link
                    href={tenantHref(tenant, `proposals/${p.id}`)}
                    className="font-medium underline-offset-4 hover:underline"
                  >
                    {p.number}
                  </Link>
                </TableCell>
                <TableCell className="whitespace-normal">
                  {p.title}
                  <span className="mt-1 block sm:hidden">
                    <ProposalStatusBadge status={proposalDisplayStatus(p, now)} />
                  </span>
                </TableCell>
                <TableCell className="hidden md:table-cell">{clientName}</TableCell>
                <TableCell className="hidden sm:table-cell">
                  <ProposalStatusBadge status={proposalDisplayStatus(p, now)} />
                </TableCell>
                <TableCell className="text-right tabular-nums">{f.money(p.totalMinor, p.currency)}</TableCell>
                <TableCell className="text-right">
                  <RowActions
                    label={t("rows.menu", { name: p.number })}
                    items={[
                      {
                        kind: "link",
                        label: t("rows.view"),
                        href: tenantHref(tenant, `proposals/${p.id}`),
                        icon: "view",
                      },
                      canWrite &&
                        p.status === "draft" && {
                          kind: "link",
                          label: t("rows.edit"),
                          href: tenantHref(tenant, `proposals/${p.id}/?edit=1`),
                          icon: "edit",
                        },
                      canWrite &&
                        p.status === "draft" && {
                          kind: "action",
                          label: t("rows.delete"),
                          action: deleteProposalAction.bind(null, tenant),
                          values: { id: p.id },
                          icon: "delete",
                          destructive: true,
                          confirm: t("rows.deleteProposal", { name: p.number }),
                          confirmBody: t("rows.cantUndo"),
                        },
                    ]}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Pagination path={path} searchParams={sp} request={page} paged={found} locale={f.locale} />
    </div>
  );
}
