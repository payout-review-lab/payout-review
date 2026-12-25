# Payout Review

**Two Shopify stores expect $470 each. Only one $470 deposit appears. Which store gets it?**

Neither gets an automatic match. Payout Review checks the stores together, shows both claims and keeps the bank credit unassigned. A reviewer can trace every line back to a file and record number.

[Download the single HTML file](https://github.com/payout-review-lab/payout-review/releases/latest/download/payout-review.html) · [View the sample CSV report](samples/review.csv) · [Request a custom format](PILOT.md)

![Synthetic example showing two competing claims, an eight-dollar difference and an unassigned credit](preview.png)

## Try the example

Open the downloaded HTML in a recent desktop browser. You can also save the raw [payout-review.html](payout-review.html) file. The example loads automatically. No installation, account, bank login or network connection is needed.

1. In **Review**, find the two $470 payouts pointing to B6. The bank credit appears once.
2. Find reference LN-104. The bank amount is $8.00 below the payout. Add a note about the next check.
3. Choose **Export all CSV**. Verify the note and the eight matched pairs. The synthetic files contain 13 payouts and 11 credits. Nine pairs share unique references, including the variance, so the report contains 15 rows.

## Use your exports

- Export the [Shopify Payments payout summary](https://help.shopify.com/en/manual/payments/shopify-payments/payouts/view-details#export-your-payouts) for each store. Use one row per payout. Give each file a unique store name. Required headers are `Payout Date,Status,Total,Currency`. Keep `Bank Reference` when available.
- Prepare one bank CSV containing just the relevant positive credits to the same account. Use `Date,Amount,Currency,Reference`. The last column is optional and should contain the bank trace reference if available. Leave unavailable references empty. Keep identifiers as text.
- Use UTF-8, commas, YYYY-MM-DD dates, and decimal amounts with up to two places. Use one of USD, CAD, GBP, EUR, AUD or NZD per run. Maximum 5 MB combined and 50,000 records per file. Include enough days after the last payout to check late credits.
- Select **Choose CSV files**, select the payout files together, choose the statement and set the date window. Inspect **Excluded** for unpaid or non-positive rows. Check totals against your original exports before relying on the report.

## Matching and limits

Only positive payouts marked paid can match. A reference must be nonempty, case-sensitive and unique across all store rows and unique among credits. The amount must be equal in cents. The credit date must fall from day zero through the selected number of calendar days after payout. An exact reference outside those limits gives a timing or variance flag. Repeated references require review. With missing references, amount and date can suggest up to five bank record numbers. A suggestion never removes a credit from the unassigned list.

An open amount is the full value of a payout under review. It does not measure a loss. Check underlying records independently. This tool cannot reconcile orders to payouts, split or combined deposits, debits, FX or settlement fees. It never writes to your accounts. It is independent of Shopify.

The browser reads files in memory. Export notes before closing or changing batches. The CSV contains filenames, amounts, references and notes. Keep reports private. Import identifier columns as text in spreadsheets. Never post real statements, screenshots, identifiers or personal data in issues.

The tool is free for local use, including internal business reviews. Optional customization is separate. See the [pilot scope](PILOT.md).

## Reproduce

Run from the repository root with Python 3.10+ and Node 20+.

```sh
python3 build.py
node --test tests/core.test.cjs
```

An optional integration test uses Playwright and installed Chrome. Run `node tests/browser.cjs` with Playwright available to Node. All fixtures are synthetic.
