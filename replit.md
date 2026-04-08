# AI Business Analytics & Data Insights Platform (DataPulse)

## Overview

A full-stack AI-powered business analytics platform that enables users to upload datasets, run automated exploratory data analysis, and generate AI-driven business intelligence reports with trend detection, anomaly analysis, and actionable recommendations.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite, Tailwind CSS, Recharts, Lucide React, Framer Motion
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **AI**: OpenAI (via Replit AI Integrations proxy) - gpt-5.2 for report generation
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Architecture

### Frontend (`artifacts/analytics-platform/`)
- React + Vite SPA with dark mode theme
- Pages: Login, Signup, Onboarding, Dashboard, Data Sources, EDA Workspace, Reports, Settings
- Collapsible sidebar navigation with top bar (search, notifications, profile)
- Uses generated API hooks from `@workspace/api-client-react`

### Backend (`artifacts/api-server/`)
- Express 5 REST API
- Routes: datasets, analysis, reports, dashboard, onboarding
- File upload via multer (CSV parsing built-in)
- AI report generation via OpenAI integration
- Data analysis: summary stats, distributions, correlations, anomaly detection (z-score based)

### Database Schema
- `datasets` - uploaded dataset metadata and raw CSV data
- `analysis_results` - EDA results (stats, distributions, correlations, anomalies)
- `reports` - AI-generated business intelligence reports
- `onboarding_profiles` - user onboarding preferences
- `activity` - platform activity timeline

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Key Features

1. **Data Upload**: Drag-and-drop CSV file upload with automatic parsing
2. **Automated EDA**: Column analysis, summary statistics, distribution histograms, correlation heatmaps
3. **Anomaly Detection**: Z-score based anomaly detection on numeric columns
4. **Data Cleaning**: Auto-impute missing values (median for numeric, mode for categorical), remove duplicates
5. **AI Reports**: OpenAI-powered business intelligence reports with executive summaries, trend analysis, and recommendations
6. **Dashboard**: KPI cards with sparklines, recent insights feed, activity timeline

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
