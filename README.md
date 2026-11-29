# CampusFest Growth Center: Challenge A (Attendee Growth)

RISA Labs Growth APM assignment · Anurag Prakash, IIT (BHU) Varanasi

- **Live app:** https://risa-growth-center-ten.vercel.app (no login needed; Settings → "Reset to original data" restores the dataset after testing)
- **GitHub repository:** https://github.com/Anurag9557/risa-growth-center
- **Strategy deck (3 slides):** [`docs/Growth-Strategy-3-Slides.pdf`](docs/Growth-Strategy-3-Slides.pdf) (source: [`docs/slides.html`](docs/slides.html))
- **Target model:** [`model/target_model.py`](model/target_model.py), output in [`model/model_output.json`](model/model_output.json)
- **Original data:** [`data/original/Attendee Dataset.xlsx`](data/original/Attendee%20Dataset.xlsx), raw sheet exports in [`data/seed/`](data/seed)

## 1. The decision in one paragraph

Run the festival in **Bengaluru** and grow verified attendance from **2,050 to 2,685 (base) or 3,185 (stretch) on the same ₹3,00,000 budget**. The 2025 data shows that the channels which bought reach (Paid Social at ₹274 per verified attendee, Creators at ₹337, both with a 50% show rate) were 3 to 4 times more expensive per person through the gate than the peer channels (Referrals ₹69, College Partnerships ₹81 with an 86% show rate). The plan moves ₹92k out of the expensive channels, adds the ₹26k left unspent in 2025, puts that ₹1.18L into five ranked bets, and attacks the biggest leak in the funnel: **575 people who confirmed and never came**.

## 2. What the product does

| Brief requirement | Where it lives |
|---|---|
| **Measure:** full funnel, campaign KPIs, targets vs actuals, conversion rates, budgets, projections | Dashboard (`/`): four headline KPIs with explicit verdicts ("missed by 150"), funnel, cumulative progress vs target lines. Choose any "as of" date to replay the campaign as it looked that day. |
| **Diagnose:** what works, what underperforms, bottlenecks, drivers | Decision board (scale / change-watch / stop columns) and campaign scorecard: weakest funnel stage vs the all-campaign average, with the reason for each flag. Campaign cards show ₹ per verified visitor against the scale and stop lines, and visitors against a fair-share target. Change log. |
| **Support decisions:** prioritise, allocate, scale / change / stop | Editable thresholds (Settings). Plan & bets page with the five ranked initiatives, budgets and live results. |
| **Manage execution:** campaigns, tasks, owners, deadlines; edits update analytics | Tasks board (To do / In progress / Blocked / Done; drag cards or change status, edit owner, due date and priority). "Create task" on every decision-board card drafts the task with the campaign owner and reasons. Campaign pages let you edit status, budget, owner and notes, and edit or add daily spend and traffic. Every view recalculates from the database. |
| **Embedded AI analyst** | "Ask the analyst" drawer on every page (OpenAI tool-calling over the live database). It proposes tasks or campaign changes, and the user confirms them with one click. |
| Keep original data for testing | Settings → **Reset to original data** restores every table from a snapshot taken when the data was loaded. |

### The AI Growth Analyst: how it avoids hardcoded and generic answers
- The model sees **no numbers in its prompt**. It must call tools that query Postgres on every question: `get_overview`, `get_campaign_detail`, `get_trend`, `list_tasks`, `list_initiatives`, `get_settings`, `recent_changes`, `run_sql` (one read-only `SELECT` in a read-only transaction with a 5-second timeout), and `calculate` (exact arithmetic through Postgres numeric).
- Edited data is reflected on the next question, because nothing is cached.
- **Uncertainty:** the system prompt makes it separate evidence from assumptions (per-campaign budgets, settings marked "assumption", initiative estimates, projections). It must say when the data can't answer (colleges, demographics, revenue, satisfaction, anything after 20 Apr 2025) and what data would be needed. It must also say that attribution is association, not causation.
- **Insight to action:** `propose_task` and `propose_campaign_update` only *propose*. The chat shows a card with **Confirm / Dismiss**, and a write happens only on Confirm. The confirmation is added to the conversation so follow-up questions know about it.
- The chat shows which data tools each answer used. Follow-ups work because the conversation history is sent with each turn.

**Example workflow:** ask "What should we scale, change or stop?" → it reads the scorecard and thresholds and recommends cutting Creator Partners (₹59,000 ÷ 175 = ₹337 per attendee) → ask "Make that a task for Nisha due 22 March" → a proposal card appears → press Confirm → the task appears on the Tasks board tagged "from analyst". Then ask "Which colleges did those attendees come from?" → it explains that the dataset has no college field and offers the closest supported answer.

## 3. Data: sources, cleaning and metric definitions

**Source:** the supplied *CampusFest 2025* attendee dataset (synthetic, 15 Jan to 20 Apr 2025, event on 12 and 13 Apr). No external data is used in the numbers.

The cleaning follows the dataset's own read-me and runs in `src/lib/seed.ts` (app) and `scripts/clean_attendee.py` (analysis):

| Issue in source | Handling | Effect |
|---|---|---|
| Import retries duplicated rows with the same stable ID | Primary keys plus `on conflict do nothing` | Daily marketing 483 → 481 rows, registration history 5,911 → 5,907, check-ins 3,390 → 3,370 |
| Registration status changes over time | Latest version at or before the as-of time, per `registration_id` | Final: 2,500 confirmed, 183 cancelled, 88 waitlisted, 29 interested (external) |
| Internal, staff and test people | Attendee metrics count `person_type = 'external'` only | 2,840 registrations → 2,800 external |
| Several admission rows per person; denied, pending and unverified scans | Verified visitor = **distinct** external person with `result='admitted' AND verification='verified'` | 3,310 admitted rows → **2,050** verified unique visitors (125 of them walk-ins with no registration) |
| Snapshot integrity | Every metric filters `<= end of selected day IST`. Targets use the version in effect on that day | Replaying 15 Mar shows the revised target and no attendance yet |
| Anonymous platform counts (impressions, reach, sessions) | Shown as separate grey funnel stages and never added to people counts | |
| Vendor credits (4 negative spend rows, −₹6,500) | Kept as net spend, as defined in the field guide | Total spend ₹2,74,000 |

**Attribution:** the registration's recorded `campaign_id`. Identified people are counted by `first_campaign_id`. This is association, not proven incremental impact, and the app says so wherever it matters.

### 2025 baseline (cleaned)

| Campaign | Spend | Identified | Registered | Attended | Show rate | ₹ / registration | ₹ / verified attendee |
|---|---:|---:|---:|---:|---:|---:|---:|
| Student Referrals | 19,000 | 410 | 350 | 275 | 78.6% | 54 | **69** |
| Organic Search | 14,000 | 290 | 250 | 195 | 78.0% | 56 | **72** |
| College Partnerships | 31,000 | 500 | 450 | 385 | 85.6% | 69 | **81** |
| Community Groups | 16,000 | 250 | 200 | 165 | 82.5% | 80 | 97 |
| Campus Ambassadors | 42,000 | 600 | 520 | 390 | 75.0% | 81 | 108 |
| Paid Social | 93,000 | 960 | 680 | 340 | 50.0% | 137 | **274** |
| Creator Partners | 59,000 | 490 | 350 | 175 | 50.0% | 169 | **337** |
| **Total** | **2,74,000** | **3,625** | **2,800** | **2,050*** | 73.2% | 98 | **134** |

\* 1,925 attributed to campaigns + 125 walk-ins. Against the revised targets (effective 15 Mar): visitors 2,050 / 2,200 (93%), registrations 2,800 / 3,200 (88%), identified 3,625 / 3,600 (101%), budget ₹2.74L / ₹3L (91%).

## 4. Target model (slide 1): calculations

The model is in `model/target_model.py` (run `python3 model/target_model.py`). For each channel *c*, using its 2025 spend *S₀*, verified attendees *A₀* and average cost *k = S₀ / A₀*:

- **Increase spend** to *S₁*: `A₁ = A₀ + (S₁ − S₀) / (k × m)`, where *m* is the marginal-cost multiplier (1.5 base, 1.2 stretch), because each extra rupee buys less than the average one did.
- **Cut spend:** `A₁ = A₀ − (S₀ − S₁) / k`. This is conservative, because cuts remove the *least* productive spend first, yet we assume average productivity is lost.
- Registrations and identified people are back-solved with each channel's own 2025 show rate and registration rate.
- **No-show recovery:** 575 confirmed no-shows × 25% (base) or 40% (stretch). Costs ₹20k.
- **Early start (stretch only):** +10% for the four peer channels, from starting 3 weeks earlier.
- **Walk-ins:** held at the 2025 level (125).
- **Capacity:** assumed 4,000 unique visitors over 2 days. It does not bind.

| Channel | 2025 spend | Plan spend | 2025 attendees | Base | Stretch |
|---|---:|---:|---:|---:|---:|
| College Partnerships | 31,000 | 71,000 | 385 | 716 | 879 |
| Campus Ambassadors | 42,000 | 67,000 | 390 | 545 | 642 |
| Student Referrals | 19,000 | 44,000 | 275 | 516 | 634 |
| Organic Search | 14,000 | 22,000 | 195 | 269 | 288 |
| Community Groups | 16,000 | 16,000 | 165 | 165 | 182 |
| Paid Social (retargeting only) | 93,000 | 40,000 | 340 | 146 | 146 |
| Creator Partners (pay per attendee) | 59,000 | 20,000 | 175 | 59 | 59 |
| No-show programme | n/a | 20,000 | n/a | 144 | 230 |
| Walk-ins | n/a | n/a | 125 | 125 | 125 |
| **Total** | **2,74,000** | **3,00,000** | **2,050** | **2,685** | **3,185** |

Worked example (College Partnerships, base): k = 31,000 ÷ 385 = ₹80.5. Extra spend ₹40,000 ÷ (80.5 × 1.5) = +331. 385 + 331 = 716. Registrations = 716 ÷ 0.856 = 837.

## 5. Prioritisation framework (slide 2)

**Score = expected extra visitors (base case) × confidence**, with ₹ per extra visitor as the tie-break. Confidence is a judgement of how directly the 2025 data supports the bet: 0.8 means the same channel already performed this way, 0.6 means a new tactic or a demand-capped channel.

| # | Bet | Extra ₹ | +Visitors | Confidence | Score | ₹ / extra visitor |
|---|---|---:|---:|---:|---:|---:|
| 1 | College & club group passes | 40,000 | 331 | 0.8 | 265 | 121 |
| 2 | Bring-your-squad referrals | 25,000 | 241 | 0.8 | 193 | 104 |
| 3 | No-show recovery | 20,000 | 144 | 0.7 | 101 | 139 |
| 4 | Ambassador expansion | 25,000 | 155 | 0.6 | 93 | 161 |
| 5 | Organic search & listings | 8,000 | 74 | 0.6 | 44 | 108 |
| | Cuts: Paid Social, Creators | −92,000 | −310 | | | |
| | **Net** | **+26,000** (unspent 2025 budget) | **+635** | | | |

Rejected or deprioritised: cold paid-social prospecting, flat-fee creator deals, and a headline paid blitz. The 2025 data shows reach does not convert to verified visitors at an acceptable cost.

## 6. Experiment thresholds (slide 3)

Default rules, editable in Settings and used by both the scorecard and the copilot:

- **Scale:** ₹ per verified attendee ≤ ₹100 and show rate ≥ 65%
- **Change:** show rate < 65%, or opt-outs ÷ identified > 8%
- **Stop:** ₹ per verified attendee > ₹200
- **Before the event** (no attendance yet): projected ₹ per attendee = ₹ per registration ÷ assumed show rate (0.73, the 2025 actual)

The per-bet scale, change and stop rules are on slide 3 and on the Plan & bets page.

## 7. Assumptions vs sourced facts

| Item | Type |
|---|---|
| All 2025 funnel numbers, spend, targets and dates | **Sourced** (dataset) |
| Per-campaign budgets in the app (share of 2025 spend × ₹3L) | **Assumption**: the source has only a total budget |
| Marginal-cost multiplier, no-show recovery rate, early-start uplift, venue capacity | **Assumption** (model inputs, labelled in the app) |
| Initiative "expected visitors" and confidence scores | **Model estimate / judgement** |
| Bengaluru rationale (student population, transport, sponsor ecosystem, April weather) | Qualitative judgement. No figures are claimed. |
| Thresholds (₹100 / ₹200 / 65% / 8%) | **Decision rules** set from the 2025 distribution |

## 8. Architecture and setup

- **Next.js 15** (App Router, TypeScript) with API routes, **PostgreSQL** (Supabase in production) through `pg`, **OpenAI** Chat Completions with tool calling, **Recharts**, **Tailwind CSS 4**, hosted on **Vercel**.
- `src/lib/metrics.ts` holds all metric definitions, shared by the dashboard and the copilot. `src/lib/mutations.ts` handles every write, with validation (zod) and a change log. `src/lib/copilot.ts` holds the tools, system prompt and agent loop.

### Deploy (free tiers)
1. Create a Supabase project (Mumbai region) and copy the **Transaction pooler** connection string.
2. Import this repo into Vercel and set the environment variables `DATABASE_URL` and `OPENAI_API_KEY` (optionally `OPENAI_MODEL`, default `gpt-4.1`).
3. Deploy, then open `https://<app>/api/setup` once. It creates the tables, loads the original data and saves the reset snapshot. It refuses to run again once the database is set up.
4. `vercel.json` adds a daily cron to `/api/health`, so the free Supabase project does not pause for inactivity.

### Run locally
```bash
npm install
cp .env.example .env.local        # fill in DATABASE_URL and OPENAI_API_KEY
npm run db:seed                   # or start the app and open /api/setup
npm run dev
```

## 9. Testing done

- Cleaned totals cross-checked between the Python analysis (`scripts/clean_attendee.py`) and the app's SQL. Both give 3,625 / 2,800 / 2,500 confirmed / 2,050 verified visitors / ₹2,74,000.
- As-of replay checked: on 15 Mar the app shows 1,562 registrations, ₹1,89,575 spend, the revised target version, and no attendance.
- Data-change test: editing Paid Social's 10 Apr spend raised total spend and its cost per attendee immediately, and the reset restored ₹2,74,000.
- Snapshot check: as of 13 Apr, spend is ₹2,76,500 and Creator Partners costs ₹349 per verified attendee, because ₹2,500 of vendor credits (negative spend) are dated 16 and 18 Apr. The app labels this on the dashboard, campaign cards and campaign page, and the analyst gives both figures. From 18 Apr the totals are final (₹2,74,000, ₹337).
- Copilot tool layer tested directly: read-only SQL rejects writes and multiple statements, `calculate` returns exact decimals, unknown campaign names return the list of valid ones, and proposals never write until confirmed.
- Live analyst tested end to end on the deployed app: "Are we on track?" (missed by 150 visitors and 400 registrations, identified goal met by 25, ₹26,000 under budget), attendees per ₹1,000 by campaign with the working shown, ad-hoc SQL questions, answers after changing spend data, questions the data can't answer (colleges, gender, ticket revenue), and a proposed task confirmed, saved and recognised in a follow-up question.
- Type check, lint and production build all pass.

## 10. Known limitations

- Data is synthetic and covers one past event. The Bengaluru plan applies 2025 unit economics to a new city, which is the model's biggest assumption.
- Attribution is single-touch (the recorded source). The data has no multi-touch path or holdout, so incrementality is not measured. The no-show and referral tests are designed to measure it.
- There are no logins or roles: anyone with the link can edit, which suits a demo. Use Reset to restore the original data.
- Answer quality depends on the OpenAI model. Free-tier rate limits can briefly delay replies, and the app then shows a "try again" message.
- People-level records (registrations, check-ins) can't be edited in the UI. Campaign, daily marketing, target, threshold, task and initiative data can.

## 11. Tools used

Next.js, React, TypeScript, Tailwind CSS, Recharts, zod, node-postgres, the OpenAI API (user's own key), Supabase (free tier), Vercel (Hobby), and Python with pandas for analysis. AI assistance (Claude) was used to help write code and analysis. Every number in the deck and this README was re-computed from the scripts in this repo.
