# A bank format your reviewers can reuse

If your team renames columns or reformats dates every month, try the free [example](README.md) first. If your bank export already fits, you can keep using it as is.

**Invited by email?** You can reply directly without a GitHub account. Describe the step you repeat using fictional data. For example, “We have two stores. We change day-first dates and rename Money In before each import.” Please keep all files private.

## Example of a custom mapping

| Fictional bank field | Input | What the local copy reads |
|---|---|---|
| Posting Date | 25/11/2026 | Date = 2026-11-25 |
| Money In | 470.00 | Amount = 470.00 |
| Account Currency | GBP | Currency = GBP |
| Trace Number | blank | Reference stays blank |

If two stores each claim that £470, the mapping leaves both open for review. It never creates a reference to force a match.

## What the pilot covers

**US$149 one-time pilot** for a single bank CSV layout, one currency and up to three Shopify stores sharing one account. This is a proposed scope. An inquiry creates no charge or obligation.

- You describe your headers, date format, amount format and reference field using fictional examples. Keep all real data on your device.
- The proposed deliverable is an offline copy with your column mapping, a short monthly checklist and a synthetic test report. One mapping correction is included.
- The acceptance check uses invented transactions. The import must reproduce the agreed totals, flag a changed amount and leave competing claims open. We agree on timing and payment separately before work begins.

No bookkeeping entries, tax advice, live bank feeds, credentials, funds handling, ongoing subscription or recovery guarantee.

[Ask about a pilot](https://github.com/payout-review-lab/payout-review/issues/new?template=pilot.yml) or open the **Issues** tab and choose **Bank format pilot**. Issues are public. Share only the workflow and generic format details. Please leave out your contact details, client names, files and real values.
