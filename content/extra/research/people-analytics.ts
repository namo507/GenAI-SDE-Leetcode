import { code, defineTopic, edge, node, step } from "../../helpers";
import type { ExtraWeek } from "../types";

/** People analytics and people data science: workforce metrics, confidentiality, pay equity, fairness and time to exit. */
export const peopleAnalytics: ExtraWeek = {
  schedule: [
    {
      dayId: "w06-d02",
      topicId: "w06-d02-people-metrics-attrition",
      tasks: [
        { label: "Headcount, average headcount and attrition definitions", minutes: 25 },
        { label: "Compute department attrition and first-year cohorts", minutes: 25 },
      ],
    },
    {
      dayId: "w06-d03",
      topicId: "w06-d03-confidential-reporting",
      tasks: [
        { label: "Minimum group sizes and complementary suppression", minutes: 25 },
        { label: "k-anonymity and the differential privacy budget", minutes: 25 },
      ],
    },
    {
      dayId: "w07-d04",
      topicId: "w07-d04-pay-equity-regression",
      tasks: [
        { label: "Raw and adjusted pay gaps with log-pay regression", minutes: 25 },
        { label: "Oaxaca-Blinder decomposition and tainted controls", minutes: 25 },
      ],
    },
    {
      dayId: "w07-d05",
      topicId: "w07-d05-fairness-audits",
      tasks: [
        { label: "Selection rates, adverse impact and error-rate parity", minutes: 30 },
        { label: "Why calibration and equal error rates conflict", minutes: 20 },
      ],
    },
    {
      dayId: "w08-d05",
      topicId: "w08-d05-cox-proportional-hazards",
      tasks: [
        { label: "Hazards, censoring and the proportional hazards model", minutes: 25 },
        { label: "Fit a Cox model by Newton-Raphson and read the hazard ratio", minutes: 25 },
      ],
    },
  ],
  topics: [
    defineTopic({
      id: "w06-d02-people-metrics-attrition",
      slug: "people-metrics-attrition",
      title: "People metrics: headcount, attrition rates and tenure cohorts",
      domain: "analytics",
      roles: ["people-analyst", "people-data-scientist", "data-analyst"],
      difficulty: "beginner",
      minutes: 50,
      prerequisites: ["w02-d03-scd2-dimensions", "w06-d01-data-quality-eda"],
      objectives: [
        "Define headcount, average headcount and attrition rate with explicit populations, dates and exclusions",
        "Separate voluntary, involuntary and regretted exits, and annualize a partial-period rate transparently",
        "Use hire cohorts to measure first-year attrition without counting people who have not had a full year yet",
      ],
      summary:
        "Workforce metrics look simple and are argued about constantly, because each team defines them differently. Attrition is exits in a period divided by the average number of people who could have left, and every word in that sentence needs a rule: which exits, which employees (contractors? interns?), which dates and which snapshot. Cohort views by hire date separate the high early-tenure exit risk from calendar trends.",
      eli5: {
        analogy:
          "A club wants to know how many members quit this term. Counting quitters is easy, but you also need to know how many members there were to begin with, and new members who joined last week have barely had a chance to quit.",
        steps: [
          "Decide who counts as a member and who counts as quitting.",
          "Count members at the start and end of the term and average them.",
          "Divide the quitters by that average.",
          "For new members, wait until each has had a full year before judging whether new members tend to stay.",
        ],
        analogyLimit:
          "Employment records are messier than a club list: people transfer, go on leave, get rehired or have their records corrected later. Every metric needs rules for those cases, and the rules must stay fixed across periods.",
      },
      senior: {
        definition:
          "Headcount on date d counts employees with hire_date <= d and no termination on or before d. A period's average headcount is often (start + end) / 2 or the mean of month-end snapshots. Attrition rate = exits in the period / average headcount; voluntary, involuntary and regretted rates use the corresponding exit subsets. Annualized rate for a partial period is commonly rate x 12 / months.",
        invariants: [
          "The population (regular employees only, excluding interns and contractors, for example) is fixed before computing any metric.",
          "Exits count only when the termination date falls inside the period; earlier exits are excluded.",
          "The same snapshot rule (start and end, or monthly) is used for every period and department being compared.",
          "Cohort metrics only include people observed long enough for the outcome to be known.",
        ],
        mechanism: [
          "From effective-dated HR records (often an SCD2 table), compute who was active on each snapshot date.",
          "Sales starts the half-year with 7 people and ends with 5, so the average headcount is 6. Two voluntary exits give a period rate of 33%, or 67% annualized with the simple x 12 / 6 rule.",
          "An employee who left on 31 December 2025 is not in the January headcount and is not an exit in the period, which avoids a common double count.",
          "First-year attrition for 2025 hires counts one exit within a year, one person who completed a year and one hire too recent to judge, who is excluded from the denominator rather than counted as a stayer.",
          "Small teams make these rates jump: one exit in a team of six moves the rate by about 17 points, so reports show counts and use rolling 12-month windows.",
        ],
        complexity: "O(n) over employee records per snapshot, or O(n log n) to build daily headcount from sorted hire and exit events.",
        tradeoffs: [
          { option: "Start-and-end average headcount", choose: "Simple quarterly or annual reporting with stable headcount.", cost: "Misses swings within the period, such as seasonal hiring." },
          { option: "Monthly snapshot average", choose: "Fast-growing or seasonal workforces.", cost: "Needs reliable month-end history and more computation." },
          { option: "Rolling 12-month rate", choose: "Small teams and trend reporting.", cost: "Responds slowly to recent changes." },
        ],
        failureModes: [
          "Dividing exits by end-of-period headcount, which inflates the rate in shrinking teams.",
          "Counting transfers between departments as exits from the company.",
          "Including people hired last month in a first-year retention denominator as if they had stayed.",
          "Comparing departments without considering tenure mix, since new hires leave more often everywhere.",
        ],
        production:
          "Maintain a metrics dictionary with exact definitions, inclusions, exclusions and snapshot rules, owned jointly with HR. Build metrics from effective-dated tables with tests for edge cases (same-day hire and exit, rehires, retroactive corrections). Suppress or roll up small groups and show counts with every rate.",
        interviewAnswer:
          "I start by agreeing the definition: which employees, which exits (voluntary, involuntary, regretted), which period and how average headcount is computed. I compute it from effective-dated records, show counts next to rates, roll up small groups and use rolling windows for trends. For new-hire retention I use hire cohorts and only count people who have been observed long enough, or use survival methods.",
      },
      implementation: {
        problem: "Compute voluntary attrition by department for the first half of 2026 and first-year attrition for 2025 hires.",
        input: "Sixteen employees with department, hire date, termination date and exit type; period 2026-01-01 to 2026-06-30.",
        python: {
          code: code`
            from datetime import date

            EMPLOYEES = [
                ("E01", "Sales", "2023-03-01", None, None), ("E02", "Sales", "2024-07-15", "2026-02-10", "voluntary"),
                ("E03", "Sales", "2025-09-01", "2026-04-30", "voluntary"), ("E04", "Sales", "2026-02-01", None, None),
                ("E05", "Sales", "2022-01-10", "2026-05-15", "involuntary"), ("E06", "Sales", "2025-11-01", None, None),
                ("E07", "Engineering", "2021-06-01", None, None), ("E08", "Engineering", "2024-01-08", "2026-03-31", "voluntary"),
                ("E09", "Engineering", "2025-05-19", None, None), ("E10", "Engineering", "2026-03-01", None, None),
                ("E11", "Engineering", "2023-10-02", "2025-12-31", "voluntary"), ("E12", "Engineering", "2022-08-15", None, None),
                ("E13", "Sales", "2020-04-01", None, None), ("E14", "Sales", "2019-09-09", None, None),
                ("E15", "Engineering", "2020-02-03", None, None), ("E16", "Engineering", "2024-09-16", None, None),
            ]
            START, END = date(2026, 1, 1), date(2026, 6, 30)

            def parse(text):
                return date.fromisoformat(text) if text else None

            def active_on(hire, term, day) -> bool:
                return hire <= day and (term is None or term > day)

            def anniversary(day):
                return date(day.year + 1, 3, 1) if (day.month, day.day) == (2, 29) else date(day.year + 1, day.month, day.day)

            def department_rates(rows, dept, start, end, months):
                people = [(parse(h), parse(t), kind) for _, d, h, t, kind in rows if d == dept]
                start_hc = sum(active_on(h, t, start) for h, t, _ in people)
                end_hc = sum(active_on(h, t, end) for h, t, _ in people)
                average = (start_hc + end_hc) / 2
                exits = [kind for h, t, kind in people if t is not None and start <= t <= end]
                voluntary = exits.count("voluntary")
                rate = voluntary / average
                return start_hc, end_hc, average, voluntary, len(exits) - voluntary, rate, rate * 12 / months

            def first_year(rows, year, as_of):
                left = completed = too_new = 0
                for _, _, h, t, _ in rows:
                    hire, term = parse(h), parse(t)
                    if hire.year != year:
                        continue
                    if term is not None and term < anniversary(hire):
                        left += 1
                    elif anniversary(hire) <= as_of:
                        completed += 1
                    else:
                        too_new += 1
                return left, completed, too_new

            for dept in ["Sales", "Engineering"]:
                s, e, avg, vol, invol, rate, annual = department_rates(EMPLOYEES, dept, START, END, 6)
                print(f"{dept}: start {s}, end {e}, average {avg:.1f}, voluntary {vol}, involuntary {invol}, voluntary rate {rate * 100:.1f}% (annualized {annual * 100:.1f}%)")
            left, completed, too_new = first_year(EMPLOYEES, 2025, END)
            print(f"2025 hires: {left} left within a year, {completed} completed a year, {too_new} too new to judge")
          `,
        },
        r: {
          code: code`
            employees <- data.frame(
              id = sprintf("E%02d", 1:16),
              dept = c("Sales", "Sales", "Sales", "Sales", "Sales", "Sales", "Engineering", "Engineering", "Engineering", "Engineering",
                       "Engineering", "Engineering", "Sales", "Sales", "Engineering", "Engineering"),
              hire = as.Date(c("2023-03-01", "2024-07-15", "2025-09-01", "2026-02-01", "2022-01-10", "2025-11-01", "2021-06-01", "2024-01-08",
                               "2025-05-19", "2026-03-01", "2023-10-02", "2022-08-15", "2020-04-01", "2019-09-09", "2020-02-03", "2024-09-16")),
              term = as.Date(c(NA, "2026-02-10", "2026-04-30", NA, "2026-05-15", NA, NA, "2026-03-31", NA, NA, "2025-12-31", NA, NA, NA, NA, NA)),
              kind = c(NA, "voluntary", "voluntary", NA, "involuntary", NA, NA, "voluntary", NA, NA, "voluntary", NA, NA, NA, NA, NA)
            )
            period_start <- as.Date("2026-01-01"); period_end <- as.Date("2026-06-30")

            active_on <- function(hire, term, day) hire <= day & (is.na(term) | term > day)
            anniversary <- function(day) {
              md <- format(day, "%m-%d")
              md[md == "02-29"] <- "03-01"
              as.Date(paste0(as.integer(format(day, "%Y")) + 1, "-", md))
            }
            department_rates <- function(rows, dept, start, end, months) {
              p <- rows[rows$dept == dept, ]
              start_hc <- sum(active_on(p$hire, p$term, start))
              end_hc <- sum(active_on(p$hire, p$term, end))
              average <- (start_hc + end_hc) / 2
              in_period <- !is.na(p$term) & p$term >= start & p$term <= end
              voluntary <- sum(p$kind[in_period] == "voluntary")
              rate <- voluntary / average
              list(start = start_hc, end = end_hc, average = average, voluntary = voluntary,
                   involuntary = sum(in_period) - voluntary, rate = rate, annual = rate * 12 / months)
            }
            first_year <- function(rows, year, as_of) {
              cohort <- rows[as.integer(format(rows$hire, "%Y")) == year, ]
              due <- anniversary(cohort$hire)
              left <- !is.na(cohort$term) & cohort$term < due
              completed <- !left & due <= as_of
              c(left = sum(left), completed = sum(completed), too_new = sum(!left & !completed))
            }

            for (dept in c("Sales", "Engineering")) {
              r <- department_rates(employees, dept, period_start, period_end, 6)
              cat(sprintf("%s: start %d, end %d, average %.1f, voluntary %d, involuntary %d, voluntary rate %.1f%% (annualized %.1f%%)\n",
                          dept, r$start, r$end, r$average, r$voluntary, r$involuntary, r$rate * 100, r$annual * 100))
            }
            f <- first_year(employees, 2025, period_end)
            cat(sprintf("2025 hires: %d left within a year, %d completed a year, %d too new to judge\n", f[["left"]], f[["completed"]], f[["too_new"]]))
          `,
        },
        expectedOutput: code`
        Sales: start 7, end 5, average 6.0, voluntary 2, involuntary 1, voluntary rate 33.3% (annualized 66.7%)
        Engineering: start 6, end 6, average 6.0, voluntary 1, involuntary 0, voluntary rate 16.7% (annualized 33.3%)
        2025 hires: 1 left within a year, 1 completed a year, 1 too new to judge
      `,
        tests: {
          python: code`
            def test_exit_day_is_not_active():
                assert active_on(date(2025, 1, 1), date(2026, 1, 1), date(2026, 1, 1)) is False
                assert active_on(date(2026, 1, 1), None, date(2026, 1, 1)) is True

            def test_pre_period_exit_is_excluded():
                s, e, avg, vol, invol, rate, annual = department_rates(EMPLOYEES, "Engineering", START, END, 6)
                assert s == 6 and vol == 1

            def test_recent_hires_are_not_counted_as_stayers():
                assert first_year(EMPLOYEES, 2025, END) == (1, 1, 1)

            def test_leap_day_anniversary():
                assert anniversary(date(2024, 2, 29)) == date(2025, 3, 1)
          `,
          r: code`
            test_that("the exit day is not active", {
              expect_false(active_on(as.Date("2025-01-01"), as.Date("2026-01-01"), as.Date("2026-01-01")))
              expect_true(active_on(as.Date("2026-01-01"), as.Date(NA), as.Date("2026-01-01")))
            })
            test_that("a pre-period exit is excluded", {
              r <- department_rates(employees, "Engineering", period_start, period_end, 6)
              expect_equal(r$start, 6)
              expect_equal(r$voluntary, 1)
            })
            test_that("recent hires are not counted as stayers", {
              expect_equal(unname(first_year(employees, 2025, period_end)), c(1, 1, 1))
            })
            test_that("a leap-day anniversary moves to March 1", {
              expect_equal(anniversary(as.Date("2024-02-29")), as.Date("2025-03-01"))
            })
          `,
        },
        eli5Trace: [
          "On 1 January, Sales has 7 active people and on 30 June it has 5, so on average 6 people could have left.",
          "Two Sales employees left voluntarily during the half-year: 2 out of 6 is 33%, which doubles to about 67% on a yearly basis.",
          "An engineer who left on 31 December is neither in the January count nor an exit this half-year.",
          "Of the three 2025 hires, one left before their first anniversary, one passed it and one has not reached it yet, so that one is not counted either way.",
        ],
        complexity: { time: "O(n) per department and snapshot", space: "O(n)", note: "Daily headcount curves come from sorting hire and exit events once, O(n log n)." },
        edgeCases: [
          "Someone terminated on a snapshot date is not active on that date, so they are not double counted at the next start.",
          "A 29 February hire's anniversary moves to 1 March in non-leap years in both languages.",
          "A hire who has not reached their anniversary and has not left is excluded from first-year rates rather than counted as retained.",
        ],
        incorrect: {
          language: "sql",
          code: "SELECT dept, COUNT(*) FILTER (WHERE term_date >= '2026-01-01') * 1.0 / COUNT(*) AS attrition\nFROM employees GROUP BY dept;",
          whyWrong: "The denominator counts everyone ever employed, including people who left years ago and people not yet hired, and the numerator counts any exit after January, including next year's.",
          fix: "Compute active headcount at the period's start and end from effective dates, average them, and count only exits with a termination date inside the period, split by exit type.",
        },
        walkthrough: [
          { python: "def active_on", r: "active_on <- function", pythonLines: 2, rLines: 1, eli5: "Someone is on staff on a day if they were hired by then and have not left by then." },
          { python: "start_hc = sum(", r: "start_hc <- sum(", pythonLines: 3, rLines: 3, eli5: "Count staff on the first and last day and average them." },
          { python: "exits = [kind", r: "in_period <- !is.na", pythonLines: 3, rLines: 3, eli5: "Count only exits dated inside the half-year, split into voluntary and involuntary." },
          { python: "def first_year", r: "first_year <- function", pythonLines: 13, rLines: 7, eli5: "For one hiring year, sort people into left-before-anniversary, reached-anniversary and too-new-to-tell." },
        ],
      },
      flow: {
        title: "A defensible attrition number",
        nodes: [
          node("define", "Agree the definition", 0, 100),
          node("history", "Effective-dated records", 250, 100),
          node("headcount", "Start and end headcount", 500, 100),
          node("exits", "Exits in period by type", 750, 100),
          node("report", "Rates with counts", 750, 260),
        ],
        edges: [edge("define", "history"), edge("history", "headcount"), edge("headcount", "exits"), edge("exits", "report")],
        steps: [
          step("define", "", "Write down the population, exit types, period and snapshot rule with HR."),
          step("define history", "define-history", "Build from effective-dated HR history, not today's snapshot."),
          step("history headcount", "history-headcount", "Count who was active on each snapshot date and average."),
          step("headcount exits", "headcount-exits", "Count exits whose termination date falls inside the period."),
          step("exits report", "exits-report", "Report rates with counts, suppress small groups and use rolling windows for trends."),
        ],
      },
      practice: [
        {
          id: "w06-people-denominator",
          type: "recall",
          prompt: "A team had 40 people on 1 January and 20 on 31 December after a reorganization; 8 people left voluntarily. Compare the attrition rate using end headcount with the rate using average headcount.",
          answer: "End headcount gives 8 / 20 = 40%. Average headcount (40 + 20) / 2 = 30 gives about 26.7%. End headcount inflates the rate when a team shrinks; if 12 people transferred out in the reorganization, they should not count as exits either.",
          rubric: ["40% versus 26.7%", "Explains inflation", "Transfers are not exits"],
        },
        {
          id: "w06-people-new-hires",
          type: "case",
          prompt: "Leadership says first-year retention improved from 70% to 85% this year. The 85% includes everyone hired in the last 12 months. What is wrong, and how do you fix it?",
          answer: "Many recent hires have not had a full year to leave, so they look retained by construction. Measure first-year retention only for cohorts with a complete year of follow-up, or use Kaplan-Meier curves by hire cohort, which use partial follow-up correctly. Then compare like with like and check whether hiring mix changed.",
          rubric: ["Incomplete follow-up inflates retention", "Complete cohorts or survival curves", "Check mix changes"],
        },
        {
          id: "w06-people-dictionary",
          type: "design",
          prompt: "Draft the metrics-dictionary entry for 'regretted voluntary attrition'.",
          answer: "Definition: voluntary exits flagged as regretted by the manager and HR business partner at exit, divided by average regular full-time headcount over the period. Include: regular employees; exclude interns, contractors, internal transfers and retirements if policy says so. Data sources: HRIS termination reason and regretted flag (as of the exit date, not edited later). Snapshot: monthly average. Suppress groups under the minimum size. Owner and change log listed.",
          rubric: ["Numerator and denominator defined", "Inclusions and exclusions", "Source and timing of the flag", "Suppression and ownership"],
        },
      ],
      references: [
        { title: "U.S. Bureau of Labor Statistics: Job Openings and Labor Turnover Survey (separation rate definitions)", url: "https://www.bls.gov/jlt/", versionSensitive: true },
        { title: "ISO 30414:2018 Human resource management: Guidelines for internal and external human capital reporting" },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w06-d03-confidential-reporting",
      slug: "confidential-reporting",
      title: "Confidential reporting: minimum group sizes, k-anonymity and differential privacy",
      domain: "analytics",
      roles: ["people-analyst", "people-data-scientist", "informatics-scientist", "public-health-data-scientist", "social-data-scientist", "data-analyst", "data-engineer"],
      difficulty: "intermediate",
      minutes: 50,
      prerequisites: ["w06-d02-people-metrics-attrition", "w05-d01-descriptive-stats-clt"],
      objectives: [
        "Apply a minimum group size rule with complementary suppression so hidden cells cannot be recovered from totals",
        "Measure k-anonymity of quasi-identifiers after generalization and explain linkage attacks",
        "Explain differential privacy's privacy-loss budget and the noise-accuracy trade-off for counts",
      ],
      summary:
        "Engagement surveys, health surveillance tables and research data releases all promise that no individual can be singled out. Hiding cells below a threshold is not enough if row and column totals let someone subtract their way to the hidden value. Removing names is not enough if age, ZIP code and sex together identify people. Differential privacy offers a mathematical guarantee by adding calibrated noise, at a measurable cost in accuracy.",
      eli5: {
        analogy:
          "A teacher posts how many children in each group said they were unhappy, but hides groups with fewer than five children. If the teacher also posts the class total, anyone can subtract the visible groups and find the hidden number.",
        steps: [
          "Hide every group that is too small.",
          "If a row or column has exactly one hidden number, hide one more so subtraction does not work.",
          "Before sharing records, blur details (exact age to an age band, full ZIP code to the first three digits) until every combination describes several people.",
          "For the strongest promise, add a small random wobble to each published count so no single person's answer changes what others can learn much.",
        ],
        analogyLimit:
          "Each method protects against specific attacks. Suppression can still leak through other published tables, k-anonymity can fail when everyone in a group shares the same sensitive answer, and noise protects individuals only while the total privacy budget is respected.",
      },
      senior: {
        definition:
          "Primary suppression hides cells with counts below a threshold; complementary (secondary) suppression hides additional cells so that no suppressed value can be derived from published margins. A release is k-anonymous if every combination of quasi-identifiers is shared by at least k records. A mechanism M is epsilon-differentially private if, for neighboring datasets D and D' differing by one person, P(M(D) in S) <= e^epsilon P(M(D') in S) for every output set S; the Laplace mechanism adds noise with scale sensitivity / epsilon.",
        invariants: [
          "Suppression must consider every published margin and every linked table, not just one row.",
          "Quasi-identifiers are attributes an adversary could know from elsewhere (age, ZIP code, sex, hire date, job title).",
          "k-anonymity does not prevent attribute disclosure when a group is homogeneous in the sensitive value (hence l-diversity and t-closeness).",
          "Privacy loss accumulates across queries; the total epsilon spent must be tracked against a budget.",
        ],
        mechanism: [
          "Two cells in a 3 x 3 table of survey respondents fall below 5. Hiding only those two would let row and column totals reveal them, so the algorithm keeps hiding the smallest visible cell in any row or column with exactly one hidden cell.",
          "Here, protecting two small cells costs five more suppressions: seven of nine cells are hidden. That is a real lesson: small tables collapse quickly, which is why teams roll small groups up to larger units.",
          "After generalizing age to decades and ZIP codes to three digits, two people are still unique in their (age band, ZIP3, sex) combination, so the release is only 1-anonymous and needs more generalization or suppression.",
          "For a count with sensitivity 1 and epsilon 0.5, the Laplace scale is 2, so the published count is off by more than 5 about 8% of the time. Smaller epsilon means stronger privacy and noisier counts.",
          "In U.S. health data, HIPAA's Safe Harbor method removes 18 identifier types, including every date element except the year and all but the first three ZIP digits (those too when the three-digit area has 20,000 people or fewer), while Expert Determination relies on a documented statistical risk analysis.",
        ],
        complexity: "Suppression checks are O(rows x cols) per pass and usually take a few passes; k-anonymity counting is O(n) with a hash map.",
        tradeoffs: [
          { option: "Threshold plus complementary suppression", choose: "Fixed tables with a few small cells, such as dashboards and surveillance tables.", cost: "Loses many cells in small tables and can leak through overlapping tables." },
          { option: "Generalization to k-anonymity", choose: "Record-level releases to researchers under a data use agreement.", cost: "Reduces analytic detail and does not stop attribute disclosure or linkage with rich auxiliary data." },
          { option: "Differential privacy", choose: "Repeated or public releases where a formal guarantee matters, such as census tables.", cost: "Adds noise that hurts small groups most and requires managing a privacy budget." },
        ],
        failureModes: [
          "Suppressing small cells but publishing totals that let anyone subtract them back.",
          "Showing a manager the engagement results for a three-person team because the filter allowed it.",
          "Releasing 'de-identified' records with exact birth dates and five-digit ZIP codes.",
          "Answering unlimited differentially private queries, which spends the budget until there is no real protection.",
        ],
        production:
          "Enforce thresholds in the serving layer, not only in report design, including filters and drill-downs that could create small groups. Keep a disclosure review checklist, log releases, test suppression against all published margins and use established tools for statistical disclosure control. For DP releases, document epsilon, the accounting method and the expected error by group size.",
        interviewAnswer:
          "I set a minimum group size with stakeholders and enforce it in the data layer, including filters and drill-downs. For tables, I add complementary suppression so hidden cells cannot be derived from totals, and I check overlapping releases. For record-level sharing I measure k-anonymity on quasi-identifiers, generalize or suppress until it meets the agreed k and consider attribute disclosure. If releases are repeated or public, I consider differential privacy with an explicit budget and show stakeholders how much noise small groups will get.",
      },
      implementation: {
        problem: "Suppress small cells with complementary suppression, check k-anonymity after generalization and size a Laplace noise scale.",
        input: "Respondent counts by department and team: Sales 12, 3, 9; Support 7, 8, 2; Finance 15, 6, 11. Seven records with age, ZIP code and sex.",
        python: {
          code: code`
            import math

            DEPARTMENTS = ["Sales", "Support", "Finance"]
            COUNTS = [[12, 3, 9], [7, 8, 2], [15, 6, 11]]
            RECORDS = [(34, "29201", "F"), (36, "29205", "F"), (38, "29209", "F"), (52, "29201", "M"),
                       (57, "29212", "M"), (41, "29630", "F"), (45, "29631", "M")]

            def suppress(counts: list, min_cell: int) -> list:
                rows, cols = len(counts), len(counts[0])
                hidden = [[n < min_cell for n in row] for row in counts]
                lines = [[(r, c) for c in range(cols)] for r in range(rows)] + [[(r, c) for r in range(rows)] for c in range(cols)]
                changed = True
                while changed:
                    changed = False
                    for line in lines:
                        if sum(hidden[r][c] for r, c in line) == 1:
                            visible = [(r, c) for r, c in line if not hidden[r][c]]
                            r, c = min(visible, key=lambda cell: counts[cell[0]][cell[1]])
                            hidden[r][c] = True
                            changed = True
                return [[None if h else n for n, h in zip(row, mask)] for row, mask in zip(counts, hidden)]

            def generalize(record: tuple) -> tuple:
                age, zip_code, sex = record
                low = age // 10 * 10
                return f"{low}-{low + 9}", zip_code[:3] + "**", sex

            def k_anonymity(records: list) -> tuple:
                classes = {}
                for record in records:
                    key = generalize(record)
                    classes[key] = classes.get(key, 0) + 1
                return min(classes.values()), classes

            published = suppress(COUNTS, 5)
            print("published respondent counts (- means suppressed):")
            for name, row in zip(DEPARTMENTS, published):
                print(f"  {name}: " + ", ".join("-" if v is None else str(v) for v in row))
            print(f"suppressed cells: {sum(v is None for row in published for v in row)} of 9")
            k, classes = k_anonymity(RECORDS)
            print(f"k-anonymity after generalizing age and ZIP: k = {k}")
            for key in sorted(classes):
                if classes[key] < 2:
                    print("  unique: " + " ".join(key))
            epsilon, sensitivity = 0.5, 1.0
            scale = sensitivity / epsilon
            print(f"Laplace noise for a count with epsilon {epsilon:.1f}: scale {scale:.1f}, P(|noise| > 5) = {math.exp(-5 / scale):.3f}")
          `,
        },
        r: {
          code: code`
            counts <- rbind(Sales = c(12, 3, 9), Support = c(7, 8, 2), Finance = c(15, 6, 11))
            records <- data.frame(age = c(34, 36, 38, 52, 57, 41, 45),
                                  zip = c("29201", "29205", "29209", "29201", "29212", "29630", "29631"),
                                  sex = c("F", "F", "F", "M", "M", "F", "M"))

            suppress <- function(counts, min_cell) {
              hidden <- counts < min_cell
              lines <- c(lapply(seq_len(nrow(counts)), function(r) cbind(r, seq_len(ncol(counts)))),
                         lapply(seq_len(ncol(counts)), function(k) cbind(seq_len(nrow(counts)), k)))
              repeat {
                changed <- FALSE
                for (line in lines) {
                  if (sum(hidden[line]) == 1) {
                    visible <- line[!hidden[line], , drop = FALSE]
                    pick <- visible[which.min(counts[visible]), ]
                    hidden[pick[1], pick[2]] <- TRUE
                    changed <- TRUE
                  }
                }
                if (!changed) break
              }
              ifelse(hidden, NA, counts)
            }
            generalize <- function(r) {
              low <- r$age %/% 10 * 10
              paste(sprintf("%d-%d", as.integer(low), as.integer(low + 9)), paste0(substr(r$zip, 1, 3), "**"), r$sex)
            }

            published <- suppress(counts, 5)
            cat("published respondent counts (- means suppressed):\n")
            for (name in rownames(published)) {
              row <- published[name, ]
              cat(sprintf("  %s: %s\n", name, paste(ifelse(is.na(row), "-", row), collapse = ", ")))
            }
            cat(sprintf("suppressed cells: %d of 9\n", sum(is.na(published))))
            classes <- table(generalize(records))
            cat(sprintf("k-anonymity after generalizing age and ZIP: k = %d\n", min(classes)))
            for (key in sort(names(classes), method = "radix")) if (classes[[key]] < 2) cat(sprintf("  unique: %s\n", key))
            epsilon <- 0.5; sensitivity <- 1
            scale <- sensitivity / epsilon
            cat(sprintf("Laplace noise for a count with epsilon %.1f: scale %.1f, P(|noise| > 5) = %.3f\n", epsilon, scale, exp(-5 / scale)))
          `,
        },
        expectedOutput: code`
        published respondent counts (- means suppressed):
          Sales: -, -, -
          Support: -, 8, -
          Finance: 15, -, -
        suppressed cells: 7 of 9
        k-anonymity after generalizing age and ZIP: k = 1
          unique: 40-49 296** F
          unique: 40-49 296** M
        Laplace noise for a count with epsilon 0.5: scale 2.0, P(|noise| > 5) = 0.082
      `,
        tests: {
          python: code`
            def test_no_line_has_exactly_one_hidden_cell():
                published = suppress(COUNTS, 5)
                lines = [row for row in published] + [[row[c] for row in published] for c in range(3)]
                assert all(sum(v is None for v in line) != 1 for line in lines)

            def test_large_cells_are_untouched_when_nothing_is_small():
                assert suppress([[10, 20], [30, 40]], 5) == [[10, 20], [30, 40]]

            def test_generalization_creates_shared_classes():
                k, classes = k_anonymity(RECORDS[:3])
                assert k == 3 and classes[("30-39", "292**", "F")] == 3
          `,
          r: code`
            test_that("no line has exactly one hidden cell", {
              p <- suppress(counts, 5)
              expect_false(any(rowSums(is.na(p)) == 1))
              expect_false(any(colSums(is.na(p)) == 1))
            })
            test_that("large cells are untouched when nothing is small", {
              m <- matrix(c(10, 30, 20, 40), nrow = 2)
              expect_equal(suppress(m, 5), m)
            })
            test_that("generalization creates shared classes", {
              classes <- table(generalize(records[1:3, ]))
              expect_equal(min(classes), 3)
            })
          `,
        },
        eli5Trace: [
          "Sales team 2 (3 people) and Support team 3 (2 people) are below 5, so they are hidden first.",
          "Each of their rows and columns would then have exactly one hidden number, which totals could reveal, so the smallest visible neighbor is hidden too, and this repeats until no line has a lone hidden cell.",
          "Seven of nine numbers end up hidden, which shows why small groups are usually combined before reporting.",
          "In the record list, two people in their forties are still one of a kind after blurring, so the list is not safe to share yet.",
        ],
        complexity: { time: "O(passes x rows x cols) for suppression, O(n) for k-anonymity", space: "O(rows x cols + n)", note: "Optimal complementary suppression is a hard optimization problem; this greedy rule is safe for margins but not minimal." },
        edgeCases: [
          "A table with no small cells is published unchanged.",
          "Ties between equally small visible cells are broken by position, the same way in both languages.",
          "A line whose only visible cells are already hidden cannot leak, so the loop stops when no line has exactly one hidden cell.",
        ],
        incorrect: {
          language: "python",
          code: "table = {team: n if n >= 5 else None for team, n in counts.items()}\npublish(table, total=sum(counts.values()))",
          whyWrong: "With the total published and only one cell hidden, the hidden count equals the total minus the visible cells, so the suppression protects nobody.",
          fix: "Apply complementary suppression against every published margin (or roll small groups into larger ones), and enforce the threshold in the serving layer for filters and drill-downs.",
        },
        walkthrough: [
          { python: "hidden = [[n < min_cell", r: "hidden <- counts < min_cell", pythonLines: 1, rLines: 1, eli5: "Hide every cell that is below the minimum group size." },
          { python: "if sum(hidden[r][c] for r, c in line) == 1:", r: "if (sum(hidden[line]) == 1)", pythonLines: 5, rLines: 5, eli5: "Whenever a row or column has a single hidden cell, hide its smallest visible neighbor so subtraction fails." },
          { python: "def generalize", r: "generalize <- function", pythonLines: 4, rLines: 3, eli5: "Blur age into a decade and keep only the first three ZIP digits." },
          { python: "scale = sensitivity / epsilon", r: "scale <- sensitivity / epsilon", pythonLines: 2, rLines: 2, eli5: "A smaller privacy budget means a wider noise spread and more counts noticeably off." },
        ],
      },
      flow: {
        title: "Check disclosure before release",
        nodes: [
          node("threshold", "Minimum group size", 0, 100),
          node("complement", "Complementary suppression", 250, 100),
          node("quasi", "Quasi-identifier risk", 500, 100),
          node("noise", "Noise and privacy budget", 750, 100),
          node("review", "Disclosure review log", 750, 260),
        ],
        edges: [edge("threshold", "complement"), edge("complement", "quasi"), edge("quasi", "noise"), edge("noise", "review")],
        steps: [
          step("threshold", "", "Agree the minimum group size and enforce it in the data layer."),
          step("threshold complement", "threshold-complement", "Hide extra cells so no hidden value can be recovered from totals."),
          step("complement quasi", "complement-quasi", "For record releases, generalize quasi-identifiers until every combination is shared by k people."),
          step("quasi noise", "quasi-noise", "For repeated or public releases, add calibrated noise and track the privacy budget."),
          step("noise review", "noise-review", "Record what was released, to whom and under which rules."),
        ],
      },
      practice: [
        {
          id: "w06-conf-drilldown",
          type: "case",
          prompt: "A dashboard hides teams with fewer than 5 survey responses, but managers can filter by tenure band. A manager of 6 people filters to '0 to 1 year' and sees 2 responses. What went wrong and how do you fix it?",
          answer: "The threshold was applied to teams, not to every slice a user can create. Enforce the minimum on the final filtered group in the data layer, block or roll up filters that produce small groups, and check combinations of filters and repeated queries that could isolate people by difference.",
          rubric: ["Threshold must apply after filtering", "Enforce in data layer", "Differencing attacks across queries"],
        },
        {
          id: "w06-conf-k-anon-limit",
          type: "recall",
          prompt: "A release is 5-anonymous on age band, ZIP3 and sex. Why can it still disclose sensitive information?",
          answer: "If all five people in a class share the same sensitive value (for example the same diagnosis), anyone who knows a person is in that class learns their diagnosis: attribute disclosure. Linkage with other datasets can also narrow classes. l-diversity, t-closeness or differential privacy address these gaps.",
          rubric: ["Homogeneous classes", "Attribute disclosure", "Linkage with other data", "Stronger models"],
        },
        {
          id: "w06-conf-epsilon",
          type: "design",
          prompt: "A health department wants to publish weekly differentially private case counts by county all year. How do you plan the privacy budget?",
          answer: "Decide a total epsilon for the year with stakeholders and allocate it across weekly releases (for example equal shares, or more for important tables), knowing per-release noise grows as each share shrinks. Use the composition rule to account for every release, publish expected error by county size, consider releasing at coarser geography or longer periods for small counties, and avoid unplanned extra queries that spend the budget.",
          rubric: ["Total budget and allocation", "Composition across releases", "Error by group size", "Coarser releases for small areas"],
        },
      ],
      references: [
        { title: "HHS: Guidance Regarding Methods for De-identification of Protected Health Information", url: "https://www.hhs.gov/hipaa/for-professionals/special-topics/de-identification/index.html", versionSensitive: true },
        { title: "Dwork and Roth: The Algorithmic Foundations of Differential Privacy (Foundations and Trends in TCS, 2014)" },
        { title: "Sweeney (2002): k-anonymity: a model for protecting privacy, International Journal of Uncertainty, Fuzziness and Knowledge-Based Systems 10(5)" },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w07-d04-pay-equity-regression",
      slug: "pay-equity-regression",
      title: "Pay equity: adjusted gaps, Oaxaca-Blinder decomposition and tainted controls",
      domain: "statistics",
      roles: ["people-data-scientist", "people-analyst", "social-data-scientist", "data-scientist"],
      difficulty: "intermediate",
      minutes: 50,
      prerequisites: ["w07-d02-linear-logistic-regression"],
      objectives: [
        "Estimate raw and adjusted pay gaps with log-pay regression and interpret the group coefficient",
        "Decompose a gap into an explained (composition) part and an unexplained part with Oaxaca-Blinder",
        "Identify tainted controls such as job level that can carry the very inequity being measured",
      ],
      summary:
        "A raw pay gap compares average pay between groups. An adjusted gap compares people with similar legitimate pay factors such as experience and role. The choice of controls is the whole argument: controlling for job level asks whether people at the same level are paid equally, but if one group is promoted more slowly, level absorbs that inequity and the adjusted gap looks smaller than the problem.",
      eli5: {
        analogy:
          "Two groups of children get different pocket money. Part of the difference might be because one group is older, and older children get more everywhere. The rest is the part that age does not explain. But if one group is held back from moving up a grade, comparing children in the same grade hides that unfairness.",
        steps: [
          "Compare the average pocket money of the two groups: the raw gap.",
          "Compare children of the same age: the gap age does not explain.",
          "Split the raw gap into the part from age differences and the part that remains.",
          "Ask whether anything you compare on, such as grade, could itself be affected by unfair treatment.",
        ],
        analogyLimit:
          "Regression shows associations in historical data. An unexplained gap is not proof of discrimination, and a small adjusted gap is not proof of fairness, because both depend on which factors were measured and which were treated as legitimate.",
      },
      senior: {
        definition:
          "With log pay y regressed on a group indicator g and controls X, the coefficient on g is the adjusted gap in log points; exp(beta_g) - 1 is the percentage difference. The twofold Oaxaca-Blinder decomposition with reference coefficients from group A is ybar_A - ybar_B = (Xbar_A - Xbar_B)' beta_A + Xbar_B' (beta_A - beta_B): an explained part from different characteristics and an unexplained part from different returns.",
        invariants: [
          "Controls should be legitimate, pre-determined pay factors; variables that can be affected by the inequity (level, rating, title) are potentially tainted.",
          "Log pay makes effects multiplicative, which fits how pay structures work.",
          "The decomposition depends on the reference coefficients chosen; report the choice and check alternatives.",
          "Legal and policy definitions of comparable work, and the protected groups covered, vary by jurisdiction and must be confirmed with counsel.",
        ],
        mechanism: [
          "In the fixture, the raw gap is about -12.5 log points (women earn about 11.8% less on average).",
          "Controlling for experience shrinks the gap to about -8 log points: part of the raw gap reflects women having slightly less experience in this group.",
          "Adding job level shrinks it to about -3 log points. But women here reach level 3 less often at similar experience, so level absorbs a promotion gap. Reporting only this number would understate the inequity.",
          "Oaxaca-Blinder with men's coefficients splits the 0.125 gap into about 0.05 explained by experience and about 0.07 unexplained.",
          "A complete review runs both specifications, analyzes promotion and starting-pay processes separately, checks small cells and outliers and estimates the remediation cost of raising flagged pay.",
        ],
        complexity: "O(n p^2 + p^3) for ordinary least squares with n employees and p predictors.",
        tradeoffs: [
          { option: "Raw gap", choose: "Describing overall outcomes and representation across levels.", cost: "Mixes unequal pay for similar work with differences in roles and experience." },
          { option: "Adjusted gap with pre-determined controls", choose: "Asking whether similar people are paid similarly.", cost: "Omitted legitimate factors bias it in either direction." },
          { option: "Adjusted gap including level or rating", choose: "Testing equal pay within the same level, often required for compliance.", cost: "Can hide inequity that operates through promotions or ratings." },
        ],
        failureModes: [
          "Reporting only the fully adjusted gap and calling the organization fair.",
          "Controlling for performance ratings that themselves show group bias.",
          "Running regressions on tiny job groups and over-reading noisy coefficients.",
          "Sharing individual-level results without legal privilege or privacy safeguards.",
        ],
        production:
          "Run pay equity reviews under the governance and privilege your legal team requires, with documented job architecture and pay factors. Report raw and adjusted gaps with intervals, decompositions, promotion and starting-pay analyses, and a remediation plan with costs. Re-run after each pay cycle and keep code and model specifications versioned.",
        interviewAnswer:
          "I report the raw gap and adjusted gaps from regressions of log pay on group and legitimate controls, and I explain each control choice. I run specifications with and without potentially tainted variables such as level or rating, because if promotions are unequal, controlling for level hides part of the problem, and I analyze promotion rates directly. An Oaxaca-Blinder decomposition shows how much of the gap comes from different characteristics versus different returns. Results feed a remediation plan reviewed with legal and HR.",
      },
      implementation: {
        problem: "Estimate raw and adjusted log-pay gaps with and without job level, then decompose the gap with Oaxaca-Blinder.",
        input: "Twelve employees: group (1 = women), years of experience, level and salary in thousands.",
        python: {
          code: code`
            import math

            # group (1 = women), years of experience, level, salary in thousands
            STAFF = [(0, 2, 1, 65), (0, 4, 1, 65), (0, 6, 2, 80), (0, 8, 2, 82), (0, 10, 3, 101), (0, 12, 3, 101),
                     (1, 1, 1, 61), (1, 3, 1, 61), (1, 5, 1, 66), (1, 7, 2, 77), (1, 9, 2, 84), (1, 11, 2, 84)]

            def solve(a: list, b: list) -> list:
                n = len(b)
                m = [row[:] + [b[i]] for i, row in enumerate(a)]
                for col in range(n):
                    pivot = max(range(col, n), key=lambda r: abs(m[r][col]))
                    m[col], m[pivot] = m[pivot], m[col]
                    for r in range(col + 1, n):
                        f = m[r][col] / m[col][col]
                        m[r] = [x - f * y for x, y in zip(m[r], m[col])]
                x = [0.0] * n
                for i in reversed(range(n)):
                    x[i] = (m[i][n] - sum(m[i][j] * x[j] for j in range(i + 1, n))) / m[i][i]
                return x

            def ols(X: list, y: list) -> list:
                p = len(X[0])
                xtx = [[sum(row[i] * row[j] for row in X) for j in range(p)] for i in range(p)]
                xty = [sum(row[i] * v for row, v in zip(X, y)) for i in range(p)]
                return solve(xtx, xty)

            def mean(values: list) -> float:
                return sum(values) / len(values)

            y = [math.log(s[3]) for s in STAFF]
            men = [(s, v) for s, v in zip(STAFF, y) if s[0] == 0]
            women = [(s, v) for s, v in zip(STAFF, y) if s[0] == 1]
            raw = mean([v for _, v in women]) - mean([v for _, v in men])
            with_experience = ols([[1, s[0], s[1]] for s in STAFF], y)[1]
            with_level = ols([[1, s[0], s[1], s[2]] for s in STAFF], y)[1]
            b_men = ols([[1, s[1]] for s, _ in men], [v for _, v in men])
            b_women = ols([[1, s[1]] for s, _ in women], [v for _, v in women])
            exp_men, exp_women = mean([s[1] for s, _ in men]), mean([s[1] for s, _ in women])
            explained = (exp_men - exp_women) * b_men[1]
            unexplained = (b_men[0] - b_women[0]) + exp_women * (b_men[1] - b_women[1])
            for label, gap in [("raw gap", raw), ("adjusted for experience", with_experience), ("adjusted for experience and level", with_level)]:
                print(f"{label}: {gap:.3f} log points ({(math.exp(gap) - 1) * 100:.1f}%)")
            print(f"Oaxaca-Blinder (men's coefficients): explained {explained:.3f} + unexplained {unexplained:.3f} = {explained + unexplained:.3f}")
          `,
        },
        r: {
          code: code`
            # group (1 = women), years of experience, level, salary in thousands
            staff <- data.frame(group = rep(c(0, 1), each = 6), experience = c(2, 4, 6, 8, 10, 12, 1, 3, 5, 7, 9, 11),
                                level = c(1, 1, 2, 2, 3, 3, 1, 1, 1, 2, 2, 2), salary = c(65, 65, 80, 82, 101, 101, 61, 61, 66, 77, 84, 84))

            ols <- function(X, y) as.vector(solve(crossprod(X), crossprod(X, y)))

            staff$log_pay <- log(staff$salary)
            men <- staff[staff$group == 0, ]; women <- staff[staff$group == 1, ]
            raw <- mean(women$log_pay) - mean(men$log_pay)
            with_experience <- ols(cbind(1, staff$group, staff$experience), staff$log_pay)[2]
            with_level <- ols(cbind(1, staff$group, staff$experience, staff$level), staff$log_pay)[2]
            b_men <- ols(cbind(1, men$experience), men$log_pay)
            b_women <- ols(cbind(1, women$experience), women$log_pay)
            explained <- (mean(men$experience) - mean(women$experience)) * b_men[2]
            unexplained <- (b_men[1] - b_women[1]) + mean(women$experience) * (b_men[2] - b_women[2])
            gaps <- c("raw gap" = raw, "adjusted for experience" = with_experience, "adjusted for experience and level" = with_level)
            for (label in names(gaps)) cat(sprintf("%s: %.3f log points (%.1f%%)\n", label, gaps[[label]], (exp(gaps[[label]]) - 1) * 100))
            cat(sprintf("Oaxaca-Blinder (men's coefficients): explained %.3f + unexplained %.3f = %.3f\n", explained, unexplained, explained + unexplained))
          `,
        },
        expectedOutput: code`
        raw gap: -0.125 log points (-11.8%)
        adjusted for experience: -0.080 log points (-7.7%)
        adjusted for experience and level: -0.031 log points (-3.0%)
        Oaxaca-Blinder (men's coefficients): explained 0.051 + unexplained 0.074 = 0.125
      `,
        tests: {
          python: code`
            def test_decomposition_adds_up_to_the_raw_gap():
                assert abs((explained + unexplained) + raw) < 1e-10

            def test_controls_shrink_the_gap_in_this_data():
                assert raw < with_experience < with_level < 0

            def test_ols_recovers_a_known_line():
                X = [[1, x] for x in range(5)]
                beta = ols(X, [3 + 2 * x for x in range(5)])
                assert abs(beta[0] - 3) < 1e-10 and abs(beta[1] - 2) < 1e-10
          `,
          r: code`
            test_that("the decomposition adds up to the raw gap", {
              expect_equal(explained + unexplained, -raw)
            })
            test_that("the hand-written OLS matches lm", {
              fit <- lm(log_pay ~ group + experience + level, data = staff)
              expect_equal(with_level, unname(coef(fit)["group"]))
            })
            test_that("controls shrink the gap in this data", {
              expect_true(raw < with_experience && with_experience < with_level && with_level < 0)
            })
          `,
        },
        eli5Trace: [
          "On average, women in this group earn about 12% less than men.",
          "Comparing people with the same experience, the gap is about 8%, because the women here have slightly less experience.",
          "Comparing people with the same experience and the same level, the gap is only about 3%, but that is because women at similar experience sit at lower levels.",
          "The decomposition says about 0.05 of the 0.125 log-point gap comes from experience differences and about 0.07 remains unexplained.",
        ],
        complexity: { time: "O(n p^2 + p^3)", space: "O(n p + p^2)", note: "Real reviews fit hundreds of employees per job group, with robust standard errors and outlier checks." },
        edgeCases: [
          "The explained and unexplained parts always add up to the raw gap for OLS with an intercept, which the first test checks.",
          "If a control is constant within a group (for example everyone at one level), the group-specific regression cannot estimate its slope.",
          "Choosing women's coefficients as the reference changes the split between explained and unexplained, so report the choice.",
        ],
        incorrect: {
          language: "python",
          code: "model = ols('log_pay ~ woman + experience + level + rating')\nprint('no pay gap' if abs(model['woman']) < 0.02 else 'gap')",
          whyWrong: "Level and rating can be shaped by the same bias being measured, so controlling for them can hide inequity; and a small coefficient is not evidence of no gap without intervals and checks of promotion and rating processes.",
          fix: "Report raw and adjusted gaps from specifications with and without potentially tainted controls, with intervals, and analyze promotion and rating outcomes by group directly.",
        },
        walkthrough: [
          { python: "def ols(", r: "ols <- function", pythonLines: 5, rLines: 1, eli5: "Fit a straight-line model by solving the normal equations; R's solve() does what the Python helper spells out." },
          { python: "raw = mean(", r: "raw <- mean(", pythonLines: 3, rLines: 3, eli5: "Compute the raw gap, then the gap among people with the same experience, then the same experience and level." },
          { python: "b_men = ols(", r: "b_men <- ols(", pythonLines: 2, rLines: 2, eli5: "Fit a separate pay line for each group." },
          { python: "explained = (exp_men", r: "explained <- (mean(men", pythonLines: 2, rLines: 2, eli5: "Split the gap: the part from different experience and the part from different pay for the same experience." },
        ],
      },
      flow: {
        title: "Measure a pay gap without hiding it",
        nodes: [
          node("raw", "Raw gap", 0, 100),
          node("controls", "Choose legitimate controls", 250, 100),
          node("adjusted", "Adjusted gaps, several specs", 500, 100),
          node("decompose", "Oaxaca-Blinder split", 750, 100),
          node("process", "Promotion and starting pay", 750, 260),
        ],
        edges: [edge("raw", "controls"), edge("controls", "adjusted"), edge("adjusted", "decompose"), edge("decompose", "process")],
        steps: [
          step("raw", "", "Start with the raw gap and representation by level."),
          step("raw controls", "raw-controls", "Agree which factors are legitimate and which could be tainted."),
          step("controls adjusted", "controls-adjusted", "Estimate adjusted gaps with and without tainted controls."),
          step("adjusted decompose", "adjusted-decompose", "Split the gap into characteristics and returns."),
          step("decompose process", "decompose-process", "Analyze the processes, such as promotions, that a level control would hide."),
        ],
      },
      practice: [
        {
          id: "w07-pay-tainted",
          type: "recall",
          prompt: "What is a tainted control in a pay equity regression? Give two examples.",
          answer: "A variable that may itself be affected by the inequity being measured, so controlling for it absorbs part of the gap. Examples: job level when promotions are unequal, performance rating when ratings show group bias, and starting salary when offers differ by group.",
          rubric: ["Definition", "Level example", "Rating or starting pay example"],
        },
        {
          id: "w07-pay-small-group",
          type: "case",
          prompt: "A pay equity regression for a job group of 14 people shows women paid 9% less, with a wide interval that includes zero. Legal asks whether there is a problem. What do you say?",
          answer: "The data are too small to separate a real 9% gap from noise, so 'not statistically significant' does not mean equal pay. I would review individual pay positions against the pay range and comparable employees, check the factors driving outliers, pool with similar job groups if defensible and consider remediating individual cases with no legitimate explanation.",
          rubric: ["Small sample, wide interval", "Absence of evidence is not equality", "Individual review", "Pooling or remediation"],
        },
        {
          id: "w07-pay-remediation",
          type: "design",
          prompt: "Design the remediation step after a pay equity review finds an unexplained gap.",
          answer: "Use the model to predict each employee's pay from legitimate factors, flag those below a threshold (for example more than 5% below prediction), review flagged cases with HR for legitimate explanations, estimate the cost of raising unexplained cases, implement adjustments in the next pay cycle, and re-run the analysis to confirm the gap closed. Fix root causes in offers and promotions so the gap does not reappear.",
          rubric: ["Predicted pay and flags", "Human review", "Cost estimate", "Re-run and root-cause fixes"],
        },
      ],
      references: [
        { title: "Blinder (1973): Wage discrimination: reduced form and structural estimates, Journal of Human Resources 8(4); Oaxaca (1973): Male-female wage differentials in urban labor markets, International Economic Review 14(3)" },
        { title: "U.S. EEOC: Equal Pay/Compensation Discrimination", url: "https://www.eeoc.gov/equal-paycompensation-discrimination", versionSensitive: true },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w07-d05-fairness-audits",
      slug: "fairness-audits",
      title: "Fairness audits: adverse impact, error-rate parity and calibration",
      domain: "ml",
      roles: ["people-data-scientist", "people-analyst", "public-health-data-scientist", "informatics-scientist", "social-data-scientist", "data-scientist", "ml-engineer"],
      difficulty: "intermediate",
      minutes: 50,
      prerequisites: ["w07-d03-classification-metrics", "w05-d02-hypothesis-testing"],
      objectives: [
        "Compute selection rates and the adverse impact ratio, and explain what the four-fifths rule does and does not establish",
        "Compare true-positive rate, false-positive rate and positive predictive value by group at a fixed threshold",
        "Explain why calibration and equal error rates usually cannot all hold when base rates differ, and choose criteria with stakeholders",
      ],
      summary:
        "Models and rules now screen job applicants, flag patients for care programs and prioritize outreach. A fairness audit asks how outcomes and errors differ across groups. Different definitions of fairness (equal selection rates, equal error rates, equally calibrated scores) answer different questions, and when groups have different base rates they cannot all be satisfied at once, so the choice is a values and legal decision, informed by data.",
      eli5: {
        analogy:
          "A coach picks players with a speed test. If the test picks 60% of one group and 20% of another, that difference needs checking. Even if the test is equally accurate, it can still make different kinds of mistakes for different groups.",
        steps: [
          "Count how often each group is picked.",
          "Divide the smaller rate by the larger one; well below 0.8 is a warning sign.",
          "Among people who would actually do well, check how often each group is picked.",
          "Among people who would not, check how often each group is wrongly picked.",
          "Among the picked, check how often each group really does well.",
        ],
        analogyLimit:
          "The data used to judge 'would actually do well' can itself carry past unfairness, and these checks describe outcomes rather than causes. A warning sign starts an investigation into whether the test is job-related and whether a less harmful alternative exists.",
      },
      senior: {
        definition:
          "Selection rate SR_g = selected_g / applicants_g, and the adverse impact ratio is min_g SR_g / max_g SR_g. Under the U.S. Uniform Guidelines a ratio below 0.8 (four-fifths) is generally regarded as evidence of adverse impact, and smaller differences can still count when they are statistically and practically significant. Error-rate parity (equalized odds) compares TPR and FPR across groups; predictive parity compares PPV; calibration within groups requires P(Y = 1 | score = s, group) = s.",
        invariants: [
          "Audit at the actual decision threshold and decision process, not just the score's AUC.",
          "Base rates and label quality differ across groups and must be reported, because labels can encode historical bias.",
          "When base rates differ and the classifier is imperfect, calibration and equal FPR and FNR cannot all hold (Chouldechova 2017; Kleinberg, Mullainathan and Raghavan 2017).",
          "Small groups need intervals; a ratio from 10 applicants is very noisy.",
        ],
        mechanism: [
          "Group A selects 6 of 10 applicants and group B 2 of 10, so the adverse impact ratio is 0.33, far below 0.8.",
          "Among qualified applicants (by the outcome label), A is selected 80% of the time and B 50%: B's qualified applicants are missed more often.",
          "Among unqualified applicants, A is selected 40% of the time and B never; precision is 0.67 for A and 1.00 for B. The same threshold produces different error profiles because score distributions differ.",
          "With base rates of 0.5 and 0.4, equalizing every metric at once is impossible; choosing which errors matter most is a policy decision about harms.",
          "In U.S. employment, adjusting scores or cutoffs by protected group is prohibited (Civil Rights Act section 703(l)), so remedies focus on job-relatedness, validity and less discriminatory alternatives rather than group-specific thresholds; other domains have their own legal constraints.",
        ],
        complexity: "O(n) to compute group confusion matrices at a threshold; O(n log n) to sweep thresholds.",
        tradeoffs: [
          { option: "Selection-rate parity (adverse impact)", choose: "Employment screening compliance and outcome-based monitoring.", cost: "Ignores whether selected people are qualified; can conflict with accuracy-based criteria." },
          { option: "Error-rate parity (equalized odds)", choose: "Harms come from missed or wrongly flagged individuals, such as care management or fraud review.", cost: "May require group-aware decision rules, which can be unlawful in some domains." },
          { option: "Calibration within groups", choose: "Scores are used as probabilities by humans making individual decisions.", cost: "Allows different error rates across groups when base rates differ." },
        ],
        failureModes: [
          "Reporting only overall accuracy or AUC.",
          "Using a label such as past health spending that reflects unequal access as a proxy for need.",
          "Declaring a model fair because it excludes the protected attribute, while proxies such as ZIP code remain.",
          "Running the four-fifths rule on tiny groups without intervals or practical significance.",
        ],
        production:
          "Document the decision, harms, groups and fairness criteria before building. Audit by group at the deployed threshold with intervals, monitor over time, review label validity and proxies, and record mitigation decisions with legal review. Keep a human appeal path and publish a model card that states limits.",
        interviewAnswer:
          "I audit at the actual threshold: selection rates and the adverse impact ratio, plus TPR, FPR and PPV by group with intervals. I explain that when base rates differ we cannot equalize calibration and all error rates at once, so we choose criteria based on the harms of each error, with legal input. I also check whether the label itself is biased, look for proxies, and in hiring focus mitigation on job-relatedness and less discriminatory alternatives rather than group-specific cutoffs.",
      },
      implementation: {
        problem: "Audit a screening threshold: selection rates, adverse impact ratio and error rates by group.",
        input: "Two groups of ten applicants with scores and qualification labels; threshold 0.5.",
        python: {
          code: code`
            SCORES = {
                "A": [0.90, 0.80, 0.75, 0.70, 0.60, 0.55, 0.40, 0.30, 0.20, 0.10],
                "B": [0.85, 0.65, 0.45, 0.42, 0.40, 0.35, 0.30, 0.25, 0.20, 0.10],
            }
            QUALIFIED = {"A": [1, 1, 1, 0, 1, 0, 1, 0, 0, 0], "B": [1, 1, 1, 1, 0, 0, 0, 0, 0, 0]}

            def audit(scores: list, labels: list, threshold: float) -> dict:
                selected = [s >= threshold for s in scores]
                tp = sum(1 for s, y in zip(selected, labels) if s and y == 1)
                fp = sum(1 for s, y in zip(selected, labels) if s and y == 0)
                positives, negatives = sum(labels), len(labels) - sum(labels)
                return {
                    "selection": sum(selected) / len(scores), "base": positives / len(labels),
                    "tpr": tp / positives, "fpr": fp / negatives,
                    "ppv": tp / (tp + fp) if tp + fp else float("nan"),
                }

            results = {g: audit(SCORES[g], QUALIFIED[g], 0.5) for g in SCORES}
            for g, r in results.items():
                print(f"group {g}: selection {r['selection']:.2f}, base rate {r['base']:.2f}, TPR {r['tpr']:.2f}, FPR {r['fpr']:.2f}, PPV {r['ppv']:.2f}")
            rates = [r["selection"] for r in results.values()]
            ratio = min(rates) / max(rates)
            print(f"adverse impact ratio {ratio:.2f} ({'below' if ratio < 0.8 else 'at or above'} the four-fifths guideline)")
          `,
        },
        r: {
          code: code`
            scores <- list(A = c(0.90, 0.80, 0.75, 0.70, 0.60, 0.55, 0.40, 0.30, 0.20, 0.10),
                           B = c(0.85, 0.65, 0.45, 0.42, 0.40, 0.35, 0.30, 0.25, 0.20, 0.10))
            qualified <- list(A = c(1, 1, 1, 0, 1, 0, 1, 0, 0, 0), B = c(1, 1, 1, 1, 0, 0, 0, 0, 0, 0))

            audit <- function(scores, labels, threshold) {
              selected <- scores >= threshold
              tp <- sum(selected & labels == 1); fp <- sum(selected & labels == 0)
              c(selection = mean(selected), base = mean(labels), tpr = tp / sum(labels == 1),
                fpr = fp / sum(labels == 0), ppv = if (tp + fp > 0) tp / (tp + fp) else NaN)
            }

            results <- lapply(names(scores), function(g) audit(scores[[g]], qualified[[g]], 0.5))
            names(results) <- names(scores)
            for (g in names(results)) {
              r <- results[[g]]
              cat(sprintf("group %s: selection %.2f, base rate %.2f, TPR %.2f, FPR %.2f, PPV %.2f\n", g, r["selection"], r["base"], r["tpr"], r["fpr"], r["ppv"]))
            }
            rates <- sapply(results, function(r) r["selection"])
            ratio <- min(rates) / max(rates)
            cat(sprintf("adverse impact ratio %.2f (%s the four-fifths guideline)\n", ratio, if (ratio < 0.8) "below" else "at or above"))
          `,
        },
        expectedOutput: code`
        group A: selection 0.60, base rate 0.50, TPR 0.80, FPR 0.40, PPV 0.67
        group B: selection 0.20, base rate 0.40, TPR 0.50, FPR 0.00, PPV 1.00
        adverse impact ratio 0.33 (below the four-fifths guideline)
      `,
        tests: {
          python: code`
            def test_adverse_impact_ratio_matches_hand_calculation():
                assert abs(ratio - 0.2 / 0.6) < 1e-12

            def test_rates_match_hand_counts():
                b = audit(SCORES["B"], QUALIFIED["B"], 0.5)
                assert b["selection"] == 0.2 and b["tpr"] == 0.5 and b["fpr"] == 0 and b["ppv"] == 1

            def test_lower_threshold_selects_more():
                assert audit(SCORES["B"], QUALIFIED["B"], 0.4)["selection"] > audit(SCORES["B"], QUALIFIED["B"], 0.5)["selection"]
          `,
          r: code`
            test_that("rates match hand counts", {
              b <- audit(scores$B, qualified$B, 0.5)
              expect_equal(unname(b["selection"]), 0.2)
              expect_equal(unname(b["tpr"]), 0.5)
              expect_equal(unname(b["fpr"]), 0)
              expect_equal(unname(b["ppv"]), 1)
            })
            test_that("a lower threshold selects more", {
              expect_gt(audit(scores$B, qualified$B, 0.4)["selection"], audit(scores$B, qualified$B, 0.5)["selection"])
            })
            test_that("no selections gives an undefined PPV", {
              expect_true(is.nan(unname(audit(c(0.1, 0.2), c(1, 0), 0.5)["ppv"])))
            })
          `,
        },
        eli5Trace: [
          "The 0.5 cutoff picks 6 of 10 people in group A but only 2 of 10 in group B.",
          "Dividing 0.2 by 0.6 gives 0.33, far below the 0.8 warning line.",
          "Among people who would actually succeed, A's are picked 80% of the time and B's only half the time.",
          "B's picks are always right (PPV 1.0) while A's are right two thirds of the time, which shows that one fairness number never tells the whole story.",
        ],
        complexity: { time: "O(n) per threshold", space: "O(groups)", note: "Bootstrap the ratio and error rates for intervals with small groups." },
        edgeCases: [
          "If a group has no selections, PPV is undefined (NaN) rather than zero, which the R test checks.",
          "A group with no qualified applicants makes TPR undefined; report it rather than dividing by zero.",
          "Lowering the threshold can only add selections, so selection rate never decreases, which the third test checks.",
        ],
        incorrect: {
          language: "python",
          code: "features = [c for c in df.columns if c not in ('race', 'sex')]\nprint('model is fair: protected attributes removed')",
          whyWrong: "Removing protected attributes does not stop proxies (ZIP code, school, gaps in employment) from reproducing group differences, and says nothing about outcomes or error rates.",
          fix: "Audit outcomes and errors by group at the decision threshold, test for proxies, check label quality and document the chosen fairness criteria and mitigations with legal review.",
        },
        walkthrough: [
          { python: "selected = [s >= threshold", r: "selected <- scores >= threshold", pythonLines: 3, rLines: 2, eli5: "Apply the cutoff, then count correct picks and wrong picks." },
          { python: "\"selection\": sum(selected)", r: "c(selection = mean(selected)", pythonLines: 3, rLines: 2, eli5: "Turn the counts into the selection rate, base rate and the three error measures." },
          { python: "rates = [r[\"selection\"]", r: "rates <- sapply(", pythonLines: 3, rLines: 3, eli5: "Divide the lowest selection rate by the highest and compare with the four-fifths guideline." },
        ],
      },
      flow: {
        title: "Audit the decision, not just the score",
        nodes: [
          node("decision", "Decision and harms", 0, 100),
          node("groups", "Groups and labels", 250, 100),
          node("rates", "Selection and error rates", 500, 100),
          node("criteria", "Choose criteria with stakeholders", 750, 100),
          node("monitor", "Mitigate and monitor", 750, 260),
        ],
        edges: [edge("decision", "groups"), edge("groups", "rates"), edge("rates", "criteria"), edge("criteria", "monitor")],
        steps: [
          step("decision", "", "Write down what the decision is and who is harmed by each kind of error."),
          step("decision groups", "decision-groups", "Define the groups and check whether the labels reflect past bias."),
          step("groups rates", "groups-rates", "Compute selection rates, TPR, FPR and PPV at the real threshold, with intervals."),
          step("rates criteria", "rates-criteria", "Pick the fairness criteria that match the harms, knowing they conflict when base rates differ."),
          step("criteria monitor", "criteria-monitor", "Apply lawful mitigations, document them and keep monitoring."),
        ],
      },
      practice: [
        {
          id: "w07-fair-label",
          type: "case",
          prompt: "A care-management model predicts future health spending and enrolls the top 3%. An audit shows Black patients with the same predicted spending are sicker than White patients. What went wrong?",
          answer: "The label, spending, is a biased proxy for health need because unequal access means less is spent on equally sick Black patients. The model can be well calibrated for spending and still under-enroll sicker patients. Fix the label (use measures of health need such as active chronic conditions), re-audit enrollment by need and monitor outcomes.",
          rubric: ["Label is a biased proxy", "Calibration on the wrong target", "Change the label to need", "Re-audit"],
        },
        {
          id: "w07-fair-impossibility",
          type: "recall",
          prompt: "Why can a risk score not be calibrated within groups and have equal false-positive and false-negative rates across groups at the same time?",
          answer: "When base rates differ and prediction is imperfect, calibration ties the score distribution to each group's base rate, which forces different error rates at any common threshold. Only a perfect predictor or equal base rates avoid the conflict, so the audit must choose which criteria matter most for the decision.",
          rubric: ["Different base rates", "Imperfect prediction", "Choice of criteria"],
        },
        {
          id: "w07-fair-hiring",
          type: "design",
          prompt: "A resume-screening tool shows an adverse impact ratio of 0.62 for older applicants. Outline your response.",
          answer: "Confirm with intervals and practical significance, then find the driver (features such as graduation year or years since degree acting as age proxies). Review job-relatedness and validity evidence, test less discriminatory alternatives (removing proxies, different features or a different cutoff for everyone), document decisions with legal counsel, and monitor after changes. Do not set age-specific cutoffs.",
          rubric: ["Confirm with uncertainty", "Find proxies", "Validity and less discriminatory alternatives", "Legal review and monitoring"],
        },
      ],
      references: [
        { title: "Uniform Guidelines on Employee Selection Procedures, 29 CFR 1607.4(D) (four-fifths rule)", url: "https://www.ecfr.gov/current/title-29/subtitle-B/chapter-XIV/part-1607/section-1607.4", versionSensitive: true },
        { title: "Obermeyer et al. (2019): Dissecting racial bias in an algorithm used to manage the health of populations, Science 366(6464)" },
        { title: "Chouldechova (2017): Fair prediction with disparate impact, Big Data 5(2)" },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w08-d05-cox-proportional-hazards",
      slug: "cox-proportional-hazards",
      title: "Cox proportional hazards: modeling time to attrition or illness",
      domain: "advanced-ml",
      roles: ["people-data-scientist", "people-analyst", "public-health-data-scientist", "data-scientist"],
      difficulty: "advanced",
      minutes: 50,
      prerequisites: ["w08-d04-kaplan-meier-survival"],
      objectives: [
        "Explain the hazard, censoring and the proportional hazards assumption in plain language",
        "Fit a one-covariate Cox model by Newton-Raphson on the partial likelihood and read the hazard ratio",
        "Check proportional hazards and avoid immortal time bias and post-baseline covariates",
      ],
      summary:
        "Kaplan-Meier curves describe how long people stay or stay healthy; the Cox model asks how covariates change the rate of the event at every moment. Its hazard ratio compares the instantaneous risk between groups among people still at risk, using censored people for as long as they were observed. It is the workhorse for attrition in people analytics and for time-to-event outcomes in public health.",
      eli5: {
        analogy:
          "Two groups of runners in a long race drop out at different times, and some are still running when the cameras stop. At each moment someone drops out, you ask: of everyone still running right now, was the dropout more likely from group 1 or group 2?",
        steps: [
          "Line up every moment when someone drops out.",
          "At each moment, look only at the runners still in the race, including those who later leave the camera's view.",
          "Ask how surprising it is that the dropout came from their group.",
          "Find the group effect that makes all those dropouts least surprising overall.",
        ],
        analogyLimit:
          "The model assumes the group effect is the same at every moment (proportional hazards). If one group drops out early but the other catches up later, a single hazard ratio averages away that story.",
      },
      senior: {
        definition:
          "The Cox model specifies h(t | x) = h0(t) exp(beta x) with an unspecified baseline hazard h0. Beta is estimated by maximizing the partial likelihood prod over events i of exp(beta x_i) / sum over the risk set R(t_i) of exp(beta x_j). exp(beta) is the hazard ratio. With ties, Breslow's approximation uses the full risk set for every tied event; Efron's is more accurate.",
        invariants: [
          "Censoring is noninformative: people censored at time t have the same future hazard as those still observed with the same covariates.",
          "Covariates are measured at or before time zero, or modelled explicitly as time-varying.",
          "The hazard ratio is constant over time (proportional hazards); check with Schoenfeld residuals or log-minus-log plots.",
          "Time zero is defined consistently, such as hire date or diagnosis date, for everyone.",
        ],
        mechanism: [
          "Twelve people are followed for up to 16 months; group 1 (x = 1) exits at months 2, 3, 5, 8 and 11 and one is censored at 6, while group 0 exits at 4, 9 and 14 with three censored.",
          "At each exit time the risk set holds everyone still observed. The score adds x_i minus the risk set's weighted average x; the information adds the risk set's weighted variance of x.",
          "Newton-Raphson updates beta by score / information until the step is tiny, usually in a few iterations because the partial log-likelihood is concave.",
          "exp(beta) is the hazard ratio: group 1's instantaneous exit rate relative to group 0 at any time among those still employed. The standard error comes from 1 / sqrt(information).",
          "Immortal time bias appears when a covariate like 'got promoted' is coded at baseline although it happens later: people must survive to be promoted, so promotion looks protective. Model it as time-varying instead.",
        ],
        complexity: "O(iterations x events x n) for this direct version; sorting by time and using cumulative sums brings each iteration to O(n log n) or O(n).",
        tradeoffs: [
          { option: "Kaplan-Meier with log-rank test", choose: "Describing and comparing a few groups without covariates.", cost: "Cannot adjust for several covariates at once." },
          { option: "Cox proportional hazards", choose: "Adjusted comparisons with censoring, no need to model the baseline hazard.", cost: "Assumes proportional hazards and noninformative censoring." },
          { option: "Discrete-time logistic or parametric survival", choose: "Monthly HR snapshots, time-varying covariates or predictions of absolute risk.", cost: "Needs a person-period dataset or a parametric baseline choice." },
        ],
        failureModes: [
          "Dropping censored people or treating them as stayers forever.",
          "Coding post-baseline events (promotion, treatment start) as baseline covariates: immortal time bias.",
          "Reporting a hazard ratio as a ratio of probabilities ('twice as likely to leave').",
          "Ignoring clear violations of proportional hazards, such as crossing curves.",
        ],
        production:
          "Build a person-period or counting-process dataset with start and stop times from effective-dated records, so time-varying covariates and rehires are handled. Report hazard ratios with intervals, check proportional hazards, show adjusted survival curves or absolute risks at meaningful horizons, and handle competing risks (for example involuntary exits) explicitly when they matter.",
        interviewAnswer:
          "For time to attrition or illness with people still employed or event-free at the end, I use survival methods. Kaplan-Meier describes retention, and a Cox model estimates hazard ratios adjusted for covariates while using censored follow-up. I define time zero carefully, code anything that happens later as time-varying to avoid immortal time bias, check proportional hazards, and translate hazard ratios into absolute retention at 6 or 12 months for stakeholders.",
      },
      implementation: {
        problem: "Fit a one-covariate Cox model by Newton-Raphson on the partial likelihood and report the hazard ratio.",
        input: "Twelve people: months to exit or censoring, an exit flag and a group flag x.",
        python: {
          code: code`
            import math
            from statistics import NormalDist

            # months, exited (1) or still employed at last observation (0), group x
            DATA = [(2, 1, 1), (3, 1, 1), (5, 1, 1), (6, 0, 1), (8, 1, 1), (11, 1, 1),
                    (4, 1, 0), (7, 0, 0), (9, 1, 0), (12, 0, 0), (14, 1, 0), (16, 0, 0)]

            def score_and_information(data: list, beta: float) -> tuple:
                score = information = 0.0
                for time, event, x in data:
                    if not event:
                        continue
                    risk = [(xj, math.exp(beta * xj)) for tj, _, xj in data if tj >= time]
                    s0 = sum(w for _, w in risk)
                    s1 = sum(xj * w for xj, w in risk)
                    s2 = sum(xj * xj * w for xj, w in risk)
                    score += x - s1 / s0
                    information += s2 / s0 - (s1 / s0) ** 2
                return score, information

            def fit_cox(data: list, tol: float = 1e-10) -> tuple:
                beta = 0.0
                for iteration in range(1, 51):
                    score, information = score_and_information(data, beta)
                    step = score / information
                    beta += step
                    if abs(step) < tol:
                        _, information = score_and_information(data, beta)
                        return beta, 1 / math.sqrt(information), iteration
                raise RuntimeError("Newton-Raphson did not converge")

            beta, se, iterations = fit_cox(DATA)
            z = NormalDist().inv_cdf(0.975)
            print(f"log hazard ratio {beta:.3f} (SE {se:.3f}) after {iterations} Newton steps")
            print(f"hazard ratio {math.exp(beta):.2f} (95% CI {math.exp(beta - z * se):.2f} to {math.exp(beta + z * se):.2f})")
            for group in (1, 0):
                events = sum(e for t, e, x in DATA if x == group)
                print(f"group {group}: {events} exits among {sum(1 for t, e, x in DATA if x == group)} people")
          `,
        },
        r: {
          code: code`
            # months, exited (1) or still employed at last observation (0), group x
            data <- data.frame(time = c(2, 3, 5, 6, 8, 11, 4, 7, 9, 12, 14, 16),
                               event = c(1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0),
                               x = c(1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0))

            score_and_information <- function(d, beta) {
              score <- 0; information <- 0
              for (i in which(d$event == 1)) {
                at_risk <- d$time >= d$time[i]
                w <- exp(beta * d$x[at_risk])
                s0 <- sum(w); s1 <- sum(d$x[at_risk] * w); s2 <- sum(d$x[at_risk]^2 * w)
                score <- score + d$x[i] - s1 / s0
                information <- information + s2 / s0 - (s1 / s0)^2
              }
              c(score = score, information = information)
            }
            fit_cox <- function(d, tol = 1e-10) {
              beta <- 0
              for (iteration in 1:50) {
                u <- score_and_information(d, beta)
                step <- u[["score"]] / u[["information"]]
                beta <- beta + step
                if (abs(step) < tol) {
                  info <- score_and_information(d, beta)[["information"]]
                  return(list(beta = beta, se = 1 / sqrt(info), iterations = iteration))
                }
              }
              stop("Newton-Raphson did not converge")
            }

            fit <- fit_cox(data)
            z <- qnorm(0.975)
            cat(sprintf("log hazard ratio %.3f (SE %.3f) after %d Newton steps\n", fit$beta, fit$se, fit$iterations))
            cat(sprintf("hazard ratio %.2f (95%% CI %.2f to %.2f)\n", exp(fit$beta), exp(fit$beta - z * fit$se), exp(fit$beta + z * fit$se)))
            for (group in c(1, 0)) {
              cat(sprintf("group %d: %d exits among %d people\n", group, as.integer(sum(data$event[data$x == group])), sum(data$x == group)))
            }
          `,
        },
        expectedOutput: code`
        log hazard ratio 1.532 (SE 0.857) after 5 Newton steps
        hazard ratio 4.63 (95% CI 0.86 to 24.84)
        group 1: 5 exits among 6 people
        group 0: 3 exits among 6 people
      `,
        tests: {
          python: code`
            def test_score_is_zero_at_the_estimate():
                beta, se, _ = fit_cox(DATA)
                score, _ = score_and_information(DATA, beta)
                assert abs(score) < 1e-8

            def test_identical_groups_give_hazard_ratio_one():
                data = [(2, 1, 1), (2, 1, 0), (5, 1, 1), (5, 1, 0), (7, 0, 1), (7, 0, 0)]
                beta, _, _ = fit_cox(data)
                assert abs(beta) < 1e-12

            def test_earlier_exits_mean_higher_hazard():
                beta, _, _ = fit_cox(DATA)
                assert beta > 0
          `,
          r: code`
            test_that("the score is zero at the estimate", {
              fit <- fit_cox(data)
              expect_lt(abs(score_and_information(data, fit$beta)[["score"]]), 1e-8)
            })
            test_that("identical groups give a hazard ratio of one", {
              d <- data.frame(time = c(2, 2, 5, 5, 7, 7), event = c(1, 1, 1, 1, 0, 0), x = c(1, 0, 1, 0, 1, 0))
              expect_equal(fit_cox(d)$beta, 0)
            })
            test_that("earlier exits mean a higher hazard", {
              expect_gt(fit_cox(data)$beta, 0)
            })
          `,
        },
        eli5Trace: [
          "At month 2, all twelve people are still employed and the one who leaves is from group 1; that hints group 1 leaves faster.",
          "At each later exit, only people still employed are compared, including those who will later be censored.",
          "Newton steps keep adjusting the group effect until these comparisons are least surprising, which takes a few steps.",
          "The hazard ratio of about 4.6 says group 1's exit rate is several times group 0's at any moment, but the interval runs from 0.86 to 24.8 and includes 1, because eight exits are very little evidence.",
        ],
        complexity: { time: "O(iterations x events x n)", space: "O(n)", note: "Sorting by time and accumulating risk-set sums gives O(n log n) per fit." },
        edgeCases: [
          "If both groups exit at exactly the same times, the score at zero is zero and the hazard ratio is 1, which the second test checks.",
          "If every exit in a group happens before anyone in the other group exits, the estimate diverges (monotone likelihood) and the loop reports non-convergence.",
          "Censored people contribute to every risk set until their censoring time but never as events.",
        ],
        incorrect: {
          language: "python",
          code: "df['left'] = df['term_date'].notna()\nmodel = LogisticRegression().fit(df[['promoted_ever']], df['left'])",
          whyWrong: "It ignores how long each person was observed (recent hires look like stayers) and uses a post-baseline event, ever promoted, that people must stay long enough to experience, creating immortal time bias.",
          fix: "Use survival methods with time since hire, censor people still employed, and code promotions as time-varying covariates from the date they happen.",
        },
        walkthrough: [
          { python: "risk = [(xj, math.exp(", r: "at_risk <- d$time >= d$time[i]", pythonLines: 4, rLines: 3, eli5: "At each exit time, look at everyone still employed and weight them by their current hazard." },
          { python: "score += x - s1 / s0", r: "score <- score + d$x[i]", pythonLines: 2, rLines: 2, eli5: "Compare the leaver's group with the average group of people at risk, and add up how uncertain that comparison is." },
          { python: "step = score / information", r: "step <- u[[\"score\"]]", pythonLines: 2, rLines: 2, eli5: "Take a Newton step toward the group effect that makes the exits least surprising." },
          { python: "print(f\"hazard ratio", r: "cat(sprintf(\"hazard ratio", pythonLines: 1, rLines: 1, eli5: "Turn the log effect into a hazard ratio with an interval." },
        ],
      },
      flow: {
        title: "From follow-up records to a hazard ratio",
        nodes: [
          node("zero", "Define time zero", 0, 100),
          node("censor", "Follow-up and censoring", 250, 100),
          node("risksets", "Risk sets at each event", 500, 100),
          node("fit", "Maximize partial likelihood", 750, 100),
          node("check", "Check proportional hazards", 750, 260),
        ],
        edges: [edge("zero", "censor"), edge("censor", "risksets"), edge("risksets", "fit"), edge("fit", "check")],
        steps: [
          step("zero", "", "Pick a consistent time zero, such as hire date or diagnosis date."),
          step("zero censor", "zero-censor", "Record each person's follow-up time and whether the event happened."),
          step("censor risksets", "censor-risksets", "At every event time, compare the person with the event to everyone still at risk."),
          step("risksets fit", "risksets-fit", "Find the coefficient that makes the observed events most likely."),
          step("fit check", "fit-check", "Check the proportional hazards assumption and report absolute risks too."),
        ],
      },
      practice: [
        {
          id: "w08-cox-immortal",
          type: "case",
          prompt: "An analysis finds employees who were ever promoted have a hazard ratio of 0.3 for leaving. Why might this be biased, and how do you fix it?",
          answer: "To be promoted, an employee must stay long enough, so 'ever promoted' coded at baseline gives promoted people guaranteed survival time before the promotion: immortal time bias. Fit promotion as a time-varying covariate (start-stop format) that switches on at the promotion date, or use a landmark analysis.",
          rubric: ["Immortal time explained", "Time-varying covariate", "Landmark alternative"],
        },
        {
          id: "w08-cox-hr-meaning",
          type: "recall",
          prompt: "A hazard ratio of 2 for remote employees: what does it mean and what does it not mean?",
          answer: "At any time, among employees still employed, remote employees leave at about twice the instantaneous rate of on-site employees, given the model's covariates and the proportional hazards assumption. It does not mean twice the probability of leaving within a year, and it is not causal without a design argument.",
          rubric: ["Instantaneous rate among those at risk", "Not a probability ratio", "Assumptions and causality"],
        },
        {
          id: "w08-cox-competing",
          type: "design",
          prompt: "You model time to voluntary exit, but some employees are laid off. How do you handle layoffs?",
          answer: "Layoffs are a competing risk: a laid-off person can no longer leave voluntarily. For cause-specific hazards, treat layoffs as censoring in the voluntary-exit model (and model layoffs separately). For the probability of voluntary exit by a given time, use cumulative incidence functions (Aalen-Johansen) or Fine-Gray models rather than 1 minus Kaplan-Meier.",
          rubric: ["Competing risk identified", "Cause-specific hazard", "Cumulative incidence for probabilities"],
        },
      ],
      references: [
        { title: "Cox (1972): Regression models and life-tables, Journal of the Royal Statistical Society B 34(2)" },
        { title: "Therneau: survival package for R (vignettes on time-dependent covariates)", url: "https://cran.r-project.org/package=survival", versionSensitive: true },
      ],
      lastReviewed: "2026-12-08",
    }),
  ],
};
