# KrishiSetu — Smart Fertilizer Recommendation System

**First-Year Engineering DTI (Design Thinking and Innovation) Project**  
A full-stack agricultural decision-support platform helping farmers, agricultural students, and educators across Maharashtra interpret laboratory soil tests and make informed, sustainable fertilizer choices.

## Key Capabilities

- **Farmer & Admin Authentication (Supabase Auth + PostgreSQL RLS)**: Secure email/password registration, login, password reset, and strictly database-enforced `farmer` / `admin` roles.
- **Farm & Crop Management**: Multi-farm registration (village, district, Maharashtra soil types, land area, irrigation type) and 11+ configurable Kharif/Rabi/Zaid crops.
- **Method-Aware Server-Side Recommendation Engine (Supabase Edge Functions)**:
  - Evaluates N, P, K (`kg/ha`), soil pH (`1:2.5`), moisture, soil type, season, and growth stage inside `analyze-soil` and `recommend-fertilizer` Edge Functions.
  - Verifies extraction method compatibility (Alkaline KMnO₄ for N, Olsen or Bray-1 for P, 1N NH₄OAc for K) and returns *"Insufficient verified data for a precise fertilizer recommendation."* whenever verified reference data is missing.
  - Clearly distinguishes soil-test interpretation, fertilizer options, and field-rate guidance—and never labels soil broadly "healthy" or "unhealthy" from N-P-K alone.
- **Interactive Charts (Chart.js)**: N-P-K vs reference range bars, crop optimal pH comparison, and multi-season soil nutrient trends.
- **Multilingual UI & Unicode PDF Reports**: Complete **English**, **Marathi (मराठी)**, and **Hindi (हिन्दी)** support including downloadable A4 PDF reports rendered with `Noto Sans Devanagari` shaping.
- **Private Soil Lab Report Upload**: Encrypted private Supabase Storage (`soil-reports` bucket) with signed preview links and honest manual transcription workflow.

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router, Lucide Icons, Chart.js (`react-chartjs-2`), `jspdf`, `html2canvas`
- **Backend & Database**: Supabase PostgreSQL (11 tables with RLS), Supabase Auth, Private Supabase Storage, Deno Edge Functions (`analyze-soil`, `recommend-fertilizer`, `prepare-report`, `admin-manage`)
- **Hosting**: Vercel (frontend) + Supabase Free Tier (backend)

## Quick Start (Local Development)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment template:
   ```bash
   cp .env.example .env.local
   ```
3. Add your Supabase Project URL and Anon Public Key to `.env.local`.
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Run tests & production build:
   ```bash
   npm test
   npm run build
   ```

See [docs/setup-guide.md](docs/setup-guide.md), [docs/database-schema.md](docs/database-schema.md), and [docs/recommendation-methodology.md](docs/recommendation-methodology.md) for complete setup, Supabase migration, Edge Function deployment, and Vercel hosting instructions.
