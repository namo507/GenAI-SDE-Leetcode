import { code, defineTopic, edge, node, step } from "../../helpers";
import type { ExtraWeek } from "../types";

/** Social data science: networks, text as data, quasi-experiments and model-coded measurement. */
export const socialData: ExtraWeek = {
  schedule: [
    {
      dayId: "w08-d01",
      topicId: "w08-d01-network-analysis",
      tasks: [
        { label: "Degree, density, transitivity and homophily", minutes: 25 },
        { label: "Betweenness centrality with Brandes' algorithm", minutes: 25 },
      ],
    },
    {
      dayId: "w08-d02",
      topicId: "w08-d02-text-as-data",
      tasks: [
        { label: "Tokens, document-term matrices and tf-idf", minutes: 25 },
        { label: "Validate a dictionary measure against human coding", minutes: 25 },
      ],
    },
    {
      dayId: "w08-d05",
      topicId: "w08-d05-quasi-experiments",
      tasks: [
        { label: "Segmented regression for an interrupted time series", minutes: 30 },
        { label: "Placebo tests, autocorrelation and other designs", minutes: 20 },
      ],
    },
    {
      dayId: "w13-d05",
      topicId: "w13-d05-llm-annotation-measurement",
      tasks: [
        { label: "Validate model-coded labels against a gold sample", minutes: 25 },
        { label: "Bias-corrected prevalence with prediction-powered inference", minutes: 25 },
      ],
    },
  ],
  topics: [
    defineTopic({
      id: "w08-d01-network-analysis",
      slug: "network-analysis",
      title: "Social network analysis: centrality, brokerage and homophily",
      domain: "advanced-ml",
      roles: ["social-data-scientist", "people-data-scientist", "public-health-data-scientist", "data-scientist"],
      difficulty: "intermediate",
      minutes: 50,
      prerequisites: ["w04-d02-graph-traversal"],
      objectives: [
        "Compute density, degree, transitivity and within-group tie shares for a network and explain what each says",
        "Implement betweenness centrality with Brandes' algorithm and explain why brokers can matter more than popular people",
        "Name the design issues of network data: boundary specification, missing ties, sampling and dependence between observations",
      ],
      summary:
        "Network analysis studies relationships rather than individuals: who advises, emails, befriends or infects whom. Centrality measures answer different questions: degree counts direct ties, while betweenness counts how often someone sits on the shortest path between others, which identifies brokers between groups. Homophily (ties forming among similar people) shapes how information, behavior and disease spread, and network observations are not independent, which changes how inference works.",
      eli5: {
        analogy:
          "In a school, some children have many friends in their own class, but one child is friends with someone in the other class. Every message passed between the two classes has to go through that child.",
        steps: [
          "Draw everyone as a dot and every friendship as a line.",
          "Count each child's lines: that is how popular they are.",
          "For every pair of children, find the shortest chain of friends between them and note who is in the middle.",
          "The child who is in the middle most often is the bridge, even with only two friends.",
        ],
        analogyLimit:
          "Real networks are only as good as how they were measured: who was asked, which ties counted and who was missing. A bridge in the data may disappear if one unreported friendship is added.",
      },
      senior: {
        definition:
          "For an undirected graph with n nodes and m edges, density is 2m / (n(n - 1)). Degree is a node's number of ties. Betweenness of v is the sum over pairs (s, t) of sigma_st(v) / sigma_st, the share of shortest s-t paths passing through v; normalized by (n - 1)(n - 2) / 2. Transitivity is 3 x triangles / connected triples. Homophily compares the share of ties within groups with the share expected if ties ignored group membership.",
        invariants: [
          "Betweenness splits credit evenly across all shortest paths between a pair.",
          "In an undirected graph, Brandes' accumulation counts each pair twice, so totals are halved.",
          "Network measures depend on the boundary: who is included and which tie type is measured.",
          "Ties are dependent observations, so standard errors from independent-observation formulas are wrong for network data.",
        ],
        mechanism: [
          "Brandes' algorithm runs a breadth-first search from each node, counting shortest paths (sigma) and recording predecessors.",
          "It then walks nodes in reverse order of distance, passing dependency back: delta(v) += sigma(v) / sigma(w) x (1 + delta(w)).",
          "In the fixture of 11 colleagues in two teams, Ben has the most ties (4) but Eli, with 2, has the highest betweenness because Eli's tie to Fay is the only link between the teams.",
          "93% of ties fall within a team, against 45% expected if ties ignored teams: strong homophily, which also means news from the south team reaches the north mostly through one person.",
          "For inference on networks, use permutation tests (QAP), exponential random graph models or stochastic actor-oriented models rather than treating ties as independent rows.",
        ],
        complexity: "Brandes' algorithm is O(nm) for unweighted graphs and O(nm + n^2 log n) with weights; transitivity is O(sum of degree squared).",
        tradeoffs: [
          { option: "Degree centrality", choose: "Finding people with many direct contacts, such as exposure or workload.", cost: "Misses brokers and people central through indirect paths." },
          { option: "Betweenness centrality", choose: "Finding brokers and bottlenecks between groups.", cost: "O(nm) cost and sensitive to a single missing tie." },
          { option: "Eigenvector or PageRank centrality", choose: "Influence that depends on being tied to well-connected people.", cost: "Harder to explain and dominated by the densest cluster." },
        ],
        failureModes: [
          "Treating each tie as an independent observation in a regression and reporting tiny standard errors.",
          "Ignoring missing data: unreported ties in surveys or employees outside the email system.",
          "Comparing centrality across networks of different sizes without normalizing.",
          "Analyzing communication metadata about employees without consent, governance and aggregation rules.",
        ],
        production:
          "Define the network boundary and tie type before collecting data, document response rates for name generators, and store edges with timestamps so networks can be rebuilt for any period. Use established libraries (networkx, igraph) for scale and report sensitivity to missing ties. For workplace networks, aggregate to teams, get privacy review and never rank named individuals in reports to managers.",
        interviewAnswer:
          "I start by defining the boundary and the tie, because measures depend on both. Degree shows direct reach, betweenness finds brokers who connect groups, and transitivity and homophily describe clustering. Brandes' algorithm computes betweenness in O(nm) with one BFS per node. For inference I use network-aware methods such as QAP permutation tests or ERGMs, because ties are not independent, and for people data I aggregate and get privacy review.",
      },
      implementation: {
        problem: "Compute density, transitivity, betweenness and degree for a collaboration network, and compare within-team ties with what random mixing would give.",
        input: "Eleven colleagues in two teams (north and south) and fifteen undirected collaboration ties.",
        python: {
          code: code`
            from collections import deque

            EDGES = [("Ana", "Ben"), ("Ana", "Cleo"), ("Ben", "Cleo"), ("Ben", "Dev"), ("Cleo", "Dev"), ("Dev", "Eli"),
                     ("Kai", "Ana"), ("Kai", "Ben"), ("Eli", "Fay"), ("Fay", "Gus"), ("Fay", "Hana"), ("Gus", "Hana"),
                     ("Gus", "Ivan"), ("Hana", "Ivan"), ("Ivan", "Jo")]
            TEAM = {"Ana": "north", "Ben": "north", "Cleo": "north", "Dev": "north", "Eli": "north", "Kai": "north",
                    "Fay": "south", "Gus": "south", "Hana": "south", "Ivan": "south", "Jo": "south"}

            def build(edges, nodes):
                adj = {v: set() for v in nodes}
                for a, b in edges:
                    adj[a].add(b)
                    adj[b].add(a)
                return adj

            def betweenness(adj):
                score = {v: 0.0 for v in adj}
                for s in sorted(adj):
                    visited, pred = [], {v: [] for v in adj}
                    sigma, dist = {v: 0 for v in adj}, {v: -1 for v in adj}
                    sigma[s], dist[s] = 1, 0
                    queue = deque([s])
                    while queue:
                        v = queue.popleft()
                        visited.append(v)
                        for w in sorted(adj[v]):
                            if dist[w] < 0:
                                dist[w] = dist[v] + 1
                                queue.append(w)
                            if dist[w] == dist[v] + 1:
                                sigma[w] += sigma[v]
                                pred[w].append(v)
                    delta = {v: 0.0 for v in adj}
                    for w in reversed(visited):
                        for v in pred[w]:
                            delta[v] += sigma[v] / sigma[w] * (1 + delta[w])
                        if w != s:
                            score[w] += delta[w]
                return {v: b / 2 for v, b in score.items()}

            def transitivity(adj, edges):
                triangles = sum(len(adj[a] & adj[b]) for a, b in edges) / 3
                triples = sum(len(adj[v]) * (len(adj[v]) - 1) / 2 for v in adj)
                return 3 * triangles / triples

            adj = build(EDGES, TEAM)
            n, m = len(adj), len(EDGES)
            between = betweenness(adj)
            pairs = (n - 1) * (n - 2) / 2
            print(f"{n} people, {m} ties, density {2 * m / (n * (n - 1)):.3f}, transitivity {transitivity(adj, EDGES):.3f}")
            most_ties = max(sorted(adj), key=lambda v: len(adj[v]))
            print(f"most ties: {most_ties} ({len(adj[most_ties])})")
            print("highest betweenness:")
            for v in sorted(adj, key=lambda v: (-round(between[v], 9), v))[:4]:
                print(f"  {v}: degree {len(adj[v])}, betweenness {between[v]:.1f} (normalized {between[v] / pairs:.3f})")
            within = sum(TEAM[a] == TEAM[b] for a, b in EDGES) / m
            sizes = {}
            for team in TEAM.values():
                sizes[team] = sizes.get(team, 0) + 1
            expected = sum(k * (k - 1) / 2 for k in sizes.values()) / (n * (n - 1) / 2)
            print(f"ties within a team: {within:.2f} observed vs {expected:.2f} if ties ignored teams")
          `,
        },
        r: {
          code: code`
            edges <- matrix(c("Ana", "Ben", "Ana", "Cleo", "Ben", "Cleo", "Ben", "Dev", "Cleo", "Dev", "Dev", "Eli",
                              "Kai", "Ana", "Kai", "Ben", "Eli", "Fay", "Fay", "Gus", "Fay", "Hana", "Gus", "Hana",
                              "Gus", "Ivan", "Hana", "Ivan", "Ivan", "Jo"), ncol = 2, byrow = TRUE)
            team <- c(Ana = "north", Ben = "north", Cleo = "north", Dev = "north", Eli = "north", Kai = "north",
                      Fay = "south", Gus = "south", Hana = "south", Ivan = "south", Jo = "south")

            build <- function(edges, nodes) {
              adj <- setNames(lapply(nodes, function(v) character(0)), nodes)
              for (i in seq_len(nrow(edges))) {
                a <- edges[i, 1]; b <- edges[i, 2]
                adj[[a]] <- c(adj[[a]], b); adj[[b]] <- c(adj[[b]], a)
              }
              lapply(adj, function(x) sort(unique(x), method = "radix"))
            }
            betweenness <- function(adj) {
              nodes <- sort(names(adj), method = "radix")
              score <- setNames(numeric(length(nodes)), nodes)
              for (s in nodes) {
                visited <- character(0)
                pred <- setNames(lapply(nodes, function(v) character(0)), nodes)
                sigma <- setNames(numeric(length(nodes)), nodes); dist <- setNames(rep(-1, length(nodes)), nodes)
                sigma[s] <- 1; dist[s] <- 0
                queue <- s
                while (length(queue) > 0) {
                  v <- queue[1]; queue <- queue[-1]
                  visited <- c(visited, v)
                  for (w in adj[[v]]) {
                    if (dist[w] < 0) { dist[w] <- dist[v] + 1; queue <- c(queue, w) }
                    if (dist[w] == dist[v] + 1) { sigma[w] <- sigma[w] + sigma[v]; pred[[w]] <- c(pred[[w]], v) }
                  }
                }
                delta <- setNames(numeric(length(nodes)), nodes)
                for (w in rev(visited)) {
                  for (v in pred[[w]]) delta[v] <- delta[v] + sigma[v] / sigma[w] * (1 + delta[w])
                  if (w != s) score[w] <- score[w] + delta[w]
                }
              }
              score / 2
            }
            transitivity <- function(adj, edges) {
              triangles <- sum(sapply(seq_len(nrow(edges)), function(i) length(intersect(adj[[edges[i, 1]]], adj[[edges[i, 2]]])))) / 3
              degree <- lengths(adj)
              3 * triangles / sum(degree * (degree - 1) / 2)
            }

            adj <- build(edges, names(team))
            n <- length(adj); m <- nrow(edges)
            between <- betweenness(adj)
            pairs <- (n - 1) * (n - 2) / 2
            cat(sprintf("%d people, %d ties, density %.3f, transitivity %.3f\n", n, m, 2 * m / (n * (n - 1)), transitivity(adj, edges)))
            by_name <- sort(names(adj), method = "radix")
            most_ties <- by_name[which.max(lengths(adj)[by_name])]
            cat(sprintf("most ties: %s (%d)\n", most_ties, length(adj[[most_ties]])))
            cat("highest betweenness:\n")
            ranked <- names(between)[order(-round(between, 9), names(between), method = "radix")][1:4]
            for (v in ranked) {
              cat(sprintf("  %s: degree %d, betweenness %.1f (normalized %.3f)\n", v, length(adj[[v]]), between[[v]], between[[v]] / pairs))
            }
            within <- mean(team[edges[, 1]] == team[edges[, 2]])
            sizes <- table(team)
            expected <- sum(sizes * (sizes - 1) / 2) / (n * (n - 1) / 2)
            cat(sprintf("ties within a team: %.2f observed vs %.2f if ties ignored teams\n", within, expected))
          `,
        },
        expectedOutput: code`
        11 people, 15 ties, density 0.273, transitivity 0.517
        most ties: Ben (4)
        highest betweenness:
          Eli: degree 2, betweenness 25.0 (normalized 0.556)
          Dev: degree 3, betweenness 24.0 (normalized 0.533)
          Fay: degree 3, betweenness 24.0 (normalized 0.533)
          Ben: degree 4, betweenness 11.0 (normalized 0.244)
        ties within a team: 0.93 observed vs 0.45 if ties ignored teams
      `,
        tests: {
          python: code`
            def test_middle_of_a_path_carries_all_betweenness():
                path = build([("a", "b"), ("b", "c")], ["a", "b", "c"])
                assert betweenness(path) == {"a": 0.0, "b": 1.0, "c": 0.0}

            def test_split_shortest_paths_share_credit():
                square = [("a", "b"), ("b", "d"), ("a", "c"), ("c", "d")]
                scores = betweenness(build(square, ["a", "b", "c", "d"]))
                assert scores["b"] == scores["c"] == 0.5

            def test_broker_beats_the_most_connected_person():
                assert between["Eli"] > between["Ben"] and len(adj["Eli"]) < len(adj["Ben"])

            def test_triangle_is_fully_transitive():
                tri = [("a", "b"), ("b", "c"), ("a", "c")]
                assert transitivity(build(tri, ["a", "b", "c"]), tri) == 1.0
          `,
          r: code`
            test_that("the middle of a path carries all betweenness", {
              path <- build(matrix(c("a", "b", "b", "c"), ncol = 2, byrow = TRUE), c("a", "b", "c"))
              expect_equal(unname(betweenness(path)), c(0, 1, 0))
            })
            test_that("split shortest paths share credit", {
              square <- matrix(c("a", "b", "b", "d", "a", "c", "c", "d"), ncol = 2, byrow = TRUE)
              expect_equal(unname(betweenness(build(square, c("a", "b", "c", "d")))[c("b", "c")]), c(0.5, 0.5))
            })
            test_that("the broker beats the most connected person", {
              expect_gt(between[["Eli"]], between[["Ben"]])
              expect_lt(length(adj[["Eli"]]), length(adj[["Ben"]]))
            })
            test_that("a triangle is fully transitive", {
              tri <- matrix(c("a", "b", "b", "c", "a", "c"), ncol = 2, byrow = TRUE)
              expect_equal(transitivity(build(tri, c("a", "b", "c")), tri), 1)
            })
          `,
        },
        eli5Trace: [
          "Eleven colleagues share fifteen working ties, about a quarter of all possible pairs.",
          "Ben works with four people, more than anyone, but Eli and Fay hold the only tie between the two teams.",
          "Every shortest path between the two teams runs through Eli, with Dev and Fay on either side, so those three top the betweenness list even though each has only two or three ties.",
          "Almost all ties stay inside a team, about twice what you would expect if people ignored teams when choosing whom to work with.",
        ],
        complexity: { time: "O(n m) for betweenness, O(sum of degree squared) for transitivity", space: "O(n + m)", note: "Large graphs use sampled sources to approximate betweenness." },
        edgeCases: [
          "When two shortest paths connect a pair, each middle node gets half the credit, which the second test checks.",
          "Isolated people have zero betweenness and no shortest paths; they still count in n for density.",
          "Ties are broken by name in both languages so the printed ranking is stable.",
        ],
        incorrect: {
          language: "python",
          code: "ties = edges.merge(people, left_on='source', right_on='id')\nsmf.ols('same_team ~ tenure', data=ties).fit().summary()",
          whyWrong: "Each person appears in many ties, so ties are not independent observations; ordinary standard errors are far too small and significance is overstated.",
          fix: "Use network-aware inference: QAP permutation tests that shuffle node labels, or models such as ERGMs that account for dependence between ties.",
        },
        walkthrough: [
          { python: "queue = deque([s])", r: "queue <- s", pythonLines: 11, rLines: 8, eli5: "From each person, explore outward ring by ring, counting how many shortest routes reach everyone else." },
          { python: "for w in reversed(visited):", r: "for (w in rev(visited))", pythonLines: 5, rLines: 4, eli5: "Walk back from the farthest people, crediting each person in the middle with their share of routes." },
          { python: "def transitivity", r: "transitivity <- function", pythonLines: 4, rLines: 5, eli5: "Count closed triangles against all chances for a triangle." },
          { python: "within = sum(", r: "within <- mean(", pythonLines: 6, rLines: 3, eli5: "Compare the share of ties inside a team with the share random mixing would give." },
        ],
      },
      flow: {
        title: "From relationships to brokers",
        nodes: [
          node("boundary", "Define boundary and tie", 0, 100),
          node("edges", "Edge list with times", 250, 100),
          node("structure", "Density and clustering", 500, 100),
          node("centrality", "Degree and betweenness", 750, 100),
          node("inference", "Network-aware inference", 750, 260),
        ],
        edges: [edge("boundary", "edges"), edge("edges", "structure"), edge("structure", "centrality"), edge("centrality", "inference")],
        steps: [
          step("boundary", "", "Decide who is in the network and what counts as a tie."),
          step("boundary edges", "boundary-edges", "Collect ties as an edge list with dates and response rates."),
          step("edges structure", "edges-structure", "Describe the whole network: density, transitivity and homophily."),
          step("structure centrality", "structure-centrality", "Find central people and brokers with degree and betweenness."),
          step("centrality inference", "centrality-inference", "Test hypotheses with methods that respect dependence between ties."),
        ],
      },
      practice: [
        {
          id: "w08-net-brokers",
          type: "recall",
          prompt: "Why can a person with only two ties have the highest betweenness in a network?",
          answer: "Betweenness counts how often someone lies on shortest paths between other pairs. If a person's two ties are the only bridge between two groups, every cross-group shortest path passes through them, no matter how few ties they have.",
          rubric: ["Shortest-path definition", "Bridge between groups", "Degree is a different question"],
        },
        {
          id: "w08-net-ona",
          type: "case",
          prompt: "An HR team wants to use email metadata to find 'hidden influencers' and rank employees. What do you advise?",
          answer: "Clarify the decision first. Email ties measure communication volume, not influence or quality, and miss chat, meetings and in-person ties. Ranking individuals invites surveillance concerns and gaming. Get privacy and legal review, aggregate to teams or roles, report structural patterns such as silos and overloaded brokers, and avoid using individual scores in performance decisions.",
          rubric: ["Construct validity of the tie", "Missing channels", "Privacy and aggregation", "No individual rankings for evaluation"],
        },
        {
          id: "w08-net-contagion",
          type: "design",
          prompt: "You see that friends of smokers are more likely to smoke. Name three explanations and how a study could separate them.",
          answer: "Influence (contagion), homophily (similar people become friends) and shared environment (same school or neighborhood). Separating them needs longitudinal data on tie formation and behavior, models that account for selection (stochastic actor-oriented models), and ideally exogenous variation such as randomly assigned roommates or a randomized intervention seeded through the network.",
          rubric: ["Influence, homophily, shared context", "Longitudinal data", "Random assignment or selection models"],
        },
      ],
      references: [
        { title: "Brandes (2001): A faster algorithm for betweenness centrality, Journal of Mathematical Sociology 25(2)" },
        { title: "McPherson, Smith-Lovin and Cook (2001): Birds of a feather: homophily in social networks, Annual Review of Sociology 27" },
        { title: "NetworkX documentation: centrality algorithms", url: "https://networkx.org/documentation/stable/reference/algorithms/centrality.html", versionSensitive: true },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w08-d02-text-as-data",
      slug: "text-as-data",
      title: "Text as data: tf-idf, similarity and validating text measures",
      domain: "advanced-ml",
      roles: ["social-data-scientist", "people-analyst", "people-data-scientist", "public-health-data-scientist", "data-scientist"],
      difficulty: "intermediate",
      minutes: 50,
      prerequisites: ["w06-d04-annotation-reliability", "w07-d03-classification-metrics"],
      objectives: [
        "Turn open-ended responses into a document-term matrix and weight terms with tf-idf",
        "Measure document similarity with cosine similarity and explain why shared common words should count less",
        "Validate a dictionary or model-based text measure against human coding with precision and recall before using it",
      ],
      summary:
        "Open-ended survey answers, clinical notes, posts and speeches are data once they are represented as numbers. Tokenizing and counting words gives a document-term matrix; tf-idf weights words that are frequent in one document but rare overall. Every text measure, from a keyword dictionary to a topic model or a language model, is a measurement instrument that needs validation against careful human reading.",
      eli5: {
        analogy:
          "To find what each comment is about, you look for words it uses a lot that other comments rarely use. A word like 'staffing' that appears in a few comments says more about them than a word that appears everywhere.",
        steps: [
          "Split each comment into words and drop filler words.",
          "Count each word in each comment.",
          "Give rare-across-comments words more weight and common words less.",
          "Compare comments by how much their weighted words overlap.",
          "Check any automatic tagging against people who read the comments carefully.",
        ],
        analogyLimit:
          "Word counts ignore order, negation and context: 'not enough staffing' and 'enough staffing' look almost the same. That is why text measures must be checked against human judgment.",
      },
      senior: {
        definition:
          "With N documents, term frequency tf(t, d) = count(t, d) / |d| and inverse document frequency idf(t) = log(N / df(t)), where df(t) is the number of documents containing t; tf-idf = tf x idf. Cosine similarity between vectors a and b is a . b / (|a| |b|). A dictionary method flags a document when it contains terms from a predefined list; its validity is checked with precision and recall against human codes.",
        invariants: [
          "A term that appears in every document gets idf = log(1) = 0 and carries no weight.",
          "Preprocessing choices (stopwords, stemming, n-grams) change results and must be fixed before validation and reported.",
          "Validation uses a random sample of documents coded by trained humans with known reliability.",
          "A measure validated on one corpus or population may not transfer to another.",
        ],
        mechanism: [
          "Six engagement-survey responses are tokenized with a lowercase letter pattern and a small stopword list.",
          "Words such as 'overtime' and 'staffing' appear in two responses, so their idf is lower than words unique to one response.",
          "Responses 1 and 6 are the most similar pair because both mention overtime and staffing; most pairs share no weighted words at all.",
          "A workload dictionary flags 'Flexible hours would help me care for my family' because of 'hours' (a false positive) and misses 'too much on my plate' (a false negative): precision and recall are both 0.67.",
          "Better measures use supervised classifiers or language models, but the validation step is the same: compare with human coding on a random sample and report errors by subgroup.",
        ],
        complexity: "O(total tokens) to build counts and tf-idf; O(N^2 x vocabulary) for all pairwise cosines, reduced with sparse matrices.",
        tradeoffs: [
          { option: "Keyword dictionary", choose: "Transparent, quick first pass on a well-understood construct.", cost: "Misses paraphrases and flags irrelevant uses; often low recall." },
          { option: "Topic model (LDA, STM)", choose: "Exploring themes in a large corpus without labels.", cost: "Topics need human interpretation and are unstable across runs and settings." },
          { option: "Supervised classifier or language model", choose: "A defined construct with labeled examples.", cost: "Needs labeled data, validation and monitoring for drift and subgroup errors." },
        ],
        failureModes: [
          "Treating topic model output as findings without reading documents or checking stability.",
          "Validating on examples chosen to look good rather than a random sample.",
          "Ignoring negation, sarcasm and domain-specific language such as clinical abbreviations.",
          "Publishing quotes or rare phrases that re-identify respondents in small groups.",
        ],
        production:
          "Version the preprocessing and the vocabulary with the model, sample documents at random for validation, measure inter-coder reliability first, and report precision, recall and subgroup errors. For employee or patient text, strip identifiers, apply minimum group sizes before showing themes or quotes, and log how text measures feed decisions.",
        interviewAnswer:
          "I treat text measures as instruments. I preprocess consistently, build a document-term matrix with tf-idf weights, and use similarity or topic models to explore. Before any measure is used, I validate it against human coding on a random sample, reporting precision, recall and errors by subgroup, and I check the coders' own reliability first. For sensitive text I strip identifiers and only report themes above a minimum group size.",
      },
      implementation: {
        problem: "Compute tf-idf weights for open-ended survey responses, find the most similar pair and validate a workload dictionary against human codes.",
        input: "Six engagement-survey responses, a stopword list, a workload dictionary and human workload codes.",
        python: {
          code: code`
            import math
            import re

            RESPONSES = [
                "Too many overtime hours and staffing is short every week",
                "My manager gives clear feedback and recognition",
                "Flexible hours would help me care for my family",
                "There is too much on my plate and I never catch up",
                "More recognition from leadership and clearer career paths",
                "Staffing shortages mean constant overtime and burnout",
            ]
            HUMAN_WORKLOAD = [1, 0, 0, 1, 0, 1]
            STOPWORDS = {"a", "and", "every", "for", "from", "gives", "help", "i", "is", "me", "mean", "more", "much", "my",
                         "never", "on", "the", "there", "to", "too", "up", "would"}
            WORKLOAD_TERMS = {"busy", "deadlines", "hours", "overtime", "staffing", "workload"}

            def tokens(text):
                return [w for w in re.findall(r"[a-z]+", text.lower()) if w not in STOPWORDS]

            def tfidf(docs):
                n = len(docs)
                df = {}
                for doc in docs:
                    for w in set(doc):
                        df[w] = df.get(w, 0) + 1
                vectors = []
                for doc in docs:
                    counts = {}
                    for w in doc:
                        counts[w] = counts.get(w, 0) + 1
                    vectors.append({w: c / len(doc) * math.log(n / df[w]) for w, c in counts.items()})
                return vectors

            def cosine(a, b):
                dot = sum(v * b.get(w, 0.0) for w, v in a.items())
                norm = math.sqrt(sum(v * v for v in a.values()) * sum(v * v for v in b.values()))
                return dot / norm if norm else 0.0

            docs = [tokens(r) for r in RESPONSES]
            vectors = tfidf(docs)
            for i, vec in enumerate(vectors, start=1):
                top = sorted(vec.items(), key=lambda kv: (-round(kv[1], 9), kv[0]))[:2]
                print(f"response {i}: " + ", ".join(f"{w} {s:.3f}" for w, s in top))
            pairs = [(cosine(vectors[i], vectors[j]), i, j) for i in range(len(docs)) for j in range(i + 1, len(docs))]
            best = max(pairs, key=lambda p: round(p[0], 9))
            print(f"most similar pair: responses {best[1] + 1} and {best[2] + 1} (cosine {best[0]:.3f})")
            flagged = [int(any(w in WORKLOAD_TERMS for w in doc)) for doc in docs]
            tp = sum(f and h for f, h in zip(flagged, HUMAN_WORKLOAD))
            print(f"dictionary flags {flagged} vs human codes {HUMAN_WORKLOAD}: precision {tp / sum(flagged):.2f}, recall {tp / sum(HUMAN_WORKLOAD):.2f}")
          `,
        },
        r: {
          code: code`
            responses <- c(
              "Too many overtime hours and staffing is short every week",
              "My manager gives clear feedback and recognition",
              "Flexible hours would help me care for my family",
              "There is too much on my plate and I never catch up",
              "More recognition from leadership and clearer career paths",
              "Staffing shortages mean constant overtime and burnout"
            )
            human_workload <- c(1, 0, 0, 1, 0, 1)
            stopwords <- c("a", "and", "every", "for", "from", "gives", "help", "i", "is", "me", "mean", "more", "much", "my",
                           "never", "on", "the", "there", "to", "too", "up", "would")
            workload_terms <- c("busy", "deadlines", "hours", "overtime", "staffing", "workload")

            tokens <- function(text) {
              words <- regmatches(tolower(text), gregexpr("[a-z]+", tolower(text)))[[1]]
              words[!words %in% stopwords]
            }
            tfidf <- function(docs) {
              n <- length(docs)
              df <- table(unlist(lapply(docs, unique)))
              lapply(docs, function(doc) {
                counts <- table(doc)
                setNames(as.vector(counts) / length(doc) * log(n / as.vector(df[names(counts)])), names(counts))
              })
            }
            cosine <- function(a, b) {
              shared <- intersect(names(a), names(b))
              norm <- sqrt(sum(a^2) * sum(b^2))
              if (norm > 0) sum(a[shared] * b[shared]) / norm else 0
            }

            docs <- lapply(responses, tokens)
            vectors <- tfidf(docs)
            for (i in seq_along(vectors)) {
              v <- vectors[[i]]
              top <- order(-round(v, 9), names(v), method = "radix")[1:2]
              cat(sprintf("response %d: %s\n", i, paste(sprintf("%s %.3f", names(v)[top], v[top]), collapse = ", ")))
            }
            best <- c(score = -1, i = 0, j = 0)
            for (i in 1:(length(docs) - 1)) for (j in (i + 1):length(docs)) {
              s <- cosine(vectors[[i]], vectors[[j]])
              if (round(s, 9) > round(best[["score"]], 9)) best <- c(score = s, i = i, j = j)
            }
            cat(sprintf("most similar pair: responses %d and %d (cosine %.3f)\n", as.integer(best[["i"]]), as.integer(best[["j"]]), best[["score"]]))
            flagged <- as.integer(sapply(docs, function(doc) any(doc %in% workload_terms)))
            tp <- sum(flagged == 1 & human_workload == 1)
            cat(sprintf("dictionary flags [%s] vs human codes [%s]: precision %.2f, recall %.2f\n",
                        paste(flagged, collapse = ", "), paste(human_workload, collapse = ", "), tp / sum(flagged), tp / sum(human_workload)))
          `,
        },
        expectedOutput: code`
        response 1: many 0.299, short 0.299
        response 2: clear 0.448, feedback 0.448
        response 3: care 0.448, family 0.448
        response 4: catch 0.896, plate 0.896
        response 5: career 0.358, clearer 0.358
        response 6: burnout 0.358, constant 0.358
        most similar pair: responses 1 and 6 (cosine 0.191)
        dictionary flags [1, 0, 1, 0, 0, 1] vs human codes [1, 0, 0, 1, 0, 1]: precision 0.67, recall 0.67
      `,
        tests: {
          python: code`
            def test_tokens_drop_stopwords_case_and_punctuation():
                assert tokens("Too much, on MY plate!") == ["plate"]

            def test_word_in_every_document_gets_zero_weight():
                vecs = tfidf([["pay", "late"], ["pay", "fair"]])
                assert vecs[0]["pay"] == 0.0 and vecs[0]["late"] > 0

            def test_cosine_of_identical_vectors_is_one():
                assert abs(cosine({"a": 1.0, "b": 2.0}, {"a": 1.0, "b": 2.0}) - 1) < 1e-12

            def test_dictionary_misses_paraphrase():
                assert not any(w in WORKLOAD_TERMS for w in tokens(RESPONSES[3]))
          `,
          r: code`
            test_that("tokens drop stopwords, case and punctuation", {
              expect_equal(tokens("Too much, on MY plate!"), "plate")
            })
            test_that("a word in every document gets zero weight", {
              vecs <- tfidf(list(c("pay", "late"), c("pay", "fair")))
              expect_equal(vecs[[1]][["pay"]], 0)
              expect_gt(vecs[[1]][["late"]], 0)
            })
            test_that("identical vectors have cosine one", {
              expect_equal(cosine(c(a = 1, b = 2), c(a = 1, b = 2)), 1)
            })
            test_that("the dictionary misses a paraphrase", {
              expect_false(any(tokens(responses[4]) %in% workload_terms))
            })
          `,
        },
        eli5Trace: [
          "After dropping filler words, each response keeps only its content words.",
          "Words used in just one response get the most weight, so each response's top words describe what is special about it.",
          "Responses 1 and 6 are the closest pair because both talk about overtime and staffing.",
          "The keyword list wrongly tags the comment about flexible hours and misses 'too much on my plate', so only two of its three tags are right and it finds two of the three real workload comments.",
        ],
        complexity: { time: "O(total tokens + N^2 x vocabulary)", space: "O(N x vocabulary)", note: "Real corpora use sparse matrices and approximate nearest neighbors." },
        edgeCases: [
          "A word present in every response gets zero weight, which the second test checks.",
          "An empty response would divide by zero in tf; real pipelines drop or flag empty answers first.",
          "Ties in tf-idf weight are broken alphabetically in both languages.",
        ],
        incorrect: {
          language: "python",
          code: "topics = LatentDirichletAllocation(n_components=8).fit(dtm)\nreport['main concern'] = top_words(topics)[0]",
          whyWrong: "Topic models give unlabeled word clusters that change with settings and random seeds; reporting the first topic's words as the main concern skips interpretation, stability checks and validation against human reading.",
          fix: "Read documents for each topic, check stability across seeds and settings, define the constructs you care about and validate a measure for them against human codes on a random sample.",
        },
        walkthrough: [
          { python: "def tokens", r: "tokens <- function", pythonLines: 2, rLines: 4, eli5: "Lowercase the text, keep runs of letters and drop filler words." },
          { python: "def tfidf", r: "tfidf <- function", pythonLines: 13, rLines: 8, eli5: "Count how many responses use each word, then weight each word by how often it appears here and how rare it is overall." },
          { python: "def cosine", r: "cosine <- function", pythonLines: 4, rLines: 5, eli5: "Measure how much two responses' weighted words point the same way." },
          { python: "flagged = [int(", r: "flagged <- as.integer(", pythonLines: 3, rLines: 4, eli5: "Tag responses with any workload keyword, then compare tags with careful human codes." },
        ],
      },
      flow: {
        title: "From comments to a validated measure",
        nodes: [
          node("construct", "Define the construct", 0, 100),
          node("preprocess", "Tokenize and weight", 250, 100),
          node("measure", "Dictionary or model", 500, 100),
          node("validate", "Compare with human codes", 750, 100),
          node("report", "Report with privacy rules", 750, 260),
        ],
        edges: [edge("construct", "preprocess"), edge("preprocess", "measure"), edge("measure", "validate"), edge("validate", "report")],
        steps: [
          step("construct", "", "Write down what the measure should capture, with examples and non-examples."),
          step("construct preprocess", "construct-preprocess", "Tokenize consistently and weight terms with tf-idf."),
          step("preprocess measure", "preprocess-measure", "Build a dictionary, classifier or topic model."),
          step("measure validate", "measure-validate", "Check precision and recall against trained human coders on a random sample."),
          step("validate report", "validate-report", "Report themes only for groups above the minimum size, without identifying quotes."),
        ],
      },
      practice: [
        {
          id: "w08-text-idf",
          type: "recall",
          prompt: "Why does tf-idf give zero weight to a word that appears in every document?",
          answer: "idf = log(N / df). If the word appears in all N documents, df = N and log(1) = 0, so the word cannot distinguish documents however often it appears.",
          rubric: ["Formula", "log(1) = 0", "Distinguishing power"],
        },
        {
          id: "w08-text-validation",
          type: "case",
          prompt: "A vendor's sentiment tool reports that employee sentiment fell 8 points this quarter. What do you check before reporting it?",
          answer: "Validate the tool on a random sample of our own comments coded by trained humans, including precision and recall for negative sentiment and errors by group and language. Check whether the question wording, response rate or respondent mix changed, whether the vendor updated its model, and whether the change exceeds sampling noise.",
          rubric: ["Validation on own data", "Subgroup errors", "Instrument and sample changes", "Model version and noise"],
        },
        {
          id: "w08-text-design",
          type: "design",
          prompt: "Design a pipeline to code 50,000 open-ended responses about barriers to care into five themes.",
          answer: "Write a codebook with definitions and examples, have two trained coders code a random sample and reach acceptable kappa, use that sample to train or prompt a classifier, validate on a held-out random sample (precision, recall, errors by subgroup), apply to all responses, and report theme prevalence with uncertainty that accounts for classifier error. Keep a human review path for ambiguous cases and record model and codebook versions.",
          rubric: ["Codebook and reliability first", "Train and validate on random samples", "Subgroup errors", "Uncertainty and versioning"],
        },
      ],
      references: [
        { title: "Grimmer, Roberts and Stewart (2022): Text as Data: A New Framework for Machine Learning and the Social Sciences, Princeton University Press" },
        { title: "Grimmer and Stewart (2013): Text as data: the promise and pitfalls of automatic content analysis methods for political texts, Political Analysis 21(3)" },
        { title: "scikit-learn: tf-idf term weighting", url: "https://scikit-learn.org/stable/modules/feature_extraction.html", versionSensitive: true },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w08-d05-quasi-experiments",
      slug: "quasi-experiments",
      title: "Quasi-experiments: interrupted time series, regression discontinuity and synthetic control",
      domain: "advanced-ml",
      roles: ["social-data-scientist", "public-health-data-scientist", "people-data-scientist", "data-scientist", "data-analyst"],
      difficulty: "advanced",
      minutes: 50,
      prerequisites: ["w08-d03-causal-inference", "w07-d02-linear-logistic-regression"],
      objectives: [
        "Fit a segmented regression for an interrupted time series and interpret the level and trend changes",
        "Check an ITS with a placebo break, residual autocorrelation and a comparison series, and name its threats",
        "Explain when regression discontinuity or synthetic control fits a policy question better",
      ],
      summary:
        "Policies, laws and program rollouts rarely come with randomization. Quasi-experimental designs use structure in how the change happened. An interrupted time series compares the trend after a change with the trend projected from before; regression discontinuity compares people just above and below an eligibility cutoff; synthetic control builds a weighted comparison from untreated units. Each design rests on assumptions that can be partly checked.",
      eli5: {
        analogy:
          "A town bans smoking in public places. You draw the monthly number of children's asthma visits on a chart. If the line jumps down right when the ban starts, and keeps going lower than its old path, the ban probably helped, unless something else changed that same month.",
        steps: [
          "Draw the line for the months before the ban and extend it forward.",
          "Draw the line for the months after the ban.",
          "Measure the drop when the ban starts and how the slope changes.",
          "Pretend the ban started at a different time and check that nothing happens then.",
        ],
        analogyLimit:
          "The extended line is a guess about what would have happened. Another event in the same month, a change in how visits were counted or a slow seasonal cycle can all look like an effect.",
      },
      senior: {
        definition:
          "Segmented regression for an ITS: Y_t = b0 + b1 t + b2 P_t + b3 (t - T0) P_t + e_t, where P_t = 1 from the first post-intervention period T0. b2 is the immediate level change at T0 and b3 the change in slope; the counterfactual is b0 + b1 t. Regression discontinuity estimates the jump in the outcome at a cutoff c of a running variable using observations near c; synthetic control weights untreated units so their pre-period path matches the treated unit.",
        invariants: [
          "The pre-period trend would have continued without the intervention (no co-occurring events or measurement changes).",
          "Enough pre-period points (often at least 8 to 12) to estimate the trend, with seasonality and autocorrelation handled.",
          "For regression discontinuity, units cannot precisely manipulate the running variable, and other factors are continuous at the cutoff.",
          "For synthetic control, the treated unit's pre-period path lies within what weighted donors can reproduce.",
        ],
        mechanism: [
          "Twenty-four monthly asthma emergency visit rates per 100,000 children are modelled with a smoke-free law starting in month 13.",
          "Before the law the rate rose about 0.48 per month. In month 13 the level dropped by about 5.2, and the slope fell by about 0.39 per month, leaving an almost flat trend.",
          "By month 24 the fitted rate is about 42 against a counterfactual of about 52 from the old trend: about 9.5 fewer visits per 100,000 children per month.",
          "A Durbin-Watson statistic near 2 suggests little lag-1 autocorrelation here; with autocorrelation, use Newey-West standard errors or ARIMA errors.",
          "A placebo break at month 7, fitted on pre-law data only, shows no level or slope change, which supports the model. A comparison series (another state without a law) guards against co-occurring events.",
        ],
        complexity: "O(n p^2 + p^3) for the segmented OLS fit with n time points and p = 4 parameters.",
        tradeoffs: [
          { option: "Interrupted time series", choose: "Population-wide changes with a known start and a long pre-period.", cost: "Vulnerable to co-occurring events, seasonality and measurement changes." },
          { option: "Regression discontinuity", choose: "Eligibility set by a cutoff on a score, age or date.", cost: "Estimates the effect only near the cutoff and needs many observations there." },
          { option: "Synthetic control", choose: "One or a few treated regions with many untreated comparison regions.", cost: "Inference relies on permutation (placebo) tests and fails if no donor mix fits the pre-period." },
        ],
        failureModes: [
          "Comparing the average after with the average before, which credits an existing trend to the policy.",
          "Ignoring seasonality, so a winter peak looks like a policy effect.",
          "Choosing the break date after looking at the data.",
          "Using too few pre-period points to estimate the trend reliably.",
        ],
        production:
          "Pre-register the start date, outcome, model and checks before analysis. Plot the series with the fitted and counterfactual lines, model seasonality, test residual autocorrelation, add a comparison series or controlled ITS, and run placebo dates and outcomes. Report absolute and relative effects with intervals and document any change in coding or data systems during the period.",
        interviewAnswer:
          "Without randomization I look for structure. For a policy with a clear start and a long monthly series, I fit a segmented regression for level and slope changes, model seasonality, check residual autocorrelation and use a comparison series and placebo dates. If eligibility is set by a cutoff, regression discontinuity estimates the effect near it. If one region was treated and many were not, synthetic control builds a comparison. I state the assumption each design needs and run the checks that can falsify it.",
      },
      implementation: {
        problem: "Fit a segmented regression to estimate the level and trend changes after a policy, then run a placebo break on pre-period data.",
        input: "Monthly asthma emergency visit rates per 100,000 children for 24 months; a smoke-free law starts in month 13.",
        python: {
          code: code`
            import math

            # monthly asthma emergency visits per 100,000 children; a smoke-free law starts in month 13
            RATES = [41.3, 41.3, 41.0, 41.1, 42.7, 43.6, 43.6, 43.6, 43.8, 45.5, 45.9, 45.7,
                     41.7, 41.0, 40.5, 41.7, 42.0, 41.5, 41.1, 42.0, 42.6, 41.6, 42.2, 41.9]

            def solve(a, b):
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

            def segmented_fit(y, start):
                X = [[1.0, t, float(t >= start), float(max(t - start, 0))] for t in range(1, len(y) + 1)]
                p = len(X[0])
                xtx = [[sum(r[i] * r[j] for r in X) for j in range(p)] for i in range(p)]
                beta = solve(xtx, [sum(r[i] * v for r, v in zip(X, y)) for i in range(p)])
                resid = [v - sum(b * x for b, x in zip(beta, r)) for r, v in zip(X, y)]
                sigma2 = sum(e * e for e in resid) / (len(y) - p)
                inverse = [solve(xtx, [1.0 if i == j else 0.0 for i in range(p)]) for j in range(p)]
                se = [math.sqrt(sigma2 * inverse[i][i]) for i in range(p)]
                dw = sum((resid[i] - resid[i - 1]) ** 2 for i in range(1, len(resid))) / sum(e * e for e in resid)
                return beta, se, dw

            beta, se, dw = segmented_fit(RATES, 13)
            print(f"pre-law trend {beta[1]:+.3f} per month (SE {se[1]:.3f})")
            print(f"level change in month 13 {beta[2]:+.2f} (SE {se[2]:.2f}), trend change {beta[3]:+.3f} per month (SE {se[3]:.3f})")
            fitted = beta[0] + beta[1] * 24 + beta[2] + beta[3] * (24 - 13)
            counterfactual = beta[0] + beta[1] * 24
            print(f"month 24: fitted {fitted:.1f} vs {counterfactual:.1f} without the law, difference {fitted - counterfactual:.1f}")
            print(f"Durbin-Watson {dw:.2f}")
            placebo, placebo_se, _ = segmented_fit(RATES[:12], 7)
            print(f"placebo break at month 7 (pre-law data only): level {placebo[2]:+.2f} (SE {placebo_se[2]:.2f}), trend {placebo[3]:+.3f} (SE {placebo_se[3]:.3f})")
          `,
        },
        r: {
          code: code`
            # monthly asthma emergency visits per 100,000 children; a smoke-free law starts in month 13
            rates <- c(41.3, 41.3, 41.0, 41.1, 42.7, 43.6, 43.6, 43.6, 43.8, 45.5, 45.9, 45.7,
                       41.7, 41.0, 40.5, 41.7, 42.0, 41.5, 41.1, 42.0, 42.6, 41.6, 42.2, 41.9)

            segmented_fit <- function(y, start) {
              t <- seq_along(y)
              X <- cbind(1, t, as.numeric(t >= start), pmax(t - start, 0))
              xtx <- crossprod(X)
              beta <- as.vector(solve(xtx, crossprod(X, y)))
              resid <- as.vector(y - X %*% beta)
              sigma2 <- sum(resid^2) / (length(y) - ncol(X))
              list(beta = beta, se = sqrt(unname(diag(sigma2 * solve(xtx)))), dw = sum(diff(resid)^2) / sum(resid^2))
            }

            fit <- segmented_fit(rates, 13)
            b <- fit$beta; se <- fit$se
            cat(sprintf("pre-law trend %+.3f per month (SE %.3f)\n", b[2], se[2]))
            cat(sprintf("level change in month 13 %+.2f (SE %.2f), trend change %+.3f per month (SE %.3f)\n", b[3], se[3], b[4], se[4]))
            fitted <- b[1] + b[2] * 24 + b[3] + b[4] * (24 - 13)
            counterfactual <- b[1] + b[2] * 24
            cat(sprintf("month 24: fitted %.1f vs %.1f without the law, difference %.1f\n", fitted, counterfactual, fitted - counterfactual))
            cat(sprintf("Durbin-Watson %.2f\n", fit$dw))
            placebo <- segmented_fit(rates[1:12], 7)
            cat(sprintf("placebo break at month 7 (pre-law data only): level %+.2f (SE %.2f), trend %+.3f (SE %.3f)\n",
                        placebo$beta[3], placebo$se[3], placebo$beta[4], placebo$se[4]))
          `,
        },
        expectedOutput: code`
        pre-law trend +0.481 per month (SE 0.045)
        level change in month 13 -5.21 (SE 0.44), trend change -0.394 per month (SE 0.064)
        month 24: fitted 42.1 vs 51.7 without the law, difference -9.5
        Durbin-Watson 1.86
        placebo break at month 7 (pre-law data only): level -0.09 (SE 0.75), trend +0.094 (SE 0.214)
      `,
        tests: {
          python: code`
            def test_exact_segmented_line_is_recovered():
                y = [10 + 0.5 * t - 3 * (t >= 7) - 0.2 * max(t - 7, 0) for t in range(1, 13)]
                beta, _, _ = segmented_fit(y, 7)
                assert all(abs(b - e) < 1e-9 for b, e in zip(beta, [10, 0.5, -3, -0.2]))

            def test_a_series_without_a_break_shows_no_change():
                y = [5 + 0.3 * t + (0.1 if t % 2 else -0.1) for t in range(1, 25)]
                beta, _, _ = segmented_fit(y, 13)
                assert abs(beta[2]) < 0.2 and abs(beta[3]) < 0.05

            def test_the_law_lowered_level_and_trend():
                beta, _, _ = segmented_fit(RATES, 13)
                assert beta[2] < 0 and beta[3] < 0
          `,
          r: code`
            test_that("an exact segmented line is recovered", {
              t <- 1:12
              y <- 10 + 0.5 * t - 3 * (t >= 7) - 0.2 * pmax(t - 7, 0)
              expect_equal(segmented_fit(y, 7)$beta, c(10, 0.5, -3, -0.2))
            })
            test_that("the fit matches lm", {
              t <- seq_along(rates)
              ref <- lm(rates ~ t + I(as.numeric(t >= 13)) + pmax(t - 13, 0))
              expect_equal(fit$beta, unname(coef(ref)))
            })
            test_that("the law lowered level and trend", {
              expect_lt(fit$beta[3], 0)
              expect_lt(fit$beta[4], 0)
            })
          `,
        },
        eli5Trace: [
          "Before the law, asthma visits crept up by about half a visit per 100,000 children each month.",
          "The month the law started, the rate dropped by about 5, and afterwards it stayed almost flat instead of climbing.",
          "By month 24, the rate is about 9.5 lower than the old trend would have predicted.",
          "Pretending a law started in month 7 shows nothing, which makes the real drop more believable.",
        ],
        complexity: { time: "O(n p^2 + p^3)", space: "O(n p)", note: "Seasonal terms, autocorrelation-robust errors and a comparison series add columns but not new ideas." },
        edgeCases: [
          "An exactly segmented series is recovered without error, which the first test checks.",
          "A series with no break gives level and slope changes near zero even with alternating noise.",
          "The placebo uses only pre-law months, so the real policy cannot leak into it.",
        ],
        incorrect: {
          language: "python",
          code: "effect = mean(rates[12:]) - mean(rates[:12])\nprint(f'law cut visits by {-effect:.1f}')",
          whyWrong: "A before-after difference of means ignores the existing upward trend and any seasonality, so it misstates the effect; here it would understate it because rates were rising before the law.",
          fix: "Model the pre-period trend with segmented regression, compare with the projected counterfactual, check autocorrelation and seasonality, and add a placebo date or comparison series.",
        },
        walkthrough: [
          { python: "X = [[1.0, t, float(t >= start)", r: "X <- cbind(1, t, as.numeric", pythonLines: 1, rLines: 1, eli5: "Build four columns: a baseline, time, an after-the-law switch and months since the law." },
          { python: "beta = solve(xtx", r: "beta <- as.vector(solve", pythonLines: 6, rLines: 3, eli5: "Fit the lines, then estimate how uncertain each number is and whether neighboring months' errors are linked." },
          { python: "fitted = beta[0]", r: "fitted <- b[1]", pythonLines: 3, rLines: 3, eli5: "Compare the fitted rate in month 24 with where the old trend would have gone." },
          { python: "placebo, placebo_se, _ =", r: "placebo <- segmented_fit", pythonLines: 2, rLines: 3, eli5: "Pretend the law started earlier, using only pre-law months, and check that no change appears." },
        ],
      },
      flow: {
        title: "Evaluate a policy without randomization",
        nodes: [
          node("design", "Pick design from rollout", 0, 100),
          node("prereg", "Pre-register date and outcome", 250, 100),
          node("fit", "Fit segmented model", 500, 100),
          node("checks", "Placebos and comparisons", 750, 100),
          node("report", "Effect with intervals", 750, 260),
        ],
        edges: [edge("design", "prereg"), edge("prereg", "fit"), edge("fit", "checks"), edge("checks", "report")],
        steps: [
          step("design", "", "Use how the change rolled out: a start date, a cutoff or one treated region."),
          step("design prereg", "design-prereg", "Fix the start date, outcome and model before looking at results."),
          step("prereg fit", "prereg-fit", "Estimate level and slope changes against the projected trend."),
          step("fit checks", "fit-checks", "Test placebo dates, a comparison series, seasonality and autocorrelation."),
          step("checks report", "checks-report", "Report absolute and relative effects with intervals and known threats."),
        ],
      },
      practice: [
        {
          id: "w08-qe-cooccurring",
          type: "case",
          prompt: "A county's opioid overdose deaths fell after a naloxone program began in March. A new fentanyl test-strip program started the same month. How do you separate the effects?",
          answer: "A single ITS cannot separate them because both start together. Look for variation: different start dates or coverage across areas (a controlled ITS or difference-in-differences across counties), dose-response with program intensity, outcomes only one program should affect (naloxone reverses overdoses, so nonfatal overdose reversals should rise), and comparison counties with only one program.",
          rubric: ["Co-occurring intervention threat", "Cross-area variation", "Dose-response or specific outcomes", "Comparison units"],
        },
        {
          id: "w08-qe-rdd",
          type: "recall",
          prompt: "A scholarship goes to students with a test score of at least 80. What does regression discontinuity estimate, and what could invalidate it?",
          answer: "It estimates the scholarship's effect for students near a score of 80, from the jump in outcomes at the cutoff. It fails if students can precisely manipulate scores around 80 (check for bunching with a density test), if other things change at 80, or if the bandwidth or functional form drives the result.",
          rubric: ["Local effect at the cutoff", "Manipulation and density test", "Other discontinuities", "Bandwidth sensitivity"],
        },
        {
          id: "w08-qe-synth",
          type: "design",
          prompt: "One state raised its minimum wage; you have 40 other states and 10 years of quarterly employment. Outline a synthetic control analysis.",
          answer: "Choose the outcome and pre-period predictors, fit donor weights so the weighted states match the treated state's pre-period path, check pre-period fit, estimate the post-period gap, and assess significance with in-space placebos (pretend each donor was treated) and in-time placebos. Exclude donors with similar policies and report sensitivity to donor pool choices.",
          rubric: ["Donor weights on pre-period", "Fit check", "Placebo inference", "Donor pool sensitivity"],
        },
      ],
      references: [
        { title: "Bernal, Cummins and Gasparrini (2017): Interrupted time series regression for the evaluation of public health interventions: a tutorial, International Journal of Epidemiology 46(1)" },
        { title: "Imbens and Lemieux (2008): Regression discontinuity designs: a guide to practice, Journal of Econometrics 142(2)" },
        { title: "Abadie, Diamond and Hainmueller (2010): Synthetic control methods for comparative case studies, Journal of the American Statistical Association 105(490)" },
      ],
      lastReviewed: "2026-12-08",
    }),
    defineTopic({
      id: "w13-d05-llm-annotation-measurement",
      slug: "llm-annotation-measurement",
      title: "LLM coding as measurement: validation and bias-corrected estimates",
      domain: "llm",
      roles: ["social-data-scientist", "people-data-scientist", "public-health-data-scientist", "informatics-scientist", "data-scientist", "genai-engineer"],
      difficulty: "advanced",
      minutes: 50,
      prerequisites: ["w13-d01-prompt-engineering", "w06-d04-annotation-reliability", "w05-d02-confidence-intervals-bootstrap"],
      objectives: [
        "Treat a language model that codes text as a measurement instrument and validate it against a random gold-standard sample",
        "Explain why high agreement can still produce biased prevalence estimates when errors are asymmetric",
        "Combine model labels with a small human-coded sample using prediction-powered inference to get an unbiased estimate and valid interval",
      ],
      summary:
        "Researchers now use language models to code open-ended answers, posts and notes at scale. The model is an instrument: its labels have errors, and those errors can be systematic and differ across groups. Using model labels as if they were truth gives biased estimates with falsely narrow intervals. A random sample coded by humans lets you measure the errors and correct for them: prediction-powered inference adds the average human-minus-model difference from the gold sample to the model's estimate on everything else.",
      eli5: {
        analogy:
          "A fast new robot sorts thousands of letters into 'complaint' and 'not complaint'. You check 100 letters by hand and see the robot misses some complaints. Instead of trusting the robot's count, you add back the share it tends to miss.",
        steps: [
          "Pick 100 letters at random and have careful people sort them.",
          "Let the robot sort those same 100 and all the others.",
          "See how often the robot and the people disagree, and in which direction.",
          "Take the robot's count for everything and add the average correction from the hand-checked letters.",
        ],
        analogyLimit:
          "The correction only works if the hand-checked letters are a random sample and the robot behaves the same on the rest. If the robot is updated or the letters change, check again.",
      },
      senior: {
        definition:
          "With model predictions f(X) on N unlabeled items and human labels Y with predictions on n randomly sampled labeled items, the prediction-powered estimate of a mean is theta_PP = mean_N f(X) + mean_n (Y - f(X)). Its variance is Var(f) / N + Var(Y - f) / n, giving a normal interval. It is unbiased whatever the model's quality; a better model shrinks Var(Y - f) and the interval. Design-based supervised learning extends the idea to regression coefficients.",
        invariants: [
          "The gold sample must be drawn at random (or with known probabilities) from the same items the model codes.",
          "Human coding must itself be reliable: measure inter-coder agreement before treating it as the standard.",
          "Prompts, model version and decoding settings are frozen and recorded; any change requires revalidation.",
          "Errors are checked by subgroup, because a model can be accurate overall and biased for one group.",
        ],
        mechanism: [
          "In a random sample of 100 posts coded by humans and the model, they agree on 90% (kappa 0.80), which looks excellent.",
          "But the errors are one-sided: the model misses 8 human-coded positives and adds only 2 false positives, so it undercounts by 6 points.",
          "Using model labels alone on 2,000 posts gives 0.410 with a narrow interval (0.388 to 0.432) that excludes the corrected estimate: precise and wrong.",
          "Human labels alone give an unbiased 0.460 but a wide interval (0.362 to 0.558) from only 100 posts.",
          "Prediction-powered inference gives 0.470 (0.405 to 0.535): unbiased like the human sample and about a third narrower, because the model explains most of the variation.",
        ],
        complexity: "O(N + n) once predictions exist; the cost is model inference on N items and human coding of n items.",
        tradeoffs: [
          { option: "Model labels only", choose: "Exploration where bias does not change decisions.", cost: "Bias of unknown size and intervals that ignore measurement error." },
          { option: "Human coding only", choose: "Small corpora or high-stakes measures.", cost: "Expensive; wide intervals when the budget allows few items." },
          { option: "Gold sample plus correction (PPI, DSL)", choose: "Large corpora where valid inference matters.", cost: "Needs a random gold sample, reliable human coding and revalidation when anything changes." },
        ],
        failureModes: [
          "Reporting overall accuracy or kappa and assuming estimates are unbiased.",
          "Choosing gold examples by convenience or by where the model seemed uncertain, which breaks the random-sample guarantee.",
          "Changing the prompt or model version after validation without re-checking.",
          "Sending identifiable participant text to an external model without consent, data agreements and review.",
        ],
        production:
          "Write a codebook, measure human reliability, draw a random gold sample, freeze and log prompts and model versions, run the model on all items, estimate with PPI or DSL and report errors by subgroup. Re-validate on a fresh sample whenever the model, prompt or population changes, and keep identifiable text inside approved environments.",
        interviewAnswer:
          "I treat the language model as an instrument with measurement error. I code a random sample with trained humans, check their reliability, and compare the model to them, including by subgroup. Agreement can be high while errors still go one way, so I don't use model labels as truth. I combine model predictions on all items with the human-coded sample using prediction-powered inference or design-based supervised learning, which keeps estimates unbiased and gives valid intervals, and I revalidate whenever the prompt or model changes.",
      },
      implementation: {
        problem: "Estimate the share of posts expressing a coded theme using model labels, human labels and prediction-powered inference, and compare their intervals.",
        input: "A random gold sample of 100 posts with human and model codes, plus 2,000 posts coded only by the model (820 positive).",
        python: {
          code: code`
            import math
            from statistics import NormalDist

            # random gold sample coded by trained humans and by the model: (human, model) -> count
            GOLD = {(1, 1): 38, (1, 0): 8, (0, 1): 2, (0, 0): 52}
            UNLABELED_N, UNLABELED_MODEL_POSITIVE = 2000, 820
            Z = NormalDist().inv_cdf(0.975)

            def mean(values):
                return sum(values) / len(values)

            def sample_var(values):
                m = mean(values)
                return sum((v - m) ** 2 for v in values) / (len(values) - 1)

            def ppi_mean(unlabeled, human, model):
                rectifier = [h - m for h, m in zip(human, model)]
                estimate = mean(unlabeled) + mean(rectifier)
                se = math.sqrt(sample_var(unlabeled) / len(unlabeled) + sample_var(rectifier) / len(rectifier))
                return estimate, se

            def interval(estimate, se):
                return f"{estimate:.3f} (95% CI {estimate - Z * se:.3f} to {estimate + Z * se:.3f})"

            gold = [pair for pair, count in GOLD.items() for _ in range(count)]
            human = [h for h, _ in gold]
            model = [m for _, m in gold]
            unlabeled = [1] * UNLABELED_MODEL_POSITIVE + [0] * (UNLABELED_N - UNLABELED_MODEL_POSITIVE)
            agree = mean([float(h == m) for h, m in gold])
            p_h, p_m = mean(human), mean(model)
            chance = p_h * p_m + (1 - p_h) * (1 - p_m)
            kappa = (agree - chance) / (1 - chance)
            print(f"gold sample: agreement {agree:.2f}, kappa {kappa:.2f}, model recall {GOLD[(1, 1)] / sum(human):.2f}, precision {GOLD[(1, 1)] / sum(model):.2f}")
            print("model labels only:  " + interval(mean(unlabeled), math.sqrt(sample_var(unlabeled) / len(unlabeled))))
            print("human labels only:  " + interval(p_h, math.sqrt(sample_var(human) / len(human))))
            print("prediction-powered: " + interval(*ppi_mean(unlabeled, human, model)))
          `,
        },
        r: {
          code: code`
            # random gold sample coded by trained humans and by the model
            gold <- data.frame(human = rep(c(1, 1, 0, 0), times = c(38, 8, 2, 52)),
                               model = rep(c(1, 0, 1, 0), times = c(38, 8, 2, 52)))
            unlabeled <- rep(c(1, 0), times = c(820, 1180))
            z <- qnorm(0.975)

            ppi_mean <- function(unlabeled, human, model) {
              rectifier <- human - model
              c(estimate = mean(unlabeled) + mean(rectifier),
                se = sqrt(var(unlabeled) / length(unlabeled) + var(rectifier) / length(rectifier)))
            }
            interval <- function(estimate, se) sprintf("%.3f (95%% CI %.3f to %.3f)", estimate, estimate - z * se, estimate + z * se)

            agree <- mean(gold$human == gold$model)
            p_h <- mean(gold$human); p_m <- mean(gold$model)
            chance <- p_h * p_m + (1 - p_h) * (1 - p_m)
            kappa <- (agree - chance) / (1 - chance)
            both <- sum(gold$human == 1 & gold$model == 1)
            cat(sprintf("gold sample: agreement %.2f, kappa %.2f, model recall %.2f, precision %.2f\n",
                        agree, kappa, both / sum(gold$human), both / sum(gold$model)))
            cat("model labels only:  ", interval(mean(unlabeled), sqrt(var(unlabeled) / length(unlabeled))), "\n", sep = "")
            cat("human labels only:  ", interval(p_h, sqrt(var(gold$human) / nrow(gold))), "\n", sep = "")
            ppi <- ppi_mean(unlabeled, gold$human, gold$model)
            cat("prediction-powered: ", interval(ppi[["estimate"]], ppi[["se"]]), "\n", sep = "")
          `,
        },
        expectedOutput: code`
        gold sample: agreement 0.90, kappa 0.80, model recall 0.83, precision 0.95
        model labels only:  0.410 (95% CI 0.388 to 0.432)
        human labels only:  0.460 (95% CI 0.362 to 0.558)
        prediction-powered: 0.470 (95% CI 0.405 to 0.535)
      `,
        tests: {
          python: code`
            def test_a_perfect_model_needs_no_correction():
                estimate, _ = ppi_mean([1, 0, 1, 0], [1, 0, 1], [1, 0, 1])
                assert estimate == 0.5

            def test_a_model_that_misses_everything_is_corrected():
                estimate, _ = ppi_mean([0] * 10, [1, 0, 1, 0], [0, 0, 0, 0])
                assert estimate == 0.5

            def test_ppi_is_narrower_than_human_only_here():
                _, se = ppi_mean(unlabeled, human, model)
                assert se < math.sqrt(sample_var(human) / len(human))
          `,
          r: code`
            test_that("a perfect model needs no correction", {
              expect_equal(ppi_mean(c(1, 0, 1, 0), c(1, 0, 1), c(1, 0, 1))[["estimate"]], 0.5)
            })
            test_that("a model that misses everything is corrected", {
              expect_equal(ppi_mean(rep(0, 10), c(1, 0, 1, 0), c(0, 0, 0, 0))[["estimate"]], 0.5)
            })
            test_that("PPI is narrower than human labels alone here", {
              expect_lt(ppi_mean(unlabeled, gold$human, gold$model)[["se"]], sqrt(var(gold$human) / nrow(gold)))
            })
          `,
        },
        eli5Trace: [
          "On the 100 hand-checked posts, the model agrees with people 90% of the time, which sounds great.",
          "But it misses 8 posts people marked as positive and wrongly marks only 2, so it undercounts.",
          "Counting with the model alone says 41% with a tiny margin, but that margin is about the wrong number.",
          "Adding the average correction from the hand-checked posts gives 47%, with a margin about a third smaller than using the 100 hand-coded posts alone.",
        ],
        complexity: { time: "O(N + n)", space: "O(N + n)", note: "The real costs are model calls on N items and human coding of n items." },
        edgeCases: [
          "A perfect model gives a zero correction and the model's mean, which the first test checks.",
          "A model that never says yes is fully corrected by the gold sample, though with a wide interval.",
          "If the model's errors were not random with respect to the gold sample's selection, the correction would be biased, so the sample must be random.",
        ],
        incorrect: {
          language: "python",
          code: "labels = [llm_code(post) for post in posts]\nprint(f'{mean(labels):.1%} of posts mention the theme (n = {len(labels)})')",
          whyWrong: "It treats model labels as ground truth: any systematic under- or over-detection becomes bias, and the large n gives a falsely narrow interval.",
          fix: "Code a random gold sample with trained humans, check reliability and subgroup errors, and estimate with prediction-powered inference or design-based supervised learning.",
        },
        walkthrough: [
          { python: "def ppi_mean", r: "ppi_mean <- function", pythonLines: 5, rLines: 5, eli5: "Take the model's average on everything, add the average human-minus-model gap from the gold sample, and combine both sources of uncertainty." },
          { python: "agree = mean(", r: "agree <- mean(", pythonLines: 4, rLines: 4, eli5: "Check how often model and humans agree and how much of that agreement chance would give." },
          { python: "print(\"model labels only:", r: "cat(\"model labels only:", pythonLines: 3, rLines: 4, eli5: "Compare three estimates: model only, humans only and the corrected combination." },
        ],
      },
      flow: {
        title: "Use a model as a measurement instrument",
        nodes: [
          node("codebook", "Codebook and reliable coders", 0, 100),
          node("gold", "Random gold sample", 250, 100),
          node("freeze", "Freeze prompt and model", 500, 100),
          node("validate", "Errors overall and by group", 750, 100),
          node("estimate", "Bias-corrected estimates", 750, 260),
        ],
        edges: [edge("codebook", "gold"), edge("gold", "freeze"), edge("freeze", "validate"), edge("validate", "estimate")],
        steps: [
          step("codebook", "", "Define the construct and confirm trained human coders agree."),
          step("codebook gold", "codebook-gold", "Draw a random sample for human coding before running the model."),
          step("gold freeze", "gold-freeze", "Fix and record the prompt, model version and settings."),
          step("freeze validate", "freeze-validate", "Measure errors against the gold sample, overall and by subgroup."),
          step("validate estimate", "validate-estimate", "Estimate with prediction-powered inference and revalidate after any change."),
        ],
      },
      practice: [
        {
          id: "w13-llm-measure-kappa",
          type: "recall",
          prompt: "A model agrees with human coders with kappa 0.80. Why can prevalence estimates from model labels still be biased?",
          answer: "Kappa summarizes agreement but not the direction of errors. If most disagreements are misses (false negatives) rather than false positives, the model undercounts systematically. Bias depends on false positives minus false negatives, which kappa does not report.",
          rubric: ["Kappa ignores error direction", "Asymmetric errors bias prevalence", "Compare FP and FN counts"],
        },
        {
          id: "w13-llm-measure-subgroup",
          type: "case",
          prompt: "Your model codes mental-health disclosures in posts. It is accurate overall but misses more disclosures written in African American English. What are the consequences and remedies?",
          answer: "Group comparisons would be biased: the affected group's prevalence is undercounted, which could understate need. Validate by subgroup with enough gold items per group, estimate with corrections by group (PPI within groups or DSL with group covariates), consider prompt or model changes and involve community members in codebook design.",
          rubric: ["Differential measurement error", "Biased comparisons", "Subgroup validation and correction", "Codebook input"],
        },
        {
          id: "w13-llm-measure-design",
          type: "design",
          prompt: "You have budget to hand-code 300 of 40,000 interview transcripts. How do you use a language model and those 300 codes to estimate how a theme varies by region?",
          answer: "Freeze a codebook and prompt, run the model on all transcripts, draw the 300 at random (stratified by region if some regions are small, with known probabilities), have two coders code them with a reliability check, estimate regional prevalence with design-based supervised learning or PPI adapted for regression, report subgroup error rates, and revalidate if the model changes.",
          rubric: ["Random or stratified gold sample", "Reliability", "DSL or PPI for regression", "Subgroup errors and revalidation"],
        },
      ],
      references: [
        { title: "Angelopoulos, Bates, Fannjiang, Jordan and Zrnic (2023): Prediction-powered inference, Science 382(6671)" },
        { title: "Egami, Hinck, Stewart and Wei (2023): Using imperfect surrogates for downstream inference: design-based supervised learning for social science applications of large language models, NeurIPS 2023" },
        { title: "Ziems et al. (2024): Can large language models transform computational social science? Computational Linguistics 50(1)" },
      ],
      lastReviewed: "2026-12-08",
    }),
  ],
};
