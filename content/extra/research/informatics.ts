import { code, defineTopic, edge, node, step } from "../../helpers";
import type { ExtraWeek } from "../types";

/** Health and research informatics: linkage, standards, phenotypes and research data management. */
export const informatics: ExtraWeek = {
  schedule: [
    {
      dayId: "w11-d01",
      topicId: "w11-d01-record-linkage",
      tasks: [
        { label: "Standardize identifiers and block candidate pairs", minutes: 20 },
        { label: "Fellegi-Sunter match weights and clerical review", minutes: 30 },
      ],
    },
    {
      dayId: "w11-d02",
      topicId: "w11-d02-health-data-standards",
      tasks: [
        { label: "FHIR resources, LOINC, SNOMED CT, ICD-10 and RxNorm", minutes: 25 },
        { label: "Parse a FHIR bundle into OMOP-style measurement rows", minutes: 25 },
      ],
    },
    {
      dayId: "w11-d04",
      topicId: "w11-d04-computable-phenotypes",
      tasks: [
        { label: "Combine diagnosis codes, medications and labs into a phenotype", minutes: 25 },
        { label: "Validate against chart review: PPV, sensitivity, specificity", minutes: 25 },
      ],
    },
    {
      dayId: "w11-d05",
      topicId: "w11-d05-research-data-management",
      tasks: [
        { label: "Data dictionaries, branching logic and validation queries", minutes: 30 },
        { label: "Audit trails, consent, sharing plans and FAIR data", minutes: 20 },
      ],
    },
  ],
  topics: [
    defineTopic({
      id: "w11-d01-record-linkage",
      slug: "record-linkage",
      title: "Record linkage: blocking, Fellegi-Sunter weights and clerical review",
      domain: "data-engineering",
      roles: ["informatics-scientist", "public-health-data-scientist", "social-data-scientist", "data-engineer", "data-scientist"],
      difficulty: "intermediate",
      minutes: 50,
      prerequisites: ["w06-d01-data-quality-eda", "w05-d01-probability-distributions"],
      objectives: [
        "Standardize identifiers and use blocking to limit candidate pairs, knowing what blocking can miss",
        "Compute Fellegi-Sunter agreement weights from m and u probabilities and set link and review thresholds",
        "Measure linkage error and explain how false and missed links bias downstream estimates",
      ],
      summary:
        "Public health and social research often join records about the same people across systems without a shared ID: clinic records to immunization registries, survey respondents to administrative data. Probabilistic linkage compares fields such as name, birth date and ZIP code, and weighs each agreement by how much more likely it is among true matches than among random pairs. Pairs above a threshold link, pairs in a middle band go to human review, and the error rates feed into every analysis that uses the linked data.",
      eli5: {
        analogy:
          "Two class lists spell names differently and one has a typo in a birthday. To match children, you check name, birthday and street. Sharing a rare birthday counts as strong evidence; living on the same street counts a little.",
        steps: [
          "Clean the names: same case, no punctuation.",
          "Only compare children born in the same year so you do not check every possible pair.",
          "For each pair, add points for fields that agree and subtract points for fields that do not, more for fields that rarely agree by chance.",
          "Match high scorers, have a person look at the middle, and reject the rest.",
        ],
        analogyLimit:
          "Points assume fields give independent evidence, and the rules for what is 'rare' come from estimates. Twins, families at one address and data-entry habits break those assumptions, which is why the middle band gets human review.",
      },
      senior: {
        definition:
          "For a candidate pair and field k, m_k = P(field agrees | true match) and u_k = P(field agrees | non-match). The Fellegi-Sunter weight adds log2(m_k / u_k) for agreement and log2((1 - m_k) / (1 - u_k)) for disagreement across fields, assuming conditional independence. Pairs with total weight at or above an upper threshold are links, below a lower threshold non-links, and in between possible links for clerical review. m and u are usually estimated with the EM algorithm or from a reviewed sample.",
        invariants: [
          "Standardization (case, punctuation, nicknames, date formats) happens before comparison, the same way for both files.",
          "Blocking keys must be reliable: a true match in different blocks is never compared and is silently missed.",
          "Thresholds are chosen from target false-link and missed-link rates, checked on a reviewed sample.",
          "Linked data carry linkage error, which should be reported and, for sensitive analyses, modelled.",
        ],
        mechanism: [
          "Blocking on birth year cuts 30 possible pairs between 5 clinic and 6 registry records to 16.",
          "Names are standardized ('O'Neil' and 'ONeil' both become 'oneil') and compared with an edit distance of at most 1, so 'Aisha' and 'Aysha' agree.",
          "Birth date agreement is strong evidence (log2(0.98 / 0.003) = 8.35), ZIP agreement much weaker (3.17), because many unrelated people share a ZIP code.",
          "Three pairs link above 12, including James O'Neil, whose ZIP code changed. Two pairs land at 9.67 for clerical review: Chris Smith with a different birth date (a different child) and Lee Wong with transposed birth-date digits (the same child). The weights cannot tell them apart, which is exactly what review is for.",
          "Missed links (false negatives) undercount events such as vaccinations; false links merge different people. Both bias rates, especially if linkage quality differs by group, for example for names with more spelling variation.",
        ],
        complexity: "Without blocking, O(|A| x |B|) comparisons; blocking reduces this to the sum of block-size products. Edit distance is O(length_a x length_b) per name pair.",
        tradeoffs: [
          { option: "Deterministic linkage on exact keys", choose: "High-quality shared identifiers such as a validated ID number.", cost: "Misses every record with a typo or changed field." },
          { option: "Probabilistic Fellegi-Sunter", choose: "No shared ID and fields with known error patterns.", cost: "Needs m and u estimates, thresholds and review capacity." },
          { option: "Privacy-preserving linkage (hashed or encoded identifiers)", choose: "Data custodians cannot share names or birth dates.", cost: "Harder to handle typos and to audit; encoding schemes need security review." },
        ],
        failureModes: [
          "Blocking on a field with errors, such as birth year typed wrong, so true matches are never compared.",
          "Using exact string comparison on names with accents, hyphens or transliteration differences, which misses links more for some groups.",
          "Allowing one record to link to several records in the other file when each person appears once.",
          "Reporting linked-data results without linkage error rates.",
        ],
        production:
          "Run linkage in an approved environment with a data use agreement, standardize with documented rules, use several blocking passes (birth year, then Soundex of surname) to recover pairs one key would miss, enforce one-to-one assignment, review the middle band, and estimate error rates on a reviewed sample. Tools such as Splink or fastLink scale this and estimate m and u with EM.",
        interviewAnswer:
          "I standardize identifiers, block on reliable keys with several passes, and compare fields with tolerant comparators. Fellegi-Sunter weights add log2(m/u) for agreements and log2((1 - m)/(1 - u)) for disagreements, with m and u estimated by EM or from reviewed pairs. Pairs above an upper threshold link, the middle band goes to clerical review, and I enforce one-to-one matching. I report false-link and missed-link rates, check them by subgroup, and run sensitivity analyses because linkage error biases downstream estimates.",
      },
      implementation: {
        problem: "Link clinic records to an immunization registry with blocking, standardization, edit-distance name comparison and Fellegi-Sunter weights.",
        input: "Five clinic records and six registry records with first name, last name, birth date and ZIP code; m and u probabilities per field.",
        python: {
          code: code`
            import math
            import re

            CLINIC = [("A1", "Maria", "Lopez", "2015-03-12", "29201"), ("A2", "James", "O'Neil", "2016-07-04", "29205"),
                      ("A3", "Aisha", "Khan", "2015-11-30", "29209"), ("A4", "Chris", "Smith", "2016-01-15", "29210"),
                      ("A5", "Lee", "Wong", "2015-06-01", "29203")]
            REGISTRY = [("B1", "MARIA", "Lopez", "2015-03-12", "29201"), ("B2", "James", "ONeil", "2016-07-04", "29206"),
                        ("B3", "Aysha", "Khan", "2015-11-30", "29209"), ("B4", "Chris", "Smith", "2016-05-20", "29210"),
                        ("B5", "Lee", "Wong", "2015-06-10", "29203"), ("B6", "Sam", "Patel", "2015-03-12", "29201")]
            FIELDS = ["first", "last", "dob", "zip"]
            M = {"first": 0.95, "last": 0.95, "dob": 0.98, "zip": 0.90}
            U = {"first": 0.02, "last": 0.01, "dob": 0.003, "zip": 0.10}
            LINK, REVIEW = 12.0, 4.0

            def standardize(name):
                return re.sub(r"[^a-z]", "", name.lower())

            def edit_distance(a, b):
                prev = list(range(len(b) + 1))
                for i, ca in enumerate(a, start=1):
                    cur = [i]
                    for j, cb in enumerate(b, start=1):
                        cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
                    prev = cur
                return prev[-1]

            def compare(a, b):
                return {
                    "first": edit_distance(standardize(a[1]), standardize(b[1])) <= 1,
                    "last": edit_distance(standardize(a[2]), standardize(b[2])) <= 1,
                    "dob": a[3] == b[3],
                    "zip": a[4] == b[4],
                }

            def weight(agreement):
                return sum(math.log2(M[f] / U[f]) if agreement[f] else math.log2((1 - M[f]) / (1 - U[f])) for f in FIELDS)

            pairs = [(a, b) for a in CLINIC for b in REGISTRY if a[3][:4] == b[3][:4]]
            print(f"compared {len(pairs)} of {len(CLINIC) * len(REGISTRY)} pairs after blocking on birth year")
            scored = []
            for a, b in pairs:
                agreement = compare(a, b)
                scored.append((weight(agreement), a[0], b[0], [f for f in FIELDS if not agreement[f]]))
            counts = {"link": 0, "review": 0, "non-link": 0}
            for w, a, b, disagree in sorted(scored, key=lambda s: (-round(s[0], 9), s[1], s[2])):
                label = "link" if w >= LINK else "review" if w >= REVIEW else "non-link"
                counts[label] += 1
                if label != "non-link":
                    note = f" (disagree: {', '.join(disagree)})" if disagree else ""
                    print(f"{label} {a}-{b} weight {w:.2f}{note}")
            print(f"links {counts['link']}, clerical review {counts['review']}, non-links {counts['non-link']}")
          `,
        },
        r: {
          code: code`
            clinic <- data.frame(id = paste0("A", 1:5), first = c("Maria", "James", "Aisha", "Chris", "Lee"),
                                 last = c("Lopez", "O'Neil", "Khan", "Smith", "Wong"),
                                 dob = c("2015-03-12", "2016-07-04", "2015-11-30", "2016-01-15", "2015-06-01"),
                                 zip = c("29201", "29205", "29209", "29210", "29203"))
            registry <- data.frame(id = paste0("B", 1:6), first = c("MARIA", "James", "Aysha", "Chris", "Lee", "Sam"),
                                   last = c("Lopez", "ONeil", "Khan", "Smith", "Wong", "Patel"),
                                   dob = c("2015-03-12", "2016-07-04", "2015-11-30", "2016-05-20", "2015-06-10", "2015-03-12"),
                                   zip = c("29201", "29206", "29209", "29210", "29203", "29201"))
            fields <- c("first", "last", "dob", "zip")
            m <- c(first = 0.95, last = 0.95, dob = 0.98, zip = 0.90)
            u <- c(first = 0.02, last = 0.01, dob = 0.003, zip = 0.10)
            link_at <- 12; review_at <- 4

            standardize <- function(name) gsub("[^a-z]", "", tolower(name))
            edit_distance <- function(a, b) adist(a, b)[1, 1]
            compare <- function(a, b) {
              c(first = edit_distance(standardize(a$first), standardize(b$first)) <= 1,
                last = edit_distance(standardize(a$last), standardize(b$last)) <= 1,
                dob = a$dob == b$dob, zip = a$zip == b$zip)
            }
            weight <- function(agreement) sum(ifelse(agreement[fields], log2(m[fields] / u[fields]), log2((1 - m[fields]) / (1 - u[fields]))))

            scored <- data.frame(w = numeric(0), a = character(0), b = character(0), disagree = character(0))
            for (i in seq_len(nrow(clinic))) for (j in seq_len(nrow(registry))) {
              a <- clinic[i, ]; b <- registry[j, ]
              if (substr(a$dob, 1, 4) != substr(b$dob, 1, 4)) next
              agreement <- compare(a, b)
              scored[nrow(scored) + 1, ] <- list(weight(agreement), a$id, b$id, paste(fields[!agreement[fields]], collapse = ", "))
            }
            cat(sprintf("compared %d of %d pairs after blocking on birth year\n", nrow(scored), nrow(clinic) * nrow(registry)))
            scored <- scored[order(-round(scored$w, 9), scored$a, scored$b, method = "radix"), ]
            scored$label <- ifelse(scored$w >= link_at, "link", ifelse(scored$w >= review_at, "review", "non-link"))
            for (k in which(scored$label != "non-link")) {
              note <- if (nzchar(scored$disagree[k])) sprintf(" (disagree: %s)", scored$disagree[k]) else ""
              cat(sprintf("%s %s-%s weight %.2f%s\n", scored$label[k], scored$a[k], scored$b[k], scored$w[k], note))
            }
            cat(sprintf("links %d, clerical review %d, non-links %d\n",
                        sum(scored$label == "link"), sum(scored$label == "review"), sum(scored$label == "non-link")))
          `,
        },
        expectedOutput: code`
        compared 16 of 30 pairs after blocking on birth year
        link A1-B1 weight 23.66
        link A3-B3 weight 23.66
        link A2-B2 weight 17.32 (disagree: zip)
        review A4-B4 weight 9.67 (disagree: dob)
        review A5-B5 weight 9.67 (disagree: dob)
        links 3, clerical review 2, non-links 11
      `,
        tests: {
          python: code`
            def test_standardize_removes_case_and_punctuation():
                assert standardize("O'Neil") == standardize("ONEIL") == "oneil"

            def test_edit_distance_counts_single_edits():
                assert edit_distance("aisha", "aysha") == 1
                assert edit_distance("kitten", "sitting") == 3

            def test_full_agreement_beats_partial_agreement():
                full = weight({f: True for f in FIELDS})
                assert full > weight({"first": True, "last": True, "dob": True, "zip": False}) > LINK

            def test_blocking_skips_cross_year_pairs():
                assert len(pairs) == 16
          `,
          r: code`
            test_that("standardize removes case and punctuation", {
              expect_equal(standardize(c("O'Neil", "ONEIL")), c("oneil", "oneil"))
            })
            test_that("edit distance counts single edits", {
              expect_equal(edit_distance("aisha", "aysha"), 1)
              expect_equal(edit_distance("kitten", "sitting"), 3)
            })
            test_that("full agreement beats partial agreement", {
              full <- weight(c(first = TRUE, last = TRUE, dob = TRUE, zip = TRUE))
              partial <- weight(c(first = TRUE, last = TRUE, dob = TRUE, zip = FALSE))
              expect_gt(full, partial)
              expect_gt(partial, link_at)
            })
            test_that("blocking skips cross-year pairs", {
              expect_equal(nrow(scored), 16)
            })
          `,
        },
        eli5Trace: [
          "Only children born in the same year are compared, so 16 pairs are checked instead of 30.",
          "Maria, Aisha and James find their matches easily; James still links even though his ZIP code changed.",
          "Chris Smith with a different birthday and Lee Wong with two birthday digits swapped get the same middle score, so a person checks both.",
          "Every other pair scores far below zero and is rejected.",
        ],
        complexity: { time: "O(sum over blocks of |A_block| x |B_block| x name length^2)", space: "O(number of candidate pairs)", note: "Production tools use several blocking passes and vectorized comparisons." },
        edgeCases: [
          "A birth-year typo puts a true match in another block, where it is never compared: use a second blocking pass.",
          "Two clinic records can both score high against one registry record; enforce one-to-one assignment.",
          "Ties in weight are printed in id order in both languages.",
        ],
        incorrect: {
          language: "sql",
          code: "SELECT * FROM clinic c JOIN registry r\n  ON c.first_name = r.first_name AND c.last_name = r.last_name AND c.dob = r.dob;",
          whyWrong: "Exact joins miss every pair with case, punctuation or typing differences (MARIA, O'Neil, Aysha) and give no way to review uncertain pairs or measure error.",
          fix: "Standardize fields, block on reliable keys, compare with tolerant comparators, score pairs with Fellegi-Sunter weights, review the middle band and estimate linkage error.",
        },
        walkthrough: [
          { python: "def standardize", r: "standardize <- function", pythonLines: 2, rLines: 1, eli5: "Lowercase names and drop anything that is not a letter." },
          { python: "def edit_distance", r: "edit_distance <- function", pythonLines: 8, rLines: 1, eli5: "Count the fewest single-letter changes between two names; R's adist does the same calculation." },
          { python: "def weight", r: "weight <- function", pythonLines: 2, rLines: 1, eli5: "Add strong points for agreeing on rare fields and subtract points for disagreeing." },
          { python: "pairs = [(a, b)", r: "if (substr(a$dob, 1, 4)", pythonLines: 1, rLines: 1, eli5: "Only compare records born in the same year." },
        ],
      },
      flow: {
        title: "Link records without a shared ID",
        nodes: [
          node("standardize", "Standardize fields", 0, 100),
          node("block", "Block candidate pairs", 250, 100),
          node("score", "Fellegi-Sunter weights", 500, 100),
          node("review", "Review the middle band", 750, 100),
          node("errors", "Estimate linkage error", 750, 260),
        ],
        edges: [edge("standardize", "block"), edge("block", "score"), edge("score", "review"), edge("review", "errors")],
        steps: [
          step("standardize", "", "Clean names, dates and addresses the same way in both files."),
          step("standardize block", "standardize-block", "Compare only pairs that share a reliable key, using more than one pass."),
          step("block score", "block-score", "Weigh each agreement by how much more likely it is for true matches."),
          step("score review", "score-review", "Link high scores, reject low ones and have people review the middle."),
          step("review errors", "review-errors", "Estimate false and missed links, overall and by group."),
        ],
      },
      practice: [
        {
          id: "w11-link-weights",
          type: "recall",
          prompt: "Sex agrees for 99% of true matches and about 50% of random pairs. Birth date agrees for 98% of true matches and 0.3% of random pairs. Compare their agreement weights.",
          answer: "Sex: log2(0.99 / 0.5) = about 0.99. Birth date: log2(0.98 / 0.003) = about 8.35. Agreement on sex is weak evidence because random pairs often agree; birth date agreement is strong because random pairs rarely share it.",
          rubric: ["Formula log2(m/u)", "Correct values", "Interpretation of u"],
        },
        {
          id: "w11-link-bias",
          type: "case",
          prompt: "After linking birth records to vaccination records, coverage looks lower for Hispanic children. What linkage problem could cause this, and how do you check?",
          answer: "Names with accents, compound surnames or variable ordering may fail standardization or comparison more often, producing more missed links, which look like missing vaccinations. Check match rates and clerical review outcomes by group, review a sample of unlinked records, add rules for compound surnames and accents, and report coverage with sensitivity analyses for linkage error.",
          rubric: ["Differential missed links", "Group-wise match rates", "Better standardization", "Sensitivity analysis"],
        },
        {
          id: "w11-link-ppl",
          type: "design",
          prompt: "Two agencies cannot share names or birth dates but want to link records for a study. Outline an approach.",
          answer: "Use privacy-preserving record linkage: each agency standardizes identifiers the same way and encodes them (for example keyed hashes or Bloom-filter encodings with a secret key held by a trusted linkage unit), the linkage unit compares encodings and returns only linked pair IDs, and analysts receive de-identified data. Document governance, test error rates on a reviewed sample and assess re-identification risk of the encodings.",
          rubric: ["Shared standardization", "Keyed encoding and trusted third party", "Separation of identifiers from analysis data", "Error and security assessment"],
        },
      ],
      references: [
        { title: "Fellegi and Sunter (1969): A theory for record linkage, Journal of the American Statistical Association 64(328)" },
        { title: "Splink documentation (probabilistic record linkage)", url: "https://moj-analytical-services.github.io/splink/", versionSensitive: true },
        { title: "Enamorado, Fifield and Imai (2019): Using a probabilistic model to assist merging of large-scale administrative records, American Political Science Review 113(2)" },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w11-d02-health-data-standards",
      slug: "health-data-standards",
      title: "Health data standards: FHIR, LOINC, SNOMED CT and the OMOP model",
      domain: "data-engineering",
      roles: ["informatics-scientist", "public-health-data-scientist", "data-engineer"],
      difficulty: "intermediate",
      minutes: 50,
      prerequisites: ["w11-d01-etl-elt-cdc"],
      objectives: [
        "Explain what FHIR, LOINC, SNOMED CT, ICD-10-CM, RxNorm and UCUM each standardize",
        "Parse FHIR Observation resources from JSON, filter by status and normalize units",
        "Map source data into an OMOP-style table while keeping source codes and values for traceability",
      ],
      summary:
        "Clinical data arrive from many systems with different codes and units. Standards make them comparable: FHIR defines how resources such as Patient and Observation are exchanged as JSON over APIs; LOINC codes lab tests and measurements; SNOMED CT codes clinical findings; ICD-10-CM codes diagnoses for billing and statistics; RxNorm codes medications; UCUM codes units. Research networks map data into common data models such as OMOP so the same analysis runs at many sites.",
      eli5: {
        analogy:
          "Hospitals are like countries with different languages and measuring systems. One writes blood sugar in one unit and another in a different unit, and each names the test differently. Standards are the shared dictionary and the unit converter.",
        steps: [
          "Read each hospital's message in a shared format.",
          "Look up each test's shared code to know what it really is.",
          "Convert every value to the same unit.",
          "Write everything into one table with the same columns, and keep the original values in case someone needs to check.",
        ],
        analogyLimit:
          "Codes can be used inconsistently, local codes may have no clean match, and the same test can be coded several ways. Mapping is careful human work with review, not a one-time lookup.",
      },
      senior: {
        definition:
          "FHIR (HL7 Fast Healthcare Interoperability Resources) represents clinical data as resources (Patient, Encounter, Observation, Condition, MedicationRequest) exchanged as JSON or XML over REST; a Bundle groups resources. Observation.code is usually a LOINC coding, values use valueQuantity with UCUM units, and status values include final, amended, corrected, preliminary and entered-in-error. The OMOP Common Data Model stores measurements in a MEASUREMENT table with standard concept ids plus source values.",
        invariants: [
          "Keep source codes, units and values next to mapped values so every transformation can be traced.",
          "Exclude records with status entered-in-error, and decide explicitly how to treat preliminary results.",
          "Convert units with documented factors and check plausible ranges after conversion.",
          "Unmapped codes are counted and reviewed, never dropped silently.",
        ],
        mechanism: [
          "The bundle holds six Observations. One is entered-in-error and is excluded; one has a LOINC code (8867-4, heart rate) that this study does not map, so it is reported as unmapped.",
          "Two glucose results use different LOINC codes for different units: 2345-7 in mg/dL and 14749-6 in mmol/L. Dividing mg/dL by 18.016 puts both in mmol/L.",
          "Each kept result becomes a row with person, date, standard concept, value and unit, plus the source code and original value.",
          "SNOMED CT would code conditions such as diabetes with clinical detail, ICD-10-CM codes them for billing (E11.9 for type 2 diabetes without complications), and RxNorm normalizes drug names across pharmacy systems.",
          "Common data models such as OMOP (OHDSI) and PCORnet let a network run the same query at each site without moving patient-level data.",
        ],
        complexity: "O(resources) to parse and map; mapping tables are hash lookups. The real cost is building and reviewing mappings.",
        tradeoffs: [
          { option: "FHIR API extraction", choose: "Near-real-time access to specific resources, apps and bulk export (FHIR Bulk Data).", cost: "Implementations differ by vendor; profiles and extensions need checking." },
          { option: "OMOP common data model", choose: "Multi-site observational research with shared tools (OHDSI ATLAS, HADES).", cost: "Mapping effort and some loss of local detail; vocabulary updates need maintenance." },
          { option: "Local warehouse with source codes", choose: "Single-site operational analytics.", cost: "Analyses do not transfer across sites without remapping." },
        ],
        failureModes: [
          "Mixing mg/dL and mmol/L glucose values in one column.",
          "Keeping entered-in-error or duplicate preliminary results.",
          "Matching tests by display name text instead of codes.",
          "Dropping unmapped local codes, which silently removes whole test types or sites.",
        ],
        production:
          "Build mappings with clinical review, version them, and test with plausibility checks (value ranges by unit, counts by site and month). Run data quality frameworks such as the OHDSI Data Quality Dashboard after each load, monitor unmapped-code rates by site, and keep identifiers in secured layers with access controls and audit logs.",
        interviewAnswer:
          "I'd parse FHIR resources with their status, codes and units, exclude entered-in-error records, map LOINC codes to standard concepts, convert units with documented factors and keep source values for traceability. Unmapped codes are counted and reviewed. For multi-site research I'd load into OMOP so the same analysis runs everywhere, and run data quality checks on ranges, counts by site and mapping coverage after each load.",
      },
      implementation: {
        problem: "Parse a FHIR Bundle of Observations, exclude invalid statuses, map LOINC codes, convert glucose units and print OMOP-style rows.",
        input: "A FHIR Bundle with six Observation resources for two patients, using LOINC codes and UCUM units.",
        python: {
          code: code`
            import json

            BUNDLE = """
            {"resourceType": "Bundle", "type": "collection", "entry": [
              {"resource": {"resourceType": "Observation", "id": "o1", "status": "final", "subject": {"reference": "Patient/p1"},
                "code": {"coding": [{"system": "http://loinc.org", "code": "2345-7"}]}, "effectiveDateTime": "2026-03-02T08:15:00Z",
                "valueQuantity": {"value": 126, "unit": "mg/dL", "system": "http://unitsofmeasure.org", "code": "mg/dL"}}},
              {"resource": {"resourceType": "Observation", "id": "o2", "status": "final", "subject": {"reference": "Patient/p1"},
                "code": {"coding": [{"system": "http://loinc.org", "code": "4548-4"}]}, "effectiveDateTime": "2026-03-02T08:15:00Z",
                "valueQuantity": {"value": 7.1, "unit": "%", "system": "http://unitsofmeasure.org", "code": "%"}}},
              {"resource": {"resourceType": "Observation", "id": "o3", "status": "entered-in-error", "subject": {"reference": "Patient/p1"},
                "code": {"coding": [{"system": "http://loinc.org", "code": "2345-7"}]}, "effectiveDateTime": "2026-03-02T08:20:00Z",
                "valueQuantity": {"value": 612, "unit": "mg/dL", "system": "http://unitsofmeasure.org", "code": "mg/dL"}}},
              {"resource": {"resourceType": "Observation", "id": "o4", "status": "final", "subject": {"reference": "Patient/p2"},
                "code": {"coding": [{"system": "http://loinc.org", "code": "14749-6"}]}, "effectiveDateTime": "2026-03-05T09:40:00Z",
                "valueQuantity": {"value": 6.1, "unit": "mmol/L", "system": "http://unitsofmeasure.org", "code": "mmol/L"}}},
              {"resource": {"resourceType": "Observation", "id": "o5", "status": "amended", "subject": {"reference": "Patient/p2"},
                "code": {"coding": [{"system": "http://loinc.org", "code": "29463-7"}]}, "effectiveDateTime": "2026-03-05T09:45:00Z",
                "valueQuantity": {"value": 82, "unit": "kg", "system": "http://unitsofmeasure.org", "code": "kg"}}},
              {"resource": {"resourceType": "Observation", "id": "o6", "status": "final", "subject": {"reference": "Patient/p2"},
                "code": {"coding": [{"system": "http://loinc.org", "code": "8867-4"}]}, "effectiveDateTime": "2026-03-05T09:45:00Z",
                "valueQuantity": {"value": 71, "unit": "/min", "system": "http://unitsofmeasure.org", "code": "/min"}}}
            ]}
            """
            CONCEPTS = {"2345-7": "glucose", "14749-6": "glucose", "4548-4": "hemoglobin A1c", "29463-7": "body weight"}
            TARGET_UNIT = {"glucose": "mmol/L", "hemoglobin A1c": "%", "body weight": "kg"}
            CONVERT = {("glucose", "mg/dL"): 1 / 18.016}
            USABLE = {"final", "amended", "corrected"}

            def to_rows(bundle):
                rows, excluded, unmapped = [], [], []
                for entry in bundle["entry"]:
                    obs = entry["resource"]
                    if obs["resourceType"] != "Observation":
                        continue
                    if obs["status"] not in USABLE:
                        excluded.append(f"{obs['id']} ({obs['status']})")
                        continue
                    loinc = next(c["code"] for c in obs["code"]["coding"] if c["system"] == "http://loinc.org")
                    concept = CONCEPTS.get(loinc)
                    if concept is None:
                        unmapped.append(loinc)
                        continue
                    quantity = obs["valueQuantity"]
                    factor = CONVERT.get((concept, quantity["code"]), 1.0)
                    if factor == 1.0 and quantity["code"] != TARGET_UNIT[concept]:
                        raise ValueError(f"no conversion from {quantity['code']} for {concept}")
                    rows.append((obs["subject"]["reference"].split("/")[1], obs["effectiveDateTime"][:10], concept,
                                 quantity["value"] * factor, TARGET_UNIT[concept], loinc, quantity["value"], quantity["code"]))
                return sorted(rows), excluded, unmapped

            rows, excluded, unmapped = to_rows(json.loads(BUNDLE))
            print(f"kept {len(rows)}, excluded {', '.join(excluded)}, unmapped LOINC {', '.join(unmapped)}")
            for person, day, concept, value, unit, loinc, source_value, source_unit in rows:
                print(f"{person} {day} {concept}: {value:.2f} {unit} (source LOINC {loinc}, {source_value:g} {source_unit})")
          `,
        },
        r: {
          code: code`
            library(jsonlite)

            bundle_json <- '
            {"resourceType": "Bundle", "type": "collection", "entry": [
              {"resource": {"resourceType": "Observation", "id": "o1", "status": "final", "subject": {"reference": "Patient/p1"},
                "code": {"coding": [{"system": "http://loinc.org", "code": "2345-7"}]}, "effectiveDateTime": "2026-03-02T08:15:00Z",
                "valueQuantity": {"value": 126, "unit": "mg/dL", "system": "http://unitsofmeasure.org", "code": "mg/dL"}}},
              {"resource": {"resourceType": "Observation", "id": "o2", "status": "final", "subject": {"reference": "Patient/p1"},
                "code": {"coding": [{"system": "http://loinc.org", "code": "4548-4"}]}, "effectiveDateTime": "2026-03-02T08:15:00Z",
                "valueQuantity": {"value": 7.1, "unit": "%", "system": "http://unitsofmeasure.org", "code": "%"}}},
              {"resource": {"resourceType": "Observation", "id": "o3", "status": "entered-in-error", "subject": {"reference": "Patient/p1"},
                "code": {"coding": [{"system": "http://loinc.org", "code": "2345-7"}]}, "effectiveDateTime": "2026-03-02T08:20:00Z",
                "valueQuantity": {"value": 612, "unit": "mg/dL", "system": "http://unitsofmeasure.org", "code": "mg/dL"}}},
              {"resource": {"resourceType": "Observation", "id": "o4", "status": "final", "subject": {"reference": "Patient/p2"},
                "code": {"coding": [{"system": "http://loinc.org", "code": "14749-6"}]}, "effectiveDateTime": "2026-03-05T09:40:00Z",
                "valueQuantity": {"value": 6.1, "unit": "mmol/L", "system": "http://unitsofmeasure.org", "code": "mmol/L"}}},
              {"resource": {"resourceType": "Observation", "id": "o5", "status": "amended", "subject": {"reference": "Patient/p2"},
                "code": {"coding": [{"system": "http://loinc.org", "code": "29463-7"}]}, "effectiveDateTime": "2026-03-05T09:45:00Z",
                "valueQuantity": {"value": 82, "unit": "kg", "system": "http://unitsofmeasure.org", "code": "kg"}}},
              {"resource": {"resourceType": "Observation", "id": "o6", "status": "final", "subject": {"reference": "Patient/p2"},
                "code": {"coding": [{"system": "http://loinc.org", "code": "8867-4"}]}, "effectiveDateTime": "2026-03-05T09:45:00Z",
                "valueQuantity": {"value": 71, "unit": "/min", "system": "http://unitsofmeasure.org", "code": "/min"}}}
            ]}
            '
            concepts <- c("2345-7" = "glucose", "14749-6" = "glucose", "4548-4" = "hemoglobin A1c", "29463-7" = "body weight")
            target_unit <- c("glucose" = "mmol/L", "hemoglobin A1c" = "%", "body weight" = "kg")
            usable <- c("final", "amended", "corrected")

            conversion <- function(concept, unit) {
              if (concept == "glucose" && unit == "mg/dL") return(1 / 18.016)
              if (unit != target_unit[[concept]]) stop(sprintf("no conversion from %s for %s", unit, concept))
              1
            }
            to_rows <- function(bundle) {
              rows <- data.frame(person = character(0), day = character(0), concept = character(0), value = numeric(0),
                                 unit = character(0), loinc = character(0), source_value = numeric(0), source_unit = character(0))
              excluded <- character(0); unmapped <- character(0)
              for (entry in bundle$entry) {
                obs <- entry$resource
                if (obs$resourceType != "Observation") next
                if (!(obs$status %in% usable)) { excluded <- c(excluded, sprintf("%s (%s)", obs$id, obs$status)); next }
                codes <- Filter(function(cd) cd$system == "http://loinc.org", obs$code$coding)
                loinc <- codes[[1]]$code
                if (!(loinc %in% names(concepts))) { unmapped <- c(unmapped, loinc); next }
                concept <- concepts[[loinc]]
                q <- obs$valueQuantity
                rows[nrow(rows) + 1, ] <- list(sub("^Patient/", "", obs$subject$reference), substr(obs$effectiveDateTime, 1, 10), concept,
                                               q$value * conversion(concept, q$code), target_unit[[concept]], loinc, q$value, q$code)
              }
              list(rows = rows[order(rows$person, rows$day, rows$concept, method = "radix"), ], excluded = excluded, unmapped = unmapped)
            }

            out <- to_rows(fromJSON(bundle_json, simplifyVector = FALSE))
            cat(sprintf("kept %d, excluded %s, unmapped LOINC %s\n", nrow(out$rows), paste(out$excluded, collapse = ", "), paste(out$unmapped, collapse = ", ")))
            r <- out$rows
            for (k in seq_len(nrow(r))) {
              cat(sprintf("%s %s %s: %.2f %s (source LOINC %s, %s %s)\n", r$person[k], r$day[k], r$concept[k], r$value[k], r$unit[k],
                          r$loinc[k], format(r$source_value[k]), r$source_unit[k]))
            }
          `,
          packages: ["jsonlite"],
        },
        expectedOutput: code`
        kept 4, excluded o3 (entered-in-error), unmapped LOINC 8867-4
        p1 2026-03-02 glucose: 6.99 mmol/L (source LOINC 2345-7, 126 mg/dL)
        p1 2026-03-02 hemoglobin A1c: 7.10 % (source LOINC 4548-4, 7.1 %)
        p2 2026-03-05 body weight: 82.00 kg (source LOINC 29463-7, 82 kg)
        p2 2026-03-05 glucose: 6.10 mmol/L (source LOINC 14749-6, 6.1 mmol/L)
      `,
        tests: {
          python: code`
            def test_glucose_conversion_factor():
                assert abs(180.16 * CONVERT[("glucose", "mg/dL")] - 10) < 1e-12

            def test_entered_in_error_is_excluded():
                assert all(row[3] < 100 for row in rows) and excluded == ["o3 (entered-in-error)"]

            def test_unmapped_codes_are_reported():
                assert unmapped == ["8867-4"]

            def test_unknown_unit_raises():
                bad = {"entry": [{"resource": {"resourceType": "Observation", "id": "x", "status": "final",
                       "subject": {"reference": "Patient/p9"}, "code": {"coding": [{"system": "http://loinc.org", "code": "29463-7"}]},
                       "effectiveDateTime": "2026-01-01", "valueQuantity": {"value": 180, "unit": "lb", "code": "[lb_av]"}}}]}
                try:
                    to_rows(bad)
                    assert False, "expected ValueError"
                except ValueError:
                    pass
          `,
          r: code`
            test_that("the glucose conversion factor is right", {
              expect_equal(180.16 * conversion("glucose", "mg/dL"), 10)
            })
            test_that("entered-in-error records are excluded", {
              expect_equal(out$excluded, "o3 (entered-in-error)")
              expect_true(all(out$rows$value < 100))
            })
            test_that("unmapped codes are reported", {
              expect_equal(out$unmapped, "8867-4")
            })
            test_that("an unknown unit raises an error", {
              expect_error(conversion("body weight", "[lb_av]"))
            })
          `,
        },
        eli5Trace: [
          "Six test results arrive; one was marked as a mistake and is dropped, and one is a heart rate this study does not use.",
          "Patient p1's blood sugar is 126 in the American unit, which is about 6.99 in the international unit used for everyone.",
          "Patient p2's blood sugar already arrived in the international unit, so it stays 6.10.",
          "Every row keeps the original code and value, so anyone can check how it was converted.",
        ],
        complexity: { time: "O(resources)", space: "O(resources)", note: "Real pipelines use FHIR Bulk Data export and vocabulary tables with millions of concepts." },
        edgeCases: [
          "A unit without a known conversion raises an error instead of storing a wrong value, which the last test checks.",
          "Amended results are kept as the latest valid value; preliminary results would need an explicit rule.",
          "Rows are sorted by person, date and concept in both languages so output order is stable.",
        ],
        incorrect: {
          language: "python",
          code: "glucose = [o['valueQuantity']['value'] for o in observations if 'glucose' in o['code'].get('text', '').lower()]",
          whyWrong: "It matches tests by free-text names, mixes mg/dL and mmol/L values and keeps entered-in-error results, so averages are meaningless.",
          fix: "Select by LOINC codes, exclude invalid statuses, convert units with documented factors and keep source values for audit.",
        },
        walkthrough: [
          { python: "if obs[\"status\"] not in USABLE:", r: "if (!(obs$status %in% usable))", pythonLines: 3, rLines: 1, eli5: "Skip results that were withdrawn or not final, and remember why." },
          { python: "loinc = next(", r: "codes <- Filter(", pythonLines: 5, rLines: 3, eli5: "Find the LOINC code and look up what the study calls it; report codes with no match." },
          { python: "factor = CONVERT.get(", r: "conversion <- function", pythonLines: 3, rLines: 5, eli5: "Convert units with a known factor, and stop if a unit has no known conversion." },
          { python: "rows.append((", r: "rows[nrow(rows) + 1, ]", pythonLines: 2, rLines: 2, eli5: "Write a standard row that keeps the original code, value and unit next to the converted value." },
        ],
      },
      flow: {
        title: "From FHIR messages to research tables",
        nodes: [
          node("extract", "FHIR resources", 0, 100),
          node("filter", "Status and duplicates", 250, 100),
          node("map", "Map codes to concepts", 500, 100),
          node("units", "Normalize units", 750, 100),
          node("cdm", "OMOP rows with sources", 750, 260),
        ],
        edges: [edge("extract", "filter"), edge("filter", "map"), edge("map", "units"), edge("units", "cdm")],
        steps: [
          step("extract", "", "Pull resources through a FHIR API or bulk export."),
          step("extract filter", "extract-filter", "Drop entered-in-error records and decide how to handle preliminary ones."),
          step("filter map", "filter-map", "Map LOINC and other source codes to standard concepts; count what does not map."),
          step("map units", "map-units", "Convert units with documented factors and check plausible ranges."),
          step("units cdm", "units-cdm", "Load common-data-model rows that keep source values for audit."),
        ],
      },
      practice: [
        {
          id: "w11-std-which",
          type: "recall",
          prompt: "Match each standard to what it codes: LOINC, SNOMED CT, ICD-10-CM, RxNorm, UCUM, FHIR.",
          answer: "LOINC: lab tests and clinical measurements. SNOMED CT: clinical concepts such as findings, disorders and procedures. ICD-10-CM: diagnoses for billing and statistics in the U.S. RxNorm: clinical drugs and ingredients. UCUM: units of measure. FHIR: the format and API for exchanging resources, which carry those codes.",
          rubric: ["Six correct matches", "FHIR is exchange, not terminology"],
        },
        {
          id: "w11-std-drift",
          type: "case",
          prompt: "After a lab system upgrade at one site, average HbA1c in your research network drops sharply at that site. How do you investigate?",
          answer: "Check whether the site started sending a new local or LOINC code that is unmapped (so values disappeared), changed units (for example mmol/mol IFCC units instead of %), or changed status handling. Compare counts and value distributions by code, unit and month for that site, fix mappings or conversions, and reload with data quality checks that alert on such shifts.",
          rubric: ["New codes or unmapped values", "Unit change", "Counts and distributions by code and month", "Monitoring"],
        },
        {
          id: "w11-std-design",
          type: "design",
          prompt: "Design the data pipeline for a three-hospital study of blood pressure control using EHR data.",
          answer: "Agree a common data model (OMOP or PCORnet), extract via FHIR Bulk Data or site warehouses, map blood pressure LOINC codes and local codes with clinical review, standardize units and positions, exclude invalid statuses, de-duplicate repeated readings, run data quality checks by site and month, keep source values, and run the analysis as shared code at each site, returning aggregate results if data cannot leave sites. Cover IRB approval, data use agreements and access controls.",
          rubric: ["Common data model", "Code and unit mapping", "Quality checks by site", "Distributed analysis and governance"],
        },
      ],
      references: [
        { title: "HL7 FHIR R4: Observation resource", url: "https://hl7.org/fhir/R4/observation.html", versionSensitive: true },
        { title: "LOINC: Logical Observation Identifiers Names and Codes", url: "https://loinc.org/", versionSensitive: true },
        { title: "OHDSI: The Book of OHDSI (OMOP Common Data Model)", url: "https://ohdsi.github.io/TheBookOfOhdsi/", versionSensitive: true },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w11-d04-computable-phenotypes",
      slug: "computable-phenotypes",
      title: "Computable phenotypes: defining cases from EHR codes, medications and labs",
      domain: "analytics",
      roles: ["informatics-scientist", "public-health-data-scientist", "data-scientist"],
      difficulty: "intermediate",
      minutes: 50,
      prerequisites: ["w11-d02-health-data-standards", "w07-d03-classification-metrics"],
      objectives: [
        "Write a rule-based phenotype that combines repeated diagnosis codes, medications, lab values and exclusions",
        "Validate a phenotype against chart review with PPV, sensitivity and specificity, and explain how validation samples are drawn",
        "Explain why a single diagnosis code is a poor case definition and how phenotype choice changes prevalence estimates",
      ],
      summary:
        "Electronic health records were built for care and billing, not research. A single diagnosis code may be a rule-out, a billing artifact or a copy-forward from an old note. A computable phenotype is an explicit algorithm that combines evidence (codes on separate dates, medications, lab results, exclusions) to classify patients, validated against expert chart review and shared so other sites can run it.",
      eli5: {
        analogy:
          "To decide whether a student really plays the violin, one mention in a school form is not enough. Seeing it twice on different days, or seeing a violin teacher on their schedule, or hearing them play makes you much more sure.",
        steps: [
          "Look for the diagnosis written on at least two different days.",
          "If it appears once, look for supporting evidence: a diabetes medicine or a high blood-sugar test.",
          "Leave out patients whose records point mostly to a different condition, such as type 1 diabetes.",
          "Ask experts to read a sample of charts and count how often the rule is right.",
        ],
        analogyLimit:
          "Records only show what was measured and written down. People without regular care, or who were never tested, can be missed by any rule, which is why phenotypes are validated in the population where they will be used.",
      },
      senior: {
        definition:
          "A computable phenotype is a reproducible algorithm over structured (and sometimes text) EHR data that assigns case, control or unknown status. Validation compares it with a reference standard, usually expert chart review, reporting PPV = TP / (TP + FP), sensitivity = TP / (TP + FN) and specificity = TN / (TN + FP). Shared definitions are published in libraries such as PheKB.",
        invariants: [
          "Every component (code lists with versions, time windows, lab thresholds, exclusions) is explicit and versioned.",
          "Validation samples are drawn with known probabilities: PPV from a sample of flagged patients, sensitivity requires sampling non-flagged patients too.",
          "Chart reviewers follow a written protocol and their agreement is measured.",
          "A phenotype validated at one site or period must be re-checked when moved to another.",
        ],
        mechanism: [
          "Ten patients have diagnosis codes, medications and HbA1c results, plus a chart-review label for type 2 diabetes.",
          "The naive rule 'any E11 code' flags 7 patients but includes a rule-out visit (P03), a duplicate code on one day (P08) and a patient on metformin for another reason (P10): PPV 0.57, sensitivity 0.80.",
          "The phenotype requires E11 codes on two dates, or one code with a diabetes drug or HbA1c of at least 6.5%, or two high HbA1c results without a code, and excludes patients whose type 1 codes outnumber type 2 codes. It flags 6 with PPV 0.83 and sensitivity 1.00.",
          "Prevalence estimates move with the definition: 0.70 with any code, 0.60 with the phenotype, 0.50 by chart review, so the definition is part of the result.",
          "P10 remains a false positive (one rule-out code plus metformin for another indication), a reminder that rules trade sensitivity for PPV and need validation in each population.",
        ],
        complexity: "O(rows) with grouping by patient; phenotype libraries run as SQL over a common data model.",
        tradeoffs: [
          { option: "Single diagnosis code", choose: "Quick screening counts where precision matters little.", cost: "Low PPV from rule-outs, billing artifacts and coding errors." },
          { option: "Rule-based multi-component phenotype", choose: "Transparent case definitions for research and surveillance.", cost: "Effort to build and validate; misses patients without the required evidence." },
          { option: "Machine-learned phenotype (including notes)", choose: "Complex conditions with many weak signals and labeled charts available.", cost: "Needs labeled data, is harder to transport and explain, and can encode access differences." },
        ],
        failureModes: [
          "Using one diagnosis code as a case definition.",
          "Counting duplicate codes from one encounter as two independent pieces of evidence.",
          "Validating PPV only, then claiming the phenotype finds all cases.",
          "Ignoring that people with less access to care have fewer codes and labs, so phenotypes miss them more often.",
        ],
        production:
          "Publish the phenotype with versioned code lists, time windows and thresholds, implement it as SQL over a common data model, validate with chart review on a probability sample with measured reviewer agreement, and report PPV, sensitivity and their variation by site and demographic group. Re-validate after coding system changes such as new ICD versions.",
        interviewAnswer:
          "I avoid single-code definitions. A phenotype combines codes on separate dates, medications and labs, with exclusions for competing conditions, all versioned. I validate against chart review using a probability sample and a written protocol, reporting PPV and, with sampling of non-flagged patients, sensitivity, and I check performance by site and group because access to care changes how much evidence exists. Prevalence depends on the definition, so I report it with the phenotype.",
      },
      implementation: {
        problem: "Apply a naive single-code rule and a multi-component type 2 diabetes phenotype, and validate both against chart review.",
        input: "Diagnosis codes with dates, medications and HbA1c results for ten patients, plus chart-review labels.",
        python: {
          code: code`
            DIAGNOSES = [
                ("P01", "E11.9", "2025-01-10"), ("P01", "E11.9", "2025-06-02"), ("P02", "E11.9", "2025-03-01"),
                ("P03", "E11.9", "2025-02-11"), ("P04", "R73.03", "2025-04-18"), ("P05", "E10.9", "2025-01-22"),
                ("P05", "E10.9", "2025-07-09"), ("P07", "E11.65", "2025-05-30"), ("P08", "E11.9", "2025-08-14"),
                ("P08", "E11.9", "2025-08-14"), ("P09", "E11.9", "2025-02-03"), ("P09", "E11.9", "2025-09-12"),
                ("P09", "E10.9", "2025-05-06"), ("P10", "E11.9", "2025-03-27"),
            ]
            MEDICATIONS = [("P02", "metformin"), ("P04", "metformin"), ("P05", "insulin glargine"), ("P10", "metformin")]
            HBA1C = [("P03", "2025-02-11", 5.6), ("P04", "2025-04-18", 6.1), ("P06", "2025-01-15", 7.4),
                     ("P06", "2025-08-20", 7.1), ("P07", "2025-05-30", 6.8)]
            CHART = {"P01": 1, "P02": 1, "P03": 0, "P04": 0, "P05": 0, "P06": 1, "P07": 1, "P08": 0, "P09": 1, "P10": 0}
            DIABETES_DRUGS = {"metformin", "insulin glargine", "glipizide", "sitagliptin"}

            def any_code(pid):
                return int(any(p == pid and code.startswith("E11") for p, code, _ in DIAGNOSES))

            def phenotype(pid):
                t2_dates = {d for p, code, d in DIAGNOSES if p == pid and code.startswith("E11")}
                t2_count = sum(1 for p, code, _ in DIAGNOSES if p == pid and code.startswith("E11"))
                t1_count = sum(1 for p, code, _ in DIAGNOSES if p == pid and code.startswith("E10"))
                if t1_count > t2_count:
                    return 0
                on_drug = any(p == pid and drug in DIABETES_DRUGS for p, drug in MEDICATIONS)
                high_a1c_dates = {d for p, d, value in HBA1C if p == pid and value >= 6.5}
                if len(t2_dates) >= 2:
                    return 1
                if len(t2_dates) == 1 and (on_drug or high_a1c_dates):
                    return 1
                return int(not t2_dates and len(high_a1c_dates) >= 2)

            def validate(rule):
                flags = {pid: rule(pid) for pid in sorted(CHART)}
                tp = sum(flags[p] and CHART[p] for p in flags)
                fp = sum(flags[p] and not CHART[p] for p in flags)
                fn = sum(not flags[p] and CHART[p] for p in flags)
                tn = len(flags) - tp - fp - fn
                return flags, tp / (tp + fp), tp / (tp + fn), tn / (tn + fp)

            for name, rule in [("any type 2 code", any_code), ("phenotype", phenotype)]:
                flags, ppv, sens, spec = validate(rule)
                wrong = [p for p in flags if flags[p] != CHART[p]]
                print(f"{name}: flagged {sum(flags.values())} of {len(flags)}, PPV {ppv:.2f}, sensitivity {sens:.2f}, specificity {spec:.2f}, misclassified {', '.join(wrong)}")
            print(f"prevalence: any code {sum(map(any_code, CHART)) / len(CHART):.2f}, phenotype {sum(map(phenotype, CHART)) / len(CHART):.2f}, chart review {sum(CHART.values()) / len(CHART):.2f}")
          `,
        },
        r: {
          code: code`
            diagnoses <- data.frame(
              pid = c("P01", "P01", "P02", "P03", "P04", "P05", "P05", "P07", "P08", "P08", "P09", "P09", "P09", "P10"),
              code = c("E11.9", "E11.9", "E11.9", "E11.9", "R73.03", "E10.9", "E10.9", "E11.65", "E11.9", "E11.9", "E11.9", "E11.9", "E10.9", "E11.9"),
              date = c("2025-01-10", "2025-06-02", "2025-03-01", "2025-02-11", "2025-04-18", "2025-01-22", "2025-07-09", "2025-05-30",
                       "2025-08-14", "2025-08-14", "2025-02-03", "2025-09-12", "2025-05-06", "2025-03-27"))
            medications <- data.frame(pid = c("P02", "P04", "P05", "P10"), drug = c("metformin", "metformin", "insulin glargine", "metformin"))
            hba1c <- data.frame(pid = c("P03", "P04", "P06", "P06", "P07"),
                                date = c("2025-02-11", "2025-04-18", "2025-01-15", "2025-08-20", "2025-05-30"),
                                value = c(5.6, 6.1, 7.4, 7.1, 6.8))
            chart <- c(P01 = 1, P02 = 1, P03 = 0, P04 = 0, P05 = 0, P06 = 1, P07 = 1, P08 = 0, P09 = 1, P10 = 0)
            diabetes_drugs <- c("metformin", "insulin glargine", "glipizide", "sitagliptin")

            any_code <- function(pid) as.integer(any(diagnoses$pid == pid & startsWith(diagnoses$code, "E11")))
            phenotype <- function(pid) {
              mine <- diagnoses[diagnoses$pid == pid, ]
              t2 <- startsWith(mine$code, "E11")
              t2_dates <- unique(mine$date[t2])
              if (sum(startsWith(mine$code, "E10")) > sum(t2)) return(0L)
              on_drug <- any(medications$pid == pid & medications$drug %in% diabetes_drugs)
              high_a1c_dates <- unique(hba1c$date[hba1c$pid == pid & hba1c$value >= 6.5])
              if (length(t2_dates) >= 2) return(1L)
              if (length(t2_dates) == 1 && (on_drug || length(high_a1c_dates) > 0)) return(1L)
              as.integer(length(t2_dates) == 0 && length(high_a1c_dates) >= 2)
            }
            validate <- function(rule) {
              ids <- sort(names(chart), method = "radix")
              flags <- setNames(sapply(ids, rule), ids)
              truth <- chart[ids]
              tp <- sum(flags == 1 & truth == 1); fp <- sum(flags == 1 & truth == 0)
              fn <- sum(flags == 0 & truth == 1); tn <- sum(flags == 0 & truth == 0)
              list(flags = flags, ppv = tp / (tp + fp), sens = tp / (tp + fn), spec = tn / (tn + fp), wrong = ids[flags != truth])
            }

            rules <- list("any type 2 code" = any_code, "phenotype" = phenotype)
            for (name in names(rules)) {
              v <- validate(rules[[name]])
              cat(sprintf("%s: flagged %d of %d, PPV %.2f, sensitivity %.2f, specificity %.2f, misclassified %s\n",
                          name, sum(v$flags), length(v$flags), v$ppv, v$sens, v$spec, paste(v$wrong, collapse = ", ")))
            }
            cat(sprintf("prevalence: any code %.2f, phenotype %.2f, chart review %.2f\n",
                        mean(sapply(names(chart), any_code)), mean(sapply(names(chart), phenotype)), mean(chart)))
          `,
        },
        expectedOutput: code`
        any type 2 code: flagged 7 of 10, PPV 0.57, sensitivity 0.80, specificity 0.40, misclassified P03, P06, P08, P10
        phenotype: flagged 6 of 10, PPV 0.83, sensitivity 1.00, specificity 0.80, misclassified P10
        prevalence: any code 0.70, phenotype 0.60, chart review 0.50
      `,
        tests: {
          python: code`
            def test_duplicate_codes_on_one_day_are_not_two_dates():
                assert any_code("P08") == 1 and phenotype("P08") == 0

            def test_type_one_dominant_patients_are_excluded():
                assert phenotype("P05") == 0

            def test_two_high_a1c_results_without_a_code_count():
                assert phenotype("P06") == 1

            def test_phenotype_improves_ppv():
                assert validate(phenotype)[1] > validate(any_code)[1]
          `,
          r: code`
            test_that("duplicate codes on one day are not two dates", {
              expect_equal(any_code("P08"), 1)
              expect_equal(phenotype("P08"), 0)
            })
            test_that("type 1 dominant patients are excluded", {
              expect_equal(phenotype("P05"), 0)
            })
            test_that("two high HbA1c results without a code count", {
              expect_equal(phenotype("P06"), 1)
            })
            test_that("the phenotype improves PPV", {
              expect_gt(validate(phenotype)$ppv, validate(any_code)$ppv)
            })
          `,
        },
        eli5Trace: [
          "Counting anyone with a single type 2 diabetes code flags seven of ten patients, but three of them do not have diabetes when experts read the charts.",
          "The stricter rule asks for two different visit dates, or one code plus a diabetes medicine or a high blood-sugar test, and it also catches a patient who was never coded but had two high test results.",
          "It flags six patients and only one is wrong: a patient given metformin for another reason after one rule-out code.",
          "The share of patients with diabetes is 70%, 60% or 50% depending on the definition, so the definition must be reported with the number.",
        ],
        complexity: { time: "O(rows) per patient with grouped data", space: "O(patients)", note: "In a warehouse this is one SQL query with GROUP BY patient and conditional counts." },
        edgeCases: [
          "Two identical codes on the same date count as one date, which the first test checks.",
          "A patient with both type 1 and type 2 codes is kept only if type 2 codes are at least as frequent.",
          "A patient with no codes is a case only with two high HbA1c results.",
        ],
        incorrect: {
          language: "sql",
          code: "SELECT COUNT(DISTINCT patient_id) * 1.0 / (SELECT COUNT(*) FROM patients)\nFROM diagnoses WHERE icd10 LIKE 'E11%';",
          whyWrong: "One code can be a rule-out, a billing artifact or a coding error, so the estimate mixes true cases with false positives and misses uncoded patients; no validation backs the number.",
          fix: "Use a multi-component phenotype with repeated codes on separate dates, medications, labs and exclusions, validate it against chart review, and report prevalence together with the definition.",
        },
        walkthrough: [
          { python: "def phenotype", r: "phenotype <- function", pythonLines: 4, rLines: 4, eli5: "Gather the patient's type 2 dates and check that type 1 codes do not outnumber type 2 codes." },
          { python: "on_drug = any(", r: "on_drug <- any(", pythonLines: 2, rLines: 2, eli5: "Look for supporting evidence: a diabetes medicine or high HbA1c on any date." },
          { python: "if len(t2_dates) >= 2:", r: "if (length(t2_dates) >= 2)", pythonLines: 5, rLines: 3, eli5: "Call it a case with two coded dates, one coded date plus support, or two high results without a code." },
          { python: "def validate", r: "validate <- function", pythonLines: 7, rLines: 7, eli5: "Compare every flag with chart review and compute PPV, sensitivity and specificity." },
        ],
      },
      flow: {
        title: "From EHR evidence to a validated case definition",
        nodes: [
          node("define", "Clinical definition", 0, 100),
          node("components", "Codes, drugs, labs, exclusions", 250, 100),
          node("rule", "Versioned algorithm", 500, 100),
          node("review", "Chart review sample", 750, 100),
          node("report", "PPV, sensitivity by site", 750, 260),
        ],
        edges: [edge("define", "components"), edge("components", "rule"), edge("rule", "review"), edge("review", "report")],
        steps: [
          step("define", "", "Agree the clinical definition with clinicians."),
          step("define components", "define-components", "List codes with versions, medications, lab thresholds and exclusions."),
          step("components rule", "components-rule", "Combine them into a versioned algorithm with time windows."),
          step("rule review", "rule-review", "Validate against expert chart review on a probability sample."),
          step("review report", "review-report", "Report PPV and sensitivity, by site and group, with the definition."),
        ],
      },
      practice: [
        {
          id: "w11-pheno-sensitivity",
          type: "recall",
          prompt: "You reviewed 200 charts of patients your phenotype flagged and found PPV 0.92. Why can you not report sensitivity from this sample?",
          answer: "Sensitivity needs the true cases the phenotype missed, and those are among the non-flagged patients, which were not reviewed. Draw a probability sample of non-flagged patients (often stratified toward those with some evidence), review them, and weight the results back to the population.",
          rubric: ["Missed cases are among non-flagged", "Sample non-flagged patients", "Weighting"],
        },
        {
          id: "w11-pheno-equity",
          type: "case",
          prompt: "Your asthma phenotype requires two outpatient asthma codes. Validation shows lower sensitivity for uninsured patients. Why, and what do you do?",
          answer: "Uninsured patients have fewer outpatient visits and use emergency care more, so they accumulate fewer qualifying codes. Add other evidence (emergency visits with asthma codes, rescue inhaler fills, documented spirometry), validate by insurance group, and report results with the phenotype's differential sensitivity as a limitation.",
          rubric: ["Differential health care use", "Broaden evidence", "Validate by group", "Report limitation"],
        },
        {
          id: "w11-pheno-port",
          type: "design",
          prompt: "A phenotype from another health system performs well there. How do you bring it to your site?",
          answer: "Translate code lists to your vocabulary versions (ideally via a common data model), check local practices (lab units, local drug codes, documentation habits), run it and compare counts and characteristics with expectations, validate on a local chart-review sample, adjust if needed, and publish the local version with changes and performance.",
          rubric: ["Vocabulary and CDM", "Local practice differences", "Local validation", "Version and publish"],
        },
      ],
      references: [
        { title: "PheKB: a knowledgebase for discovering phenotypes from electronic medical records", url: "https://phekb.org/", versionSensitive: true },
        { title: "Richesson et al. (2013): Electronic health records based phenotyping in next-generation clinical trials: a perspective from the NIH Health Care Systems Collaboratory, JAMIA 20(e2)" },
        { title: "CMS: ICD-10-CM code set", url: "https://www.cms.gov/medicare/coding-billing/icd-10-codes", versionSensitive: true },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w11-d05-research-data-management",
      slug: "research-data-management",
      title: "Research data management: data dictionaries, validation queries and reproducible records",
      domain: "data-engineering",
      roles: ["informatics-scientist", "public-health-data-scientist", "social-data-scientist", "people-data-scientist", "data-analyst", "data-engineer"],
      difficulty: "beginner",
      minutes: 50,
      prerequisites: ["w11-d04-data-quality-orchestration", "w06-d01-data-quality-eda"],
      objectives: [
        "Write a data dictionary with types, ranges, choices, required flags and branching logic, and validate records against it",
        "Generate data queries for missing, invalid, out-of-range, duplicate and cross-field problems",
        "Explain audit trails, versioned raw data, consent scope, de-identification and data sharing plans in a research study",
      ],
      summary:
        "Research data are only as trustworthy as their management. A data dictionary (codebook) defines every variable: type, allowed values, ranges, whether it is required and when it should appear. Validation turns those rules into queries that data managers resolve with sites. Raw data stay read-only, every change is logged, analyses run from scripts, and consent, IRB approval and data sharing plans set what can be done with the data.",
      eli5: {
        analogy:
          "A recipe card says each ingredient's amount and unit. Checking a shopping list against the card catches '12 kilograms of salt', a missing egg and a question about frosting answered for a cake that has none.",
        steps: [
          "Write down every question: what kind of answer, which values are allowed and whether it is required.",
          "Note which questions only apply after a certain answer, like 'age when asthma started' only if the child has asthma.",
          "Check each record against the rules and list every problem as a question for the site.",
          "Never edit the original answers quietly: record what changed, who changed it and why.",
        ],
        analogyLimit:
          "Rules catch impossible values, not plausible wrong ones. A wrong but allowed answer, such as a mistyped age within range, needs source checks, double entry or monitoring visits.",
      },
      senior: {
        definition:
          "A data dictionary lists each field's name, label, type (text, integer, date, choice), validation range, choices with codes, required flag and branching logic (show the field only when a condition holds), as in REDCap. Validation produces queries: missing required values, type errors, out-of-range values, invalid codes, branching violations, duplicate identifiers and cross-field inconsistencies.",
        invariants: [
          "Raw exports are stored read-only with checksums; cleaning happens in versioned scripts that produce derived files.",
          "Every correction is traceable: original value, new value, who, when and why (an audit trail).",
          "Codes in the dictionary match the data exactly, including how missing values are represented.",
          "Data use stays within consent and IRB approval; identifiers are separated from analysis data.",
        ],
        mechanism: [
          "The dictionary defines six fields, including age_months (0 to 72) and asthma_age, which is required only when asthma = 1.",
          "Record 1002 has an impossible date (month 13). Record 1003 has age 85 months, sex coded 3 and asthma = 1 with no onset age.",
          "Record 1004 is missing age and has an onset age although asthma = 0, a branching violation that often means the parent answer is wrong.",
          "A second row reuses ID 1003, and its onset age (30 months) is after the child's current age (29 months), a cross-field check no single-field rule would catch.",
          "Eight queries go back to sites; two of six records are clean. Resolutions are logged, the raw export stays unchanged and the cleaning script is re-run.",
        ],
        complexity: "O(records x fields) for field rules, O(records) with a hash set for duplicate IDs.",
        tradeoffs: [
          { option: "Validation at data entry (REDCap rules)", choose: "Prospective studies with sites entering data.", cost: "Rules must be set before launch; some checks need data from several forms." },
          { option: "Batch validation scripts", choose: "Cross-form, cross-visit and cross-site checks on exports.", cost: "Problems are found later, after participants have left." },
          { option: "Source data verification and monitoring", choose: "Trials and high-stakes outcomes.", cost: "Expensive; usually done on a risk-based sample." },
        ],
        failureModes: [
          "Fixing values directly in the raw file with no record of what changed.",
          "Coding missing as 0 or 99 in some sites and blank in others.",
          "Dropping branching fields without checking whether the parent answer was wrong.",
          "Sharing data beyond what participants consented to, or with identifiers attached.",
        ],
        production:
          "Version the data dictionary with the protocol, enforce rules at entry where possible, run batch validation on each export with a query log, keep raw data read-only with checksums, generate analysis files from scripts under version control, and document everything in a data management plan. Follow funder sharing requirements (for example the NIH Data Management and Sharing Policy) and FAIR principles, with de-identification and data use agreements.",
        interviewAnswer:
          "I start with a data dictionary: types, ranges, codes, required flags and branching logic. I enforce what I can at entry and run batch validation on every export, producing queries for missing, invalid, out-of-range, duplicate and cross-field problems, which sites resolve with an audit trail. Raw data stay read-only, cleaning is scripted and versioned, identifiers are separated, and sharing follows consent, IRB approval and the funder's data sharing plan.",
      },
      implementation: {
        problem: "Validate study records against a data dictionary and print a query list for the sites.",
        input: "A six-field data dictionary with types, ranges, choices and branching logic, and six records from a child health study.",
        python: {
          code: code`
            import re
            from datetime import date

            DICTIONARY = [
                {"field": "record_id", "type": "text", "required": True},
                {"field": "visit_date", "type": "date", "required": True, "min": "2025-01-01", "max": "2026-12-31"},
                {"field": "age_months", "type": "integer", "required": True, "min": 0, "max": 72},
                {"field": "sex", "type": "choice", "required": True, "choices": ["1", "2"]},
                {"field": "asthma", "type": "choice", "required": True, "choices": ["0", "1"]},
                {"field": "asthma_age", "type": "integer", "required": True, "min": 0, "max": 72, "show_if": ("asthma", "1")},
            ]
            FIELDS = [spec["field"] for spec in DICTIONARY]
            ROWS = [
                ("1001", "2025-03-14", "38", "1", "0", ""), ("1002", "2025-13-02", "41", "2", "1", "24"),
                ("1003", "2025-05-09", "85", "3", "1", ""), ("1004", "2025-06-21", "", "1", "0", "12"),
                ("1003", "2025-07-02", "29", "2", "1", "30"), ("1006", "2025-08-15", "52", "2", "1", "18"),
            ]
            RECORDS = [dict(zip(FIELDS, row)) for row in ROWS]

            def check_value(spec, raw):
                if spec["type"] == "integer":
                    if not re.fullmatch(r"-?[0-9]+", raw):
                        return f'"{raw}" is not an integer'
                    if not spec["min"] <= int(raw) <= spec["max"]:
                        return f"{int(raw)} is outside {spec['min']} to {spec['max']}"
                elif spec["type"] == "date":
                    try:
                        if not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", raw):
                            raise ValueError(raw)
                        date.fromisoformat(raw)
                    except ValueError:
                        return f'"{raw}" is not a valid date'
                    if not spec["min"] <= raw <= spec["max"]:
                        return f"{raw} is outside {spec['min']} to {spec['max']}"
                elif spec["type"] == "choice" and raw not in spec["choices"]:
                    return f'"{raw}" is not one of {", ".join(spec["choices"])}'
                return None

            def validate(records, dictionary):
                queries, seen = [], {}
                for row, record in enumerate(records, start=1):
                    rid = record["record_id"]
                    for spec in dictionary:
                        raw = record[spec["field"]].strip()
                        condition = spec.get("show_if")
                        if condition and record[condition[0]] != condition[1]:
                            if raw:
                                queries.append((row, rid, spec["field"], f"should be empty unless {condition[0]} = {condition[1]}"))
                            continue
                        if not raw:
                            if spec["required"]:
                                reason = f"required when {condition[0]} = {condition[1]}" if condition else "required value is missing"
                                queries.append((row, rid, spec["field"], reason))
                            continue
                        problem = check_value(spec, raw)
                        if problem:
                            queries.append((row, rid, spec["field"], problem))
                    if rid in seen:
                        queries.append((row, rid, "record_id", f"duplicate of row {seen[rid]}"))
                    else:
                        seen[rid] = row
                    onset, age = record["asthma_age"], record["age_months"]
                    if onset.isdigit() and age.isdigit() and int(onset) > int(age):
                        queries.append((row, rid, "asthma_age", f"onset {onset} is after current age {age}"))
                return queries

            queries = validate(RECORDS, DICTIONARY)
            for row, rid, field, problem in queries:
                print(f"row {row} ({rid}) {field}: {problem}")
            clean = len(RECORDS) - len({q[0] for q in queries})
            print(f"{len(RECORDS)} records, {len(queries)} queries, {clean} records clean")
          `,
        },
        r: {
          code: code`
            dictionary <- list(
              list(field = "record_id", type = "text", required = TRUE),
              list(field = "visit_date", type = "date", required = TRUE, min = "2025-01-01", max = "2026-12-31"),
              list(field = "age_months", type = "integer", required = TRUE, min = 0, max = 72),
              list(field = "sex", type = "choice", required = TRUE, choices = c("1", "2")),
              list(field = "asthma", type = "choice", required = TRUE, choices = c("0", "1")),
              list(field = "asthma_age", type = "integer", required = TRUE, min = 0, max = 72, show_if = c("asthma", "1"))
            )
            records <- data.frame(
              record_id = c("1001", "1002", "1003", "1004", "1003", "1006"),
              visit_date = c("2025-03-14", "2025-13-02", "2025-05-09", "2025-06-21", "2025-07-02", "2025-08-15"),
              age_months = c("38", "41", "85", "", "29", "52"),
              sex = c("1", "2", "3", "1", "2", "2"),
              asthma = c("0", "1", "1", "0", "1", "1"),
              asthma_age = c("", "24", "", "12", "30", "18")
            )

            check_value <- function(spec, raw) {
              if (spec$type == "integer") {
                if (!grepl("^-?[0-9]+$", raw)) return(sprintf("\"%s\" is not an integer", raw))
                value <- as.integer(raw)
                if (value < spec$min || value > spec$max) return(sprintf("%d is outside %d to %d", value, as.integer(spec$min), as.integer(spec$max)))
              } else if (spec$type == "date") {
                if (!grepl("^[0-9]{4}-[0-9]{2}-[0-9]{2}$", raw) || is.na(as.Date(raw, format = "%Y-%m-%d"))) {
                  return(sprintf("\"%s\" is not a valid date", raw))
                }
                if (as.Date(raw) < as.Date(spec$min) || as.Date(raw) > as.Date(spec$max)) return(sprintf("%s is outside %s to %s", raw, spec$min, spec$max))
              } else if (spec$type == "choice" && !(raw %in% spec$choices)) {
                return(sprintf("\"%s\" is not one of %s", raw, paste(spec$choices, collapse = ", ")))
              }
              NULL
            }
            validate <- function(records, dictionary) {
              queries <- data.frame(row = integer(0), id = character(0), field = character(0), problem = character(0))
              add <- function(row, id, field, problem) queries[nrow(queries) + 1, ] <<- list(row, id, field, problem)
              seen <- integer(0)
              for (row in seq_len(nrow(records))) {
                rec <- records[row, ]
                rid <- rec$record_id
                for (spec in dictionary) {
                  raw <- trimws(rec[[spec$field]])
                  cond <- spec$show_if
                  if (!is.null(cond) && rec[[cond[1]]] != cond[2]) {
                    if (nzchar(raw)) add(row, rid, spec$field, sprintf("should be empty unless %s = %s", cond[1], cond[2]))
                    next
                  }
                  if (!nzchar(raw)) {
                    if (spec$required) add(row, rid, spec$field, if (is.null(cond)) "required value is missing" else sprintf("required when %s = %s", cond[1], cond[2]))
                    next
                  }
                  problem <- check_value(spec, raw)
                  if (!is.null(problem)) add(row, rid, spec$field, problem)
                }
                if (rid %in% names(seen)) add(row, rid, "record_id", sprintf("duplicate of row %d", seen[[rid]])) else seen[rid] <- row
                onset <- rec$asthma_age; age <- rec$age_months
                if (grepl("^[0-9]+$", onset) && grepl("^[0-9]+$", age) && as.integer(onset) > as.integer(age)) {
                  add(row, rid, "asthma_age", sprintf("onset %s is after current age %s", onset, age))
                }
              }
              queries
            }

            queries <- validate(records, dictionary)
            for (k in seq_len(nrow(queries))) {
              cat(sprintf("row %d (%s) %s: %s\n", queries$row[k], queries$id[k], queries$field[k], queries$problem[k]))
            }
            cat(sprintf("%d records, %d queries, %d records clean\n", nrow(records), nrow(queries), nrow(records) - length(unique(queries$row))))
          `,
        },
        expectedOutput: code`
        row 2 (1002) visit_date: "2025-13-02" is not a valid date
        row 3 (1003) age_months: 85 is outside 0 to 72
        row 3 (1003) sex: "3" is not one of 1, 2
        row 3 (1003) asthma_age: required when asthma = 1
        row 4 (1004) age_months: required value is missing
        row 4 (1004) asthma_age: should be empty unless asthma = 1
        row 5 (1003) record_id: duplicate of row 3
        row 5 (1003) asthma_age: onset 30 is after current age 29
        6 records, 8 queries, 2 records clean
      `,
        tests: {
          python: code`
            def test_impossible_dates_are_caught():
                spec = DICTIONARY[1]
                assert check_value(spec, "2025-02-30") == '"2025-02-30" is not a valid date'
                assert check_value(spec, "2025-2-3") == '"2025-2-3" is not a valid date'

            def test_hidden_fields_must_be_empty():
                record = dict(zip(FIELDS, ("2001", "2025-04-01", "40", "1", "0", "5")))
                assert validate([record], DICTIONARY) == [(1, "2001", "asthma_age", "should be empty unless asthma = 1")]

            def test_clean_record_has_no_queries():
                assert validate([RECORDS[0]], DICTIONARY) == []

            def test_duplicates_point_to_the_first_row():
                assert (5, "1003", "record_id", "duplicate of row 3") in queries
          `,
          r: code`
            test_that("impossible dates are caught", {
              spec <- dictionary[[2]]
              expect_match(check_value(spec, "2025-02-30"), "not a valid date")
              expect_match(check_value(spec, "2025-2-3"), "not a valid date")
            })
            test_that("a clean record has no queries", {
              expect_equal(nrow(validate(records[1, ], dictionary)), 0)
            })
            test_that("duplicates point to the first row", {
              expect_true(any(queries$row == 5 & queries$problem == "duplicate of row 3"))
            })
            test_that("in-range values pass", {
              expect_null(check_value(dictionary[[3]], "38"))
            })
          `,
        },
        eli5Trace: [
          "The rules say a child's age must be 0 to 72 months and the asthma onset age only applies if the child has asthma.",
          "One record has a 13th month, another has an age of 85 months, an unknown sex code and a missing onset age.",
          "One record gives an onset age for a child without asthma, and a reused ID says asthma started after the child's current age.",
          "That makes eight questions for the sites, and only two of the six records are clean.",
        ],
        complexity: { time: "O(records x fields)", space: "O(records)", note: "Cross-form and cross-visit checks join exports by record and event." },
        edgeCases: [
          "Dates are checked for format and for real calendar days, so 2025-02-30 and 2025-2-3 both fail.",
          "A field hidden by branching logic must be empty; if it has a value, the query goes to the site rather than deleting it.",
          "Duplicate IDs are reported on the later row and point back to the first.",
        ],
        incorrect: {
          language: "python",
          code: "df = pd.read_csv('export.csv')\ndf.loc[df.age_months > 72, 'age_months'] = None\ndf.to_csv('export.csv', index=False)",
          whyWrong: "It overwrites the raw export, silently deletes values without asking the site and leaves no record of what changed or why.",
          fix: "Keep the raw export read-only, generate queries for sites, apply resolved corrections in a versioned script with an audit log, and write cleaned data to a new file.",
        },
        walkthrough: [
          { python: "def check_value", r: "check_value <- function", pythonLines: 17, rLines: 14, eli5: "Check each answer's type, range or allowed codes, including real calendar dates." },
          { python: "condition = spec.get(\"show_if\")", r: "cond <- spec$show_if", pythonLines: 4, rLines: 4, eli5: "If a question should be hidden, its answer must be empty." },
          { python: "if rid in seen:", r: "if (rid %in% names(seen))", pythonLines: 4, rLines: 1, eli5: "Flag reused IDs and point to the first row with that ID." },
          { python: "onset, age = record", r: "onset <- rec$asthma_age", pythonLines: 3, rLines: 4, eli5: "Check rules that involve two answers, like onset not being after current age." },
        ],
      },
      flow: {
        title: "Trustworthy research data",
        nodes: [
          node("dictionary", "Data dictionary", 0, 100),
          node("entry", "Entry rules", 250, 100),
          node("queries", "Batch validation queries", 500, 100),
          node("audit", "Logged resolutions", 750, 100),
          node("share", "Versioned, shareable data", 750, 260),
        ],
        edges: [edge("dictionary", "entry"), edge("entry", "queries"), edge("queries", "audit"), edge("audit", "share")],
        steps: [
          step("dictionary", "", "Define every field's type, codes, range, required flag and branching logic."),
          step("dictionary entry", "dictionary-entry", "Enforce what you can when data are entered."),
          step("entry queries", "entry-queries", "Run batch checks on each export and send queries to sites."),
          step("queries audit", "queries-audit", "Record every resolution with who, when and why; keep raw data read-only."),
          step("audit share", "audit-share", "Produce versioned analysis files and share within consent and the sharing plan."),
        ],
      },
      practice: [
        {
          id: "w11-rdm-missing-codes",
          type: "recall",
          prompt: "Why should a data dictionary define how missing values are coded, and what goes wrong if sites use 99, -9 and blank differently?",
          answer: "Analyses treat codes as values unless told otherwise: 99 months of age would be included in means and models, and blank versus coded missing hides the reason (not asked, refused, not applicable). Define missing codes and reasons in the dictionary, enforce them at entry and convert them consistently in cleaning scripts.",
          rubric: ["Codes contaminate analysis", "Reasons for missingness", "Define and enforce"],
        },
        {
          id: "w11-rdm-reuse",
          type: "case",
          prompt: "A collaborator asks for your study's participant-level data for a new question not in the original protocol. What do you check?",
          answer: "Whether consent covered future research or sharing, what the IRB approval and data use agreements allow, whether a new IRB determination is needed, what de-identification is required (and the re-identification risk of small cells and rare combinations), and how the data will be transferred, stored and destroyed. Share the minimum necessary fields with a data dictionary and version.",
          rubric: ["Consent scope", "IRB and agreements", "De-identification risk", "Minimum necessary and secure transfer"],
        },
        {
          id: "w11-rdm-reproducible",
          type: "design",
          prompt: "Design the folder structure and workflow for a multi-year longitudinal study so any analysis can be reproduced.",
          answer: "raw/ (read-only exports with dates and checksums), code/ (versioned cleaning and analysis scripts), derived/ (outputs regenerated from raw by scripts), docs/ (data dictionary versions, data management plan, query logs, decisions), and an environment record (package versions). Every derived file is reproducible from raw plus code at a tagged version, and the dictionary version is recorded with each export.",
          rubric: ["Read-only raw", "Scripts under version control", "Derived files regenerated", "Documentation and environment"],
        },
      ],
      references: [
        { title: "Harris et al. (2009): Research electronic data capture (REDCap), Journal of Biomedical Informatics 42(2)" },
        { title: "Wilkinson et al. (2016): The FAIR Guiding Principles for scientific data management and stewardship, Scientific Data 3" },
        { title: "NIH Data Management and Sharing Policy", url: "https://sharing.nih.gov/data-management-and-sharing-policy", versionSensitive: true },
      ],
      lastReviewed: "2026-12-08",
    }),
  ],
};
