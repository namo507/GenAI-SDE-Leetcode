import type { Role } from "@/lib/curriculum";

/** A role-specific preparation guide: what interviews test, what transfers from a research background, and a phased lesson plan. */
export type RoleGuide = {
  interviews: string;
  strengths: string[];
  gaps: string[];
  plan: { phase: string; topicIds: string[] }[];
};

export type RolePath = {
  role: Role;
  goal: string;
  topicIds: string[];
  labIds: string[];
  mockLoopId: string;
  projectIds: string[];
  mission: { prompt: string; answer: string; rubric: string[] };
  guide?: RoleGuide;
};

/** Short conceptual loops complement, rather than replace, the chronological roadmap. */
export const rolePaths: RolePath[] = [
  { role: "sde", goal: "Explain correctness, quantify work and defend reliability when the happy path fails.",
    topicIds: ["w01-d02-big-o-complexity", "w03-d02-sliding-window", "w02-d01-joins-and-keys", "w10-d04-service-reliability"], labIds: ["window-cost", "join-fanout", "cache-retries", "autoscaling-capacity"], mockLoopId: "sde-onsite", projectIds: ["sde-url-shortener", "sde-job-scheduler"],
    mission: { prompt: "A checkout API becomes slow. Someone proposes a cache and three retries at every layer. Before choosing tools, explain the risks and a measurable experiment.", answer: "I first define the user-facing latency and correctness requirements, inspect where time is spent and measure traffic, errors and resource saturation. A cache needs a key, freshness policy and invalidation story; it cannot silently serve stale payment state. Retries need an end-to-end deadline, one deliberate retrying layer, jitter and safe repeat semantics. I would reproduce a bounded failure scenario, measure tail latency and downstream attempt amplification, and use isolation or load shedding to protect checkout before adding capacity blindly.", rubric: ["Stated user-facing latency and correctness requirements", "Separated freshness from cache hit rate", "Bounded retries and repeated effects", "Proposed measurable failure and overload checks"] } },
  { role: "data-scientist", goal: "Move from a probability or model output to a defensible comparison and decision.",
    topicIds: ["w05-d01-probability-distributions", "w05-d03-ab-test-power", "w07-d03-classification-metrics", "w08-d04-causal-identification"], labIds: ["bayes-base-rates", "simpsons-paradox", "classification-threshold", "gradient-descent"], mockLoopId: "data-scientist-loop", projectIds: ["ds-experiment-readout", "ds-churn-survival"],
    mission: { prompt: "A model has 95% specificity and flags an item in a rare-defect factory. Your team calls the flag a 95% chance of a defect and wants to stop the production line. How do you reason about the decision?", answer: "Specificity conditions on truly negative items, while the requested probability conditions on a flag. I need prevalence and sensitivity to compute the true-positive share among flagged items, using natural frequencies to make the denominator clear. I would assess uncertainty and whether the evaluation population matches this factory, then compare the cost of a missed defect, a false stop and a confirmatory inspection. A posterior probability informs a policy; it does not by itself choose one.", rubric: ["Distinguished conditional directions", "Requested prevalence and sensitivity", "Separated evaluation uncertainty and population shift", "Connected the posterior to costs and follow-up evidence"] } },
  { role: "data-analyst", goal: "Protect the denominator, expose composition changes and tell a decision story with evidence.",
    topicIds: ["w02-d01-joins-and-keys", "w06-d02-metrics-funnels", "w06-d03-cohort-retention", "w05-d02-hypothesis-testing"], labIds: ["join-fanout", "simpsons-paradox", "bayes-base-rates", "streaming-watermarks"], mockLoopId: "data-analyst-loop", projectIds: ["da-kpi-dashboard", "da-funnel-retention"],
    mission: { prompt: "Overall conversion fell after a campaign, but conversion rose in both new-user and returning-user cohorts. Explain what you would check and what you can tell the business.", answer: "I verify that conversions and eligible visitors use the same definitions, time window and join grain. Then I split the overall rate into cohort rates and cohort weights: the campaign may have brought more visitors from the lower-converting cohort. I would show both cohort rates and a standardized comparison under common weights, with counts and uncertainty. That describes the composition effect; claiming the campaign caused a change needs a credible experiment or identification argument.", rubric: ["Checked grain, denominator and date window", "Separated within-cohort rates from cohort weights", "Used a common-weight comparison with counts", "Distinguished descriptive decomposition from causality"] } },
  { role: "ml-engineer", goal: "Connect training mathematics to decision policies, serving capacity and observable failures.",
    topicIds: ["w07-d01-splits-and-leakage", "w09-d01-backpropagation", "w07-d03-classification-metrics", "w12-d02-feature-stores-serving"], labIds: ["gradient-descent", "classification-threshold", "autoscaling-capacity", "attention-temperature"], mockLoopId: "ml-engineer-loop", projectIds: ["mle-taxi-eta", "mle-recsys"],
    mission: { prompt: "A retrained model lowers validation loss, but production review costs and queue delay rise. How would you investigate without assuming the model is simply better or worse?", answer: "I check whether validation represents deployment and whether feature definitions, labels or leakage changed. Lower loss measures score quality under a scoring rule, while threshold policy, prevalence and review capacity determine actions and costs. I compare confusion matrices, calibration and subgroup behavior at the serving threshold, then inspect demand, processing capacity, startup lag and backlog. I would validate a policy on separate data and test serving headroom before claiming that the loss improvement delivers product value.", rubric: ["Checked splits, leakage and training-serving consistency", "Separated scoring loss from the action threshold", "Evaluated costs, subgroups and capacity", "Designed a held-out policy evaluation and serving test"] } },
  { role: "data-engineer", goal: "Make grain, event time, replay and capacity explicit before promising correct downstream metrics.",
    topicIds: ["w02-d03-scd2-dimensions", "w11-d03-streaming-windows", "w11-d04-data-quality-orchestration", "w10-d04-service-reliability"], labIds: ["join-fanout", "streaming-watermarks", "cache-retries", "autoscaling-capacity"], mockLoopId: "data-engineer-loop", projectIds: ["de-lakehouse", "de-streaming"],
    mission: { prompt: "Revenue changes when a streaming pipeline is replayed. Some events are late, and the customer dimension contains multiple historical rows. What correctness contract would you write before fixing the job?", answer: "I define the event identity, revenue grain, event-time window and historical dimension join condition, including nonoverlapping effective intervals. I specify how duplicates, late updates and corrections are represented at the sink, and what happens after retained state expires. Replay must reuse event identities and use an idempotent or transactional sink policy consistent with the delivery contract. I then reconcile source and sink counts and totals with fixtures for duplicates, late events, boundary timestamps and overlapping dimension versions.", rubric: ["Defined event identity, grain and temporal dimension join", "Specified event time, lateness and state retention", "Separated delivery from idempotent sink effects", "Proposed reconciliation and adversarial fixtures"] } },
  { role: "genai-engineer", goal: "Trace evidence and permissions through a bounded system rather than treating a fluent response as proof.",
    topicIds: ["w09-d03-attention-transformers", "w14-d02-bm25-hybrid-retrieval", "w14-d03-rag-evaluation", "w15-d03-guardrails-budgets-tracing"], labIds: ["attention-temperature", "rag-retrieval", "agent-guardrails", "autoscaling-capacity"], mockLoopId: "genai-engineer-loop", projectIds: ["genai-docs-rag", "genai-agent-triage"],
    mission: { prompt: "A support agent produces a confident refund answer, misses a policy exception and proposes sending a refund twice after a timeout. Explain the system-level fixes.", answer: "I trace the exception from the source through authorized candidate retrieval, reranking, packing and the actual context, then evaluate whether the answer is supported. Attention weights or fluent wording do not prove grounding. Refund execution needs a trusted scoped capability, external approval for that action, validated arguments, deadlines and an idempotency key tied to a recorded outcome. I test the whole trajectory against missing-evidence, injection, budget and duplicate-effect cases, keeping retrieval quality, answer quality and action safety as separate measures.", rubric: ["Traced evidence across retrieval and context stages", "Separated attention/fluency from grounding", "Enforced scoped authority, approval and idempotency outside the model", "Evaluated trajectories, budgets and duplicate effects"] } },
  { role: "people-data-scientist", goal: "Turn HR records and survey responses into defensible measures, then estimate effects without exposing individuals.",
    topicIds: ["w06-d02-people-metrics-attrition", "w07-d04-pay-equity-regression", "w08-d05-cox-proportional-hazards", "w07-d05-fairness-audits"], labIds: ["simpsons-paradox", "classification-threshold", "join-fanout", "bayes-base-rates"], mockLoopId: "people-data-scientist-loop", projectIds: ["pds-attrition-survival", "pds-engagement-survey"],
    mission: { prompt: "An attrition model flags 'flight risk' employees for managers, and leaders also want to know whether a new hybrid-work policy reduced attrition. How do you handle both requests?", answer: "They are different questions. For the model, I ask what action a flag triggers and who sees it, audit errors by group at the deployed threshold, check that labels and features are not proxies for protected traits, and recommend team-level risk summaries over individual flags shown to managers. For the policy, prediction cannot answer a causal question: I define time zero and the outcome (voluntary exits per person-time), use the rollout for identification (staggered start dates, eligible versus ineligible teams, or an interrupted time series with a comparison group), model time to exit with censoring and report effects with intervals and the assumptions they rest on. Both outputs follow minimum group sizes and HR governance.", rubric: ["Separated prediction from causal evaluation", "Audited the model's use, errors by group and proxies", "Proposed an identification strategy with censoring and person-time", "Applied confidentiality and governance rules"] },
    guide: {
      interviews: "Expect SQL on effective-dated HR tables, statistics (regression, survey measurement and survival), a program-evaluation case, an ML and fairness discussion, and behavioral questions about confidentiality and working with HR partners.",
      strengths: [
        "Survey design, weighting and scale reliability carry over directly to engagement and pulse surveys.",
        "Longitudinal research habits map to tenure cohorts, survival models and repeated measures.",
        "IRB and consent practice maps to minimum group sizes, privileged pay reviews and data access rules.",
        "Reproducible R and Python with codebooks maps to a governed metrics dictionary.",
      ],
      gaps: [
        "HR vocabulary: requisitions, job levels, regretted attrition, merit cycles and pay ranges.",
        "Effective-dated HRIS history and joins that do not double count people.",
        "Pay equity methods and how legal teams frame comparisons.",
        "Explaining prediction versus intervention to HR leaders in plain language.",
      ],
      plan: [
        { phase: "Phase 1: HR data and metrics", topicIds: ["w02-d03-scd2-dimensions", "w06-d02-people-metrics-attrition", "w06-d03-confidential-reporting"] },
        { phase: "Phase 2: Survey measurement", topicIds: ["w06-d01-survey-weights-raking", "w06-d01-scale-reliability", "w05-d05-missing-data-imputation"] },
        { phase: "Phase 3: Models and fairness", topicIds: ["w07-d04-pay-equity-regression", "w08-d05-cox-proportional-hazards", "w07-d05-fairness-audits"] },
        { phase: "Phase 4: Evaluation and interview practice", topicIds: ["w08-d05-quasi-experiments", "w13-d05-llm-annotation-measurement", "w16-d02-behavioral-star"] },
      ],
    } },
  { role: "people-analyst", goal: "Define workforce metrics everyone trusts, report them safely and explain what changed.",
    topicIds: ["w06-d02-people-metrics-attrition", "w06-d03-confidential-reporting", "w06-d01-survey-weights-raking", "w07-d04-pay-equity-regression"], labIds: ["join-fanout", "simpsons-paradox", "classification-threshold"], mockLoopId: "people-analyst-loop", projectIds: ["pa-workforce-dashboard", "pa-pay-equity-review"],
    mission: { prompt: "The dashboard says Engineering's attrition doubled this quarter, and a VP wants a team-by-team breakdown with survey comments by tomorrow. What do you do?", answer: "I first check the number: the exit definition, whether a reorganization moved people out by transfer, the denominator (average headcount, not end headcount) and the counts behind the rate, since a few exits in a small team can double it. I compare with a rolling 12-month rate and the same quarter last year, then split by exit type and tenure. For the breakdown, I apply the minimum group size, roll up small teams and share comment themes rather than quotes that could identify people. I send the VP what I can stand behind tomorrow, with counts and caveats, and a plan for anything that needs more time.", rubric: ["Checked definition, transfers and denominator", "Put the change in context with counts and rolling rates", "Applied minimum group sizes and protected comment confidentiality", "Communicated a clear, honest deliverable and timeline"] },
    guide: {
      interviews: "Expect SQL with HR tables and dates, a metrics or dashboard case, questions on survey results and pay data, and behavioral questions about confidentiality and stakeholder management.",
      strengths: [
        "Questionnaire design and nonresponse adjustment carry over to engagement surveys.",
        "Codebooks and data dictionaries carry over to HR metric definitions.",
        "Experience presenting research findings to nontechnical audiences.",
      ],
      gaps: [
        "HRIS systems, effective dating and org hierarchy changes.",
        "Dashboard tools such as Tableau or Power BI, and metric governance.",
        "Compensation structures and pay equity basics.",
      ],
      plan: [
        { phase: "Phase 1: SQL and HR history", topicIds: ["w02-d01-joins-and-keys", "w02-d03-scd2-dimensions", "w06-d02-people-metrics-attrition"] },
        { phase: "Phase 2: Reporting safely", topicIds: ["w06-d03-confidential-reporting", "w06-d04-visualization-storytelling", "w06-d02-kpi-root-cause"] },
        { phase: "Phase 3: Survey and pay analysis", topicIds: ["w06-d01-survey-weights-raking", "w06-d01-scale-reliability", "w07-d04-pay-equity-regression"] },
        { phase: "Phase 4: Retention and interview practice", topicIds: ["w08-d04-kaplan-meier-survival", "w07-d05-fairness-audits", "w16-d02-behavioral-star"] },
      ],
    } },
  { role: "social-data-scientist", goal: "Measure social behavior from surveys, text and networks, and argue for causal claims with explicit designs.",
    topicIds: ["w08-d05-quasi-experiments", "w08-d02-text-as-data", "w08-d01-network-analysis", "w13-d05-llm-annotation-measurement"], labIds: ["simpsons-paradox", "bayes-base-rates", "classification-threshold"], mockLoopId: "social-data-scientist-loop", projectIds: ["sds-text-measurement", "sds-policy-evaluation"],
    mission: { prompt: "A platform study finds that users who join more groups report higher well-being, and a team wants to recommend joining groups. Separately, a classifier says 30% of posts are toxic. What do you say about each claim?", answer: "The well-being finding is observational: people who join groups may already be more social or healthier (selection), well-being may drive joining (reverse causation), and survey respondents may differ from users (nonresponse). I would propose a randomized encouragement design or a staggered rollout of recommendations, with outcomes measured the same way in both arms. The 30% figure depends on the classifier's errors: I would validate it against trained human coders on a random sample, check errors by community and dialect, and estimate prevalence with a bias correction such as prediction-powered inference, reporting an interval.", rubric: ["Named selection, reverse causation and nonresponse", "Proposed a design that identifies the effect", "Treated the classifier as a measurement instrument with validation", "Corrected prevalence for error and checked subgroup bias"] },
    guide: {
      interviews: "Expect a research-design case, statistics on measurement and multilevel models, a Python or R coding exercise, discussion of text or network data, and often a presentation of your own research.",
      strengths: [
        "Survey methodology: sampling, weighting, nonresponse and measurement error.",
        "Treating language models as measurement instruments, validated against human coding.",
        "Multilevel and longitudinal modeling from developmental and health research.",
      ],
      gaps: [
        "Large-scale text and network tooling.",
        "Causal designs beyond experiments: regression discontinuity, synthetic control and panel methods.",
        "Writing for product and policy audiences, not only journals.",
      ],
      plan: [
        { phase: "Phase 1: Measurement", topicIds: ["w05-d05-sampling-selection-bias", "w06-d01-scale-reliability", "w06-d04-annotation-reliability"] },
        { phase: "Phase 2: Causal designs", topicIds: ["w08-d03-causal-inference", "w08-d04-causal-identification", "w08-d05-quasi-experiments"] },
        { phase: "Phase 3: New data sources", topicIds: ["w08-d02-text-as-data", "w08-d01-network-analysis", "w13-d05-llm-annotation-measurement"] },
        { phase: "Phase 4: Models and interview practice", topicIds: ["w07-d04-multilevel-partial-pooling", "w06-d01-survey-weights-raking", "w16-d02-behavioral-star"] },
      ],
    } },
  { role: "public-health-data-scientist", goal: "Turn surveillance and health records into rates, comparisons and evaluations that hold up to epidemiologic scrutiny.",
    topicIds: ["w05-d03-epidemiologic-measures", "w05-d04-standardized-rates", "w11-d03-public-health-surveillance", "w07-d03-poisson-rate-regression"], labIds: ["bayes-base-rates", "simpsons-paradox", "streaming-watermarks", "classification-threshold"], mockLoopId: "public-health-data-scientist-loop", projectIds: ["phds-county-health", "phds-surveillance"],
    mission: { prompt: "County A's age-adjusted diabetes death rate rose 15% this year while County B's fell. A commissioner asks which county's program is failing. How do you answer?", answer: "First I check whether the change is real: the counts behind the rates, intervals (a 15% rise on 40 deaths is within chance), reporting completeness for recent months, coding or death-certificate practice changes and population denominators. Age adjustment handles age structure but not other differences. Then I separate surveillance from evaluation: a one-year change cannot attribute success or failure to a program. An evaluation needs a design, such as an interrupted time series with a comparison county or a staggered rollout, and program-specific outcomes. I would answer with the rates, their uncertainty and what evidence would show a program effect, and suppress small cells.", rubric: ["Checked counts, intervals and reporting completeness", "Considered coding, denominators and regression to the mean", "Separated monitoring from program evaluation and proposed a design", "Communicated uncertainty and protected small cells"] },
    guide: {
      interviews: "Expect epidemiologic measures and study design, SQL or R on surveillance or claims data, a program-evaluation case, and questions about data quality, privacy and communicating with public audiences.",
      strengths: [
        "Health research experience with cohorts, consent and IRB processes.",
        "Survey methods carry over to BRFSS, NHANES and other complex-sample surveys.",
        "Training in measurement and missing data.",
      ],
      gaps: [
        "Epidemiology vocabulary and standard measures: person-time, age adjustment and SMRs.",
        "Surveillance systems, case definitions and reporting delays.",
        "Spatial and small-area methods.",
      ],
      plan: [
        { phase: "Phase 1: Epidemiologic measures", topicIds: ["w05-d03-epidemiologic-measures", "w05-d04-standardized-rates", "w05-d05-sampling-selection-bias"] },
        { phase: "Phase 2: Models for rates and time", topicIds: ["w07-d03-poisson-rate-regression", "w08-d04-kaplan-meier-survival", "w08-d05-cox-proportional-hazards"] },
        { phase: "Phase 3: Surveillance and places", topicIds: ["w11-d03-public-health-surveillance", "w06-d05-small-area-rates", "w06-d01-survey-weights-raking"] },
        { phase: "Phase 4: Evaluation and interview practice", topicIds: ["w08-d05-quasi-experiments", "w05-d05-missing-data-imputation", "w16-d02-behavioral-star"] },
      ],
    } },
  { role: "informatics-scientist", goal: "Move clinical and research data through standards, linkage and validated definitions so analyses mean what they claim.",
    topicIds: ["w11-d02-health-data-standards", "w11-d01-record-linkage", "w11-d04-computable-phenotypes", "w11-d05-research-data-management"], labIds: ["join-fanout", "bayes-base-rates", "streaming-watermarks", "classification-threshold"], mockLoopId: "informatics-scientist-loop", projectIds: ["inf-fhir-omop", "inf-phenotype-validation"],
    mission: { prompt: "A multi-site study finds 40% more heart failure patients at one hospital than expected. The phenotype uses ICD-10 codes and BNP lab values. How do you investigate before anyone publishes?", answer: "I compare that site's inputs with the others: how local lab codes map to LOINC, whether BNP units or assays differ (BNP versus NT-proBNP thresholds), how diagnosis codes are used (problem lists, billing or rule-outs), duplicate patients from failed record linkage, and load errors such as repeated extracts. I check distributions by code, unit and month, run the phenotype's components separately to find which one drives the excess, and validate against chart review at that site. Fixes go into versioned mappings and the phenotype documentation, and the multi-site results are re-run with data quality checks.", rubric: ["Checked code and unit mappings at the site", "Considered coding practice, duplicates and load errors", "Decomposed the phenotype and validated with chart review", "Versioned the fix and re-ran with quality checks"] },
    guide: {
      interviews: "Expect SQL on clinical tables, questions on FHIR, terminologies and common data models, a phenotype or data-quality case, research design for EHR studies, and governance questions about HIPAA, IRB approval and data use agreements.",
      strengths: [
        "Research data management: codebooks, REDCap-style validation and audit trails.",
        "Measurement validation and reliability, which carry over to phenotypes and clinical NLP.",
        "Statistical training for validation studies and missing data.",
      ],
      gaps: [
        "Clinical terminologies and data models: LOINC, SNOMED CT, RxNorm and OMOP.",
        "EHR data quirks: encounters, billing codes and copied-forward notes.",
        "Data engineering for pipelines and warehouses.",
      ],
      plan: [
        { phase: "Phase 1: Data modeling", topicIds: ["w02-d03-scd2-dimensions", "w02-d05-transactions-normalization", "w11-d01-etl-elt-cdc"] },
        { phase: "Phase 2: Standards and linkage", topicIds: ["w11-d02-health-data-standards", "w11-d01-record-linkage", "w11-d04-data-quality-orchestration"] },
        { phase: "Phase 3: Definitions and validation", topicIds: ["w11-d04-computable-phenotypes", "w07-d03-classification-metrics", "w13-d05-llm-annotation-measurement"] },
        { phase: "Phase 4: Governance and interview practice", topicIds: ["w11-d05-research-data-management", "w06-d03-confidential-reporting", "w16-d02-behavioral-star"] },
      ],
    } },
];
