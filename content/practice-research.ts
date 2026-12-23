import type { DrillInput } from "@/lib/content-types";

/** SQL drills on small HR, cohort, clinical and survey databases; each drill carries its own setup. */
const HR_SETUP = `CREATE TABLE employees (id TEXT PRIMARY KEY, dept TEXT NOT NULL, hire_date TEXT NOT NULL, term_date TEXT, exit_type TEXT);
INSERT INTO employees VALUES
('E01','Sales','2023-03-01',NULL,NULL),('E02','Sales','2024-07-15','2026-02-10','voluntary'),
('E03','Sales','2025-09-01','2026-04-30','voluntary'),('E04','Sales','2026-02-01',NULL,NULL),
('E05','Sales','2022-01-10','2026-05-15','involuntary'),('E06','Sales','2025-11-01',NULL,NULL),
('E07','Engineering','2021-06-01',NULL,NULL),('E08','Engineering','2024-01-08','2026-03-31','voluntary'),
('E09','Engineering','2025-05-19',NULL,NULL),('E10','Engineering','2026-03-01',NULL,NULL),
('E11','Engineering','2023-10-02','2025-12-31','voluntary'),('E12','Engineering','2022-08-15',NULL,NULL),
('E13','Sales','2020-04-01',NULL,NULL),('E14','Sales','2019-09-09',NULL,NULL),
('E15','Engineering','2020-02-03',NULL,NULL),('E16','Engineering','2024-09-16',NULL,NULL);`;

const COHORT_SETUP = `CREATE TABLE participants (id INTEGER PRIMARY KEY, exposed INTEGER NOT NULL, entry_date TEXT NOT NULL, exit_date TEXT NOT NULL, event INTEGER NOT NULL);
INSERT INTO participants VALUES
(1,1,'2020-01-01','2023-01-01',1),(2,1,'2020-06-01','2024-06-01',0),(3,1,'2021-01-01','2022-07-01',1),
(4,1,'2021-03-15','2024-12-31',0),(5,0,'2020-01-01','2024-12-31',0),(6,0,'2020-02-01','2024-12-31',1),
(7,0,'2021-01-01','2024-12-31',0),(8,0,'2022-05-01','2024-12-31',0);`;

const CLINICAL_SETUP = `CREATE TABLE diagnoses (patient_id TEXT NOT NULL, code TEXT NOT NULL, dx_date TEXT NOT NULL);
CREATE TABLE labs (patient_id TEXT NOT NULL, test TEXT NOT NULL, value REAL NOT NULL, lab_date TEXT NOT NULL);
INSERT INTO diagnoses VALUES
('P01','E11.9','2025-01-10'),('P01','E11.9','2025-06-02'),('P02','E11.9','2025-03-01'),('P03','E11.9','2025-02-11'),
('P04','R73.03','2025-04-18'),('P05','E10.9','2025-01-22'),('P07','E11.65','2025-05-30'),
('P08','E11.9','2025-08-14'),('P08','E11.9','2025-08-14'),('P09','E11.9','2025-02-03'),('P09','E11.9','2025-09-12');
INSERT INTO labs VALUES
('P03','hba1c',5.6,'2025-02-11'),('P04','hba1c',6.1,'2025-04-18'),('P06','hba1c',7.4,'2025-01-15'),
('P07','hba1c',6.8,'2025-05-30'),('P08','ldl',162,'2025-08-14');`;

const SURVEY_SETUP = `CREATE TABLE responses (id INTEGER PRIMARY KEY, dept TEXT NOT NULL, team TEXT NOT NULL, favorable INTEGER NOT NULL);
INSERT INTO responses (dept, team, favorable) VALUES
('Sales','A',1),('Sales','A',1),('Sales','A',0),('Sales','A',1),('Sales','A',1),('Sales','A',0),
('Sales','B',1),('Sales','B',0),('Sales','B',1),
('Support','A',1),('Support','A',0),('Support','A',1),('Support','A',1),('Support','A',0),
('Support','B',0),('Support','B',1),('Support','B',0),('Support','B',0),('Support','B',1),('Support','B',0),('Support','B',0);`;

export const researchSqlDrills: DrillInput[] = [
  {
    kind: "sql",
    id: "sql-hr-attrition-by-dept",
    title: "Voluntary attrition by department from effective dates",
    prompt:
      "HR database (employees with hire_date, term_date and exit_type). For the half-year 2026-01-01 to 2026-06-30, return dept, start_headcount (active on 2026-01-01), end_headcount (active on 2026-06-30), voluntary_exits (voluntary terminations dated in the period) and voluntary_rate = voluntary_exits / average of start and end headcount, rounded to 3 decimals. Someone is active on day d if hire_date <= d and term_date is NULL or after d. Sort by dept.",
    topicIds: ["w06-d02-people-metrics-attrition", "w02-d03-scd2-dimensions"],
    difficulty: "intermediate",
    hints: ["Compute 0/1 flags per employee in a CTE, then sum them by department.", "An exit on 2025-12-31 is neither active on 2026-01-01 nor an exit in this period."],
    setup: HR_SETUP,
    solution: `WITH flags AS (
  SELECT dept,
    hire_date <= '2026-01-01' AND (term_date IS NULL OR term_date > '2026-01-01') AS active_start,
    hire_date <= '2026-06-30' AND (term_date IS NULL OR term_date > '2026-06-30') AS active_end,
    COALESCE(exit_type = 'voluntary' AND term_date BETWEEN '2026-01-01' AND '2026-06-30', 0) AS voluntary
  FROM employees
)
SELECT dept, SUM(active_start) AS start_headcount, SUM(active_end) AS end_headcount, SUM(voluntary) AS voluntary_exits,
  ROUND(SUM(voluntary) / ((SUM(active_start) + SUM(active_end)) / 2.0), 3) AS voluntary_rate
FROM flags GROUP BY dept ORDER BY dept`,
    expectedColumns: ["dept", "start_headcount", "end_headcount", "voluntary_exits", "voluntary_rate"],
    expectedRows: [["Engineering", 6, 6, 1, 0.167], ["Sales", 7, 5, 2, 0.333]],
    orderMatters: true,
  },
  {
    kind: "sql",
    id: "sql-person-time-incidence",
    title: "Incidence rates from person-time",
    prompt:
      "Cohort database (participants with exposed, entry_date, exit_date and event). Return exposed, events, person_years (sum of follow-up in days / 365.25, rounded to 1 decimal) and rate_per_100 (events per 100 person-years, rounded to 1 decimal). Sort by exposed descending.",
    topicIds: ["w05-d03-epidemiologic-measures"],
    difficulty: "intermediate",
    hints: ["julianday(exit_date) - julianday(entry_date) gives days of follow-up.", "Divide events by unrounded person-years, then round the rate."],
    setup: COHORT_SETUP,
    solution: `SELECT exposed, SUM(event) AS events,
  ROUND(SUM(julianday(exit_date) - julianday(entry_date)) / 365.25, 1) AS person_years,
  ROUND(100.0 * SUM(event) / (SUM(julianday(exit_date) - julianday(entry_date)) / 365.25), 1) AS rate_per_100
FROM participants GROUP BY exposed ORDER BY exposed DESC`,
    expectedColumns: ["exposed", "events", "person_years", "rate_per_100"],
    expectedRows: [[1, 2, 12.3, 16.3], [0, 1, 16.6, 6]],
    orderMatters: true,
  },
  {
    kind: "sql",
    id: "sql-phenotype-two-dates",
    title: "A two-part diabetes case definition",
    prompt:
      "Clinical database (diagnoses with ICD-10-CM codes and dates, labs with results). Return patient_id, e11_dates (number of distinct dates with a code starting E11) and high_a1c (1 if the patient has any hba1c of at least 6.5, else 0) for patients with E11 codes on at least two distinct dates, or with at least one E11 code and a high HbA1c. Sort by patient_id.",
    topicIds: ["w11-d04-computable-phenotypes"],
    difficulty: "intermediate",
    hints: ["COUNT(DISTINCT dx_date) stops a duplicated code on one day from counting twice.", "Build the high-HbA1c patients in a separate CTE and LEFT JOIN it."],
    setup: CLINICAL_SETUP,
    solution: `WITH t2 AS (
  SELECT patient_id, COUNT(DISTINCT dx_date) AS dates FROM diagnoses WHERE code LIKE 'E11%' GROUP BY patient_id
), high_a1c AS (
  SELECT DISTINCT patient_id FROM labs WHERE test = 'hba1c' AND value >= 6.5
)
SELECT t2.patient_id, t2.dates AS e11_dates, h.patient_id IS NOT NULL AS high_a1c
FROM t2 LEFT JOIN high_a1c h ON h.patient_id = t2.patient_id
WHERE t2.dates >= 2 OR h.patient_id IS NOT NULL
ORDER BY t2.patient_id`,
    expectedColumns: ["patient_id", "e11_dates", "high_a1c"],
    expectedRows: [["P01", 2, 0], ["P07", 1, 1], ["P09", 2, 0]],
    orderMatters: true,
  },
  {
    kind: "sql",
    id: "sql-suppress-small-teams",
    title: "Survey results with a minimum group size",
    prompt:
      "Survey database (responses with dept, team and a 0/1 favorable answer). Return dept, team, respondents and pct_favorable (percent favorable, rounded to 1 decimal), but return NULL for pct_favorable when a team has fewer than 5 respondents. Sort by dept, then team.",
    topicIds: ["w06-d03-confidential-reporting"],
    difficulty: "beginner",
    hints: ["A CASE expression without ELSE returns NULL.", "If department totals were also published, one hidden team per department could be recovered by subtraction: that is why complementary suppression exists."],
    setup: SURVEY_SETUP,
    solution: `SELECT dept, team, COUNT(*) AS respondents,
  CASE WHEN COUNT(*) >= 5 THEN ROUND(100.0 * SUM(favorable) / COUNT(*), 1) END AS pct_favorable
FROM responses GROUP BY dept, team ORDER BY dept, team`,
    expectedColumns: ["dept", "team", "respondents", "pct_favorable"],
    expectedRows: [["Sales", "A", 6, 66.7], ["Sales", "B", 3, null], ["Support", "A", 5, 60], ["Support", "B", 7, 28.6]],
    orderMatters: true,
  },
];

/** Numeric drills for epidemiology, survey methods, measurement and people analytics. */
export const researchNumericDrills: DrillInput[] = [
  {
    kind: "numeric",
    id: "stat-risk-ratio-cohort",
    title: "Risk ratio from a cohort table",
    prompt: "24 of 120 exposed workers and 12 of 150 unexposed workers developed a condition. What is the risk ratio?",
    topicIds: ["w05-d03-epidemiologic-measures"],
    difficulty: "beginner",
    answer: 2.5,
    tolerance: 0.005,
    solution: "Risk in the exposed is 24 / 120 = 0.20 and in the unexposed 12 / 150 = 0.08, so RR = 0.20 / 0.08 = 2.5.",
    verifyPython: "print((24 / 120) / (12 / 150))",
  },
  {
    kind: "numeric",
    id: "stat-odds-ratio-cohort",
    title: "Odds ratio from the same table",
    prompt: "Using the same table (24 of 120 exposed, 12 of 150 unexposed), what is the odds ratio? Round to 3 decimals.",
    topicIds: ["w05-d03-epidemiologic-measures"],
    difficulty: "beginner",
    answer: 2.875,
    tolerance: 0.0005,
    solution: "Odds are 24 / 96 = 0.25 and 12 / 138 = 0.087, so OR = (24 x 138) / (96 x 12) = 2.875. It is further from 1 than the risk ratio because the outcome is not rare.",
    verifyPython: "print((24 * 138) / (96 * 12))",
  },
  {
    kind: "numeric",
    id: "stat-smr-indirect",
    title: "Standardized mortality ratio",
    prompt: "Reference death rates are 2 per 1,000 under age 50 and 10 per 1,000 at 50 and over. A county has 2,500 people under 50 and 750 aged 50 and over, and 18 observed deaths. What is the SMR?",
    topicIds: ["w05-d04-standardized-rates"],
    difficulty: "intermediate",
    answer: 1.44,
    tolerance: 0.005,
    solution: "Expected deaths = 2,500 x 0.002 + 750 x 0.010 = 5 + 7.5 = 12.5. SMR = observed / expected = 18 / 12.5 = 1.44.",
    verifyPython: "print(18 / (2500 * 0.002 + 750 * 0.010))",
  },
  {
    kind: "numeric",
    id: "stat-direct-age-adjusted",
    title: "Directly age-adjusted rate",
    prompt: "A standard population is 60% under 65 and 40% aged 65 and over. A county's rates are 1.5 per 1,000 under 65 and 12 per 1,000 at 65 and over. What is its age-adjusted rate per 1,000?",
    topicIds: ["w05-d04-standardized-rates"],
    difficulty: "beginner",
    answer: 5.7,
    tolerance: 0.005,
    unit: "per 1,000",
    solution: "Weight each age-specific rate by the standard population share: 0.6 x 1.5 + 0.4 x 12 = 0.9 + 4.8 = 5.7 per 1,000.",
    verifyPython: "print(0.6 * 1.5 + 0.4 * 12)",
  },
  {
    kind: "numeric",
    id: "stat-cohens-kappa-coders",
    title: "Cohen's kappa for two coders",
    prompt: "Two coders label 100 responses. Both say yes for 40, both say no for 35, coder A yes and B no for 10, and A no and B yes for 15. What is Cohen's kappa?",
    topicIds: ["w06-d04-annotation-reliability"],
    difficulty: "intermediate",
    answer: 0.5,
    tolerance: 0.005,
    solution: "Observed agreement is 0.75. A says yes 50% of the time and B 55%, so chance agreement is 0.5 x 0.55 + 0.5 x 0.45 = 0.5. Kappa = (0.75 - 0.5) / (1 - 0.5) = 0.5.",
    verifyPython: "po = 0.75\npe = 0.5 * 0.55 + 0.5 * 0.45\nprint((po - pe) / (1 - pe))",
  },
  {
    kind: "numeric",
    id: "stat-kish-effective-n",
    title: "Kish effective sample size",
    prompt: "A survey has 50 respondents with weight 1 and 50 with weight 3. What is the Kish effective sample size?",
    topicIds: ["w06-d01-survey-weights-raking"],
    difficulty: "intermediate",
    answer: 80,
    tolerance: 0.05,
    unit: "respondents",
    solution: "n_eff = (sum of weights)^2 / sum of squared weights = 200^2 / (50 x 1 + 50 x 9) = 40,000 / 500 = 80. Unequal weights cost 20% of the sample's precision.",
    verifyPython: "w = [1] * 50 + [3] * 50\nprint(sum(w) ** 2 / sum(x * x for x in w))",
  },
  {
    kind: "numeric",
    id: "stat-cluster-design-effect",
    title: "Design effect of a cluster sample",
    prompt: "A school survey samples 20 students per school, and the intraclass correlation of the outcome is 0.05. What is the design effect?",
    topicIds: ["w07-d04-multilevel-partial-pooling", "w06-d01-survey-weights-raking"],
    difficulty: "intermediate",
    answer: 1.95,
    tolerance: 0.005,
    solution: "deff = 1 + (m - 1) x ICC = 1 + 19 x 0.05 = 1.95. A sample of 1,000 students carries about as much information as 513 independent students.",
    verifyPython: "print(1 + (20 - 1) * 0.05)",
  },
  {
    kind: "numeric",
    id: "stat-screening-ppv",
    title: "Positive predictive value of a screening test",
    prompt: "A screening test has 90% sensitivity and 95% specificity, and 2% of the screened population has the condition. What share of positive results are true positives? Round to 3 decimals.",
    topicIds: ["w07-d03-classification-metrics", "w11-d04-computable-phenotypes"],
    difficulty: "intermediate",
    answer: 0.269,
    tolerance: 0.0015,
    solution: "Per 1,000 people: 20 have the condition and 18 test positive; 980 do not and 49 test positive. PPV = 18 / (18 + 49) = 0.269.",
    verifyPython: "tp = 0.02 * 0.90\nfp = 0.98 * 0.05\nprint(tp / (tp + fp))",
  },
  {
    kind: "numeric",
    id: "stat-adverse-impact-ratio",
    title: "Adverse impact ratio",
    prompt: "A screening step advances 48 of 120 applicants from group A and 30 of 100 from group B. What is the adverse impact ratio?",
    topicIds: ["w07-d05-fairness-audits"],
    difficulty: "beginner",
    answer: 0.75,
    tolerance: 0.005,
    solution: "Selection rates are 0.40 and 0.30, so the ratio is 0.30 / 0.40 = 0.75, below the four-fifths guideline of 0.8. Check intervals and practical significance before concluding.",
    verifyPython: "print((30 / 100) / (48 / 120))",
  },
  {
    kind: "numeric",
    id: "stat-rubin-total-variance",
    title: "Total variance after multiple imputation",
    prompt: "Five imputed datasets give an average within-imputation variance of 0.04 and a between-imputation variance of 0.01. What is Rubin's total variance?",
    topicIds: ["w05-d05-missing-data-imputation"],
    difficulty: "intermediate",
    answer: 0.052,
    tolerance: 0.0005,
    solution: "T = W + (1 + 1/m) B = 0.04 + 1.2 x 0.01 = 0.052. The between part adds the uncertainty about the missing values.",
    verifyPython: "m, W, B = 5, 0.04, 0.01\nprint(W + (1 + 1 / m) * B)",
  },
];
