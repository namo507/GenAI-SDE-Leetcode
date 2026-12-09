import type { Domain, GlossaryTermInput } from "@/lib/curriculum";

type T = [slug: string, term: string, domain: Domain, definition: string, topicIds: string[], prerequisites?: string[], seniorNote?: string];

const term = ([slug, name, domain, definition, topicIds, prerequisites = [], seniorNote]: T): GlossaryTermInput => ({
  slug,
  term: name,
  domain,
  definition,
  topicIds,
  prerequisites,
  ...(seniorNote ? { seniorNote } : {}),
});

/** Terms for the people analytics, social data science, public health and informatics lessons. */
export const researchTerms: GlossaryTermInput[] = ([
  // Epidemiology and public health
  ["person-time", "Person-time", "statistics", "The total time each person was observed and at risk, added up across people; the denominator of an incidence rate.", ["w05-d03-epidemiologic-measures"], [], "Stop counting a person's time at the event, loss to follow-up or the end of the study."],
  ["incidence-rate", "Incidence rate", "statistics", "New cases divided by person-time at risk, such as 3 cases per 1,000 person-years.", ["w05-d03-epidemiologic-measures", "w07-d03-poisson-rate-regression"], ["person-time"]],
  ["risk-ratio", "Risk ratio", "statistics", "The risk of an outcome in one group divided by the risk in another; 2 means twice the risk.", ["w05-d03-epidemiologic-measures"], [], "Its confidence interval is built on the log scale and exponentiated."],
  ["odds-ratio", "Odds ratio", "statistics", "The odds of an outcome in one group divided by the odds in another; close to the risk ratio only when the outcome is rare.", ["w05-d03-epidemiologic-measures"], ["risk-ratio"], "Case-control studies and logistic regression estimate odds ratios; for common outcomes they exaggerate the risk ratio."],
  ["age-adjustment", "Age adjustment (direct standardization)", "statistics", "Weighting each group's age-specific rates by one standard population's age mix, so areas with different age structures can be compared.", ["w05-d04-standardized-rates"], ["incidence-rate"]],
  ["smr", "Standardized mortality ratio (SMR)", "statistics", "Observed deaths divided by the deaths expected if reference rates applied to the local population (indirect standardization).", ["w05-d04-standardized-rates"], ["age-adjustment"], "Use it when local age-specific rates are too unstable for direct standardization."],
  ["empirical-bayes-smoothing", "Empirical Bayes smoothing", "statistics", "Pulling each small area's rate toward the overall rate, more strongly when the area's population is small and its rate noisy.", ["w06-d05-small-area-rates"], ["incidence-rate"]],
  ["morans-i", "Moran's I", "statistics", "A measure of spatial autocorrelation: whether neighboring areas have similar values more often than chance would give.", ["w06-d05-small-area-rates"]],
  ["poisson-offset", "Poisson regression with an offset", "statistics", "A model for counts where log person-time enters with a fixed coefficient of 1, so exponentiated coefficients are rate ratios.", ["w07-d03-poisson-rate-regression"], ["poisson-distribution", "incidence-rate"], "Check overdispersion; use quasi-Poisson or negative binomial models when variance exceeds the mean."],
  ["aberration-detection", "Aberration detection", "analytics", "Flagging counts that rise unusually far above a recent baseline, as in the CDC EARS methods used for surveillance.", ["w11-d03-public-health-surveillance"]],
  ["nowcasting", "Nowcasting", "analytics", "Estimating counts for recent periods that are still incomplete because reports arrive late, using the typical reporting delay.", ["w11-d03-public-health-surveillance"], ["aberration-detection"]],
  // Surveys and measurement
  ["missing-at-random", "Missing at random (MAR)", "statistics", "Missingness that depends only on observed information, which methods such as multiple imputation can correct for.", ["w05-d05-missing-data-imputation"], [], "MCAR, MAR and MNAR are assumptions about the missingness mechanism; MAR cannot be verified from the data alone."],
  ["multiple-imputation", "Multiple imputation", "statistics", "Filling in missing values several times with plausible draws, analyzing each completed dataset and combining results with Rubin's rules.", ["w05-d05-missing-data-imputation"], ["missing-at-random"], "Total variance = within + (1 + 1/m) x between imputation variance."],
  ["raking", "Raking", "statistics", "Adjusting survey weights one variable at a time, repeatedly, until weighted totals match known population margins.", ["w06-d01-survey-weights-raking"], ["nonresponse-bias"]],
  ["design-effect", "Design effect", "statistics", "How much a survey's design (clustering, unequal weights) inflates variance compared with a simple random sample of the same size.", ["w06-d01-survey-weights-raking", "w07-d04-multilevel-partial-pooling"], ["raking"], "For clusters of size m, deff = 1 + (m - 1) x ICC; for weights, Kish's n_eff = (sum w)^2 / sum w^2."],
  ["cronbachs-alpha", "Cronbach's alpha", "statistics", "An estimate of how consistently a set of items measures one thing, based on how much the items vary together.", ["w06-d01-scale-reliability"], [], "Reverse-coded items must be flipped first; alpha is not evidence that a scale is unidimensional or valid."],
  ["cohens-kappa", "Cohen's kappa", "statistics", "Agreement between two coders after removing the agreement expected by chance.", ["w06-d04-annotation-reliability", "w13-d05-llm-annotation-measurement"], [], "High kappa does not guarantee unbiased prevalence when the disagreements mostly go one way."],
  ["icc", "Intraclass correlation (ICC)", "statistics", "The share of total variance that lies between groups, such as schools or teams, rather than within them.", ["w07-d04-multilevel-partial-pooling"]],
  ["partial-pooling", "Partial pooling", "statistics", "Estimating each group's value as a compromise between its own data and the overall average, weighted by how much data the group has.", ["w07-d04-multilevel-partial-pooling"], ["icc"]],
  // People analytics
  ["attrition-rate", "Attrition rate", "analytics", "Exits in a period divided by the average number of people who could have left, with explicit rules for who and which exits count.", ["w06-d02-people-metrics-attrition"], [], "Report counts beside rates and use rolling 12-month windows for small teams."],
  ["minimum-group-size", "Minimum group size and suppression", "analytics", "Hiding results for groups below a threshold, plus extra cells where totals would let someone subtract a hidden value back.", ["w06-d03-confidential-reporting"]],
  ["k-anonymity", "k-anonymity", "analytics", "A release property where every combination of quasi-identifiers, such as age band and ZIP code, is shared by at least k records.", ["w06-d03-confidential-reporting"], ["minimum-group-size"], "It does not prevent attribute disclosure when everyone in a class shares the same sensitive value."],
  ["differential-privacy", "Differential privacy", "analytics", "A guarantee that adding or removing one person changes the probability of any published result by at most a factor set by a privacy budget, epsilon.", ["w06-d03-confidential-reporting"], ["k-anonymity"], "The Laplace mechanism adds noise with scale sensitivity / epsilon; the budget adds up across releases."],
  ["oaxaca-blinder", "Oaxaca-Blinder decomposition", "statistics", "Splitting an average gap between two groups into a part explained by different characteristics and a part from different returns to them.", ["w07-d04-pay-equity-regression"], ["logistic-regression"]],
  ["tainted-control", "Tainted control", "statistics", "A control variable that can itself be shaped by the inequity being measured, such as job level when promotions are unequal.", ["w07-d04-pay-equity-regression"], ["oaxaca-blinder"]],
  ["adverse-impact-ratio", "Adverse impact ratio", "ml", "The lowest group selection rate divided by the highest; under the U.S. four-fifths guideline, a ratio below 0.8 is a warning sign.", ["w07-d05-fairness-audits"], ["confusion-matrix"]],
  ["equalized-odds", "Equalized odds", "ml", "A fairness criterion requiring equal true-positive and false-positive rates across groups.", ["w07-d05-fairness-audits"], ["adverse-impact-ratio", "calibration"], "When base rates differ, it generally cannot hold together with calibration within groups."],
  ["hazard-ratio", "Hazard ratio", "advanced-ml", "How many times higher one group's instantaneous event rate is than another's, among people still at risk.", ["w08-d05-cox-proportional-hazards"], ["survival-analysis", "censoring"], "It is not a ratio of probabilities; translate it into absolute risks at meaningful times."],
  ["immortal-time-bias", "Immortal time bias", "advanced-ml", "Bias from classifying people by something that happens after follow-up starts, which gives that group guaranteed event-free time.", ["w08-d05-cox-proportional-hazards"], ["hazard-ratio"]],
  // Social data science
  ["betweenness-centrality", "Betweenness centrality", "advanced-ml", "How often a person lies on the shortest paths between other pairs in a network; high values mark brokers.", ["w08-d01-network-analysis"], ["bfs"], "Brandes' algorithm computes it in O(nm) for unweighted graphs."],
  ["homophily", "Homophily", "advanced-ml", "The tendency for ties to form between similar people, measured by comparing within-group ties with what random mixing would give.", ["w08-d01-network-analysis"]],
  ["tf-idf", "tf-idf", "advanced-ml", "A word weight that grows with how often a word appears in a document and shrinks with how many documents contain it.", ["w08-d02-text-as-data"], ["cosine-similarity"]],
  ["interrupted-time-series", "Interrupted time series", "advanced-ml", "A design that compares an outcome's level and trend after an intervention with the trend projected from before it.", ["w08-d05-quasi-experiments"], ["difference-in-differences"]],
  ["regression-discontinuity", "Regression discontinuity", "advanced-ml", "A design that estimates an effect from the jump in outcomes at a cutoff that decides who is treated.", ["w08-d05-quasi-experiments"], ["interrupted-time-series"]],
  ["synthetic-control", "Synthetic control", "advanced-ml", "A weighted combination of untreated units built to match a treated unit before an intervention, used as its comparison afterwards.", ["w08-d05-quasi-experiments"], ["interrupted-time-series"]],
  ["prediction-powered-inference", "Prediction-powered inference", "llm", "Combining model predictions on many items with human labels on a random sample to get unbiased estimates and valid intervals.", ["w13-d05-llm-annotation-measurement"], ["cohens-kappa", "confidence-interval"]],
  // Informatics and research data
  ["fellegi-sunter", "Fellegi-Sunter record linkage", "data-engineering", "Probabilistic matching that adds log2(m/u) for each agreeing field and log2((1 - m)/(1 - u)) for each disagreeing field.", ["w11-d01-record-linkage"], [], "m is the agreement probability among true matches and u among non-matches, often estimated with EM."],
  ["blocking", "Blocking (record linkage)", "data-engineering", "Comparing only record pairs that share a key, such as birth year, to avoid comparing every pair.", ["w11-d01-record-linkage"], ["fellegi-sunter"], "True matches in different blocks are never compared, so use several blocking passes."],
  ["fhir", "FHIR", "data-engineering", "HL7 Fast Healthcare Interoperability Resources: a standard for exchanging clinical data as resources such as Patient and Observation over web APIs.", ["w11-d02-health-data-standards"]],
  ["loinc", "LOINC", "data-engineering", "A coding system for laboratory tests and clinical measurements, such as 2345-7 for glucose in serum or plasma.", ["w11-d02-health-data-standards"], ["fhir"]],
  ["omop-cdm", "OMOP Common Data Model", "data-engineering", "A shared database structure and vocabulary from OHDSI that lets the same analysis run on health data from many sites.", ["w11-d02-health-data-standards"], ["loinc"]],
  ["computable-phenotype", "Computable phenotype", "analytics", "An explicit algorithm that identifies patients with a condition from codes, medications, labs and exclusions in health records.", ["w11-d04-computable-phenotypes"], ["omop-cdm", "precision-recall"], "Validate it against chart review and report PPV and sensitivity by site and group."],
  ["data-dictionary", "Data dictionary (codebook)", "data-engineering", "A document listing every variable's name, type, allowed values, ranges, required status and branching logic.", ["w11-d05-research-data-management"]],
  ["audit-trail", "Audit trail", "data-engineering", "A log of every change to research data: what changed, the old and new values, who changed it, when and why.", ["w11-d05-research-data-management"], ["data-dictionary"]],
] satisfies T[]).map(term);
