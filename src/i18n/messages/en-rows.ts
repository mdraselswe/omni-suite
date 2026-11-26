/** UI text for the "⋯" row menus on tables: view, edit, delete. */
export const enRows = {
  "rows.actions": "Actions",
  "rows.menu": "Actions for {name}",
  "rows.view": "View",
  "rows.edit": "Edit",
  "rows.delete": "Delete",
  "rows.deleted": "{name} deleted.",
  "rows.cantUndo": "This can't be undone.",
  "rows.deleteClient": "Delete {name}?",
  "rows.deleteClientBody":
    "Only a client with no proposals, invoices, projects, money, files or portal users can be deleted. Otherwise, set it to Inactive.",
  "rows.clientInUse":
    "This client has proposals, invoices, projects, money, files or portal users, so it can't be deleted. Set it to Inactive instead.",
  "rows.deleteLead": "Delete the lead {name}?",
  "rows.deleteLeadBody": "This can't be undone. To keep it out of the way instead, archive it.",
  "rows.deleteProposal": "Delete the draft {name}?",
  "rows.deleteInvoice": "Delete the draft {name}?",
  "rows.deleteInvoiceBody":
    "This can't be undone. Time billed on it becomes unbilled again, and its number isn't reused.",
  "rows.invoiceNotDraft": "Only a draft can be deleted. Void a sent invoice instead.",
  "rows.voidInvoice": "Void {name}?",
  "rows.voidInvoiceBody":
    "The invoice stays on record as void and no longer counts as owed. Time billed on it can be billed again.",
  "rows.deleteBill": "Delete the bill from {name}?",
  "rows.deleteBillBody": "This can't be undone. The attached copy is deleted too.",
  "rows.billPaid": "A payment was recorded on this bill, so it can't be deleted. Void it instead.",
  "rows.deleteProject": "Delete the project {name}?",
  "rows.deleteProjectBody":
    "This can't be undone. Its tasks, comments and logged time are deleted too. A project with invoiced time or files can't be deleted.",
  "rows.projectBilled":
    "Time from this project is on an invoice, so it can't be deleted. Set it to a finished status instead.",
  "rows.projectFiles": "This project has files. Delete them first, or set the project to a finished status.",
  "rows.editTime": "Edit time",
  "rows.deleteTime": "Delete this time entry?",
  "rows.deleteAccount": "Delete the account {name}?",
  "rows.deleteAccountBody":
    "Only an account with no money recorded in it can be deleted. A used account can be archived instead.",
  "rows.accountInUse":
    "Money has been recorded in this account (or Stripe pays into it), so it can't be deleted. Archive it instead.",
  "rows.deleteCategory": "Delete the category {name}?",
  "rows.deleteCategoryBody":
    "Only a category no transaction or bill uses can be deleted. Otherwise, archive it.",
  "rows.categoryInUse":
    "Transactions or bills use this category, so it can't be deleted. Archive it instead.",
} as const;
