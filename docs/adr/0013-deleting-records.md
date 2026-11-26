# 13. Deleting records, and the row menu

## Decision

- Tables end with a "⋯" row menu (`RowActions`, `src/components/data/row-actions.tsx`): View, Edit, and Delete or Void where allowed. "Edit" opens the record's page with its edit dialog already open (`?edit=1`, `FormDialog defaultOpen`).
- Every delete, void or other one-way action asks first in a styled dialog (`ConfirmDialog`; `ActionButton confirm=…`). `window.confirm` is no longer used. Destructive actions get a red confirm button.
- A record can be deleted only while nothing depends on it. Otherwise the service refuses with a message that names the alternative:

| Record            | Deleted when                                                                       | Otherwise           |
| ----------------- | ---------------------------------------------------------------------------------- | ------------------- |
| Client            | no proposals, invoices, recurring invoices, projects, money, files or portal users | set Inactive        |
| Lead              | always (nothing refers to leads)                                                   | archive             |
| Proposal, invoice | draft only (an invoice number is not reused)                                       | void a sent invoice |
| Bill              | no payment was ever recorded, even an undone one                                   | void                |
| Project           | no invoiced time and no files (tasks, comments and time go with it)                | finished status     |
| Time entry        | not invoiced (also editable until then)                                            | stays as invoiced   |
| Account           | no transactions and no Stripe payouts into it                                      | archive             |
| Category          | no transactions or bills use it                                                    | archive             |

- Money in the ledger is never deleted: transactions are reversed. Team members are disabled, partners are edited (they leave on a date), never deleted.
- Deleting writes an audit entry and queues a delete for the Google Sheets backup.

## Why

People add records by mistake and expect to remove them, but deleting anything that money, documents or clients already point to would rewrite history or break links. Refusing with "do this instead" keeps the books and the audit trail whole.
