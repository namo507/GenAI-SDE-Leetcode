import { code, defineTopic, edge, node, step } from "../../helpers";
import type { ExtraWeek } from "../types";

/** Survey methodology and measurement: missing data, weighting, scales, coder agreement and multilevel models. */
export const surveyMeasurement: ExtraWeek = {
  schedule: [
    {
      dayId: "w05-d05",
      topicId: "w05-d05-missing-data-imputation",
      tasks: [
        { label: "MCAR, MAR and MNAR with a complete-case bias example", minutes: 25 },
        { label: "Pool five imputations with Rubin's rules", minutes: 25 },
      ],
    },
    {
      dayId: "w06-d01",
      topicId: "w06-d01-survey-weights-raking",
      tasks: [
        { label: "Base weights, nonresponse adjustment and raking", minutes: 30 },
        { label: "Rake to two margins and compute the design effect", minutes: 20 },
      ],
    },
    {
      dayId: "w06-d01",
      topicId: "w06-d01-scale-reliability",
      tasks: [
        { label: "Reverse coding, scale scores and Cronbach's alpha", minutes: 25 },
        { label: "Item-rest correlations and validity evidence", minutes: 20 },
      ],
    },
    {
      dayId: "w06-d04",
      topicId: "w06-d04-annotation-reliability",
      tasks: [
        { label: "Percent agreement, chance agreement and Cohen's kappa", minutes: 25 },
        { label: "Validate an LLM coder against human labels", minutes: 25 },
      ],
    },
    {
      dayId: "w07-d04",
      topicId: "w07-d04-multilevel-partial-pooling",
      tasks: [
        { label: "No pooling, complete pooling and partial pooling", minutes: 30 },
        { label: "Shrink group means, compute the ICC and poststratify", minutes: 25 },
      ],
    },
  ],
  topics: [
    defineTopic({
      id: "w05-d05-missing-data-imputation",
      slug: "missing-data-imputation",
      title: "Missing data: MCAR, MAR, MNAR and pooling multiple imputations",
      domain: "statistics",
      roles: ["public-health-data-scientist", "social-data-scientist", "people-data-scientist", "people-analyst", "informatics-scientist", "data-scientist", "data-analyst"],
      difficulty: "intermediate",
      minutes: 50,
      prerequisites: ["w05-d02-confidence-intervals-bootstrap", "w05-d02-hypothesis-testing"],
      objectives: [
        "Classify missingness as MCAR, MAR or MNAR and say what each assumption allows",
        "Show why complete-case analysis and single mean imputation can bias estimates or understate uncertainty",
        "Pool multiple imputations with Rubin's rules and report the share of variance due to missing data",
      ],
      summary:
        "Missing values are not a cleaning nuisance; they are a selection mechanism. If older participants skip a question more often and age relates to the answer, dropping incomplete rows biases the result. Multiple imputation fills each gap several times from a model that uses the observed data, analyzes every completed dataset and combines the results so the extra uncertainty from guessing is carried into the final interval.",
      eli5: {
        analogy:
          "A teacher is missing some homework scores. If the missing ones are random, ignoring them is fine. If the children who struggle are the ones who did not hand in homework, the class average from handed-in work looks too good. Guessing each missing score once and pretending the guesses are real makes the teacher too confident.",
        steps: [
          "Ask why scores are missing and whether that reason is linked to the score.",
          "Use what you know (for example each child's other subjects) to make a sensible guess, several times with some randomness.",
          "Work out the class average for each set of guesses.",
          "Combine them: the average of the averages is the answer, and how much they disagree tells you the extra uncertainty from guessing.",
        ],
        analogyLimit:
          "Imputation only fixes missingness that the observed information explains (missing at random). If children skip homework because of the very score they would get, after accounting for everything recorded, no amount of guessing from the recorded data can fully fix it; that needs sensitivity analysis.",
      },
      senior: {
        definition:
          "Missing completely at random (MCAR): missingness is unrelated to observed and unobserved values. Missing at random (MAR): missingness depends only on observed data. Missing not at random (MNAR): it depends on the unobserved values themselves. Rubin's rules combine m completed-data estimates Q_i with variances U_i as Q_bar = mean(Q_i), T = U_bar + (1 + 1/m) B, where B is the between-imputation variance.",
        invariants: [
          "The imputation model must include the analysis variables, including the outcome, and variables that predict missingness.",
          "Imputations must be proper draws that reflect parameter uncertainty, not single deterministic predictions.",
          "MAR is an assumption that cannot be verified from the observed data alone; MNAR needs sensitivity analysis such as delta adjustment or selection models.",
          "Degrees of freedom for the pooled interval shrink as the between-imputation share grows.",
        ],
        mechanism: [
          "In the fixture, younger people score 20 and older people 40, ten of each, so the true mean is 30. Nine younger and three older people respond. The complete-case mean is 25, biased toward the group that answers more.",
          "Because missingness depends on age, which is observed, the data are MAR given age. Filling the gaps with each age group's mean restores 30, but treating the eight guesses as real data understates the variance.",
          "Five proper imputations produce estimates between 29.6 and 31.1 and within-imputation variances near 1.1. The pooled estimate is their mean, 30.24.",
          "Total variance adds the between-imputation variance B, inflated by (1 + 1/m), to the average within variance. Here about a quarter of the total variance (lambda) is due to missing data.",
          "Rubin's degrees of freedom (m - 1)(1 + 1/r)^2, with r the relative increase in variance, are about 60 here, so the t multiplier is close to 2.0.",
        ],
        complexity:
          "Pooling is O(m). The cost lives in imputation: chained equations fit one model per incomplete variable per iteration, roughly O(m x iterations x variables x model cost).",
        tradeoffs: [
          { option: "Complete-case analysis", choose: "Missingness is MCAR, or the analysis conditions on the variables that drive missingness and the outcome is not among them.", cost: "Loses precision and can be badly biased under MAR." },
          { option: "Multiple imputation", choose: "MAR is plausible and auxiliary variables predict missingness or the missing values.", cost: "Requires a careful imputation model compatible with the analysis, including interactions and nonlinearity." },
          { option: "Full-information likelihood or weighting", choose: "Likelihood-based models (mixed models, SEM) or monotone dropout with good response models.", cost: "Model-specific, and inverse probability weights can be unstable." },
        ],
        failureModes: [
          "Imputing without the outcome in the imputation model, which biases associations toward zero.",
          "Single mean imputation that shrinks variance and distorts correlations.",
          "Reporting only one imputed dataset's results.",
          "Assuming MAR for a sensitive question where nonresponse plausibly depends on the answer, with no sensitivity analysis.",
        ],
        production:
          "Report missingness by variable and group, the assumed mechanism, the imputation model (variables, method, number of imputations, iterations, seed) and diagnostics comparing observed and imputed distributions. Use enough imputations, often at least the percentage of incomplete cases, for stable intervals. Keep imputed values flagged so they are never mistaken for observed data downstream.",
        interviewAnswer:
          "I first ask why data are missing and check missingness against observed variables. If missingness plausibly depends on observed variables, I use multiple imputation with the outcome and predictors of missingness in the model, analyze each completed dataset and pool with Rubin's rules so the interval includes imputation uncertainty. I would not use mean imputation, and if nonresponse could depend on the missing values themselves I add a sensitivity analysis rather than claiming the MAR result is unbiased.",
      },
      implementation: {
        problem: "Show complete-case bias under MAR, then pool five imputed estimates with Rubin's rules.",
        input: "Ten younger people (outcome 20, nine respond) and ten older people (outcome 40, three respond). Imputed estimates 30.2, 29.6, 31.1, 30.4, 29.9 with variances 1.10, 1.05, 1.20, 1.12, 1.08.",
        python: {
          code: code`
            import math
            from statistics import NormalDist

            # Older people (outcome 40) respond less often than younger people (outcome 20).
            younger = [20.0] * 9 + [None]
            older = [40.0] * 3 + [None] * 7
            estimates = [30.2, 29.6, 31.1, 30.4, 29.9]
            variances = [1.10, 1.05, 1.20, 1.12, 1.08]

            def mean_observed(values: list) -> float:
                seen = [v for v in values if v is not None]
                return sum(seen) / len(seen)

            def t_quantile_975(df: float) -> float:
                z = NormalDist().inv_cdf(0.975)  # Cornish-Fisher expansion of the t quantile
                return z + (z ** 3 + z) / (4 * df) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * df ** 2)

            def rubin(estimates: list, variances: list) -> dict:
                m = len(estimates)
                if m < 2 or m != len(variances):
                    raise ValueError("need at least two imputations with matching variances")
                q = sum(estimates) / m
                within = sum(variances) / m
                between = sum((e - q) ** 2 for e in estimates) / (m - 1)
                total = within + (1 + 1 / m) * between
                r = (1 + 1 / m) * between / within
                df = (m - 1) * (1 + 1 / r) ** 2 if r > 0 else math.inf
                half = t_quantile_975(df) * math.sqrt(total)
                return {"q": q, "within": within, "between": between, "total": total,
                        "df": df, "lambda": (1 + 1 / m) * between / total, "low": q - half, "high": q + half}

            complete_case = mean_observed(younger + older)
            filled = [mean_observed(younger) if v is None else v for v in younger] + [mean_observed(older) if v is None else v for v in older]
            print(f"complete-case mean {complete_case:.2f} from 12 of 20 people (truth 30.00)")
            print(f"group-mean fill {sum(filled) / len(filled):.2f}, but treating 8 guesses as data understates uncertainty")
            p = rubin(estimates, variances)
            print(f"pooled estimate {p['q']:.2f}, within {p['within']:.3f}, between {p['between']:.3f}, total {p['total']:.3f}")
            print(f"df {p['df']:.1f}, lambda {p['lambda']:.3f}, 95% CI {p['low']:.2f} to {p['high']:.2f}")
          `,
        },
        r: {
          code: code`
            # Older people (outcome 40) respond less often than younger people (outcome 20).
            younger <- c(rep(20, 9), NA)
            older <- c(rep(40, 3), rep(NA, 7))
            estimates <- c(30.2, 29.6, 31.1, 30.4, 29.9)
            variances <- c(1.10, 1.05, 1.20, 1.12, 1.08)

            mean_observed <- function(values) {
              seen <- values[!is.na(values)]
              sum(seen) / length(seen)
            }
            t_quantile_975 <- function(df) {
              z <- qnorm(0.975)  # Cornish-Fisher expansion of the t quantile
              z + (z^3 + z) / (4 * df) + (5 * z^5 + 16 * z^3 + 3 * z) / (96 * df^2)
            }
            rubin <- function(estimates, variances) {
              m <- length(estimates)
              if (m < 2 || m != length(variances)) stop("need at least two imputations with matching variances")
              q <- sum(estimates) / m
              within <- sum(variances) / m
              between <- sum((estimates - q)^2) / (m - 1)
              total <- within + (1 + 1 / m) * between
              r <- (1 + 1 / m) * between / within
              df <- if (r > 0) (m - 1) * (1 + 1 / r)^2 else Inf
              half <- t_quantile_975(df) * sqrt(total)
              list(q = q, within = within, between = between, total = total,
                   df = df, lambda = (1 + 1 / m) * between / total, low = q - half, high = q + half)
            }

            complete_case <- mean_observed(c(younger, older))
            filled <- c(ifelse(is.na(younger), mean_observed(younger), younger), ifelse(is.na(older), mean_observed(older), older))
            cat(sprintf("complete-case mean %.2f from 12 of 20 people (truth 30.00)\n", complete_case))
            cat(sprintf("group-mean fill %.2f, but treating 8 guesses as data understates uncertainty\n", sum(filled) / length(filled)))
            p <- rubin(estimates, variances)
            cat(sprintf("pooled estimate %.2f, within %.3f, between %.3f, total %.3f\n", p$q, p$within, p$between, p$total))
            cat(sprintf("df %.1f, lambda %.3f, 95%% CI %.2f to %.2f\n", p$df, p$lambda, p$low, p$high))
          `,
        },
        expectedOutput: code`
        complete-case mean 25.00 from 12 of 20 people (truth 30.00)
        group-mean fill 30.00, but treating 8 guesses as data understates uncertainty
        pooled estimate 30.24, within 1.110, between 0.323, total 1.498
        df 59.7, lambda 0.259, 95% CI 27.79 to 32.69
      `,
        tests: {
          python: code`
            def test_complete_case_is_biased_toward_responders():
                assert abs(mean_observed(younger + older) - 25.0) < 1e-12

            def test_identical_imputations_add_no_variance():
                p = rubin([10.0, 10.0, 10.0], [2.0, 2.0, 2.0])
                assert p["between"] == 0 and p["total"] == 2.0 and p["df"] == math.inf

            def test_disagreement_widens_the_interval():
                calm = rubin([30.0, 30.0, 30.0, 30.0, 30.0], variances)
                busy = rubin(estimates, variances)
                assert busy["high"] - busy["low"] > calm["high"] - calm["low"]
          `,
          r: code`
            test_that("complete cases are biased toward responders", {
              expect_equal(mean_observed(c(younger, older)), 25)
            })
            test_that("identical imputations add no variance", {
              p <- rubin(c(10, 10, 10), c(2, 2, 2))
              expect_equal(p$between, 0)
              expect_equal(p$total, 2)
              expect_true(is.infinite(p$df))
            })
            test_that("the t approximation is close to qt", {
              expect_equal(t_quantile_975(30), qt(0.975, 30), tolerance = 1e-3)
              expect_equal(t_quantile_975(60), qt(0.975, 60), tolerance = 1e-3)
            })
          `,
        },
        eli5Trace: [
          "Twelve people answered: nine younger (20) and three older (40). Their average is 25, but the real average of all twenty is 30.",
          "Filling each gap with its age group's average gives 30, but it pretends we know the eight missing answers exactly.",
          "Five imputed datasets give five slightly different averages. Their mean, 30.24, is the estimate.",
          "How much the five disagree is added to the usual uncertainty, so the interval honestly reflects that some answers were guessed.",
        ],
        complexity: { time: "O(m) to pool m imputations", space: "O(m)", note: "Creating the imputations dominates the cost; pooling is cheap." },
        edgeCases: [
          "If every imputation gives the same estimate, the between variance is zero and the degrees of freedom are infinite.",
          "With fewer than two imputations there is no between variance, so the function refuses.",
          "The Cornish-Fisher t quantile is accurate to about 0.001 for 30 or more degrees of freedom; use an exact t quantile for very small df.",
        ],
        incorrect: {
          language: "python",
          code: "df['income'] = df['income'].fillna(df['income'].mean())\nmodel.fit(df)",
          whyWrong:
            "Mean imputation ignores why values are missing, pulls every imputed person to the overall mean, shrinks the variance and weakens correlations, and the model then treats guesses as observed data.",
          fix: "Model missingness with predictors and the outcome, create several proper imputations, analyze each and pool with Rubin's rules, then run a sensitivity analysis for MNAR.",
        },
        walkthrough: [
          { python: "younger = [20.0]", r: "younger <- c(rep(20", pythonLines: 2, rLines: 2, eli5: "Set up two age groups where older people answer less often, so missingness depends on age." },
          { python: "def t_quantile_975", r: "t_quantile_975 <- function", pythonLines: 3, rLines: 4, eli5: "Approximate the t multiplier from the normal one, so both languages use the same formula." },
          { python: "q = sum(estimates) / m", r: "q <- sum(estimates) / m", pythonLines: 4, rLines: 4, eli5: "Average the estimates, average their variances, and measure how much the imputations disagree." },
          { python: "r = (1 + 1 / m)", r: "r <- (1 + 1 / m)", pythonLines: 3, rLines: 3, eli5: "Turn the disagreement into degrees of freedom and an interval half-width." },
          { python: "complete_case = mean_observed", r: "complete_case <- mean_observed", pythonLines: 2, rLines: 2, eli5: "Compare dropping incomplete rows with filling gaps by group, before pooling the proper imputations." },
        ],
      },
      flow: {
        title: "From gaps to an honest interval",
        nodes: [
          node("pattern", "Missingness pattern", 0, 100),
          node("mechanism", "Assume MCAR, MAR or MNAR", 250, 100),
          node("impute", "Impute m times", 500, 100),
          node("analyze", "Analyze each dataset", 750, 100),
          node("pool", "Pool with Rubin's rules", 750, 260),
          node("sensitivity", "MNAR sensitivity", 500, 260),
        ],
        edges: [edge("pattern", "mechanism"), edge("mechanism", "impute"), edge("impute", "analyze"), edge("analyze", "pool"), edge("pool", "sensitivity")],
        steps: [
          step("pattern", "", "Tabulate who is missing what, by group."),
          step("pattern mechanism", "pattern-mechanism", "State which mechanism is plausible and which observed variables predict missingness."),
          step("mechanism impute", "mechanism-impute", "Create several proper imputations from a model that includes the outcome."),
          step("impute analyze", "impute-analyze", "Run the same analysis on every completed dataset."),
          step("analyze pool", "analyze-pool", "Combine estimates and variances so the interval includes imputation uncertainty."),
          step("pool sensitivity", "pool-sensitivity", "Check how conclusions change if nonresponse depends on the missing values."),
        ],
      },
      practice: [
        {
          id: "w05-miss-mechanism",
          type: "recall",
          prompt: "Give one example each of MCAR, MAR and MNAR for a household income question.",
          answer: "MCAR: a random page of the questionnaire was lost in printing. MAR: older respondents skip the question more often, and age is recorded and explains the difference. MNAR: people with very high or very low incomes skip it because of their income, even after accounting for recorded variables.",
          rubric: ["MCAR unrelated to anything", "MAR explained by observed data", "MNAR depends on the missing value"],
        },
        {
          id: "w05-miss-cohort",
          type: "case",
          prompt: "In a longitudinal infant cohort, families with more stressors miss more follow-up visits. The team plans a complete-case analysis of the 24-month outcome. What do you propose?",
          answer: "Complete cases overrepresent less stressed families, so outcomes may look better than they are. I would describe attrition by baseline characteristics, use multiple imputation or a mixed model that uses earlier visits and baseline stressors (MAR given those), include auxiliary variables that predict dropout, and add a sensitivity analysis in case dropout relates to the unobserved 24-month outcome. Retention efforts for higher-stress families are part of the design fix.",
          rubric: ["Attrition bias direction", "Use earlier waves and auxiliaries", "MI or likelihood methods", "MNAR sensitivity and retention"],
        },
        {
          id: "w05-miss-how-many",
          type: "design",
          prompt: "How many imputations would you create when 40% of cases have at least one missing value, and what would you report?",
          answer: "A common rule of thumb is at least as many imputations as the percentage of incomplete cases, so about 40, which stabilizes standard errors and p-values. I would report the imputation method and model, number of imputations and iterations, convergence and distribution diagnostics, the pooled estimates with intervals, lambda or the fraction of missing information, and a complete-case comparison.",
          rubric: ["Enough imputations", "Imputation model details", "Diagnostics", "Fraction of missing information and comparisons"],
        },
      ],
      references: [
        { title: "van Buuren: Flexible Imputation of Missing Data (2nd edition), free online", url: "https://stefvanbuuren.name/fimd/", versionSensitive: true },
        { title: "Little and Rubin: Statistical Analysis with Missing Data (3rd edition, Wiley)" },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w06-d01-survey-weights-raking",
      slug: "survey-weights-raking",
      title: "Survey weights: raking, trimming and the design effect",
      domain: "statistics",
      roles: ["social-data-scientist", "public-health-data-scientist", "people-analyst", "people-data-scientist", "data-scientist", "data-analyst"],
      difficulty: "intermediate",
      minutes: 50,
      prerequisites: ["w05-d05-sampling-selection-bias"],
      objectives: [
        "Build weights in stages: base weights from selection probabilities, nonresponse adjustment and calibration",
        "Rake weights to known population margins when only the margins, not the joint table, are known",
        "Quantify the precision cost of weighting with Kish's design effect and decide whether to trim",
      ],
      summary:
        "Respondents rarely mirror the population: some groups are sampled more, some answer more. Weights let each respondent stand in for the right number of people. Raking adjusts weights one margin at a time (age, then sex, then region) until every weighted margin matches a trusted total such as census figures. Weighting removes bias only from the variables used, and unequal weights cost precision, which the design effect measures.",
      eli5: {
        analogy:
          "A class photo has too many children from the front row. To make it represent the whole school, you print the back-row children bigger. If you only know how many boys and girls and how many older and younger children the school has, you keep resizing for one fact, then the other, until both look right.",
        steps: [
          "Start every respondent with the same weight.",
          "Scale up groups that are too small and scale down groups that are too big for the first fact (age).",
          "Do the same for the second fact (sex), which slightly upsets the first.",
          "Repeat until both facts match the school at the same time.",
          "Check how uneven the final weights are, because very uneven weights make the answer wobblier.",
        ],
        analogyLimit:
          "Resizing only fixes differences in the facts you resize on. If the children who answered differ from those who did not in ways unrelated to age or sex, weighting cannot see or fix that.",
      },
      senior: {
        definition:
          "Raking (iterative proportional fitting) multiplies weights by margin-specific factors target_share x n / current_weighted_count, cycling through margins until all weighted margins match their targets. It is a calibration estimator under a multiplicative distance. Kish's approximate design effect from unequal weights is deff_w = n sum(w^2) / (sum w)^2 = 1 + CV(w)^2, and the effective sample size is n / deff_w.",
        invariants: [
          "Target margins must come from a trusted source measured on the same definitions as the survey variables.",
          "Every margin level needs respondents; an empty cell cannot be weighted up.",
          "Raking matches margins, not the joint distribution; interactions are only matched if the joint table is a target.",
          "Weighting removes bias only to the extent that the outcome and response both relate to the weighting variables (and not to anything else).",
        ],
        mechanism: [
          "The fixture has 80 respondents: younger women 30, younger men 20, older women 25, older men 5. The population is half younger and half male.",
          "The age step scales younger people down and older people up. The sex step then scales men up and women down, which slightly breaks the age margin, so the steps repeat.",
          "After convergence both margins match exactly. Older men, only 5 respondents, carry the largest weight.",
          "The weighted support estimate moves away from the unweighted 0.494 because underrepresented groups now count more.",
          "Unequal weights inflate variance: the design effect above 1 means 80 respondents are worth fewer independent observations. Trimming extreme weights reduces variance but reintroduces some bias, so it is a reported trade-off.",
          "Full design-based variance also accounts for strata and clusters (Taylor linearization or replicate weights such as jackknife or balanced repeated replication); the Kish factor captures only the weighting component.",
        ],
        complexity: "Each raking pass is O(n x margins); convergence typically takes a few to a few dozen passes.",
        tradeoffs: [
          { option: "Post-stratification", choose: "The full joint population table is known and every cell has respondents.", cost: "Sparse cells blow up weights; many variables make the joint table unavailable." },
          { option: "Raking", choose: "Only margins are known, for example age, sex, education and region from the census.", cost: "Does not match interactions, and can fail to converge with sparse or inconsistent margins." },
          { option: "Trimming or capping weights", choose: "A few extreme weights dominate the variance.", cost: "Introduces bias for the trimmed groups; re-rake after trimming and report the cap." },
        ],
        failureModes: [
          "Weighting a convenience sample to census margins and calling it representative.",
          "Using margins from a different year or definition than the survey variables.",
          "Ignoring the design effect and reporting intervals as if weights were equal.",
          "Analyzing a complex survey (strata, clusters) with ordinary standard errors.",
        ],
        production:
          "Version the weighting specification: targets and their sources, variable recodes, collapsing rules for small cells, trimming caps and convergence tolerance. Publish unweighted counts, the weighted distribution, the design effect and effective sample size. Use survey software (for example R's survey package) for design-based variance with strata, clusters and replicate weights.",
        interviewAnswer:
          "I build weights in stages: base weights from selection probabilities, a nonresponse adjustment, then calibration such as raking to trusted population margins. I check that margins match, inspect extreme weights and report the Kish design effect and effective sample size, trimming only with a documented cap. I also say what weighting cannot do: it corrects only for the variables used, so I compare with benchmarks and use design-based variance for strata and clusters.",
      },
      implementation: {
        problem: "Rake four age-by-sex cells to 50/50 age and sex margins, then compare estimates and the design effect.",
        input: "Respondents: younger women 30 (support 0.60), younger men 20 (0.50), older women 25 (0.40), older men 5 (0.30). Targets: younger 0.5, female 0.5.",
        python: {
          code: code`
            CELLS = [("younger", "F", 30, 0.60), ("younger", "M", 20, 0.50), ("older", "F", 25, 0.40), ("older", "M", 5, 0.30)]
            TARGETS = {"age": {"younger": 0.5, "older": 0.5}, "sex": {"F": 0.5, "M": 0.5}}

            def rake(cells: list, targets: dict, tol: float = 1e-10, max_iter: int = 100) -> tuple:
                n = sum(c[2] for c in cells)
                weights = [1.0] * len(cells)
                for iteration in range(1, max_iter + 1):
                    change = 0.0
                    for position, margin in [(0, "age"), (1, "sex")]:
                        for level, share in targets[margin].items():
                            members = [i for i, c in enumerate(cells) if c[position] == level]
                            current = sum(cells[i][2] * weights[i] for i in members)
                            if current == 0:
                                raise ValueError(f"no respondents in {margin}={level}")
                            adjust = share * n / current
                            change = max(change, abs(adjust - 1))
                            for i in members:
                                weights[i] *= adjust
                    if change < tol:
                        return weights, iteration
                raise RuntimeError("raking did not converge")

            def kish_deff(cells: list, weights: list) -> float:
                n = sum(c[2] for c in cells)
                total = sum(c[2] * w for c, w in zip(cells, weights))
                return n * sum(c[2] * w * w for c, w in zip(cells, weights)) / total ** 2

            weights, iterations = rake(CELLS, TARGETS)
            print(f"converged after {iterations} passes")
            for (age, sex, count, _), w in zip(CELLS, weights):
                print(f"{age} {sex}: {count} respondents, weight {w:.3f}")
            n = sum(c[2] for c in CELLS)
            unweighted = sum(c[2] * c[3] for c in CELLS) / n
            weighted = sum(c[2] * w * c[3] for c, w in zip(CELLS, weights)) / sum(c[2] * w for c, w in zip(CELLS, weights))
            deff = kish_deff(CELLS, weights)
            print(f"support: unweighted {unweighted:.3f}, raked {weighted:.3f}")
            print(f"Kish design effect {deff:.3f}, effective sample size {n / deff:.1f} of {n}")
          `,
        },
        r: {
          code: code`
            cells <- data.frame(age = c("younger", "younger", "older", "older"), sex = c("F", "M", "F", "M"),
                                n = c(30, 20, 25, 5), support = c(0.60, 0.50, 0.40, 0.30))
            targets <- list(age = c(younger = 0.5, older = 0.5), sex = c(F = 0.5, M = 0.5))

            rake <- function(cells, targets, tol = 1e-10, max_iter = 100) {
              n <- sum(cells$n)
              weights <- rep(1, nrow(cells))
              for (iteration in 1:max_iter) {
                change <- 0
                for (margin in c("age", "sex")) {
                  for (level in names(targets[[margin]])) {
                    members <- cells[[margin]] == level
                    current <- sum(cells$n[members] * weights[members])
                    if (current == 0) stop(sprintf("no respondents in %s=%s", margin, level))
                    adjust <- targets[[margin]][[level]] * n / current
                    change <- max(change, abs(adjust - 1))
                    weights[members] <- weights[members] * adjust
                  }
                }
                if (change < tol) return(list(weights = weights, iterations = iteration))
              }
              stop("raking did not converge")
            }
            kish_deff <- function(cells, weights) {
              n <- sum(cells$n)
              n * sum(cells$n * weights^2) / sum(cells$n * weights)^2
            }

            fit <- rake(cells, targets)
            cat(sprintf("converged after %d passes\n", fit$iterations))
            for (i in seq_len(nrow(cells))) {
              cat(sprintf("%s %s: %d respondents, weight %.3f\n", cells$age[i], cells$sex[i], as.integer(cells$n[i]), fit$weights[i]))
            }
            n <- sum(cells$n)
            unweighted <- sum(cells$n * cells$support) / n
            weighted <- sum(cells$n * fit$weights * cells$support) / sum(cells$n * fit$weights)
            deff <- kish_deff(cells, fit$weights)
            cat(sprintf("support: unweighted %.3f, raked %.3f\n", unweighted, weighted))
            cat(sprintf("Kish design effect %.3f, effective sample size %.1f of %d\n", deff, n / deff, as.integer(n)))
          `,
        },
        expectedOutput: code`
        converged after 11 passes
        younger F: 30 respondents, weight 0.472
        younger M: 20 respondents, weight 1.292
        older F: 25 respondents, weight 1.034
        older M: 5 respondents, weight 2.831
        support: unweighted 0.494, raked 0.450
        Kish design effect 1.336, effective sample size 59.9 of 80
      `,
        tests: {
          python: code`
            def test_raked_margins_match_targets():
                weights, _ = rake(CELLS, TARGETS)
                total = sum(c[2] * w for c, w in zip(CELLS, weights))
                younger = sum(c[2] * w for c, w in zip(CELLS, weights) if c[0] == "younger")
                female = sum(c[2] * w for c, w in zip(CELLS, weights) if c[1] == "F")
                assert abs(younger / total - 0.5) < 1e-9 and abs(female / total - 0.5) < 1e-9

            def test_balanced_sample_keeps_equal_weights():
                cells = [("younger", "F", 10, 0.5), ("younger", "M", 10, 0.5), ("older", "F", 10, 0.5), ("older", "M", 10, 0.5)]
                weights, _ = rake(cells, TARGETS)
                assert all(abs(w - 1) < 1e-12 for w in weights)
                assert abs(kish_deff(cells, weights) - 1) < 1e-12

            def test_empty_margin_refused():
                cells = [("younger", "F", 10, 0.5), ("younger", "M", 10, 0.5)]
                try:
                    rake(cells, TARGETS)
                except ValueError as error:
                    assert "older" in str(error)
                else:
                    raise AssertionError("empty margin accepted")
          `,
          r: code`
            test_that("raked margins match the targets", {
              w <- rake(cells, targets)$weights
              total <- sum(cells$n * w)
              expect_equal(sum((cells$n * w)[cells$age == "younger"]) / total, 0.5, tolerance = 1e-9)
              expect_equal(sum((cells$n * w)[cells$sex == "F"]) / total, 0.5, tolerance = 1e-9)
            })
            test_that("a balanced sample keeps equal weights", {
              balanced <- data.frame(age = cells$age, sex = cells$sex, n = rep(10, 4), support = rep(0.5, 4))
              w <- rake(balanced, targets)$weights
              expect_equal(w, rep(1, 4))
              expect_equal(kish_deff(balanced, w), 1)
            })
            test_that("an empty margin is refused", {
              expect_error(rake(cells[1:2, ], targets), "older")
            })
          `,
        },
        eli5Trace: [
          "Fifty of 80 respondents are younger and 55 are women, but the population is half and half on both.",
          "Each pass scales the age groups to 50/50, then the sex groups to 50/50; repeating settles both at once.",
          "The five older men end up with the biggest weight because they stand in for many missing older men.",
          "Weighted support differs from the raw average, and the design effect says the uneven weights make 80 answers worth fewer than 80.",
        ],
        complexity: { time: "O(passes x cells x margins)", space: "O(cells)", note: "Respondent-level raking is O(passes x n x margins); aggregating to cells first is equivalent." },
        edgeCases: [
          "A sample that already matches the targets keeps every weight at 1 and a design effect of 1.",
          "A margin level with no respondents cannot be weighted up, so the function stops with a clear message.",
          "Inconsistent targets (margins that cannot hold together) make raking fail to converge; the loop stops after max_iter.",
        ],
        incorrect: {
          language: "python",
          code: "weights = target_share[group] / sample_share[group]  # age only\nse = sd / math.sqrt(n)",
          whyWrong: "Adjusting one variable leaves the other margins wrong, and the ordinary standard error ignores the variance inflation from unequal weights and any clustering.",
          fix: "Rake to all trusted margins, check convergence, and compute design-based standard errors that use the weights, strata and clusters.",
        },
        walkthrough: [
          { python: "for position, margin in", r: "for (margin in c(\"age\", \"sex\"))", pythonLines: 2, rLines: 2, eli5: "Visit one fact at a time (age, then sex), and every level of it." },
          { python: "current = sum(", r: "current <- sum(", pythonLines: 6, rLines: 4, eli5: "Compare the group's current weighted size with its target and scale its members to match." },
          { python: "if change < tol", r: "if (change < tol)", pythonLines: 2, rLines: 1, eli5: "Stop once a full pass changes nothing: every margin now matches." },
          { python: "def kish_deff", r: "kish_deff <- function", pythonLines: 4, rLines: 4, eli5: "Measure how uneven the weights are; more uneven weights mean fewer effective respondents." },
        ],
      },
      flow: {
        title: "Weights in stages",
        nodes: [
          node("base", "Base weights from selection", 0, 100),
          node("nonresponse", "Nonresponse adjustment", 250, 100),
          node("rake", "Rake to population margins", 500, 100),
          node("trim", "Inspect and trim extremes", 750, 100),
          node("variance", "Design-based variance", 750, 260),
        ],
        edges: [edge("base", "nonresponse"), edge("nonresponse", "rake"), edge("rake", "trim"), edge("trim", "variance")],
        steps: [
          step("base", "", "Start from 1 / selection probability for each sampled person."),
          step("base nonresponse", "base-nonresponse", "Shift weight from nonrespondents to similar respondents."),
          step("nonresponse rake", "nonresponse-rake", "Cycle through margins until every weighted margin matches its target."),
          step("rake trim", "rake-trim", "Cap extreme weights if needed, re-rake and document the cap."),
          step("trim variance", "trim-variance", "Report the design effect and use design-based standard errors."),
        ],
      },
      practice: [
        {
          id: "w06-rake-why-iterate",
          type: "recall",
          prompt: "Why does raking repeat its passes instead of adjusting each margin once?",
          answer: "Adjusting the second margin changes the weighted distribution of the first margin, because the cells overlap. Repeating the passes converges to weights that satisfy all margins at once (when they are consistent and every level has respondents).",
          rubric: ["Margins overlap", "Adjustments interfere", "Convergence to all margins"],
        },
        {
          id: "w06-rake-deff",
          type: "case",
          prompt: "After weighting, 1,000 respondents have a Kish design effect of 2.5. Your stakeholder asks why the margin of error grew. What do you say, and what options exist?",
          answer: "Unequal weights mean some respondents count much more than others, so the 1,000 interviews carry about the information of 400 equally weighted ones, and the margin of error grows by about sqrt(2.5), roughly 1.6 times. Options are collapsing sparse weighting cells, trimming extreme weights with a documented cap (accepting some bias), improving the sample design or response in underrepresented groups next time.",
          rubric: ["Effective sample size 400", "Margin of error grows by sqrt(deff)", "Trimming and collapsing trade-offs", "Design fix for future waves"],
        },
        {
          id: "w06-rake-engagement",
          type: "design",
          prompt: "An engagement survey has a 45% response rate overall but 20% among frontline staff. Design a weighting approach and say what it cannot fix.",
          answer: "Use HRIS data, which covers everyone, to model or cell-adjust for nonresponse by job family, location, tenure and level, then calibrate to known headcount margins. Inspect extreme weights and report effective sample size by group. Weighting cannot fix differences between responding and nonresponding frontline staff in attitudes not explained by those HR variables, so I would add follow-up outreach and compare early and late responders as a sensitivity check.",
          rubric: ["Uses full-frame HRIS data", "Nonresponse adjustment and calibration", "Weight diagnostics", "Limits and sensitivity checks"],
        },
      ],
      references: [
        { title: "Valliant, Dever and Kreuter: Practical Tools for Designing and Weighting Survey Samples (2nd edition, Springer)" },
        { title: "Lumley: survey package for R (design-based analysis)", url: "https://cran.r-project.org/package=survey", versionSensitive: true },
        { title: "AAPOR: Best Practices for Survey Research", url: "https://aapor.org/standards-and-ethics/best-practices/", versionSensitive: true },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w06-d01-scale-reliability",
      slug: "scale-reliability",
      title: "Survey scales: reverse coding, Cronbach's alpha and validity",
      domain: "statistics",
      roles: ["people-analyst", "people-data-scientist", "social-data-scientist", "public-health-data-scientist", "data-analyst"],
      difficulty: "beginner",
      minutes: 45,
      prerequisites: ["w05-d01-descriptive-stats-clt"],
      objectives: [
        "Build a multi-item scale score with correct reverse coding and a stated missing-item rule",
        "Compute Cronbach's alpha, item-rest correlations and alpha-if-item-deleted, and say what alpha does not show",
        "Distinguish reliability from validity and plan evidence that a scale measures the intended construct",
      ],
      summary:
        "Engagement, well-being and trust are measured with several related questions rather than one. Before averaging them into a score, negatively worded items must be reversed, and the items should hang together. Cronbach's alpha summarizes internal consistency, but a high alpha does not prove that the scale measures engagement rather than general mood, and it is not evidence that the scale predicts anything.",
      eli5: {
        analogy:
          "To check if a child likes school, you ask four questions. Three are 'I like my class' style and one is 'I want to stay home'. If you add the answers without flipping the stay-home question, a happy child's score gets dragged down, and the questions seem to disagree with each other.",
        steps: [
          "Flip the answers to questions that point the other way.",
          "Add or average the answers to get each child's score.",
          "Check whether children who score high on one question tend to score high on the others.",
          "Look for a question that does not fit, because the score works better without it.",
        ],
        analogyLimit:
          "Questions can agree with each other and still all measure the wrong thing, for example how cheerful a child felt that morning. Agreement is reliability; measuring the right thing is validity, and that needs other evidence.",
      },
      senior: {
        definition:
          "For k items with item variances s_j^2 and total-score variance s_T^2, Cronbach's alpha = k / (k - 1) x (1 - sum s_j^2 / s_T^2). It equals the reliability of the sum score under essential tau-equivalence (equal loadings, uncorrelated errors) and is a lower bound under congeneric models with uncorrelated errors.",
        invariants: [
          "All items are coded in the same direction before scoring.",
          "Alpha assumes one dimension and uncorrelated errors; it is not a test of unidimensionality.",
          "Alpha rises with the number of items, so a long scale can have high alpha with weak items.",
          "Reliability is a property of scores in a population, so it must be checked again in new populations and languages.",
        ],
        mechanism: [
          "Eight respondents answer four 1 to 5 engagement items. Item 3 ('I often think about leaving') is negatively worded.",
          "Without reverse coding, item 3 correlates negatively with the others, the total-score variance shrinks and alpha collapses.",
          "After recoding as 6 - x, all items point the same way and alpha rises sharply.",
          "Item-rest correlations (each item against the sum of the others) flag weak items; alpha-if-deleted shows whether dropping one would raise consistency, which must be weighed against content coverage.",
          "Validity evidence comes from content review, factor structure (confirmatory factor analysis), convergent and discriminant correlations, measurement invariance across groups and relationships with outcomes such as later attrition.",
        ],
        complexity: "O(n k) to compute variances and item-rest correlations for n respondents and k items.",
        tradeoffs: [
          { option: "Cronbach's alpha", choose: "A quick, familiar check of internal consistency for a unidimensional scale.", cost: "Biased under unequal loadings or correlated errors, and inflated by scale length." },
          { option: "McDonald's omega from a factor model", choose: "Items load unequally or the structure needs testing.", cost: "Requires fitting and defending a factor model." },
          { option: "Single-item measures", choose: "Very short pulse surveys where burden matters most.", cost: "Reliability cannot be estimated internally and random error is larger." },
        ],
        failureModes: [
          "Forgetting to reverse negatively worded items before scoring.",
          "Treating alpha of 0.95 as proof of validity, when it may indicate redundant items.",
          "Comparing group means on a scale that is not measurement invariant across those groups.",
          "Dropping items purely to maximize alpha and losing coverage of the construct.",
        ],
        production:
          "Keep a scoring specification in version control: item wording, direction, valid range, missing-item rule (for example score only with at least 75% of items) and the scoring formula. Recompute reliability each wave and by key groups, and test measurement invariance before comparing groups. Report scale scores with their reliability and response counts.",
        interviewAnswer:
          "I make sure every item points the same way, score with a documented missing-item rule, then check internal consistency with alpha or omega and item-rest correlations. I explain that reliability is not validity: I want content review, a factor structure that fits, invariance across the groups being compared, and evidence that the score relates to things it should, such as later retention, before using it for decisions.",
      },
      implementation: {
        problem: "Score a four-item engagement scale, show how a missed reverse code collapses alpha, and report item diagnostics.",
        input: "Eight respondents answer four 1 to 5 items; item 3 is negatively worded.",
        python: {
          code: code`
            import math

            RESPONSES = [
                [4, 5, 2, 4], [3, 3, 3, 3], [5, 5, 1, 4], [2, 2, 4, 3],
                [4, 4, 2, 5], [1, 2, 5, 2], [3, 4, 3, 3], [5, 4, 1, 5],
            ]
            REVERSED = {2}  # item 3: "I often think about leaving"

            def variance(xs: list) -> float:
                m = sum(xs) / len(xs)
                return sum((x - m) ** 2 for x in xs) / (len(xs) - 1)

            def correlation(xs: list, ys: list) -> float:
                mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
                sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
                return sxy / math.sqrt(sum((x - mx) ** 2 for x in xs) * sum((y - my) ** 2 for y in ys))

            def cronbach_alpha(rows: list) -> float:
                k = len(rows[0])
                if k < 2:
                    raise ValueError("alpha needs at least two items")
                items = [[r[j] for r in rows] for j in range(k)]
                return k / (k - 1) * (1 - sum(variance(i) for i in items) / variance([sum(r) for r in rows]))

            def recode(rows: list, reversed_items: set, top: int = 5) -> list:
                return [[top + 1 - x if j in reversed_items else x for j, x in enumerate(r)] for r in rows]

            scored = recode(RESPONSES, REVERSED)
            print(f"alpha without reverse coding: {cronbach_alpha(RESPONSES):.3f}")
            print(f"alpha with item 3 reversed: {cronbach_alpha(scored):.3f}")
            for j in range(4):
                item = [r[j] for r in scored]
                rest = [sum(r) - r[j] for r in scored]
                dropped = cronbach_alpha([[x for i, x in enumerate(r) if i != j] for r in scored])
                print(f"item {j + 1}: item-rest r {correlation(item, rest):.3f}, alpha if deleted {dropped:.3f}")
          `,
        },
        r: {
          code: code`
            responses <- matrix(c(4, 5, 2, 4, 3, 3, 3, 3, 5, 5, 1, 4, 2, 2, 4, 3,
                                  4, 4, 2, 5, 1, 2, 5, 2, 3, 4, 3, 3, 5, 4, 1, 5), ncol = 4, byrow = TRUE)
            reversed_items <- 3  # item 3: "I often think about leaving"

            cronbach_alpha <- function(x) {
              k <- ncol(x)
              if (k < 2) stop("alpha needs at least two items")
              k / (k - 1) * (1 - sum(apply(x, 2, var)) / var(rowSums(x)))
            }
            recode <- function(x, reversed_items, top = 5) {
              x[, reversed_items] <- top + 1 - x[, reversed_items]
              x
            }

            scored <- recode(responses, reversed_items)
            cat(sprintf("alpha without reverse coding: %.3f\n", cronbach_alpha(responses)))
            cat(sprintf("alpha with item 3 reversed: %.3f\n", cronbach_alpha(scored)))
            for (j in 1:4) {
              rest <- rowSums(scored[, -j])
              cat(sprintf("item %d: item-rest r %.3f, alpha if deleted %.3f\n", j, cor(scored[, j], rest), cronbach_alpha(scored[, -j])))
            }
          `,
        },
        expectedOutput: code`
        alpha without reverse coding: -0.723
        alpha with item 3 reversed: 0.959
        item 1: item-rest r 0.983, alpha if deleted 0.921
        item 2: item-rest r 0.832, alpha if deleted 0.965
        item 3: item-rest r 0.983, alpha if deleted 0.921
        item 4: item-rest r 0.835, alpha if deleted 0.967
      `,
        tests: {
          python: code`
            def test_reverse_coding_raises_alpha():
                assert cronbach_alpha(recode(RESPONSES, REVERSED)) > cronbach_alpha(RESPONSES) + 0.5

            def test_identical_items_give_alpha_one():
                rows = [[1, 1], [2, 2], [4, 4], [5, 5]]
                assert abs(cronbach_alpha(rows) - 1.0) < 1e-12

            def test_one_item_refused():
                try:
                    cronbach_alpha([[1], [2], [3]])
                except ValueError as error:
                    assert "two items" in str(error)
                else:
                    raise AssertionError("one item accepted")
          `,
          r: code`
            test_that("reverse coding raises alpha", {
              expect_gt(cronbach_alpha(recode(responses, reversed_items)), cronbach_alpha(responses) + 0.5)
            })
            test_that("identical items give alpha one", {
              expect_equal(cronbach_alpha(cbind(c(1, 2, 4, 5), c(1, 2, 4, 5))), 1)
            })
            test_that("one item is refused", {
              expect_error(cronbach_alpha(matrix(1:3, ncol = 1)), "two items")
            })
          `,
        },
        eli5Trace: [
          "Respondents who agree with the positive items disagree with 'I often think about leaving', so unflipped answers cancel out.",
          "With the item left as is, the four answers seem to disagree and alpha is very low.",
          "Flipping item 3 (6 minus the answer) makes all items point the same way, and alpha jumps.",
          "Each item's correlation with the rest of the scale and the alpha without it show whether any single item is a poor fit.",
        ],
        complexity: { time: "O(n k^2) here, because alpha-if-deleted recomputes alpha k times", space: "O(n k)", note: "Covariance-matrix formulas make all deletions O(k^2) after one O(n k^2) pass." },
        edgeCases: [
          "Two identical items give alpha exactly 1, which signals redundancy rather than a great scale.",
          "A single item has no internal consistency to estimate, so the function refuses.",
          "Respondents who answer every item identically (straightlining) inflate consistency; screen for them before scoring.",
        ],
        incorrect: {
          language: "python",
          code: "score = sum(answers) / 4  # item 3 is 'I often think about leaving'",
          whyWrong: "The negatively worded item is added in the wrong direction, so engaged employees lose points for disagreeing with it and the score mixes opposite meanings.",
          fix: "Reverse negatively worded items (top + 1 - answer) before scoring, and keep the direction in a scoring specification.",
        },
        walkthrough: [
          { python: "REVERSED = {2}", r: "reversed_items <- 3", pythonLines: 1, rLines: 1, eli5: "Mark which question points the other way; Python counts from zero and R from one." },
          { python: "def cronbach_alpha", r: "cronbach_alpha <- function", pythonLines: 6, rLines: 5, eli5: "Compare the item variances with the variance of the total; items that move together make the total vary a lot." },
          { python: "def recode", r: "recode <- function", pythonLines: 2, rLines: 4, eli5: "Flip the reversed item so that agreeing always means more engaged." },
          { python: "for j in range(4):", r: "for (j in 1:4)", pythonLines: 5, rLines: 4, eli5: "For each item, check how well it agrees with the others and whether the scale works better without it." },
        ],
      },
      flow: {
        title: "From answers to a trustworthy scale score",
        nodes: [
          node("items", "Item responses", 0, 100),
          node("recode", "Reverse code", 250, 100),
          node("score", "Score with missing rule", 500, 100),
          node("reliability", "Alpha and item-rest", 750, 100),
          node("validity", "Validity evidence", 750, 260),
        ],
        edges: [edge("items", "recode"), edge("recode", "score"), edge("score", "reliability"), edge("reliability", "validity")],
        steps: [
          step("items", "", "Collect item responses and check for straightlining and out-of-range values."),
          step("items recode", "items-recode", "Flip negatively worded items so they point the same way."),
          step("recode score", "recode-score", "Average items using a documented minimum number of answered items."),
          step("score reliability", "score-reliability", "Check internal consistency and item fit."),
          step("reliability validity", "reliability-validity", "Gather content, structural, invariance and predictive evidence before using the score."),
        ],
      },
      practice: [
        {
          id: "w06-scale-alpha-high",
          type: "case",
          prompt: "A vendor's 12-item engagement index has alpha 0.97 and they call it 'highly valid'. How do you respond?",
          answer: "Alpha measures internal consistency, not validity, and 0.97 with 12 items may mean redundant wording. I would ask for evidence of dimensionality, convergent and discriminant validity, measurement invariance across groups we compare and links to outcomes such as retention, and consider a shorter form if items are near duplicates.",
          rubric: ["Reliability is not validity", "Very high alpha can mean redundancy", "Asks for structural and invariance evidence", "Predictive evidence"],
        },
        {
          id: "w06-scale-invariance",
          type: "recall",
          prompt: "Why test measurement invariance before comparing scale means between two countries or job families?",
          answer: "If items function differently across groups (different loadings or intercepts, for example because of translation or culture), mean differences can reflect measurement rather than the construct. Invariance testing checks that the scale measures the same thing in the same way before comparing means.",
          rubric: ["Items can function differently", "Mean differences can be artifacts", "Invariance before comparison"],
        },
        {
          id: "w06-scale-missing-items",
          type: "design",
          prompt: "Write a missing-item rule for a six-item well-being scale and explain the trade-off.",
          answer: "Compute the mean of answered items when at least five of six (about 80%) are answered; otherwise set the score to missing and handle it in the missing-data plan. A strict rule loses respondents, while a loose rule lets scores rest on few items and changes their meaning; document the choice and test sensitivity.",
          rubric: ["Explicit threshold", "Mean of answered items", "Trade-off stated", "Sensitivity check"],
        },
      ],
      references: [
        { title: "AERA, APA and NCME: Standards for Educational and Psychological Testing (2014)" },
        { title: "McNeish (2018): Thanks coefficient alpha, we'll take it from here, Psychological Methods 23(3)" },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w06-d04-annotation-reliability",
      slug: "annotation-reliability",
      title: "Annotation reliability: Cohen's kappa and validating LLM coders",
      domain: "statistics",
      roles: ["social-data-scientist", "informatics-scientist", "public-health-data-scientist", "people-data-scientist", "data-scientist", "genai-engineer"],
      difficulty: "intermediate",
      minutes: 50,
      prerequisites: ["w06-d01-scale-reliability", "w05-d01-probability-distributions"],
      objectives: [
        "Compute percent agreement, chance agreement and Cohen's kappa from two coders' labels",
        "Explain why kappa depends on prevalence and why high raw agreement can hide failure on a rare category",
        "Design a validation study that treats an LLM coder as a measurement instrument: gold labels, per-class error and directional bias",
      ],
      summary:
        "Social and health research increasingly codes text with automated tools, including large language models. A coder, human or model, is a measurement instrument whose error must be estimated, not assumed. Cohen's kappa corrects agreement for chance, per-class recall shows where errors concentrate, and comparing label distributions reveals directional bias, such as a model that labels too much text as positive.",
      eli5: {
        analogy:
          "Two judges score a talent show as good, okay or bad. If almost every act is okay, they agree a lot just by both saying okay. Kappa asks how much better they agree than two judges who guessed with the same habits.",
        steps: [
          "Line up both judges' labels for the same acts.",
          "Count how often they agree.",
          "Work out how often they would agree by luck, given how often each uses each label.",
          "Kappa is the agreement beyond luck, as a share of the agreement beyond luck that was possible.",
          "Also check whether one judge leans one way, for example calling too many acts good.",
        ],
        analogyLimit:
          "Agreement is not accuracy: two judges can share the same bias. Treating the human labels as truth is also an assumption; experts disagree too, so the gold standard needs its own reliability check.",
      },
      senior: {
        definition:
          "With observed agreement p_o and chance agreement p_e = sum_k p_k(rater 1) p_k(rater 2), Cohen's kappa = (p_o - p_e) / (1 - p_e). Krippendorff's alpha generalizes agreement to many coders, missing labels and ordinal or interval scales.",
        invariants: [
          "Both coders label the same units independently, using the same codebook and categories.",
          "Kappa depends on the marginal distributions: with skewed prevalence, the same accuracy can give a much lower kappa.",
          "Validation against gold labels needs a sample representative of the data where the coder will be used, including rare classes and subgroups.",
          "For LLM coders, the prompt, model version, temperature and post-processing are part of the instrument and must be fixed and versioned.",
        ],
        mechanism: [
          "Twenty texts are labeled by a human expert and a model. They agree on 15 (0.75).",
          "The human uses positive 6, neutral 8 and negative 6 times; the model uses positive 10, neutral 6 and negative 4 times. Chance agreement is (6x10 + 8x6 + 6x4) / 400 = 0.33.",
          "Kappa = (0.75 - 0.33) / 0.67 = 0.63, moderate to substantial agreement on common benchmarks, which are rough guides rather than thresholds.",
          "Per-class recall against the human labels shows the model never misses positives but recovers only 5 of 8 neutral texts.",
          "The share labeled positive rises from 0.30 to 0.50. A directional shift like this biases any downstream prevalence estimate even when overall agreement looks acceptable, so it must be reported and corrected or the model rejected.",
        ],
        complexity: "O(n + k^2) for n items and k categories.",
        tradeoffs: [
          { option: "Cohen's kappa", choose: "Two coders and nominal categories, the most common reporting standard.", cost: "Sensitive to prevalence and marginal imbalance; one number hides class-specific errors." },
          { option: "Krippendorff's alpha", choose: "Several coders, missing labels or ordinal scales.", cost: "Less familiar to stakeholders and needs a careful choice of distance metric." },
          { option: "Confusion matrix with per-class metrics", choose: "Deciding whether an automated coder can replace or assist humans.", cost: "Needs a trusted gold standard and enough examples of each class and subgroup." },
        ],
        failureModes: [
          "Reporting 90% raw agreement on data that are 90% one class.",
          "Validating an LLM coder on easy examples and deploying it on harder ones.",
          "Changing the prompt or model version after validation without re-validating.",
          "Ignoring directional bias because kappa looked acceptable.",
        ],
        production:
          "Keep a held-out, stratified gold set with double-coded human labels and their own agreement. Version prompts and models, log every label with its configuration, and re-validate on drift or upgrades. Report kappa or alpha with intervals, the confusion matrix, per-class and subgroup performance and the shift in label distributions; consider measurement-error corrections when using model labels in downstream estimates.",
        interviewAnswer:
          "I treat an automated or LLM coder as a measurement instrument. I build a stratified gold set coded by two humans, report their agreement, then compare the model with the gold labels using kappa, a confusion matrix, per-class recall and the shift in label prevalence. If the model is systematically more positive, downstream prevalence estimates are biased, so I either correct for the measured error, restrict use or keep humans in the loop, and I re-validate whenever the prompt or model changes.",
      },
      implementation: {
        problem: "Compare a model's labels with a human expert's on twenty texts: agreement, kappa, per-class recall and label shift.",
        input: "Human: 6 positive, 8 neutral, 6 negative. Model: agrees on the 6 positives, labels 3 neutrals positive, and labels 1 negative positive and 1 negative neutral.",
        python: {
          code: code`
            LABELS = ["positive", "neutral", "negative"]
            human = ["positive"] * 6 + ["neutral"] * 8 + ["negative"] * 6
            model = ["positive"] * 6 + ["positive"] * 3 + ["neutral"] * 5 + ["positive", "neutral"] + ["negative"] * 4

            def confusion(a: list, b: list, labels: list) -> list:
                if len(a) != len(b) or not a:
                    raise ValueError("coders must label the same nonempty set of items")
                index = {label: i for i, label in enumerate(labels)}
                table = [[0] * len(labels) for _ in labels]
                for x, y in zip(a, b):
                    table[index[x]][index[y]] += 1
                return table

            def cohen_kappa(table: list) -> tuple:
                n = sum(sum(row) for row in table)
                observed = sum(table[i][i] for i in range(len(table))) / n
                rows = [sum(row) / n for row in table]
                cols = [sum(row[j] for row in table) / n for j in range(len(table))]
                expected = sum(p * q for p, q in zip(rows, cols))
                if expected == 1:
                    raise ValueError("kappa is undefined when both coders use one category")
                return observed, expected, (observed - expected) / (1 - expected)

            table = confusion(human, model, LABELS)
            observed, expected, kappa = cohen_kappa(table)
            print("rows = human, columns = model (positive, neutral, negative)")
            for label, row in zip(LABELS, table):
                print(f"  {label}: [{', '.join(str(x) for x in row)}]")
            print(f"agreement {observed:.3f}, chance {expected:.3f}, Cohen's kappa {kappa:.3f}")
            recalls = [f"{label} {row[i] / sum(row):.3f}" for i, (label, row) in enumerate(zip(LABELS, table))]
            print("model recall by human label: " + ", ".join(recalls))
            print(f"share positive: human {human.count('positive') / len(human):.2f}, model {model.count('positive') / len(model):.2f}")
          `,
        },
        r: {
          code: code`
            labels <- c("positive", "neutral", "negative")
            human <- c(rep("positive", 6), rep("neutral", 8), rep("negative", 6))
            model <- c(rep("positive", 6), rep("positive", 3), rep("neutral", 5), "positive", "neutral", rep("negative", 4))

            confusion <- function(a, b, labels) {
              if (length(a) != length(b) || length(a) == 0) stop("coders must label the same nonempty set of items")
              unclass(table(factor(a, levels = labels), factor(b, levels = labels)))
            }
            cohen_kappa <- function(tab) {
              n <- sum(tab)
              observed <- sum(diag(tab)) / n
              expected <- sum((rowSums(tab) / n) * (colSums(tab) / n))
              if (expected == 1) stop("kappa is undefined when both coders use one category")
              c(observed = observed, expected = expected, kappa = (observed - expected) / (1 - expected))
            }

            tab <- confusion(human, model, labels)
            k <- cohen_kappa(tab)
            cat("rows = human, columns = model (positive, neutral, negative)\n")
            for (i in seq_along(labels)) cat(sprintf("  %s: [%s]\n", labels[i], paste(tab[i, ], collapse = ", ")))
            cat(sprintf("agreement %.3f, chance %.3f, Cohen's kappa %.3f\n", k["observed"], k["expected"], k["kappa"]))
            recalls <- sprintf("%s %.3f", labels, diag(tab) / rowSums(tab))
            cat(sprintf("model recall by human label: %s\n", paste(recalls, collapse = ", ")))
            cat(sprintf("share positive: human %.2f, model %.2f\n", mean(human == "positive"), mean(model == "positive")))
          `,
        },
        expectedOutput: code`
        rows = human, columns = model (positive, neutral, negative)
          positive: [6, 0, 0]
          neutral: [3, 5, 0]
          negative: [1, 1, 4]
        agreement 0.750, chance 0.330, Cohen's kappa 0.627
        model recall by human label: positive 1.000, neutral 0.625, negative 0.667
        share positive: human 0.30, model 0.50
      `,
        tests: {
          python: code`
            def test_perfect_agreement_gives_kappa_one():
                observed, expected, kappa = cohen_kappa(confusion(human, human, LABELS))
                assert observed == 1 and abs(kappa - 1) < 1e-12

            def test_kappa_matches_hand_calculation():
                observed, expected, kappa = cohen_kappa(confusion(human, model, LABELS))
                assert abs(observed - 0.75) < 1e-12 and abs(expected - 0.33) < 1e-12
                assert abs(kappa - 0.42 / 0.67) < 1e-12

            def test_mismatched_lengths_refused():
                try:
                    confusion(["positive"], [], LABELS)
                except ValueError as error:
                    assert "same" in str(error)
                else:
                    raise AssertionError("mismatched coders accepted")
          `,
          r: code`
            test_that("perfect agreement gives kappa one", {
              k <- cohen_kappa(confusion(human, human, labels))
              expect_equal(unname(k["kappa"]), 1)
            })
            test_that("kappa matches the hand calculation", {
              k <- cohen_kappa(confusion(human, model, labels))
              expect_equal(unname(k["observed"]), 0.75)
              expect_equal(unname(k["expected"]), 0.33)
              expect_equal(unname(k["kappa"]), 0.42 / 0.67)
            })
            test_that("mismatched lengths are refused", {
              expect_error(confusion("positive", character(0), labels), "same")
            })
          `,
        },
        eli5Trace: [
          "The table puts the human's label in rows and the model's in columns; the diagonal is where they agree, 15 of 20 times.",
          "Because both use 'positive' and 'neutral' a lot, about a third of agreement would happen by luck.",
          "Kappa keeps only the agreement beyond luck: about 0.63.",
          "The model finds every positive text but turns several neutral and negative texts positive, so it calls half of all texts positive instead of 30%.",
        ],
        complexity: { time: "O(n + k^2)", space: "O(k^2)", note: "Bootstrap over items gives an interval for kappa at O(B n) cost." },
        edgeCases: [
          "Perfect agreement gives kappa 1, which the first test checks.",
          "If both coders put every item in one category, chance agreement is 1 and kappa is undefined, so the function refuses.",
          "Kappa can be negative when coders agree less than chance would predict, which usually signals swapped categories or a broken codebook.",
        ],
        incorrect: {
          language: "python",
          code: "accuracy = sum(h == m for h, m in zip(human, model)) / len(human)\nprint('model is valid' if accuracy > 0.7 else 'invalid')",
          whyWrong: "Raw agreement ignores chance agreement and class imbalance, hides which classes fail and says nothing about directional bias that shifts prevalence estimates.",
          fix: "Report kappa or Krippendorff's alpha with an interval, the confusion matrix, per-class and subgroup recall, and the change in label distribution on a representative gold set.",
        },
        walkthrough: [
          { python: "def confusion", r: "confusion <- function", pythonLines: 9, rLines: 4, eli5: "Count each pair of labels in a table: human label in the row, model label in the column." },
          { python: "observed = sum(", r: "observed <- sum(", pythonLines: 4, rLines: 2, eli5: "Agreement is the diagonal; luck is what two coders with these label habits would match by chance." },
          { python: "return observed, expected,", r: "c(observed = observed", pythonLines: 1, rLines: 1, eli5: "Kappa is the agreement beyond luck divided by the most agreement beyond luck that was possible." },
          { python: "recalls = [", r: "recalls <- sprintf(", pythonLines: 3, rLines: 3, eli5: "Check each class separately and compare how often each coder says positive, to spot a lean." },
        ],
      },
      flow: {
        title: "Validate a coder like an instrument",
        nodes: [
          node("gold", "Double-coded gold set", 0, 100),
          node("label", "Model labels, versioned", 250, 100),
          node("agree", "Kappa and confusion", 500, 100),
          node("bias", "Per-class and directional bias", 750, 100),
          node("decide", "Use, correct or reject", 750, 260),
        ],
        edges: [edge("gold", "label"), edge("label", "agree"), edge("agree", "bias"), edge("bias", "decide")],
        steps: [
          step("gold", "", "Sample texts that represent deployment data, double-code them and report human agreement."),
          step("gold label", "gold-label", "Run the model with a fixed prompt, version and settings, logging everything."),
          step("label agree", "label-agree", "Compute agreement beyond chance and the confusion matrix."),
          step("agree bias", "agree-bias", "Look for classes and subgroups where errors concentrate and for prevalence shifts."),
          step("bias decide", "bias-decide", "Decide whether to use, correct for measured error, keep humans in the loop or reject."),
        ],
      },
      practice: [
        {
          id: "w06-kappa-prevalence",
          type: "recall",
          prompt: "Two coders agree on 95% of tweets when 95% of tweets are irrelevant. Why might kappa be low, and is that a problem with kappa?",
          answer: "Chance agreement is very high when both coders mostly say irrelevant, so most of the 95% is expected by luck and kappa can be low. That is kappa doing its job: it shows the coders may not agree on the rare relevant class, which is often the class that matters. Report per-class agreement too.",
          rubric: ["High chance agreement", "Rare class matters", "Per-class reporting"],
        },
        {
          id: "w06-kappa-llm-design",
          type: "design",
          prompt: "Design a validation plan before using an LLM to code 200,000 open-ended survey answers about health care access.",
          answer: "Draw a stratified random sample (for example 600 answers) covering groups and answer lengths, have two trained humans code it with a codebook and adjudicate, and report their agreement. Freeze the prompt, model version and settings, then compare with gold labels using kappa, the confusion matrix, per-class recall and prevalence shift, overall and by subgroup. Set acceptance criteria in advance, test prompt sensitivity, and plan re-validation and periodic audits after deployment.",
          rubric: ["Stratified gold sample", "Human agreement first", "Frozen configuration", "Per-class, subgroup and shift metrics", "Pre-set criteria and audits"],
        },
        {
          id: "w06-kappa-bias-correction",
          type: "case",
          prompt: "Your validated model labels 50% of posts as positive while gold labels say 30%. Leadership wants the full-corpus share of positive posts. What do you do?",
          answer: "Report that the raw model share is biased upward. Use the gold set to estimate the misclassification rates and correct the prevalence (for example with a confusion-matrix based correction or a design-based estimator that combines model labels with the hand-coded sample), carry the uncertainty from the gold set into the interval, and check that the correction is stable across subgroups.",
          rubric: ["Raw share is biased", "Misclassification correction", "Uncertainty from the gold set", "Subgroup stability"],
        },
      ],
      references: [
        { title: "Krippendorff: Content Analysis: An Introduction to Its Methodology (4th edition, SAGE)" },
        { title: "Gilardi, Alizadeh and Kubli (2023): ChatGPT outperforms crowd workers for text-annotation tasks, PNAS 120(30)", versionSensitive: true },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w07-d04-multilevel-partial-pooling",
      slug: "multilevel-partial-pooling",
      title: "Multilevel models: partial pooling, the ICC and MRP",
      domain: "statistics",
      roles: ["social-data-scientist", "public-health-data-scientist", "people-data-scientist", "people-analyst", "data-scientist"],
      difficulty: "advanced",
      minutes: 55,
      prerequisites: ["w07-d02-linear-logistic-regression", "w05-d02-confidence-intervals-bootstrap", "w06-d01-survey-weights-raking"],
      objectives: [
        "Explain complete pooling, no pooling and partial pooling, and when each is defensible",
        "Estimate between- and within-group variance, the intraclass correlation and empirical Bayes shrinkage of group means",
        "Poststratify partially pooled group estimates to population shares, the core idea of MRP, and state its assumptions",
      ],
      summary:
        "People are nested in teams, patients in clinics, respondents in states. Treating every group separately (no pooling) lets tiny groups produce wild estimates; ignoring groups (complete pooling) hides real differences. Multilevel models partially pool: each group's estimate is pulled toward the overall mean by an amount that depends on how much data it has and how much groups truly differ. Multilevel regression and poststratification (MRP) then reweights those estimates to the population.",
      eli5: {
        analogy:
          "You want each classroom's average reading score, but one class only had two children tested. Their average might be lucky or unlucky. A fair guess for that class mixes its two scores with the school average, while a class with forty tested children can mostly speak for itself.",
        steps: [
          "Work out how much classes truly differ from each other.",
          "Work out how noisy a class average is, given how many children it has.",
          "Pull each class average toward the school average more when it is noisy.",
          "To describe the whole district, weight each class's estimate by how many children that kind of class has in the district.",
        ],
        analogyLimit:
          "Partial pooling assumes classes are similar enough to learn from each other. A truly unusual small class gets pulled too far toward average, and the poststratified result is only as good as the population counts and the model.",
      },
      senior: {
        definition:
          "In a random-intercept model y_ij = mu + u_j + e_ij with u_j ~ N(0, tau^2) and e_ij ~ N(0, sigma^2), the best linear unbiased predictor of group j's mean is B_j mu + (1 - B_j) ybar_j with shrinkage B_j = (sigma^2 / n_j) / (sigma^2 / n_j + tau^2). The intraclass correlation is ICC = tau^2 / (tau^2 + sigma^2). MRP fits such a model over demographic and geographic cells and poststratifies cell predictions with census counts.",
        invariants: [
          "Group effects are exchangeable given the covariates in the model.",
          "Within-group variance estimates and group sizes drive shrinkage; small groups shrink more.",
          "If the estimated between-group variance is zero, every group shrinks completely to the overall mean.",
          "MRP needs population counts for every poststratification cell, defined the same way as in the survey.",
        ],
        mechanism: [
          "Five regions report engagement means on a 1 to 5 scale with sample sizes 3, 25, 6, 40 and 2, and a within-group variance of 1.2.",
          "The spread of the observed means includes sampling noise. Subtracting the average noise sigma^2 / n_j leaves an estimated between-region variance tau^2 of about 0.86 and an ICC of about 0.42.",
          "The region with two respondents and a mean of 1.8 has shrinkage near 0.41, so its estimate moves a long way toward the precision-weighted center. The region with forty respondents barely moves.",
          "The respondent-weighted mean reflects who answered, not the population. Poststratifying to population shares fixes the mix; using partially pooled means also stops tiny regions from swinging the result.",
          "In practice this is fitted with lme4 or a Bayesian model (brms, rstanarm) with covariates at both levels; the moment estimator here shows the mechanism.",
        ],
        complexity: "O(J) for J groups once group means are computed; full mixed models cost more per iteration but scale to many groups and covariates.",
        tradeoffs: [
          { option: "No pooling (separate group means)", choose: "Every group is large and groups are not comparable.", cost: "Small groups produce extreme, unstable estimates." },
          { option: "Complete pooling (one mean)", choose: "Groups truly do not differ (ICC near zero).", cost: "Hides real group differences and misstates uncertainty." },
          { option: "Partial pooling or MRP", choose: "Many groups with uneven sizes, small-area or subgroup estimation.", cost: "Model assumptions matter; unusual small groups are over-shrunk." },
        ],
        failureModes: [
          "Ranking teams or clinics by raw means when sizes range from 2 to 200.",
          "Ignoring clustering in standard errors when the ICC is substantial.",
          "Using MRP with poststratification counts from a different population or definition.",
          "Over-interpreting shrunken estimates for small groups as if they were measured precisely.",
        ],
        production:
          "Report ICCs and design effects for clustered data (deff = 1 + (m - 1) ICC for clusters of size m). Fit random effects with covariates that explain group differences, check convergence and residuals, and publish intervals for group estimates. For MRP, version the poststratification table and validate against known benchmarks such as administrative totals.",
        interviewAnswer:
          "When data are grouped and group sizes vary, I use a multilevel model so each group's estimate borrows strength from the others in proportion to its noise. I report the ICC, which also tells me how much clustering inflates variance. For population or small-area estimates I use MRP: model the outcome across demographic and geographic cells with partial pooling, then poststratify with census counts, and I validate against benchmarks because the result depends on the model and the population table.",
      },
      implementation: {
        problem: "Shrink five regions' engagement means with a moment estimate of the between-region variance, then poststratify.",
        input: "Sizes 3, 25, 6, 40, 2; means 4.6, 3.4, 2.6, 3.6, 1.8; within variance 1.2; population shares 0.10, 0.30, 0.15, 0.35, 0.10.",
        python: {
          code: code`
            REGIONS = ["North", "East", "South", "West", "Central"]
            sizes = [3, 25, 6, 40, 2]
            means = [4.6, 3.4, 2.6, 3.6, 1.8]
            SIGMA2 = 1.2  # pooled within-region variance of individual scores
            SHARES = [0.10, 0.30, 0.15, 0.35, 0.10]  # population share of each region

            def partial_pool(sizes: list, means: list, sigma2: float) -> dict:
                j = len(sizes)
                if j < 3:
                    raise ValueError("need at least three groups to estimate between-group variance")
                grand = sum(means) / j
                spread = sum((m - grand) ** 2 for m in means) / (j - 1)
                noise = sum(sigma2 / n for n in sizes) / j
                tau2 = max(0.0, spread - noise)
                precision = [1 / (sigma2 / n + tau2) for n in sizes]
                center = sum(p * m for p, m in zip(precision, means)) / sum(precision)
                shrink = [(sigma2 / n) / (sigma2 / n + tau2) for n in sizes]
                pooled = [b * center + (1 - b) * m for b, m in zip(shrink, means)]
                return {"tau2": tau2, "icc": tau2 / (tau2 + sigma2), "center": center, "shrink": shrink, "pooled": pooled}

            fit = partial_pool(sizes, means, SIGMA2)
            print(f"between-region variance {fit['tau2']:.3f}, ICC {fit['icc']:.3f}, center {fit['center']:.3f}")
            for name, n, m, b, p in zip(REGIONS, sizes, means, fit["shrink"], fit["pooled"]):
                print(f"{name}: n={n}, raw {m:.2f}, shrinkage {b:.2f}, partially pooled {p:.2f}")
            respondent_mean = sum(n * m for n, m in zip(sizes, means)) / sum(sizes)
            post_raw = sum(s * m for s, m in zip(SHARES, means))
            post_pooled = sum(s * p for s, p in zip(SHARES, fit["pooled"]))
            print(f"respondent mean {respondent_mean:.3f}, poststratified raw {post_raw:.3f}, poststratified pooled {post_pooled:.3f}")
          `,
        },
        r: {
          code: code`
            regions <- c("North", "East", "South", "West", "Central")
            sizes <- c(3, 25, 6, 40, 2)
            means <- c(4.6, 3.4, 2.6, 3.6, 1.8)
            sigma2 <- 1.2  # pooled within-region variance of individual scores
            shares <- c(0.10, 0.30, 0.15, 0.35, 0.10)  # population share of each region

            partial_pool <- function(sizes, means, sigma2) {
              j <- length(sizes)
              if (j < 3) stop("need at least three groups to estimate between-group variance")
              grand <- sum(means) / j
              spread <- sum((means - grand)^2) / (j - 1)
              noise <- sum(sigma2 / sizes) / j
              tau2 <- max(0, spread - noise)
              precision <- 1 / (sigma2 / sizes + tau2)
              center <- sum(precision * means) / sum(precision)
              shrink <- (sigma2 / sizes) / (sigma2 / sizes + tau2)
              list(tau2 = tau2, icc = tau2 / (tau2 + sigma2), center = center, shrink = shrink, pooled = shrink * center + (1 - shrink) * means)
            }

            fit <- partial_pool(sizes, means, sigma2)
            cat(sprintf("between-region variance %.3f, ICC %.3f, center %.3f\n", fit$tau2, fit$icc, fit$center))
            for (k in seq_along(regions)) {
              cat(sprintf("%s: n=%d, raw %.2f, shrinkage %.2f, partially pooled %.2f\n", regions[k], as.integer(sizes[k]), means[k], fit$shrink[k], fit$pooled[k]))
            }
            respondent_mean <- sum(sizes * means) / sum(sizes)
            cat(sprintf("respondent mean %.3f, poststratified raw %.3f, poststratified pooled %.3f\n", respondent_mean, sum(shares * means), sum(shares * fit$pooled)))
          `,
        },
        expectedOutput: code`
        between-region variance 0.864, ICC 0.419, center 3.255
        North: n=3, raw 4.60, shrinkage 0.32, partially pooled 4.17
        East: n=25, raw 3.40, shrinkage 0.05, partially pooled 3.39
        South: n=6, raw 2.60, shrinkage 0.19, partially pooled 2.72
        West: n=40, raw 3.60, shrinkage 0.03, partially pooled 3.59
        Central: n=2, raw 1.80, shrinkage 0.41, partially pooled 2.40
        respondent mean 3.447, poststratified raw 3.310, poststratified pooled 3.339
      `,
        tests: {
          python: code`
            def test_small_groups_shrink_more():
                fit = partial_pool(sizes, means, SIGMA2)
                assert fit["shrink"][4] > fit["shrink"][1] > fit["shrink"][3]
                assert abs(fit["pooled"][4] - fit["center"]) < abs(means[4] - fit["center"])

            def test_no_real_differences_means_complete_pooling():
                fit = partial_pool([10, 10, 10], [3.0, 3.1, 2.9], 1.2)
                assert fit["tau2"] == 0 and all(abs(p - fit["center"]) < 1e-12 for p in fit["pooled"])

            def test_two_groups_refused():
                try:
                    partial_pool([5, 5], [1.0, 2.0], 1.0)
                except ValueError as error:
                    assert "three groups" in str(error)
                else:
                    raise AssertionError("two groups accepted")
          `,
          r: code`
            test_that("small groups shrink more", {
              fit <- partial_pool(sizes, means, sigma2)
              expect_gt(fit$shrink[5], fit$shrink[2])
              expect_gt(fit$shrink[2], fit$shrink[4])
              expect_lt(abs(fit$pooled[5] - fit$center), abs(means[5] - fit$center))
            })
            test_that("no real differences means complete pooling", {
              fit <- partial_pool(c(10, 10, 10), c(3, 3.1, 2.9), 1.2)
              expect_equal(fit$tau2, 0)
              expect_equal(fit$pooled, rep(fit$center, 3))
            })
            test_that("two groups are refused", {
              expect_error(partial_pool(c(5, 5), c(1, 2), 1), "three groups")
            })
          `,
        },
        eli5Trace: [
          "The five regional averages differ, but part of that difference is just noise from small samples.",
          "Subtracting the expected noise leaves the real between-region variation, which accounts for about 42% of all variation (the ICC).",
          "Central, with two respondents, is pulled from 1.8 a long way toward the middle; West, with forty, keeps almost its own average.",
          "The last line compares three summaries: the raw average of respondents, the average reweighted to the population, and the reweighted average of the pulled estimates.",
        ],
        complexity: { time: "O(J) for J groups", space: "O(J)", note: "A full mixed model estimates sigma^2 and tau^2 jointly by REML instead of plugging in sigma^2." },
        edgeCases: [
          "When observed spread is no bigger than expected noise, tau^2 is zero and every group equals the center, which the second test checks.",
          "With fewer than three groups the between-group variance cannot be estimated sensibly, so the function refuses.",
          "Groups with identical sizes shrink by the same fraction, so their ranking cannot change.",
        ],
        incorrect: {
          language: "python",
          code: "worst_team = min(teams, key=lambda t: team_mean[t])  # sizes from 2 to 60",
          whyWrong: "The lowest raw mean almost always belongs to a very small team, because small samples produce extreme averages by chance.",
          fix: "Use partially pooled estimates with intervals, show sizes, and avoid ranking groups whose intervals overlap heavily.",
        },
        walkthrough: [
          { python: "spread = sum(", r: "spread <- sum(", pythonLines: 3, rLines: 3, eli5: "Measure how much regional averages differ and subtract what small-sample noise alone would produce." },
          { python: "precision = [", r: "precision <- 1 /", pythonLines: 2, rLines: 2, eli5: "Find a center that trusts precise regions more." },
          { python: "shrink = [", r: "shrink <- (sigma2", pythonLines: 2, rLines: 2, eli5: "Pull each region toward the center, more when it has fewer respondents." },
          { python: "respondent_mean = sum(", r: "respondent_mean <- sum(", pythonLines: 4, rLines: 2, eli5: "Compare the respondents' average with population-weighted versions of the raw and pulled estimates." },
        ],
      },
      flow: {
        title: "Borrow strength, then reweight",
        nodes: [
          node("groups", "Group means and sizes", 0, 100),
          node("variance", "Between and within variance", 250, 100),
          node("shrink", "Shrink by precision", 500, 100),
          node("cells", "Cell estimates", 750, 100),
          node("post", "Poststratify to population", 750, 260),
        ],
        edges: [edge("groups", "variance"), edge("variance", "shrink"), edge("shrink", "cells"), edge("cells", "post")],
        steps: [
          step("groups", "", "Compute each group's mean and size."),
          step("groups variance", "groups-variance", "Split variation into real between-group differences and within-group noise."),
          step("variance shrink", "variance-shrink", "Pull noisy groups toward the center by their shrinkage factor."),
          step("shrink cells", "shrink-cells", "Use the partially pooled estimates for every cell, including tiny ones."),
          step("cells post", "cells-post", "Weight cell estimates by population counts to get the population estimate."),
        ],
      },
      practice: [
        {
          id: "w07-mlm-icc",
          type: "recall",
          prompt: "Patients are clustered in clinics with 30 patients each and an ICC of 0.05. What is the design effect, and what does it mean for a study of 1,200 patients?",
          answer: "deff = 1 + (30 - 1) x 0.05 = 2.45, so 1,200 clustered patients carry roughly the information of 490 independent ones. Standard errors that ignore clustering are too small by about sqrt(2.45), roughly 1.57.",
          rubric: ["Correct formula", "Effective sample size", "Standard error inflation"],
        },
        {
          id: "w07-mlm-mrp",
          type: "design",
          prompt: "You have a national opinion survey of 3,000 people and need estimates for all 50 states. Outline an MRP approach and its checks.",
          answer: "Fit a multilevel model of the opinion with individual predictors (age, education, race and ethnicity, sex) and state-level predictors (prior vote share, region), with random effects for states and demographic groups. Predict for every demographic by state cell, poststratify with census counts for those cells, and produce state estimates with posterior intervals. Validate against known benchmarks such as election results, check sensitivity to the model and report that small states rely heavily on pooling.",
          rubric: ["Multilevel model with individual and state predictors", "Cell predictions", "Census poststratification", "Validation and caveats"],
        },
        {
          id: "w07-mlm-team-ranking",
          type: "case",
          prompt: "HR wants to publish a ranking of 120 teams by engagement score. Team sizes range from 3 to 80. What do you recommend?",
          answer: "Avoid a raw ranking. Use partially pooled estimates with intervals, apply the confidentiality threshold for small teams, and group teams into bands where intervals clearly separate rather than strict ranks. Show response counts and compare against prior waves, and focus managers on their own trend and drivers rather than league positions.",
          rubric: ["Small samples make ranks unstable", "Partial pooling with intervals", "Confidentiality thresholds", "Bands and trends instead of ranks"],
        },
      ],
      references: [
        { title: "Gelman and Hill: Data Analysis Using Regression and Multilevel/Hierarchical Models (Cambridge, 2007)" },
        { title: "Park, Gelman and Bafumi (2004): Bayesian multilevel estimation with poststratification, Political Analysis 12(4)" },
      ],
      lastReviewed: "2026-12-08",
    }),
  ],
};
