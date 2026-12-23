import { code, defineTopic, edge, node, step } from "../../helpers";
import type { ExtraWeek } from "../types";

/** Public health measurement: risks and rates, standardization, small areas, count models and surveillance. */
export const epidemiology: ExtraWeek = {
  schedule: [
    {
      dayId: "w05-d03",
      topicId: "w05-d03-epidemiologic-measures",
      tasks: [
        { label: "Prevalence, risk, rates and the 2x2 table", minutes: 30 },
        { label: "Compute RD, RR and OR with log-scale intervals", minutes: 20 },
      ],
    },
    {
      dayId: "w05-d04",
      topicId: "w05-d04-standardized-rates",
      tasks: [
        { label: "Crude versus age-adjusted rates and the SMR", minutes: 25 },
        { label: "Standardize two areas and explain the reversal", minutes: 20 },
      ],
    },
    {
      dayId: "w06-d05",
      topicId: "w06-d05-small-area-rates",
      tasks: [
        { label: "Unstable small-area rates and empirical Bayes shrinkage", minutes: 30 },
        { label: "Moran's I on raw and smoothed maps", minutes: 25 },
      ],
    },
    {
      dayId: "w07-d03",
      topicId: "w07-d03-poisson-rate-regression",
      tasks: [
        { label: "Poisson regression with a person-time offset", minutes: 30 },
        { label: "Fit by IRLS, read rate ratios and check dispersion", minutes: 20 },
      ],
    },
    {
      dayId: "w11-d03",
      topicId: "w11-d03-public-health-surveillance",
      tasks: [
        { label: "Surveillance baselines, C2 alerts and reporting delay", minutes: 30 },
        { label: "Nowcast the last three days before calling a decline", minutes: 20 },
      ],
    },
  ],
  topics: [
    defineTopic({
      id: "w05-d03-epidemiologic-measures",
      slug: "epidemiologic-measures",
      title: "Epidemiologic measures: risks, rates, odds and their intervals",
      domain: "statistics",
      roles: ["public-health-data-scientist", "informatics-scientist", "social-data-scientist", "people-data-scientist", "data-scientist"],
      difficulty: "intermediate",
      minutes: 50,
      prerequisites: ["w05-d01-probability-distributions", "w05-d02-hypothesis-testing"],
      objectives: [
        "Distinguish prevalence, cumulative incidence (risk) and an incidence rate per person-time",
        "Compute the risk difference, risk ratio and odds ratio from a 2x2 table with intervals on the right scale",
        "Explain when an odds ratio approximates a risk ratio and how to communicate absolute versus relative effects",
      ],
      summary:
        "Public health questions start with counting the right thing over the right denominator. Prevalence counts existing cases at a point in time, risk counts new cases among people who were at risk over a period, and a rate divides new cases by person-time. Groups can then be compared absolutely (a risk difference) or relatively (a risk or odds ratio), and each comparison answers a different decision question.",
      eli5: {
        analogy:
          "In a school of 100 children, how many have a cold today is prevalence. How many of the healthy children catch a cold this month is risk. If some children move away mid-month, you count how many child-days you watched instead, and that gives a rate.",
        steps: [
          "Decide who could get sick and for how long you watched them.",
          "Count new cases, not children who were already sick, for risk and rate.",
          "Compare two groups by subtracting (how many extra cases per 100 children) or dividing (how many times as likely).",
          "Odds compare sick to not sick instead of sick to everyone, so they look bigger when being sick is common.",
        ],
        analogyLimit:
          "Real studies rarely watch everyone for equally long, people only count as at risk while they could still become a new case, and a difference between groups is not automatically caused by the exposure. Confounding, selection and measurement error can produce the same numbers.",
      },
      senior: {
        definition:
          "Prevalence is the proportion of a population with a condition at a time point or over a period. Cumulative incidence (risk) is new cases divided by the population at risk at the start of a fixed period with complete follow-up. An incidence rate is new cases divided by person-time at risk. For exposed cases a, exposed noncases b, unexposed cases c and unexposed noncases d: RD = a/(a+b) - c/(c+d), RR = [a/(a+b)] / [c/(c+d)] and OR = ad / bc.",
        invariants: [
          "Incidence denominators contain only people who could become a new case; prevalent cases are excluded.",
          "A risk needs a stated period and a rate needs person-time units, for example per 1,000 person-years.",
          "Ratio intervals are computed on the log scale and exponentiated, so they are asymmetric around the estimate.",
          "The odds ratio approximates the risk ratio only when the outcome is rare in both groups; it is what a case-control design estimates directly.",
        ],
        mechanism: [
          "In the fixture, 30 of 200 exposed and 10 of 200 unexposed people develop the outcome. Risks are 0.15 and 0.05, so RD = 0.10 (10 extra cases per 100 exposed people) and RR = 3.0.",
          "The standard error of log(RR) is sqrt(1/a - 1/(a+b) + 1/c - 1/(c+d)). Exponentiating log(3) plus or minus 1.96 standard errors gives an interval of roughly 1.5 to 6.0, wider above 3 than below it.",
          "The OR is (30 x 190) / (170 x 10) = 3.35, larger than the RR because the outcome is not rare among the exposed. Woolf's standard error of log(OR) is sqrt(1/a + 1/b + 1/c + 1/d).",
          "The number needed to treat or harm is 1 / |RD| (10 here). It turns an absolute difference into people, but it inherits the time horizon and the population of the underlying risks.",
          "A rate of 12 cases over 4,000 person-years is 3.0 per 1,000 person-years. Rate ratios use the same log-scale logic, with standard error sqrt(1/cases1 + 1/cases0).",
          "These are crude comparisons. If the groups differ in age or another cause of the outcome, the crude RR can differ from the adjusted or causal RR; that needs stratification, standardization or a model.",
        ],
        complexity:
          "Measures from a 2x2 table cost O(1). Building the table is O(n) over person records; the real work is defining cases, the at-risk set and follow-up time correctly.",
        tradeoffs: [
          { option: "Risk difference", choose: "Program and resource decisions: how many cases an intervention prevents per 100 or 1,000 people.", cost: "Depends heavily on baseline risk, so it varies across populations even when the relative effect is stable." },
          { option: "Risk or rate ratio", choose: "Etiologic questions and comparing the strength of an association across settings.", cost: "A large ratio on a tiny baseline risk can mean very few extra cases; report the absolute measure too." },
          { option: "Odds ratio", choose: "Case-control designs and logistic regression output.", cost: "Overstates the risk ratio when the outcome is common and is often misread as a risk ratio." },
        ],
        failureModes: [
          "Using everyone, including people who already have the condition, as the incidence denominator.",
          "Reporting an odds ratio for a common outcome as 'three times the risk'.",
          "Computing a symmetric interval for a ratio on the ratio scale, which can even dip below zero.",
          "Comparing crude rates between populations with different age structures.",
        ],
        production:
          "Write the case definition, at-risk window and person-time rules into code and documentation before analysis. Report absolute and relative measures with intervals, counts and the follow-up period. Flag small cells, where Wald intervals are unreliable, and use exact or score intervals there. Standardize or model when populations differ in age or other strong risk factors.",
        interviewAnswer:
          "I first pin down the case definition, the population at risk and the time window, then choose the measure the decision needs. A program manager usually needs the risk difference and the number needed to treat; an etiologic question often uses a risk or rate ratio. I compute ratio intervals on the log scale, point out that an odds ratio overstates the risk ratio when the outcome is common, and say that a crude association still needs confounding control before any causal claim.",
      },
      implementation: {
        problem: "Compute the risk difference, risk ratio and odds ratio with 95% Wald intervals from one 2x2 table, plus an incidence rate.",
        input: "Exposed: 30 cases and 170 noncases. Unexposed: 10 cases and 190 noncases. Rate: 12 cases in 4,000 person-years.",
        python: {
          code: code`
            import math
            from statistics import NormalDist

            Z = NormalDist().inv_cdf(0.975)

            def two_by_two(cases1: int, noncases1: int, cases0: int, noncases0: int) -> dict:
                if min(cases1, noncases1, cases0, noncases0) <= 0:
                    raise ValueError("every cell must be positive for Wald intervals")
                n1, n0 = cases1 + noncases1, cases0 + noncases0
                r1, r0 = cases1 / n1, cases0 / n0
                rd = r1 - r0
                se_rd = math.sqrt(r1 * (1 - r1) / n1 + r0 * (1 - r0) / n0)
                rr = r1 / r0
                se_log_rr = math.sqrt(1 / cases1 - 1 / n1 + 1 / cases0 - 1 / n0)
                odds_ratio = (cases1 * noncases0) / (noncases1 * cases0)
                se_log_or = math.sqrt(1 / cases1 + 1 / noncases1 + 1 / cases0 + 1 / noncases0)

                def ratio_ci(est: float, se: float) -> tuple:
                    return est, est * math.exp(-Z * se), est * math.exp(Z * se)

                return {"risk1": r1, "risk0": r0, "RD": (rd, rd - Z * se_rd, rd + Z * se_rd),
                        "RR": ratio_ci(rr, se_log_rr), "OR": ratio_ci(odds_ratio, se_log_or)}

            m = two_by_two(30, 170, 10, 190)
            print(f"risk exposed {m['risk1']:.3f}, unexposed {m['risk0']:.3f}")
            for name in ["RD", "RR", "OR"]:
                est, low, high = m[name]
                print(f"{name} {est:.3f} (95% CI {low:.3f} to {high:.3f})")
            print(f"number needed to harm {1 / m['RD'][0]:.1f}")
            print(f"incidence rate {12 / 4000 * 1000:.2f} per 1,000 person-years")
          `,
        },
        r: {
          code: code`
            z <- qnorm(0.975)

            two_by_two <- function(cases1, noncases1, cases0, noncases0) {
              if (min(cases1, noncases1, cases0, noncases0) <= 0) stop("every cell must be positive for Wald intervals")
              n1 <- cases1 + noncases1; n0 <- cases0 + noncases0
              r1 <- cases1 / n1; r0 <- cases0 / n0
              rd <- r1 - r0
              se_rd <- sqrt(r1 * (1 - r1) / n1 + r0 * (1 - r0) / n0)
              rr <- r1 / r0
              se_log_rr <- sqrt(1 / cases1 - 1 / n1 + 1 / cases0 - 1 / n0)
              odds_ratio <- (cases1 * noncases0) / (noncases1 * cases0)
              se_log_or <- sqrt(1 / cases1 + 1 / noncases1 + 1 / cases0 + 1 / noncases0)
              ratio_ci <- function(est, se) c(est, est * exp(-z * se), est * exp(z * se))
              list(risk1 = r1, risk0 = r0, RD = c(rd, rd - z * se_rd, rd + z * se_rd),
                   RR = ratio_ci(rr, se_log_rr), OR = ratio_ci(odds_ratio, se_log_or))
            }

            m <- two_by_two(30, 170, 10, 190)
            cat(sprintf("risk exposed %.3f, unexposed %.3f\n", m$risk1, m$risk0))
            for (name in c("RD", "RR", "OR")) {
              v <- m[[name]]
              cat(sprintf("%s %.3f (95%% CI %.3f to %.3f)\n", name, v[1], v[2], v[3]))
            }
            cat(sprintf("number needed to harm %.1f\n", 1 / m$RD[1]))
            cat(sprintf("incidence rate %.2f per 1,000 person-years\n", 12 / 4000 * 1000))
          `,
        },
        expectedOutput: code`
        risk exposed 0.150, unexposed 0.050
        RD 0.100 (95% CI 0.042 to 0.158)
        RR 3.000 (95% CI 1.507 to 5.971)
        OR 3.353 (95% CI 1.592 to 7.063)
        number needed to harm 10.0
        incidence rate 3.00 per 1,000 person-years
      `,
        tests: {
          python: code`
            def test_measures_match_hand_calculation():
                m = two_by_two(30, 170, 10, 190)
                assert abs(m["RR"][0] - 3.0) < 1e-12
                assert abs(m["OR"][0] - 5700 / 1700) < 1e-12
                assert m["RR"][1] < 3.0 < m["RR"][2]
                assert m["OR"][0] > m["RR"][0]

            def test_rare_outcome_odds_ratio_near_risk_ratio():
                m = two_by_two(3, 9997, 1, 9999)
                assert abs(m["OR"][0] / m["RR"][0] - 1) < 0.001

            def test_empty_cell_refused():
                try:
                    two_by_two(0, 10, 5, 10)
                except ValueError as error:
                    assert "positive" in str(error)
                else:
                    raise AssertionError("empty cell accepted")
          `,
          r: code`
            test_that("measures match the hand calculation", {
              m <- two_by_two(30, 170, 10, 190)
              expect_equal(m$RR[1], 3)
              expect_equal(m$OR[1], 5700 / 1700)
              expect_true(m$RR[2] < 3 && 3 < m$RR[3])
              expect_gt(m$OR[1], m$RR[1])
            })
            test_that("a rare outcome makes the odds ratio close to the risk ratio", {
              m <- two_by_two(3, 9997, 1, 9999)
              expect_lt(abs(m$OR[1] / m$RR[1] - 1), 0.001)
            })
            test_that("an empty cell is refused", {
              expect_error(two_by_two(0, 10, 5, 10), "positive")
            })
          `,
        },
        eli5Trace: [
          "Among 200 exposed people, 30 got sick: a risk of 0.15. Among 200 unexposed people, 10 got sick: a risk of 0.05.",
          "Subtracting gives 10 extra cases per 100 exposed people. Dividing says exposed people were three times as likely to get sick.",
          "Odds compare sick to not sick (30 to 170 against 10 to 190). Their ratio, about 3.35, is bigger than the risk ratio because getting sick was not rare.",
          "Ratios get their uncertainty on the log scale, which is why the interval reaches further above 3 than below it.",
        ],
        complexity: { time: "O(1) for a 2x2 table; O(n) to tabulate n records first", space: "O(1)", note: "Wald intervals are approximate; small cells call for exact or score intervals." },
        edgeCases: [
          "A zero cell makes the log ratios undefined, so the function refuses instead of silently adding 0.5. A continuity correction must be an explicit, reported choice.",
          "When the outcome is rare in both groups the odds ratio and risk ratio nearly agree; the second test checks this.",
          "If follow-up time differs between groups, risks are biased and person-time rates are needed instead.",
        ],
        incorrect: {
          language: "python",
          code: "risk = new_cases / everyone_including_existing_cases\nrr_interval = (rr - 1.96 * se_rr, rr + 1.96 * se_rr)",
          whyWrong:
            "People who already have the condition cannot become new cases, so including them understates incidence. A ratio's sampling distribution is skewed, so a symmetric interval on the ratio scale has poor coverage and can even go below zero.",
          fix: "Use the population at risk as the denominator, compute the interval for log(RR), then exponentiate both ends.",
        },
        walkthrough: [
          { python: "if min(cases1", r: "if (min(cases1", pythonLines: 2, rLines: 1, eli5: "Refuse a table with an empty cell, because the ratios and their logs would divide by zero." },
          { python: "r1, r0 = cases1", r: "r1 <- cases1", pythonLines: 3, rLines: 3, eli5: "Turn counts into each group's risk, subtract them, and measure how wobbly that difference is." },
          { python: "rr = r1 / r0", r: "rr <- r1 / r0", pythonLines: 4, rLines: 4, eli5: "Divide the risks and cross-multiply the odds, measuring their wobble on the log scale where ratios behave." },
          { python: "def ratio_ci", r: "ratio_ci <- function", pythonLines: 2, rLines: 1, eli5: "Build each ratio interval by stretching the estimate up and down by the same factor, so it is lopsided on the ratio scale." },
          { python: "for name in", r: "for (name in", pythonLines: 3, rLines: 4, eli5: "Print every measure with its interval so the absolute and relative answers sit side by side." },
        ],
      },
      flow: {
        title: "From records to a defensible measure",
        nodes: [
          node("define", "Case definition and window", 0, 100),
          node("atrisk", "Population at risk", 240, 100),
          node("table", "2x2 table or person-time", 480, 100),
          node("measure", "RD, RR, OR or rate ratio", 720, 100),
          node("interval", "Log-scale interval", 720, 260),
          node("confound", "Check confounding", 480, 260),
        ],
        edges: [edge("define", "atrisk"), edge("atrisk", "table"), edge("table", "measure"), edge("measure", "interval"), edge("interval", "confound")],
        steps: [
          step("define", "", "Write down what counts as a new case and over which period."),
          step("define atrisk", "define-atrisk", "Keep only people who could become a new case; existing cases leave the denominator."),
          step("atrisk table", "atrisk-table", "Tabulate cases and noncases by exposure, or cases and person-time when follow-up differs."),
          step("table measure", "table-measure", "Pick the absolute or relative measure that matches the decision."),
          step("measure interval", "measure-interval", "Compute the uncertainty on the log scale for ratios and exponentiate."),
          step("interval confound", "interval-confound", "Before any causal claim, ask whether age or another cause differs between the groups."),
        ],
      },
      practice: [
        {
          id: "w05-epi-prevalence-risk",
          type: "recall",
          prompt: "A town has 500 current diabetes cases among 10,000 residents and 120 new cases over the next year. Which numbers give the prevalence and the one-year risk, and what is wrong with 120 / 10,000?",
          answer: "Prevalence is 500 / 10,000 = 5%. The one-year risk uses the 9,500 people without diabetes at the start: 120 / 9,500 is about 1.26%. Dividing by 10,000 includes 500 people who could not become new cases, so it understates the risk.",
          rubric: ["Prevalence counts existing cases", "Risk uses the at-risk denominator", "Explains the understatement"],
        },
        {
          id: "w05-epi-tripled-risk",
          type: "case",
          prompt: "A headline says an exposure 'triples cancer risk'. The study found 3 versus 1 case per 100,000 people over ten years. How do you explain this to a public audience?",
          answer: "The relative risk is 3, but the absolute increase is 2 extra cases per 100,000 people over ten years, so about 50,000 people would need the exposure for one extra case. I would also ask about the interval (three cases is very few), confounding and how the exposure was measured before treating it as causal.",
          rubric: ["Absolute difference stated", "Number needed to harm", "Uncertainty with tiny counts", "Confounding and measurement"],
        },
        {
          id: "w05-epi-common-odds",
          type: "case",
          prompt: "Logistic regression gives an odds ratio of 2.0 for a program. The outcome occurs in 40% of nonparticipants. A stakeholder writes 'participants were twice as likely to succeed'. What do you say?",
          answer: "Odds of 0.4 / 0.6 = 0.667 doubled give 1.333, which is a probability of 1.333 / 2.333 = 0.571. The risk ratio is 0.571 / 0.4 = 1.43, not 2. I would report predicted probabilities or a risk difference from the model (marginal standardization), or fit a model for the risk ratio directly, and keep the causal language conditional on the design.",
          rubric: ["Converted odds to probability", "Risk ratio about 1.43", "Suggested marginal risks or a risk-ratio model", "Kept causal language in check"],
        },
      ],
      references: [
        { title: "Rothman, Greenland and Lash: Modern Epidemiology (4th edition), chapters on measures of occurrence and effect" },
        { title: "CDC: Principles of Epidemiology in Public Health Practice, Lesson 3 (Measures of Risk)", url: "https://archive.cdc.gov/www_cdc_gov/csels/dsepd/ss1978/lesson3/index.html", versionSensitive: true },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w05-d04-standardized-rates",
      slug: "standardized-rates",
      title: "Standardized rates: direct age adjustment and the SMR",
      domain: "statistics",
      roles: ["public-health-data-scientist", "people-analyst", "people-data-scientist", "social-data-scientist", "informatics-scientist", "data-analyst"],
      difficulty: "intermediate",
      minutes: 45,
      prerequisites: ["w05-d03-epidemiologic-measures"],
      objectives: [
        "Explain why crude rates mislead when populations differ in age, tenure or another strong risk factor",
        "Compute a directly standardized rate with a shared standard population and an indirectly standardized ratio (SMR)",
        "Choose between direct and indirect standardization and state what each comparison means",
      ],
      summary:
        "A county with many older residents can have a higher crude death rate even when every age group there is healthier than elsewhere. Direct standardization applies each population's age-specific rates to one shared standard population. Indirect standardization applies standard rates to the study population to get expected counts and an observed-to-expected ratio. The same tool compares attrition across departments with different tenure mixes.",
      eli5: {
        analogy:
          "Two teams race, but one team sends mostly grandparents and the other mostly teenagers. Comparing their average times says more about who ran than how well each team trains. To be fair, you ask how each team would score if both had the same mix of runners.",
        steps: [
          "Split each group into age bands and compute the rate inside every band.",
          "Pick one standard mix of ages, such as the two populations combined.",
          "For each group, average its band rates using the standard mix as weights.",
          "Now the groups are compared as if they had the same ages, so age mix cannot cause the difference.",
        ],
        analogyLimit:
          "Standardization only removes differences in the factors you standardize for. A standardized rate is a summary for an imaginary population, its value depends on the standard chosen, and it says nothing about causes that differ within age bands.",
      },
      senior: {
        definition:
          "A directly standardized rate is the weighted average of stratum-specific rates with weights from a standard population: DSR = sum_k w_k r_k. An indirectly standardized ratio, the SMR, is O / E, where E = sum_k n_k R_k applies standard rates R_k to the study population's stratum sizes n_k.",
        invariants: [
          "Strata must be defined identically in the study and standard populations.",
          "Direct standardization needs stable stratum-specific rates in every population being compared.",
          "An SMR compares one population with the standard; two SMRs with different population structures are not directly comparable with each other.",
          "The same standard must be used for every rate in a comparison, and it should be reported.",
        ],
        mechanism: [
          "Area A is young and area B is old. B's age-specific rates are lower in every band (0.5, 2.0 and 15.0 per 1,000 against 1.0, 3.0 and 20.0), yet its crude rate is higher: 8.2 against 3.5 per 1,000.",
          "Using the combined population (40%, 30%, 30%) as the standard, A's adjusted rate is 0.4 x 1 + 0.3 x 3 + 0.3 x 20 = 7.3 and B's is 5.3 per 1,000. The comparison reverses once age mix is held fixed.",
          "Indirect standardization multiplies each area's stratum populations by the standard rates to get expected deaths. B expects about 88 deaths and observes 82, an SMR below 1.",
          "A simple interval for the SMR treats the observed count as Poisson: SMR x exp(+/- 1.96 / sqrt(O)). With few events, use exact Poisson limits instead.",
          "The same arithmetic standardizes people metrics: compare departments' attrition at a common tenure mix, because new hires leave at higher rates everywhere.",
        ],
        complexity: "O(k) for k strata per population once counts are tabulated; tabulation is O(n).",
        tradeoffs: [
          { option: "Direct standardization", choose: "Comparing several populations with stable stratum rates, such as states or years.", cost: "Unstable when some strata have few events, and the value depends on the chosen standard." },
          { option: "Indirect standardization (SMR)", choose: "Small populations with unstable stratum rates, such as an occupational cohort or a hospital.", cost: "Each SMR is tied to its own population's structure, so ranking several SMRs can mislead." },
          { option: "Regression adjustment", choose: "Many covariates or continuous adjustment variables.", cost: "Adds model assumptions and is harder to explain to a public audience." },
        ],
        failureModes: [
          "Ranking counties or departments by crude rates when their age or tenure mix differs.",
          "Comparing age-adjusted rates that used different standard populations.",
          "Ranking hospitals by SMR as if the SMRs shared a common standard population structure.",
          "Reporting a standardized rate without counts, so a rate built on two events looks as solid as one built on two hundred.",
        ],
        production:
          "Name the standard population and its year (for example the 2000 U.S. standard population), publish crude and adjusted rates with counts, suppress or flag rates built on fewer than about 20 events, and use gamma or exact intervals for small counts. Keep stratum definitions in a shared reference table so every report uses the same bands.",
        interviewAnswer:
          "Crude rates mix two things: how risky each age group is and how many people are in each group. If populations differ in age structure, I compare directly standardized rates using one named standard population, which holds the mix fixed. For small populations with unstable rates I use indirect standardization and report an SMR with an exact or log-scale interval, and I avoid ranking SMRs from very different populations against each other.",
      },
      implementation: {
        problem: "Show a crude-rate reversal between two areas, then compute direct age-adjusted rates and SMRs.",
        input: "Area A: populations 6000, 3000, 1000 and deaths 6, 9, 20. Area B: populations 2000, 3000, 5000 and deaths 1, 6, 75. Bands 0-39, 40-64, 65+.",
        python: {
          code: code`
            import math
            from statistics import NormalDist

            AGES = ["0-39", "40-64", "65+"]
            areas = {"A": ([6, 9, 20], [6000, 3000, 1000]), "B": ([1, 6, 75], [2000, 3000, 5000])}

            def direct_rate(deaths: list, pop: list, standard: list) -> float:
                if not (len(deaths) == len(pop) == len(standard)) or min(pop) <= 0:
                    raise ValueError("strata must align and populations must be positive")
                total = sum(standard)
                return sum(d / p * s / total for d, p, s in zip(deaths, pop, standard))

            def smr(deaths: list, pop: list, standard_rates: list) -> tuple:
                observed = sum(deaths)
                if observed == 0:
                    raise ValueError("no observed events: use an exact interval instead")
                expected = sum(p * r for p, r in zip(pop, standard_rates))
                ratio = observed / expected
                half = NormalDist().inv_cdf(0.975) / math.sqrt(observed)
                return observed, expected, ratio, ratio * math.exp(-half), ratio * math.exp(half)

            (deaths_a, pop_a), (deaths_b, pop_b) = areas["A"], areas["B"]
            standard = [a + b for a, b in zip(pop_a, pop_b)]
            standard_rates = [(da + db) / s for da, db, s in zip(deaths_a, deaths_b, standard)]
            for band, da, pa, db, pb in zip(AGES, deaths_a, pop_a, deaths_b, pop_b):
                print(f"{band}: A {da / pa * 1000:.2f} vs B {db / pb * 1000:.2f} per 1,000")
            for name, (deaths, pop) in areas.items():
                crude = sum(deaths) / sum(pop) * 1000
                adjusted = direct_rate(deaths, pop, standard) * 1000
                print(f"area {name}: crude {crude:.2f}, age-adjusted {adjusted:.2f} per 1,000")
            for name, (deaths, pop) in areas.items():
                o, e, ratio, low, high = smr(deaths, pop, standard_rates)
                print(f"area {name}: observed {o}, expected {e:.2f}, SMR {ratio:.3f} (95% CI {low:.3f} to {high:.3f})")
          `,
        },
        r: {
          code: code`
            ages <- c("0-39", "40-64", "65+")
            areas <- list(A = list(deaths = c(6, 9, 20), pop = c(6000, 3000, 1000)),
                          B = list(deaths = c(1, 6, 75), pop = c(2000, 3000, 5000)))

            direct_rate <- function(deaths, pop, standard) {
              if (length(deaths) != length(pop) || length(pop) != length(standard) || min(pop) <= 0) stop("strata must align and populations must be positive")
              sum(deaths / pop * standard / sum(standard))
            }
            smr <- function(deaths, pop, standard_rates) {
              observed <- sum(deaths)
              if (observed == 0) stop("no observed events: use an exact interval instead")
              expected <- sum(pop * standard_rates)
              ratio <- observed / expected
              half <- qnorm(0.975) / sqrt(observed)
              c(observed = observed, expected = expected, ratio = ratio, low = ratio * exp(-half), high = ratio * exp(half))
            }

            standard <- areas$A$pop + areas$B$pop
            standard_rates <- (areas$A$deaths + areas$B$deaths) / standard
            for (k in seq_along(ages)) {
              cat(sprintf("%s: A %.2f vs B %.2f per 1,000\n", ages[k], areas$A$deaths[k] / areas$A$pop[k] * 1000, areas$B$deaths[k] / areas$B$pop[k] * 1000))
            }
            for (name in names(areas)) {
              a <- areas[[name]]
              cat(sprintf("area %s: crude %.2f, age-adjusted %.2f per 1,000\n", name, sum(a$deaths) / sum(a$pop) * 1000, direct_rate(a$deaths, a$pop, standard) * 1000))
            }
            for (name in names(areas)) {
              s <- smr(areas[[name]]$deaths, areas[[name]]$pop, standard_rates)
              cat(sprintf("area %s: observed %.0f, expected %.2f, SMR %.3f (95%% CI %.3f to %.3f)\n", name, s["observed"], s["expected"], s["ratio"], s["low"], s["high"]))
            }
          `,
        },
        expectedOutput: code`
        0-39: A 1.00 vs B 0.50 per 1,000
        40-64: A 3.00 vs B 2.00 per 1,000
        65+: A 20.00 vs B 15.00 per 1,000
        area A: crude 3.50, age-adjusted 7.30 per 1,000
        area B: crude 8.20, age-adjusted 5.30 per 1,000
        area A: observed 35, expected 28.58, SMR 1.224 (95% CI 0.879 to 1.705)
        area B: observed 82, expected 88.42, SMR 0.927 (95% CI 0.747 to 1.152)
      `,
        tests: {
          python: code`
            def test_own_population_as_standard_gives_crude_rate():
                deaths, pop = areas["A"]
                assert abs(direct_rate(deaths, pop, pop) - sum(deaths) / sum(pop)) < 1e-12

            def test_adjustment_reverses_the_crude_comparison():
                (da, pa), (db, pb) = areas["A"], areas["B"]
                assert sum(da) / sum(pa) < sum(db) / sum(pb)
                assert direct_rate(da, pa, standard) > direct_rate(db, pb, standard)

            def test_zero_events_refused():
                try:
                    smr([0, 0], [100, 100], [0.01, 0.02])
                except ValueError as error:
                    assert "exact" in str(error)
                else:
                    raise AssertionError("zero events accepted")
          `,
          r: code`
            test_that("the own population as standard gives the crude rate", {
              a <- areas$A
              expect_equal(direct_rate(a$deaths, a$pop, a$pop), sum(a$deaths) / sum(a$pop))
            })
            test_that("adjustment reverses the crude comparison", {
              a <- areas$A; b <- areas$B
              expect_lt(sum(a$deaths) / sum(a$pop), sum(b$deaths) / sum(b$pop))
              expect_gt(direct_rate(a$deaths, a$pop, standard), direct_rate(b$deaths, b$pop, standard))
            })
            test_that("zero events are refused", {
              expect_error(smr(c(0, 0), c(100, 100), c(0.01, 0.02)), "exact")
            })
          `,
        },
        eli5Trace: [
          "Inside every age band, area B has the lower death rate.",
          "But B is mostly old people, and old people die more often everywhere, so B's overall (crude) rate is higher.",
          "Giving both areas the same age mix (the two areas combined) flips the comparison: A 7.3 against B 5.3 per 1,000.",
          "The SMR asks how many deaths each area would have with standard rates. B has slightly fewer than expected, A slightly more.",
        ],
        complexity: { time: "O(k) for k age bands", space: "O(k)", note: "The interval treats the observed count as Poisson; exact limits are better for small counts." },
        edgeCases: [
          "Using a population's own structure as the standard returns its crude rate, which the first test checks.",
          "A stratum with zero population makes its rate undefined, so the function refuses it.",
          "An SMR with zero observed events has no log-scale interval; the function asks for an exact interval instead.",
        ],
        incorrect: {
          language: "python",
          code: "rank = sorted(areas, key=lambda a: deaths[a] / population[a])",
          whyWrong: "Crude rates confound the age-specific risk with the age structure, so an older but healthier area can rank as the worst.",
          fix: "Rank directly standardized rates computed with one named standard population, show counts, and treat rates from few events as unstable.",
        },
        walkthrough: [
          { python: "def direct_rate", r: "direct_rate <- function", pythonLines: 5, rLines: 4, eli5: "Average each area's band rates using the standard population's mix as the weights." },
          { python: "def smr", r: "smr <- function", pythonLines: 9, rLines: 8, eli5: "Count how many deaths standard rates would predict for this area, then divide observed by expected." },
          { python: "standard = [a + b", r: "standard <- areas$A$pop", pythonLines: 2, rLines: 2, eli5: "Use the two areas combined as the shared standard, both for the age mix and the reference rates." },
          { python: "for band, da", r: "for (k in seq_along", pythonLines: 2, rLines: 3, eli5: "Show the band-by-band rates first so the reader sees B is lower everywhere." },
          { python: "crude = sum(deaths)", r: "cat(sprintf(\"area %s: crude", pythonLines: 3, rLines: 1, eli5: "Print the crude and adjusted rates next to each other so the reversal is visible." },
        ],
      },
      flow: {
        title: "Hold the population mix fixed",
        nodes: [
          node("strata", "Rates within age bands", 0, 100),
          node("standard", "Choose a standard population", 250, 100),
          node("direct", "Direct: weight band rates", 500, 40),
          node("indirect", "Indirect: expected counts", 500, 180),
          node("compare", "Compare with counts and intervals", 750, 100),
        ],
        edges: [edge("strata", "standard"), edge("standard", "direct"), edge("standard", "indirect"), edge("direct", "compare"), edge("indirect", "compare")],
        steps: [
          step("strata", "", "Compute rates inside each age band for every population."),
          step("strata standard", "strata-standard", "Pick one standard and report which one it is."),
          step("standard direct", "standard-direct", "Direct method: average each population's band rates with the standard weights."),
          step("standard indirect", "standard-indirect", "Indirect method: apply standard rates to the study population to get expected events."),
          step("direct indirect compare", "direct-compare indirect-compare", "Compare adjusted rates or SMRs, always with counts and uncertainty."),
        ],
      },
      practice: [
        {
          id: "w05-std-reversal",
          type: "recall",
          prompt: "How can a state have a higher crude death rate than another state even though its rate is lower in every age group?",
          answer: "If its population is much older, a larger share of its people sit in the high-rate age bands. The crude rate is a weighted average of band rates with the population's own age mix as weights, so a different mix can reverse the comparison. Standardizing to a common age mix removes that effect.",
          rubric: ["Crude rate as a weighted average", "Different weights", "Standardization fixes the mix"],
        },
        {
          id: "w05-std-attrition",
          type: "case",
          prompt: "Department X has 30% annual attrition and department Y has 18%. X hired heavily last year. A leader wants to replace X's manager. What analysis do you run first?",
          answer: "Tenure is a strong driver of attrition, so I compute attrition by tenure band in both departments and standardize to a common tenure mix (for example the company's). If X is only higher because it has more first-year employees, the manager comparison is misleading. I would also check counts, the definition (voluntary only?) and period, and look at regretted exits before drawing conclusions about the manager.",
          rubric: ["Identified tenure mix as a confounder", "Stratified and standardized", "Checked definitions and counts", "Avoided a premature causal conclusion"],
        },
        {
          id: "w05-std-smr-ranking",
          type: "case",
          prompt: "Five hospitals have SMRs between 0.9 and 1.3, each computed from national rates. Can you rank the hospitals by SMR?",
          answer: "Only with care. Each SMR compares a hospital with the national standard applied to its own case mix, so two SMRs are not standardized to each other's structure. With different case mixes and few deaths, the ranking can reflect structure and noise. Show intervals, use exact limits for small counts and consider a funnel plot or a hierarchical model instead of a league table.",
          rubric: ["SMRs use their own population structure", "Uncertainty with small counts", "Suggested a funnel plot or shrinkage"],
        },
      ],
      references: [
        { title: "NCHS: Age Adjustment Using the 2000 Projected U.S. Population (Healthy People 2010 Statistical Notes 20)", url: "https://www.cdc.gov/nchs/data/statnt/statnt20.pdf" },
        { title: "Rothman, Greenland and Lash: Modern Epidemiology (4th edition), standardization" },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w06-d05-small-area-rates",
      slug: "small-area-rates",
      title: "Small-area rates: empirical Bayes smoothing and spatial autocorrelation",
      domain: "statistics",
      roles: ["public-health-data-scientist", "social-data-scientist", "informatics-scientist", "data-scientist"],
      difficulty: "advanced",
      minutes: 55,
      prerequisites: ["w05-d04-standardized-rates", "w05-d02-confidence-intervals-bootstrap"],
      objectives: [
        "Explain why rates from small populations are noisy and why ranking raw small-area rates misleads",
        "Compute global empirical Bayes (Marshall) smoothed rates that pull unstable areas toward the overall rate",
        "Compute Moran's I to check whether neighboring areas have similar values, and interpret it carefully",
      ],
      summary:
        "Maps of rates by county or census tract are dominated by the smallest places: six cases among 200 people looks like an epidemic, zero cases among 150 looks like perfect health. Empirical Bayes smoothing borrows strength from the overall rate in proportion to how little data each area has. Moran's I then asks whether high values cluster next to high values, which helps separate geographic patterns from noise.",
      eli5: {
        analogy:
          "A new player who scores in their only game has a perfect record, and one who misses once has a terrible one. Neither record says much yet. A sensible coach assumes every new player is about average until they have played enough games to prove otherwise.",
        steps: [
          "Work out the overall rate across all areas.",
          "Measure how much areas truly differ beyond what chance alone would cause.",
          "For each area, trust its own rate more when it has many people and less when it has few.",
          "Blend the area's own rate with the overall rate using that trust as the weight.",
          "Then check whether neighbors look alike, which is what a real geographic pattern would produce.",
        ],
        analogyLimit:
          "Shrinkage assumes areas are exchangeable apart from their data. A small area can truly be extreme, for example near a pollution source, and smoothing will understate it. Smoothed values are estimates for decision support, not observed counts.",
      },
      senior: {
        definition:
          "With overall rate m = sum(cases) / sum(pop), the global empirical Bayes estimate is r_i^EB = m + w_i (r_i - m), where w_i = A / (A + m / n_i) and A = s^2 - m / n_bar estimates the between-area variance from the population-weighted variance s^2 of observed rates. Moran's I = (n / S0) * sum_ij w_ij z_i z_j / sum_i z_i^2 for deviations z from the mean and spatial weights w_ij.",
        invariants: [
          "The rate of each area is binomial or Poisson noise around an underlying area rate.",
          "Areas are exchangeable a priori: without data, each area is expected to sit near the overall rate.",
          "If the estimated between-area variance A is not positive, all areas shrink completely to the overall rate; report that rather than hiding it.",
          "Moran's I depends on the chosen neighbor definition, and its null expectation is -1 / (n - 1), not 0.",
        ],
        mechanism: [
          "Area C has 5 cases among 250 people, a raw rate of 20 per 1,000, almost three times the overall 7.3. With only 250 people its weight on its own data is about 0.09, so its smoothed rate is about 8.4.",
          "Area D has 35 cases among 6,000 people. Its weight is about 0.69, so its smoothed rate moves only from 5.8 to 6.3 per 1,000.",
          "Area A has no cases among 300 people. A raw rate of zero is not believable as a true rate; smoothing gives it about 6.6 per 1,000.",
          "Moran's I on raw rates is near zero because the tiny areas' noise dominates. On smoothed rates it is about 0.33: the west column (A and D) is lowest and the east column (C and F) highest. With six areas that is still descriptive and needs a permutation test before anyone calls it clustering.",
          "Local versions (local EB toward neighbors, LISA statistics) and full Bayesian models such as BYM2 extend the same idea with spatial structure.",
        ],
        complexity: "O(k) to smooth k areas and O(k + e) for Moran's I with e neighbor pairs; permutation tests cost O(B (k + e)) for B permutations.",
        tradeoffs: [
          { option: "Raw rates with suppression", choose: "Public tables where observed values must be reported exactly.", cost: "Maps remain dominated by noise in small areas and many areas get suppressed." },
          { option: "Global empirical Bayes", choose: "Fast, transparent smoothing for maps and screening.", cost: "Ignores geography and treats the variance estimate as known." },
          { option: "Spatial hierarchical model (for example BYM2)", choose: "Small-area estimation with uncertainty and spatial structure.", cost: "Needs priors, careful diagnostics and more compute, and it is harder to explain." },
        ],
        failureModes: [
          "Publishing a league table of raw tract rates whose extremes are all small populations.",
          "Treating smoothed estimates as observed data in a second analysis without carrying their uncertainty.",
          "Reading Moran's I of 0.1 as strong clustering without a permutation test.",
          "Changing the neighbor definition until the result looks significant.",
        ],
        production:
          "Publish raw counts, populations and smoothed estimates side by side, state the smoothing method, and suppress small counts where disclosure rules require it. Use age-standardized inputs when age structures differ. Keep the adjacency or distance weights versioned, and test spatial autocorrelation with permutation inference.",
        interviewAnswer:
          "Small areas have very noisy rates, so the extremes of a raw map are usually the smallest populations. I would smooth with empirical Bayes or a hierarchical model, which shrinks each area toward the overall rate in proportion to how little data it has, and keep counts and intervals visible. To check geographic structure I compute Moran's I with a stated neighbor definition and a permutation test, and I flag that real hot spots in tiny areas can be understated by smoothing.",
      },
      implementation: {
        problem: "Smooth six areas' rates with global empirical Bayes and compare Moran's I on raw and smoothed rates.",
        input: "Cases 0, 30, 5, 35, 3, 42 and populations 300, 4000, 250, 6000, 200, 5000 for areas A to F on a 2 x 3 grid (A B C above D E F).",
        python: {
          code: code`
            AREAS = ["A", "B", "C", "D", "E", "F"]
            cases = [0, 30, 5, 35, 3, 42]
            pop = [300, 4000, 250, 6000, 200, 5000]
            # Rook neighbors on a 2 x 3 grid: A B C on top, D E F below.
            NEIGHBORS = [("A", "B"), ("B", "C"), ("D", "E"), ("E", "F"), ("A", "D"), ("B", "E"), ("C", "F")]

            def eb_smooth(cases: list, pop: list) -> tuple:
                k = len(pop)
                m = sum(cases) / sum(pop)
                rates = [c / p for c, p in zip(cases, pop)]
                s2 = sum(p * (r - m) ** 2 for p, r in zip(pop, rates)) / sum(pop)
                a = max(0.0, s2 - m / (sum(pop) / k))
                weights = [a / (a + m / p) if a > 0 else 0.0 for p in pop]
                smoothed = [m + w * (r - m) for w, r in zip(weights, rates)]
                return m, rates, weights, smoothed

            def morans_i(values: list, pairs: list, names: list) -> float:
                n = len(values)
                index = {name: i for i, name in enumerate(names)}
                mean = sum(values) / n
                dev = [v - mean for v in values]
                cross = sum(2 * dev[index[a]] * dev[index[b]] for a, b in pairs)
                return n / (2 * len(pairs)) * cross / sum(d * d for d in dev)

            m, rates, weights, smoothed = eb_smooth(cases, pop)
            print(f"overall rate {m * 1000:.2f} per 1,000")
            for name, c, p, r, w, s in zip(AREAS, cases, pop, rates, weights, smoothed):
                print(f"{name}: {c}/{p} raw {r * 1000:.2f}, weight on own data {w:.2f}, smoothed {s * 1000:.2f}")
            raw_i, smooth_i = morans_i(rates, NEIGHBORS, AREAS), morans_i(smoothed, NEIGHBORS, AREAS)
            print(f"Moran's I raw {raw_i:.3f}, smoothed {smooth_i:.3f}, null expectation {-1 / (len(AREAS) - 1):.3f}")
          `,
        },
        r: {
          code: code`
            areas <- c("A", "B", "C", "D", "E", "F")
            cases <- c(0, 30, 5, 35, 3, 42)
            pop <- c(300, 4000, 250, 6000, 200, 5000)
            # Rook neighbors on a 2 x 3 grid: A B C on top, D E F below.
            neighbors <- rbind(c("A", "B"), c("B", "C"), c("D", "E"), c("E", "F"), c("A", "D"), c("B", "E"), c("C", "F"))

            eb_smooth <- function(cases, pop) {
              k <- length(pop)
              m <- sum(cases) / sum(pop)
              rates <- cases / pop
              s2 <- sum(pop * (rates - m)^2) / sum(pop)
              a <- max(0, s2 - m / (sum(pop) / k))
              weights <- if (a > 0) a / (a + m / pop) else rep(0, k)
              list(m = m, rates = rates, weights = weights, smoothed = m + weights * (rates - m))
            }
            morans_i <- function(values, pairs, names) {
              n <- length(values)
              dev <- values - sum(values) / n
              i <- match(pairs[, 1], names); j <- match(pairs[, 2], names)
              cross <- sum(2 * dev[i] * dev[j])
              n / (2 * nrow(pairs)) * cross / sum(dev^2)
            }

            eb <- eb_smooth(cases, pop)
            cat(sprintf("overall rate %.2f per 1,000\n", eb$m * 1000))
            for (k in seq_along(areas)) {
              cat(sprintf("%s: %d/%d raw %.2f, weight on own data %.2f, smoothed %.2f\n", areas[k], as.integer(cases[k]), as.integer(pop[k]), eb$rates[k] * 1000, eb$weights[k], eb$smoothed[k] * 1000))
            }
            raw_i <- morans_i(eb$rates, neighbors, areas); smooth_i <- morans_i(eb$smoothed, neighbors, areas)
            cat(sprintf("Moran's I raw %.3f, smoothed %.3f, null expectation %.3f\n", raw_i, smooth_i, -1 / (length(areas) - 1)))
          `,
        },
        expectedOutput: code`
        overall rate 7.30 per 1,000
        A: 0/300 raw 0.00, weight on own data 0.10, smoothed 6.56
        B: 30/4000 raw 7.50, weight on own data 0.60, smoothed 7.42
        C: 5/250 raw 20.00, weight on own data 0.09, smoothed 8.40
        D: 35/6000 raw 5.83, weight on own data 0.69, smoothed 6.28
        E: 3/200 raw 15.00, weight on own data 0.07, smoothed 7.84
        F: 42/5000 raw 8.40, weight on own data 0.65, smoothed 8.02
        Moran's I raw -0.054, smoothed 0.325, null expectation -0.200
      `,
        tests: {
          python: code`
            def test_small_areas_shrink_more():
                m, rates, weights, smoothed = eb_smooth(cases, pop)
                assert weights[0] < weights[3]
                assert abs(smoothed[0] - m) < abs(rates[0] - m)
                assert all(0 <= w <= 1 for w in weights)

            def test_identical_rates_need_no_smoothing():
                m, rates, weights, smoothed = eb_smooth([10, 20, 30], [1000, 2000, 3000])
                assert all(abs(s - 0.01) < 1e-12 for s in smoothed)

            def test_perfect_alternation_is_negative():
                assert morans_i([1, 0, 1, 0], [("a", "b"), ("b", "c"), ("c", "d")], ["a", "b", "c", "d"]) < 0
          `,
          r: code`
            test_that("small areas shrink more", {
              eb <- eb_smooth(cases, pop)
              expect_lt(eb$weights[1], eb$weights[4])
              expect_lt(abs(eb$smoothed[1] - eb$m), abs(eb$rates[1] - eb$m))
              expect_true(all(eb$weights >= 0 & eb$weights <= 1))
            })
            test_that("identical rates need no smoothing", {
              eb <- eb_smooth(c(10, 20, 30), c(1000, 2000, 3000))
              expect_equal(eb$smoothed, rep(0.01, 3))
            })
            test_that("perfect alternation gives a negative Moran's I", {
              expect_lt(morans_i(c(1, 0, 1, 0), rbind(c("a", "b"), c("b", "c"), c("c", "d")), c("a", "b", "c", "d")), 0)
            })
          `,
        },
        eli5Trace: [
          "Across all six areas, 115 cases among 15,750 people gives an overall rate of about 7.3 per 1,000.",
          "Area C's 5 cases among 250 people is a raw rate of 20, but with so few people it gets little trust and is pulled to about 8.4. Area A's zero becomes about 6.6.",
          "The big areas B, D and F have thousands of people, so they mostly keep their own rates.",
          "On the smoothed map the west column is lowest and the east column highest, so neighbors look alike and Moran's I turns clearly positive.",
        ],
        complexity: { time: "O(k + e) for k areas and e neighbor pairs", space: "O(k)", note: "Significance for Moran's I needs a permutation test, which repeats the O(k + e) step." },
        edgeCases: [
          "If every area has the same rate, the between-area variance is zero and smoothing leaves every rate at the overall value.",
          "An area with zero cases receives a positive smoothed rate rather than an implausible zero.",
          "A negative Moran's I indicates neighbors that differ more than chance, as in the alternating test.",
        ],
        incorrect: {
          language: "python",
          code: "hotspots = sorted(areas, key=lambda a: cases[a] / pop[a], reverse=True)[:3]",
          whyWrong: "The highest raw rates belong mostly to the smallest populations, where one or two cases swing the rate enormously.",
          fix: "Rank smoothed or model-based estimates with intervals, show counts, and confirm any hot spot with more data or a local test.",
        },
        walkthrough: [
          { python: "m = sum(cases) / sum(pop)", r: "m <- sum(cases) / sum(pop)", pythonLines: 2, rLines: 2, eli5: "Find the overall rate and each area's raw rate." },
          { python: "s2 = sum(", r: "s2 <- sum(", pythonLines: 2, rLines: 2, eli5: "Estimate how much areas truly differ by subtracting the variation that chance alone would produce." },
          { python: "weights = [", r: "weights <- if", pythonLines: 2, rLines: 2, eli5: "Give each area a trust weight that grows with its population, then blend its rate with the overall rate." },
          { python: "def morans_i", r: "morans_i <- function", pythonLines: 7, rLines: 7, eli5: "Multiply each pair of neighbors' deviations from the mean: alike neighbors push the score up, unlike neighbors push it down." },
        ],
      },
      flow: {
        title: "From noisy rates to a cautious map",
        nodes: [
          node("raw", "Raw area rates", 0, 100),
          node("variance", "Between-area variance", 250, 100),
          node("weights", "Trust weight per area", 500, 100),
          node("smooth", "Smoothed rates", 750, 100),
          node("moran", "Moran's I with neighbors", 750, 260),
        ],
        edges: [edge("raw", "variance"), edge("variance", "weights"), edge("weights", "smooth"), edge("smooth", "moran")],
        steps: [
          step("raw", "", "Compute raw rates and note which areas have tiny populations."),
          step("raw variance", "raw-variance", "Separate real variation between areas from chance variation."),
          step("variance weights", "variance-weights", "Give larger areas more weight on their own data."),
          step("weights smooth", "weights-smooth", "Blend each area's rate toward the overall rate."),
          step("smooth moran", "smooth-moran", "Check whether neighbors resemble each other, with a stated neighbor definition and a permutation test."),
        ],
      },
      practice: [
        {
          id: "w06-sae-top-tracts",
          type: "case",
          prompt: "A dashboard's 'top 10 tracts' for opioid overdose rates are all tracts with under 500 residents. What do you change?",
          answer: "Those rankings mostly reflect small denominators. I would show counts and populations, smooth with empirical Bayes or a hierarchical model, rank on the smoothed estimates with intervals (or not rank at all), and apply small-count suppression rules. I would also age-standardize if age structures differ and validate any apparent hot spot with additional years or sources.",
          rubric: ["Small denominators", "Smoothing or a hierarchical model", "Intervals and counts", "Suppression and standardization"],
        },
        {
          id: "w06-sae-moran",
          type: "recall",
          prompt: "What does a Moran's I near -1 / (n - 1) mean, and what two choices strongly affect the value?",
          answer: "It means no detectable spatial autocorrelation, because that is the statistic's expectation under randomness. The value depends on the neighbor definition (contiguity, distance or k nearest) and on whether raw or smoothed or standardized rates are used.",
          rubric: ["Null expectation", "Neighbor definition", "Input rates choice"],
        },
        {
          id: "w06-sae-real-extreme",
          type: "case",
          prompt: "A small town near a smelter has a truly elevated cancer rate. How might empirical Bayes smoothing mislead here, and how do you guard against it?",
          answer: "Shrinkage assumes the town is exchangeable with other areas, so it pulls the high rate toward the average and can hide a real cluster. Keep raw counts visible, use local or covariate-informed models that include exposure information, examine the posterior or exceedance probabilities, and follow up suspicious areas with dedicated cluster investigation methods.",
          rubric: ["Exchangeability assumption", "Understated real extremes", "Covariates or local models", "Follow-up investigation"],
        },
      ],
      references: [
        { title: "Marshall (1991): Mapping disease and mortality rates using empirical Bayes estimators, Applied Statistics 40(2)" },
        { title: "CDC PLACES: Local Data for Better Health (model-based small-area estimates)", url: "https://www.cdc.gov/places/", versionSensitive: true },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w07-d03-poisson-rate-regression",
      slug: "poisson-rate-regression",
      title: "Poisson regression for rates: offsets, rate ratios and overdispersion",
      domain: "statistics",
      roles: ["public-health-data-scientist", "social-data-scientist", "people-data-scientist", "people-analyst", "data-scientist"],
      difficulty: "advanced",
      minutes: 50,
      prerequisites: ["w07-d02-linear-logistic-regression", "w05-d03-epidemiologic-measures"],
      objectives: [
        "Model event counts with a log link and a log person-time offset so coefficients are log rate ratios",
        "Fit the model by iteratively reweighted least squares and read exp(coefficients) as adjusted rate ratios",
        "Check overdispersion with the Pearson statistic and know when to switch to robust errors or a negative binomial model",
      ],
      summary:
        "Counts of events over different amounts of exposure (person-years, employee-months, clinic visits) are modelled with Poisson regression. A log link makes effects multiplicative, and an offset of log(person-time) turns the model into a model for rates. Exponentiated coefficients are rate ratios adjusted for the other covariates, and the Pearson dispersion statistic warns when counts vary more than a Poisson model allows.",
      eli5: {
        analogy:
          "Counting how many times each class goes to the nurse is unfair if some classes are bigger or were watched for longer. You first divide by how many child-days you watched, then compare classes by how many times more visits per child-day they have.",
        steps: [
          "Count events and how long each group was watched.",
          "Model the log of the expected count as a sum of effects plus the log of the watching time.",
          "Adjust the effects a little at a time until the model's expected counts agree with the real ones.",
          "Turn each effect into a 'times as many' number with the exponential.",
          "Check whether the counts jump around more than the model expects.",
        ],
        analogyLimit:
          "The model assumes events happen independently at a steady rate within each group. Outbreaks, repeat visits by the same person and unmeasured differences make counts more variable than Poisson, and then the standard errors are too small.",
      },
      senior: {
        definition:
          "Poisson regression assumes Y_i ~ Poisson(mu_i) with log(mu_i) = log(t_i) + x_i' beta, where t_i is person-time. The offset has its coefficient fixed at 1, so exp(beta_j) is the rate ratio for a one-unit change in x_j holding the other covariates fixed. The MLE solves the score equations X'(y - mu) = 0 and is found by IRLS with working weights mu and working response z = eta - offset + (y - mu) / mu.",
        invariants: [
          "Person-time enters as an offset on the log scale, never as an ordinary covariate whose coefficient is estimated freely.",
          "The Poisson variance equals the mean; Pearson chi-square divided by residual df near 1 is consistent with that.",
          "At the MLE, observed and fitted totals agree within every level of each categorical covariate in the model.",
          "Rate ratios are conditional on the model's covariates and functional form; they are not causal without a design argument.",
        ],
        mechanism: [
          "In the fixture, exposed person-time is younger than unexposed person-time. The crude rate ratio is 1.74, but older age raises the rate strongly, so age confounds the comparison.",
          "IRLS starts from the overall rate, then repeatedly solves a weighted least-squares problem. Each iteration uses weights mu_i, because the variance of a Poisson count equals its mean.",
          "At convergence, exp(beta_exposure) is the adjusted rate ratio, about 1.9, comparing exposed with unexposed person-time at the same age. It is larger than the crude 1.74 because the younger exposed group hid part of the effect.",
          "Standard errors come from the inverse of X'WX at the MLE. Wald intervals are exp(beta +/- 1.96 SE).",
          "Pearson dispersion = sum((y - mu)^2 / mu) / (n - p). Values well above 1 suggest overdispersion: use robust (sandwich) errors, a quasi-Poisson scale or a negative binomial model, and look for missing covariates or clustering.",
        ],
        complexity: "Each IRLS iteration costs O(n p^2 + p^3) for n rows and p coefficients and usually converges in fewer than 10 iterations.",
        tradeoffs: [
          { option: "Poisson with offset", choose: "Event counts over known exposure with roughly Poisson variation.", cost: "Underestimates uncertainty when counts are overdispersed or clustered." },
          { option: "Negative binomial", choose: "Overdispersed counts where variance grows faster than the mean.", cost: "Adds a dispersion parameter and can be unstable with few groups." },
          { option: "Robust (sandwich) errors", choose: "The mean model is trusted but the variance is not, including modified Poisson for risk ratios with binary outcomes.", cost: "Needs enough independent units or clusters to estimate the variance well." },
        ],
        failureModes: [
          "Using rate as the outcome in ordinary least squares, which ignores that small denominators produce noisy rates.",
          "Adding person-time as a covariate instead of an offset.",
          "Trusting tiny p-values while Pearson dispersion is 4.",
          "Interpreting an adjusted rate ratio as causal when exposure was not randomized and confounders are missing.",
        ],
        production:
          "Aggregate to the right grain (person-time by covariate cell), check zero-count cells and separation, report crude and adjusted rate ratios, and always report dispersion diagnostics. For clustered data such as repeated visits per patient use GEE or mixed models; for small-area or panel counts consider negative binomial or hierarchical models.",
        interviewAnswer:
          "For event counts with different exposure, I model the log expected count with log person-time as an offset, so exponentiated coefficients are adjusted rate ratios. I compare crude and adjusted estimates to show confounding, check Pearson dispersion and switch to robust errors or a negative binomial model when it is well above 1, and I describe the result as an association unless the design supports a causal reading.",
      },
      implementation: {
        problem: "Fit a Poisson rate model with an offset by IRLS and compare crude and age-adjusted rate ratios for an exposure.",
        input: "Four cells (exposed, older, events, person-years): (0, 0, 10, 5000), (1, 0, 18, 4000), (0, 1, 40, 4000), (1, 1, 45, 2500).",
        python: {
          code: code`
            import math
            from statistics import NormalDist

            # exposed, older age group, events, person-years
            ROWS = [(0, 0, 10, 5000), (1, 0, 18, 4000), (0, 1, 40, 4000), (1, 1, 45, 2500)]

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

            def weighted_cross(X: list, w: list) -> list:
                p = len(X[0])
                return [[sum(wi * xi[r] * xi[c] for xi, wi in zip(X, w)) for c in range(p)] for r in range(p)]

            def fit_poisson(rows: list, tol: float = 1e-10) -> tuple:
                X = [[1.0, e, a] for e, a, _, _ in rows]
                y = [float(r[2]) for r in rows]
                offset = [math.log(r[3]) for r in rows]
                beta = [math.log(sum(y) / sum(r[3] for r in rows)), 0.0, 0.0]
                for _ in range(100):
                    eta = [sum(b * x for b, x in zip(beta, xi)) + o for xi, o in zip(X, offset)]
                    mu = [math.exp(v) for v in eta]
                    z = [v - o + (yi - mi) / mi for v, o, yi, mi in zip(eta, offset, y, mu)]
                    rhs = [sum(mi * xi[r] * zi for xi, mi, zi in zip(X, mu, z)) for r in range(3)]
                    new = solve(weighted_cross(X, mu), rhs)
                    change = max(abs(a - b) for a, b in zip(new, beta))
                    beta = new
                    if change < tol:
                        break
                mu = [math.exp(sum(b * x for b, x in zip(beta, xi)) + o) for xi, o in zip(X, offset)]
                info = weighted_cross(X, mu)
                se = [math.sqrt(solve(info, [1.0 if i == j else 0.0 for i in range(3)])[j]) for j in range(3)]
                dispersion = sum((yi - mi) ** 2 / mi for yi, mi in zip(y, mu)) / (len(y) - 3)
                return beta, se, dispersion

            def rate(rows: list, exposed: int) -> float:
                return sum(r[2] for r in rows if r[0] == exposed) / sum(r[3] for r in rows if r[0] == exposed)

            Z = NormalDist().inv_cdf(0.975)
            beta, se, dispersion = fit_poisson(ROWS)
            print(f"crude rate ratio for exposure: {rate(ROWS, 1) / rate(ROWS, 0):.3f}")
            for name, b, s in [("exposure", beta[1], se[1]), ("older age", beta[2], se[2])]:
                print(f"adjusted rate ratio for {name}: {math.exp(b):.3f} (95% CI {math.exp(b - Z * s):.3f} to {math.exp(b + Z * s):.3f})")
            print(f"Pearson dispersion: {dispersion:.3f} on 1 residual df")
          `,
        },
        r: {
          code: code`
            rows <- data.frame(exposed = c(0, 1, 0, 1), older = c(0, 0, 1, 1),
                               events = c(10, 18, 40, 45), person_years = c(5000, 4000, 4000, 2500))

            fit_poisson <- function(d, tol = 1e-10) {
              X <- cbind(1, d$exposed, d$older)
              y <- d$events
              offset <- log(d$person_years)
              beta <- c(log(sum(y) / sum(d$person_years)), 0, 0)
              for (iteration in 1:100) {
                eta <- as.vector(X %*% beta) + offset
                mu <- exp(eta)
                z <- eta - offset + (y - mu) / mu
                new <- as.vector(solve(t(X) %*% (X * mu), t(X) %*% (mu * z)))
                change <- max(abs(new - beta))
                beta <- new
                if (change < tol) break
              }
              mu <- exp(as.vector(X %*% beta) + offset)
              info <- t(X) %*% (X * mu)
              list(beta = beta, se = sqrt(diag(solve(info))), dispersion = sum((y - mu)^2 / mu) / (length(y) - 3))
            }
            rate <- function(d, exposed) sum(d$events[d$exposed == exposed]) / sum(d$person_years[d$exposed == exposed])

            z <- qnorm(0.975)
            fit <- fit_poisson(rows)
            cat(sprintf("crude rate ratio for exposure: %.3f\n", rate(rows, 1) / rate(rows, 0)))
            labels <- c("exposure", "older age")
            for (k in 2:3) {
              b <- fit$beta[k]; s <- fit$se[k]
              cat(sprintf("adjusted rate ratio for %s: %.3f (95%% CI %.3f to %.3f)\n", labels[k - 1], exp(b), exp(b - z * s), exp(b + z * s)))
            }
            cat(sprintf("Pearson dispersion: %.3f on 1 residual df\n", fit$dispersion))
          `,
        },
        expectedOutput: code`
        crude rate ratio for exposure: 1.745
        adjusted rate ratio for exposure: 1.898 (95% CI 1.309 to 2.752)
        adjusted rate ratio for older age: 4.371 (95% CI 2.850 to 6.704)
        Pearson dispersion: 0.246 on 1 residual df
      `,
        tests: {
          python: code`
            def test_score_equations_hold_at_the_fit():
                beta, se, _ = fit_poisson(ROWS)
                mu = [math.exp(beta[0] + beta[1] * e + beta[2] * a + math.log(t)) for e, a, _, t in ROWS]
                assert abs(sum(r[2] - m for r, m in zip(ROWS, mu))) < 1e-6
                assert abs(sum(r[0] * (r[2] - m) for r, m in zip(ROWS, mu))) < 1e-6

            def test_balanced_person_time_matches_the_crude_ratio():
                rows = [(0, 0, 10, 1000), (1, 0, 20, 1000), (0, 1, 30, 1000), (1, 1, 60, 1000)]
                beta, _, _ = fit_poisson(rows)
                assert abs(math.exp(beta[1]) - 2.0) < 1e-8
          `,
          r: code`
            test_that("the hand-written IRLS matches glm", {
              ref <- glm(events ~ exposed + older + offset(log(person_years)), family = poisson, data = rows)
              expect_equal(fit_poisson(rows)$beta, unname(coef(ref)), tolerance = 1e-6)
            })
            test_that("balanced person-time matches the crude ratio", {
              d <- data.frame(exposed = c(0, 1, 0, 1), older = c(0, 0, 1, 1), events = c(10, 20, 30, 60), person_years = rep(1000, 4))
              expect_equal(exp(fit_poisson(d)$beta[2]), 2, tolerance = 1e-8)
            })
          `,
        },
        eli5Trace: [
          "Exposed people have 63 events in 6,500 person-years and unexposed people 50 in 9,000, a crude ratio of about 1.74.",
          "Exposed person-time is younger, and older people have many more events, so the crude ratio mixes exposure with age.",
          "The fitting loop keeps adjusting three numbers until expected counts match observed counts in total, for the exposed and for the older group.",
          "Comparing at the same age, exposure raises the rate by about 90%. The dispersion of 0.25 shows no sign of extra variation, though one residual degree of freedom is very little evidence.",
        ],
        complexity: { time: "O(iterations x (n p^2 + p^3))", space: "O(n p + p^2)", note: "Here n = 4 cells and p = 3 coefficients; aggregating person-time into cells first keeps n small." },
        edgeCases: [
          "When exposed and unexposed person-time have the same age mix, the adjusted ratio equals the crude ratio, which the second test checks.",
          "A cell with zero events is allowed, but a covariate level with zero events in total leads to separation and an infinite coefficient.",
          "With as many cells as coefficients the model is saturated and dispersion cannot be assessed; here one residual degree of freedom remains.",
        ],
        incorrect: {
          language: "python",
          code: "model = ols(rate ~ exposed + older)  # rate = events / person_years",
          whyWrong: "Least squares on rates gives a tiny cell with one event the same weight as a big cell, ignores that variance depends on the mean, and estimates additive rather than multiplicative effects.",
          fix: "Model counts with a Poisson (or negative binomial) GLM, a log link and log(person-time) as an offset, and check dispersion.",
        },
        walkthrough: [
          { python: "def solve(", r: "new <- as.vector(solve(", pythonLines: 12, rLines: 1, eli5: "Solve a small system of equations; Python spells out Gaussian elimination while R calls solve()." },
          { python: "beta = [math.log(", r: "beta <- c(log(", pythonLines: 1, rLines: 1, eli5: "Start from the overall rate with no exposure or age effect." },
          { python: "eta = [sum(", r: "eta <- as.vector(", pythonLines: 3, rLines: 3, eli5: "Predict counts from the current guess, then build an adjusted target that points toward better values." },
          { python: "if change < tol", r: "if (change < tol)", pythonLines: 2, rLines: 1, eli5: "Stop once the coefficients stop moving." },
          { python: "info = weighted_cross", r: "info <- t(X)", pythonLines: 3, rLines: 2, eli5: "Measure how sure we are about each coefficient and whether the counts vary more than expected." },
        ],
      },
      flow: {
        title: "Model a rate, not a raw count",
        nodes: [
          node("cells", "Events and person-time", 0, 100),
          node("offset", "Log link with offset", 250, 100),
          node("irls", "IRLS until stable", 500, 100),
          node("ratios", "Adjusted rate ratios", 750, 100),
          node("dispersion", "Dispersion check", 750, 260),
        ],
        edges: [edge("cells", "offset"), edge("offset", "irls"), edge("irls", "ratios"), edge("ratios", "dispersion")],
        steps: [
          step("cells", "", "Aggregate events and person-time by covariate cell."),
          step("cells offset", "cells-offset", "Put log(person-time) in as an offset so coefficients describe rates."),
          step("offset irls", "offset-irls", "Fit by weighted least squares repeatedly until the coefficients settle."),
          step("irls ratios", "irls-ratios", "Exponentiate coefficients into adjusted rate ratios with intervals."),
          step("ratios dispersion", "ratios-dispersion", "Check Pearson dispersion before trusting the standard errors."),
        ],
      },
      practice: [
        {
          id: "w07-poisson-offset",
          type: "recall",
          prompt: "Why is log(person-time) entered as an offset rather than as a covariate, and what would its coefficient mean if you estimated it freely?",
          answer: "An offset fixes the coefficient at 1, which means the expected count is proportional to exposure time, so the other coefficients describe rates. A freely estimated coefficient would let the model say that doubling follow-up does not double expected events, which changes the estimand and mixes exposure-time effects with rate effects.",
          rubric: ["Coefficient fixed at 1", "Proportional to exposure", "Free coefficient changes the estimand"],
        },
        {
          id: "w07-poisson-overdispersion",
          type: "case",
          prompt: "A county-level model of emergency visits has Pearson dispersion 3.8. A colleague highlights p = 0.001 for a policy indicator. What do you do?",
          answer: "Dispersion near 4 means the Poisson standard errors are roughly half what they should be, so the p-value is too small. I would refit with a negative binomial model or quasi-Poisson or robust errors, look for missing covariates, clustering within states or repeated years, and then re-assess. I would also question whether the policy indicator has a design that supports a causal reading.",
          rubric: ["Standard errors understated", "Negative binomial or robust errors", "Look for clustering and missing covariates", "Design for causal claims"],
        },
        {
          id: "w07-poisson-attrition",
          type: "design",
          prompt: "Design a model for monthly voluntary exits per team, where teams differ in headcount and some teams existed for only part of the year.",
          answer: "Use team-months as rows with exits as the count and log(employee-months at risk) as the offset. Include covariates such as tenure mix, function and manager change, check dispersion, and use team-level random effects or clustered errors because months within a team are correlated. Report adjusted rate ratios and expected exits per 100 employee-years.",
          rubric: ["Employee-months offset", "Covariates including tenure mix", "Clustering by team", "Interpretable outputs"],
        },
      ],
      references: [
        { title: "Agresti: Foundations of Linear and Generalized Linear Models (Wiley, 2015), Poisson GLMs and overdispersion" },
        { title: "R documentation: glm and family", url: "https://stat.ethz.ch/R-manual/R-devel/library/stats/html/glm.html", versionSensitive: true },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w11-d03-public-health-surveillance",
      slug: "public-health-surveillance",
      title: "Public health surveillance: baselines, aberration detection and reporting delays",
      domain: "analytics",
      roles: ["public-health-data-scientist", "informatics-scientist", "data-scientist", "data-engineer"],
      difficulty: "intermediate",
      minutes: 50,
      prerequisites: ["w08-d02-anomaly-forecasting", "w05-d02-hypothesis-testing"],
      objectives: [
        "Separate a real increase from a reporting artifact, a case-definition change or a data feed problem",
        "Implement an EARS-style C2 detector with a lagged baseline and explain its false-alarm trade-off",
        "Correct recent counts for reporting delay (a simple nowcast) before reacting to an apparent rise or fall",
      ],
      summary:
        "Surveillance systems watch daily or weekly counts and raise an alert when today looks unusual compared with a recent baseline. The difficult parts are not the arithmetic: the baseline must exclude the days being tested, recent days are always incomplete because reports arrive late, and changes in testing or case definitions can look like outbreaks. A good alert is a prompt for investigation, not a conclusion.",
      eli5: {
        analogy:
          "A school nurse usually sees about ten children a day. If twenty come in, something might be going on. But on a day when the nurse has not finished writing everyone down, the count looks low even if the waiting room is full.",
        steps: [
          "Look at a recent stretch of normal days, skipping the last couple of days.",
          "Work out the usual count and how much it normally wobbles.",
          "Raise a flag when today is far above the usual count.",
          "Before believing that the last few days dropped, scale them up for reports that have not arrived yet.",
        ],
        analogyLimit:
          "An alert only says the count is unusual. More testing, a new case definition, a holiday or a broken data feed can all cause the same jump, so a person still has to investigate before calling it an outbreak.",
      },
      senior: {
        definition:
          "The CDC Early Aberration Reporting System (EARS) C2 method compares the count on day t with the mean and standard deviation of days t-9 to t-3, leaving a two-day guard band, and alerts when (x_t - mean) / sd exceeds 3. Nowcasting estimates the eventual count for recent days by dividing partial counts by the expected completeness for each reporting delay.",
        invariants: [
          "The baseline must not include the days being tested, or an outbreak raises its own baseline and hides itself.",
          "Recent counts are right-truncated: their completeness depends on the delay distribution, which must be estimated from past reporting.",
          "Alerts are compared across days and regions, so the false-alarm rate per week across all series matters more than the per-test alpha.",
          "The case definition, testing volume and data feeds must be stable, or changes in them are confounded with changes in incidence.",
        ],
        mechanism: [
          "In the fixture, the baseline is about 10 per day with a standard deviation near 1. Day 16 (14 cases) gives C2 = 3.3 and days 17 and 18 (19 and 22 cases) give C2 near 8, so three alerts fire.",
          "The guard band delays the baseline's exposure to the outbreak, but by day 20 the baseline contains outbreak days, its standard deviation grows and later elevated days stop alerting. That is baseline contamination.",
          "Raw counts for the last three days are 15, 12 and 6, which looks like a fast decline. They are 95%, 75% and 40% complete, so the nowcast is about 15.8, 16.0 and 15.0: a plateau at an elevated level.",
          "The standard-deviation floor prevents absurd statistics when the baseline is perfectly flat, at the cost of sensitivity for very low counts.",
          "Production systems add day-of-week effects, seasonality (Farrington-type regression), multiple-testing control across jurisdictions and positive-test percentages to separate testing volume from incidence.",
        ],
        complexity: "O(n w) for n days and a w-day baseline, or O(n) with rolling sums; nowcasting is O(d) for the last d days once completeness is known.",
        tradeoffs: [
          { option: "EARS C1, C2 or C3", choose: "Short histories, new syndromes and fast deployment.", cost: "No seasonality or day-of-week modelling, so false alarms rise when patterns are regular." },
          { option: "Regression baselines (Farrington-type)", choose: "Several years of history with seasonality.", cost: "Needs long, stable history and careful handling of past outbreaks in the baseline." },
          { option: "Nowcasting with a delay model", choose: "Decisions depend on the most recent days.", cost: "Delay distributions shift (holidays, new labs), so the model needs monitoring itself." },
        ],
        failureModes: [
          "Declaring an outbreak over because the last three days are incomplete.",
          "Including the current outbreak in the baseline so later days never alert.",
          "Alerting on counts when testing volume doubled; positive-test percentage or a denominator is needed.",
          "Running hundreds of series at alpha 0.05 each and drowning analysts in false alarms.",
        ],
        production:
          "Monitor feed health (late or missing files, duplicate messages, schema changes) separately from epidemiological alerts. Store report dates as well as event dates so delay distributions can be estimated. Document the case definition version, tune thresholds to an acceptable alerts-per-week budget, and give each alert a short investigation checklist.",
        interviewAnswer:
          "I compare each day with a lagged baseline, as in EARS C2, so the current spike cannot raise its own baseline, and I alert on a threshold tuned to an alert budget across all series. Before reading the last few days, I nowcast them with a reporting-delay distribution, because incomplete reporting looks exactly like a decline. Every alert then goes through checks for testing volume, case definition changes and data feed problems before anyone calls it an outbreak.",
      },
      implementation: {
        problem: "Flag unusual days with an EARS-style C2 rule and nowcast the incomplete last three days.",
        input: "Daily counts for 21 days, the last three only 95%, 75% and 40% reported: 9 11 10 12 8 10 11 9 10 12 11 10 9 11 13 14 19 22 15 12 6.",
        python: {
          code: code`
            import math

            counts = [9, 11, 10, 12, 8, 10, 11, 9, 10, 12, 11, 10, 9, 11, 13, 14, 19, 22, 15, 12, 6]
            # Share of eventual reports already received, by days since the event.
            completeness = {0: 0.40, 1: 0.75, 2: 0.95}

            def c2_alerts(series: list, threshold: float = 3.0, sd_floor: float = 1.0) -> list:
                alerts = []
                for t in range(9, len(series)):
                    baseline = series[t - 9:t - 2]
                    mean = sum(baseline) / 7
                    sd = math.sqrt(sum((x - mean) ** 2 for x in baseline) / 6)
                    stat = (series[t] - mean) / max(sd, sd_floor)
                    if stat > threshold:
                        alerts.append((t + 1, series[t], mean, stat))
                return alerts

            def nowcast(series: list, completeness: dict) -> list:
                last = len(series) - 1
                return [x / completeness.get(last - i, 1.0) for i, x in enumerate(series)]

            for day, count, mean, stat in c2_alerts(counts):
                print(f"alert day {day}: count {count}, baseline mean {mean:.2f}, C2 {stat:.2f}")
            print("raw last three days: " + ", ".join(str(x) for x in counts[-3:]))
            print("nowcast last three days: " + ", ".join(f"{x:.1f}" for x in nowcast(counts, completeness)[-3:]))
          `,
        },
        r: {
          code: code`
            counts <- c(9, 11, 10, 12, 8, 10, 11, 9, 10, 12, 11, 10, 9, 11, 13, 14, 19, 22, 15, 12, 6)
            # Share of eventual reports already received 0, 1 and 2 days after the event.
            completeness <- c(0.40, 0.75, 0.95)

            c2_alerts <- function(series, threshold = 3, sd_floor = 1) {
              alerts <- list()
              for (t in 10:length(series)) {
                baseline <- series[(t - 9):(t - 3)]
                mean_b <- sum(baseline) / 7
                stat <- (series[t] - mean_b) / max(sd(baseline), sd_floor)
                if (stat > threshold) alerts[[length(alerts) + 1]] <- c(day = t, count = series[t], mean = mean_b, stat = stat)
              }
              alerts
            }
            nowcast <- function(series, completeness) {
              lag <- (length(series) - 1):0
              factor <- rep(1, length(series))
              recent <- lag < length(completeness)
              factor[recent] <- completeness[lag[recent] + 1]
              series / factor
            }

            for (a in c2_alerts(counts)) {
              cat(sprintf("alert day %.0f: count %.0f, baseline mean %.2f, C2 %.2f\n", a["day"], a["count"], a["mean"], a["stat"]))
            }
            n <- length(counts)
            cat(sprintf("raw last three days: %s\n", paste(counts[(n - 2):n], collapse = ", ")))
            cat(sprintf("nowcast last three days: %s\n", paste(sprintf("%.1f", nowcast(counts, completeness)[(n - 2):n]), collapse = ", ")))
          `,
        },
        expectedOutput: code`
        alert day 16: count 14, baseline mean 10.29, C2 3.34
        alert day 17: count 19, baseline mean 10.29, C2 7.83
        alert day 18: count 22, baseline mean 10.86, C2 8.28
        raw last three days: 15, 12, 6
        nowcast last three days: 15.8, 16.0, 15.0
      `,
        tests: {
          python: code`
            def test_flat_series_never_alerts():
                assert c2_alerts([10] * 20) == []

            def test_spike_after_stable_baseline_alerts():
                alerts = c2_alerts([10, 11, 9, 10, 11, 9, 10, 11, 9, 30])
                assert [a[0] for a in alerts] == [10]

            def test_nowcast_only_scales_recent_days():
                now = nowcast([10, 10, 10, 10], {0: 0.5, 1: 0.8})
                assert now[0] == 10 and now[1] == 10
                assert abs(now[2] - 12.5) < 1e-12 and abs(now[3] - 20) < 1e-12
          `,
          r: code`
            test_that("a flat series never alerts", {
              expect_length(c2_alerts(rep(10, 20)), 0)
            })
            test_that("a spike after a stable baseline alerts", {
              alerts <- c2_alerts(c(10, 11, 9, 10, 11, 9, 10, 11, 9, 30))
              expect_length(alerts, 1)
              expect_equal(unname(alerts[[1]]["day"]), 10)
            })
            test_that("the nowcast only scales recent days", {
              expect_equal(nowcast(c(10, 10, 10, 10), c(0.5, 0.8)), c(10, 10, 12.5, 20))
            })
          `,
        },
        eli5Trace: [
          "For each day from day 10 on, the program looks at days t-9 to t-3: a week of history that skips the two most recent days.",
          "Day 16 has 14 cases when about 10 are usual, a little over three wobbles above normal, so it alerts. Days 17 and 18 are far above normal.",
          "Later days compare against a baseline that already includes the outbreak, so they stop alerting even though counts stay high.",
          "The last three days look like 15, 12, 6, but most of their reports have not arrived. Scaling them up gives about 16 per day: still high.",
        ],
        complexity: { time: "O(n w) with a w = 7 day baseline", space: "O(n)", note: "Rolling sums make it O(n); real systems run thousands of series, so thresholds are tuned to an alert budget." },
        edgeCases: [
          "A perfectly flat baseline has a standard deviation of zero; the floor of one count keeps the statistic finite.",
          "Days with no completeness estimate are treated as complete, so only the configured recent lags are scaled.",
          "The first nine days cannot be tested because they lack a full guarded baseline.",
        ],
        incorrect: {
          language: "python",
          code: "baseline = series[t - 7:t]  # includes yesterday\nif series[-1] < series[-3]: print('outbreak is over')",
          whyWrong: "Without a guard band the outbreak's first days raise the baseline and suppress alerts, and the most recent days are always incomplete, so a fall in raw counts is expected even when incidence is flat or rising.",
          fix: "Leave a guard band between the baseline and the tested day, and nowcast recent days with an estimated reporting-delay distribution before interpreting trends.",
        },
        walkthrough: [
          { python: "baseline = series[t - 9:t - 2]", r: "baseline <- series[(t - 9):(t - 3)]", pythonLines: 3, rLines: 2, eli5: "Take a week of history that stops two days before the tested day, and measure its usual level and wobble." },
          { python: "stat = (series[t] - mean)", r: "stat <- (series[t] - mean_b)", pythonLines: 3, rLines: 2, eli5: "Count how many wobbles today sits above normal, and record an alert above three." },
          { python: "def nowcast", r: "nowcast <- function", pythonLines: 3, rLines: 7, eli5: "Divide each recent day by how complete its reports usually are at that age." },
          { python: "for day, count, mean, stat in", r: "for (a in c2_alerts(counts))", pythonLines: 2, rLines: 3, eli5: "Print each alert with the baseline it was compared with, so an investigator can judge it." },
        ],
      },
      flow: {
        title: "From a spike to an investigation",
        nodes: [
          node("feed", "Feed health checks", 0, 100),
          node("nowcast", "Nowcast recent days", 250, 100),
          node("baseline", "Lagged baseline", 500, 100),
          node("alert", "Threshold alert", 750, 100),
          node("investigate", "Investigate causes", 750, 260),
        ],
        edges: [edge("feed", "nowcast"), edge("nowcast", "baseline"), edge("baseline", "alert"), edge("alert", "investigate")],
        steps: [
          step("feed", "", "Check that files arrived, volumes look normal and the case definition did not change."),
          step("feed nowcast", "feed-nowcast", "Scale up recent days for reports that have not arrived yet."),
          step("nowcast baseline", "nowcast-baseline", "Compare against a baseline that skips the most recent days."),
          step("baseline alert", "baseline-alert", "Alert when the statistic passes a threshold tuned to an alert budget."),
          step("alert investigate", "alert-investigate", "Investigate testing volume, definitions, duplicates and real transmission before acting."),
        ],
      },
      practice: [
        {
          id: "w11-surv-decline",
          type: "case",
          prompt: "A dashboard shows influenza-like illness visits falling 40% over the last three days. A manager wants to relax a mask advisory. What do you check?",
          answer: "Whether the last days are complete. I would compare against the usual reporting delay (or nowcast the recent days), check feed health and holidays, look at percentages of visits rather than raw counts, and confirm the decline holds once reports arrive or in a second data source before recommending a change.",
          rubric: ["Reporting delay and nowcast", "Feed health and holidays", "Rates or percentages", "Confirm with more data"],
        },
        {
          id: "w11-surv-guard",
          type: "recall",
          prompt: "Why does EARS C2 skip the two days before the tested day when building its baseline?",
          answer: "The guard band stops the start of an outbreak from entering the baseline and raising its mean and standard deviation, which would hide the outbreak. It trades some responsiveness to gradual change for sensitivity to sudden increases.",
          rubric: ["Avoids baseline contamination", "Trade-off with gradual change"],
        },
        {
          id: "w11-surv-testing",
          type: "case",
          prompt: "Positive test counts for a sexually transmitted infection double after a free home-testing program launches. Is this an outbreak?",
          answer: "Not necessarily. Testing volume changed, so counts can rise without any change in incidence. I would look at the positivity percentage, the number of tests, who is being tested (new populations), and any case definition change. A real outbreak would show rising positivity or clusters in time, place and network, not just more tests.",
          rubric: ["Testing volume as an explanation", "Positivity and denominators", "Population tested changed", "Clustering evidence"],
        },
      ],
      references: [
        { title: "Hutwagner et al. (2003): The Bioterrorism Preparedness and Response Early Aberration Reporting System (EARS), Journal of Urban Health 80(1)" },
        { title: "CDC: National Notifiable Diseases Surveillance System (NNDSS)", url: "https://www.cdc.gov/nndss/", versionSensitive: true },
      ],
      lastReviewed: "2026-12-08",
    }),
  ],
};
