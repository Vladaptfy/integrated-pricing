# Integrated Pricing Hub

B2B pricing management tool for animal nutrition products. Manages price proposals, approvals, business rules, promotions, and sales analytics.

## Setup

```bash
npm install
npm run dev
```

The app runs with local mock data (from `data/*.csv`) — no external backend required.

## Re-generating mock data

If you update the CSVs in `data/`, regenerate the JSON:

```bash
node scripts/csv-to-json.js
```
