# Beyond Greedy Search

### Evaluating Advanced Game-Playing AI in a Number-Based Strategy Game

**Carmela Dangale · George Mason University · CS 480 — Introduction to Artificial Intelligence · Fall 2026**

This project extends my existing [Number Board Game](https://carmelad.github.io/NumberBoardGame/) with adversarial search, Monte Carlo Tree Search (MCTS), and persistent search-tree reuse. It evaluates the relationship between playing strength, decision latency, and computational effort through reproducible experiments in two game environments.

The original game remains a standalone browser application. Connect Four is a supplementary research benchmark, not an additional mode in the original game. Its optional interactive demonstration runs on a separate local server.

## Contents

- [Research objectives](#research-objectives)
- [Game environments](#game-environments)
- [AI strategies](#ai-strategies)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Connect Four research demonstration](#connect-four-research-demonstration)
- [Testing](#testing)
- [Experimental methodology](#experimental-methodology)
- [Results](#results)
- [Reproducing the experiments](#reproducing-the-experiments)
- [Data and figures](#data-and-figures)
- [Limitations and future work](#limitations-and-future-work)
- [Contribution and references](#contribution-and-references)

## Research objectives

1. Determine whether adversarial lookahead and simulation-based search outperform the original greedy opponent.
2. Measure how computational budgets affect decision latency, retained search information, and relative competitive performance.
3. Isolate the effect of persistent MCTS subtree reuse under equal new-simulation budgets.
4. Examine whether the observed benefits extend to Connect Four.

This is an empirical study of established search algorithms and research-supported optimizations, not a claim to have invented a new algorithm or achieved state-of-the-art absolute playing strength.

### Evaluation at a glance

| Metric | Final result |
|---|---:|
| Formal games | 1,800 |
| Number Board Game matches | 1,200 |
| Connect Four matches | 600 |
| Matched trial pairs (across conditions) | 900 |
| AI decisions analyzed | 82,055 |
| Automated correctness tests passed | 78 |
| Paired Minimax pruning comparisons | 90 |
| Generated research figures | 14 |
| Processed CSV datasets | 5 |

## Game environments

### Number Board Game

The original application includes Solo Mode, Target Challenge, Versus AI, player profiles, and saved progress. The CS 480 extension focuses on the Versus AI mode while preserving existing gameplay functionality.

Players remove pairs of equal numbers or numbers that sum to ten, subject to horizontal, vertical, diagonal, and permitted wraparound connection rules. Intervening cells must satisfy the game's connection-path requirements. A match earns the path length (including endpoints), plus 10 points per cleared row and 150 points for clearing the entire board.

When no valid match remains, the Add Numbers action duplicates remaining values if shared addition resources are available. There are three additions per level. An addition does not switch the current player. Experimental matches begin on an eight-row, ten-column seeded board and terminate when the level is cleared or no legal action remains. The higher final score wins; equal scores result in a draw. The browser game supports multi-level progression, which is outside the formal benchmark scope.

### Connect Four

The independent simulation engine implements a six-row, seven-column board, gravity-based piece placement, alternating turns, horizontal/vertical/diagonal wins, and draws on full boards. Both MCTS variants use the same generalized search core. Each formal match begins with an empty board; seeded random streams control stochastic search decisions.

## AI strategies

| Strategy | Decision mechanism | Formal configuration |
|---|---|---|
| Greedy | Maximizes immediate estimated match reward; random tie-breaking | No lookahead |
| Minimax | Depth-limited adversarial search with alpha-beta pruning | Depth 2 |
| Standard MCTS | UCT selection, random expansion and rollouts, reward backpropagation | 100, 500, 1,000 new simulations |
| MCTS Tree Reuse | Same MCTS search, retaining the subtree matching the observed state | Same new-simulation budgets |

Minimax evaluates the root player's score advantage with a signed, weighted estimate of the strongest immediately available match (weight 0.25 for nonterminal states). The search uses the current player stored in each state, rather than assuming every action switches turns.

MCTS uses an exploration constant of √2, uniformly random legal-action rollouts, a maximum of 100 rollout actions, and rewards of +1, 0, or −1 from the searching player's perspective. The selected action is the most visited root child. Both variants share reward, selection, expansion, and rollout policies.

Persistent MCTS searches its existing tree for the newly observed state and re-roots the matching subtree when valid. If no match exists, the agent restarts from a fresh root. The retained visit counts and rewards augment the newly executed simulations:

`effective root visits = retained visits + new simulations`

Equal new-simulation budgets do not imply equal cumulative information, memory use, or elapsed time.

## Architecture

```mermaid
flowchart TD
    UX[Browser UX extension] --> UI[Number Board Game browser UI]
    UI --> CTRL[AI controller]
    CTRL --> AG[Number Board Game agents]
    AG --> NBG[Number Board Game state engine]
    RUN[Number Board Game benchmark runner] --> AG
    CF[Connect Four state engine] --> CORE[Generalized MCTS core]
    CFB[Connect Four benchmark runner] --> CORE
    DEMO[Local Connect Four demo] --> CORE
    RUN --> RAW[Raw experiment records]
    CFB --> RAW
    PRUNE[Pruning benchmark] --> RAW
    RAW --> PY[Python analysis]
    PY --> OUT[CSV summaries and figures]
```

The simulation engines expose independent state creation, legal-action generation, cloning, action application, and terminal-state detection. Hypothetical actions do not mutate the active state. The browser controller uses the original Number Board Game agent modules; the generalized MCTS core supports the secondary research environment and was checked against the original implementation using selected seeded equivalence tests.

### Browser experience and maintainability

The original browser files retain responsibility for gameplay, profiles, onboarding and saved sessions. The later browser UX upgrade is organized into two dedicated files: `board-ux.js` manages interactive practice, player color preferences, match ownership, recent-move summaries and automatic forced Add Numbers actions during AI turns; `board-ux.css` contains their visual styling. Both are loaded by `index.html`, with the JavaScript loaded after the original application scripts.

Matched numbers remain visible and unplayable until their row is cleared. Older matches are softly shaded in their owner's color, while the most recent match for each player has stronger shading. Ownership is associated with the existing removed-number history rows so it can follow row removal without changing numerical game states. Color preferences and a bounded cache of visual snapshots are kept in browser local storage. Older saved games without a matching visual snapshot use neutral shading; this cache is separate from the original persistence format and is not a profile-specific storage system.

The practice boards are independent of the active game and its scores. Target Challenge retains its original onboarding and mechanics. The UX extension is a post-experiment browser enhancement, not a new research algorithm. The simulation engines, search agents, benchmark runners and archived experimental records remain unchanged. No installation script or temporary HTML backup is required in the tracked repository once the extension is installed.

### Repository structure

```text
NumberBoardGame/
├── index.html                     # Original browser application
├── game.js                        # Gameplay and controller integration
├── ai.js                          # Original AI-related browser code
├── target.js                      # Target Challenge
├── onboarding.js                  # Original tutorials and onboarding
├── board-ux.js                    # Interactive practice, ownership, move summaries, AI turn support
├── board-ux.css                   # Color palette and accessible visual hierarchy
├── persistence.js                 # Saved sessions
├── profiles.js                    # Profile data
├── profile-ui.js                  # Profile interface
├── engine/
│   ├── gameState.js               # Number Board Game simulation
│   ├── connectFour.js             # Connect Four simulation
│   └── random.js                  # Seeded PRNG
├── agents/
│   ├── greedy.js
│   ├── minimax.js
│   ├── mcts.js
│   ├── mctsReuse.js
│   ├── mctsCore.js                # Generalized MCTS
│   └── controller.js
├── benchmarks/
│   ├── boards.js
│   ├── runner.js
│   ├── pilot.js
│   ├── performance.js
│   ├── experiment.js
│   ├── connectFourBenchmark.js
│   └── pruning.js
├── tests/                         # Automated correctness tests
├── analysis/
│   ├── analyze.py
│   ├── supplementary.py
│   └── requirements.txt
├── results/
│   ├── raw/                       # JSON/JSONL records and metadata
│   ├── processed/                 # Statistical CSV summaries
│   └── plots/                     # Generated figures
├── demos/
│   └── connect-four-demo.js        # Optional local demonstration
├── docs/                          # Supporting documentation
└── README.md
```

## Getting started

The research implementation is maintained on the `cs480-ai-upgrade` branch. The public GitHub Pages application may reflect the original branch rather than the research extension.

### Requirements

- Node.js (formal experiments used v24.14.1)
- Python 3 with `venv` and `pip` (analysis dependencies are pinned)
- A modern web browser
- Git for cloning the repository

The JavaScript engines, benchmark runners, tests, and local demo use Node.js built-in facilities and do not require a separate npm dependency installation. Python dependencies are required only for statistical analysis.

### Clone and launch

```bash
git clone --branch cs480-ai-upgrade https://github.com/carmelad/NumberBoardGame.git
cd NumberBoardGame
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000), select Versus AI, and choose an opponent strategy in the introductory interface. The browser uses smaller interactive search budgets than the formal experiments to support responsiveness (Minimax depth 2; MCTS 50 simulations, rollout cap 30 in the controller configuration). Do not interpret interactive timings as formal benchmark measurements.

## Connect Four research demonstration

The optional local research interface is provided in `demos/connect-four-demo.js`. It uses the existing Connect Four engine and generalized MCTS core; it does not modify the original game's UI or write benchmark records.

From the repository root, in a separate terminal:

```bash
node demos/connect-four-demo.js
```

Open [http://127.0.0.1:8001](http://127.0.0.1:8001). Choose a player type for Red and Gold, select the budget and seed, and click **Apply & reset**. Use **Step AI** to inspect individual decisions, **Auto play** to watch the match, or select **Human player** and click a column when it is your turn. For human-versus-AI matches, advance the AI using Step AI. **Pause** stops automatic advancement after the current request; **Apply & reset** starts a new match.

The dashboard displays new simulations, decision latency, retained nodes, retained visits, effective root visits, new nodes created, and a move history. Demonstration timings are illustrative rather than formal research results. The server binds to the local loopback interface only. Stop it with Ctrl+C. This is a single-session demonstration, not a multi-user hosted service.

## Testing

Run all automated tests from the repository root:

```bash
for file in tests/*.test.js; do
  node "$file" || exit 1
done
```

| Test category | Passed |
|---|---:|
| Number Board Game engine | 18 |
| Greedy | 5 |
| Minimax | 8 |
| Standard MCTS | 10 |
| MCTS Tree Reuse | 10 |
| Connect Four engine | 14 |
| Generalized MCTS | 13 |
| **Total** | **78** |

Tests cover legal moves, scoring, state immutability, terminal states, simulation budgets, reward perspective, tree retention, and selected equivalence cases. Manual browser regression testing was also completed by the project author, who reported successful functionality. Automated tests do not prove correctness for every possible state; the local research demo is a separate interface and should be smoke-tested before recording.

## Experimental methodology

Each of nine formal conditions contains 100 seeded trial pairs, with player assignments reversed between the two games of each pair. Number Board Game uses seeds 2000–2099 and Connect Four uses seeds 3000–3099. Each condition contains 200 completed games. Seeded pseudorandom streams control randomized board generation (where applicable) and search decisions.

| Environment | Comparison | Configuration | Games |
|---|---|---|---:|
| Number Board Game | Greedy vs. Minimax | Depth 2 | 200 |
| Number Board Game | Greedy vs. MCTS | 100 | 200 |
| Number Board Game | Greedy vs. Tree Reuse | 100 | 200 |
| Number Board Game | MCTS vs. Tree Reuse | 100 | 200 |
| Number Board Game | MCTS vs. Tree Reuse | 500 | 200 |
| Number Board Game | MCTS vs. Tree Reuse | 1,000 | 200 |
| Connect Four | MCTS vs. Tree Reuse | 100 | 200 |
| Connect Four | MCTS vs. Tree Reuse | 500 | 200 |
| Connect Four | MCTS vs. Tree Reuse | 1,000 | 200 |

The supplementary pruning evaluation uses 30 seeded four-row boards at each of depths 1, 2, and 3. Pruned and unpruned searches use the same evaluation function and depth, with execution order alternated by seed.

### Metrics and statistics

Win rate is wins divided by completed games, including draws in the denominator. Direct win-rate advantage is `(wins - losses) / games`; positive values favor the evaluated agent. Other metrics include score difference, median and 95th-percentile decision latency, visited Minimax nodes, new MCTS nodes and simulations, rollout steps, and retained nodes and visits.

Paired bootstrap confidence intervals use 10,000 resamples of complete seed pairs and the 2.5th and 97.5th percentiles. Individual intervals are not adjusted for multiple comparisons. Pilot and redundant recovery records are preserved but excluded from the formal analysis. The experiments used an Apple M2 (ARM64), macOS, Node.js v24.14.1, NumPy 2.0.2, pandas 2.3.3, and Matplotlib 3.9.4.

## Results

### Advanced search versus Greedy

| Agent | Wins | Losses | Draws | Win rate | Paired 95% win-rate CI | Mean score advantage |
|---|---:|---:|---:|---:|---|---:|
| Minimax | 154 | 45 | 1 | 77.0% | 71.0–82.5% | +57.90 |
| Standard MCTS | 176 | 24 | 0 | 88.0% | 82.99–92.5% | +67.44 |
| MCTS Tree Reuse | 178 | 22 | 0 | 89.0% | 84.5–93.0% | +74.25 |

![Advanced algorithms versus Greedy](results/plots/algorithms_vs_greedy.png)

All three advanced strategies outperformed Greedy in their respective comparisons. MCTS variants used 100 simulations here; Minimax used depth 2. The 1-point difference in win rates against Greedy is not itself evidence of superiority between the MCTS variants.

### Direct MCTS tree-reuse comparison

| Environment | New simulations | Standard wins | Reuse wins | Draws | Reuse win rate | Reuse advantage | Paired 95% advantage CI |
|---|---:|---:|---:|---:|---:|---:|---|
| Number Board Game | 100 | 83 | 115 | 2 | 57.5% | +16 pp | +2.5 to +29.5 pp |
| Number Board Game | 500 | 79 | 117 | 4 | 58.5% | +19 pp | +5.5 to +32.5 pp |
| Number Board Game | 1,000 | 86 | 112 | 2 | 56.0% | +13 pp | −1 to +27 pp |
| Connect Four | 100 | 91 | 101 | 8 | 50.5% | +5 pp | −8 to +18.5 pp |
| Connect Four | 500 | 97 | 94 | 9 | 47.0% | −1.5 pp | −14.5 to +12 pp |
| Connect Four | 1,000 | 87 | 101 | 12 | 50.5% | +7 pp | −7 to +21 pp |

*pp = percentage points.*

![Tree reuse advantage and confidence intervals](results/plots/reuse_advantage_ci.png)

![Tree reuse win rates by budget](results/plots/reuse_win_rates.png)

Tree reuse won more matches at all three Number Board Game budgets, but only the 100- and 500-simulation advantage intervals excluded zero. The 1,000-simulation comparison and all Connect Four comparisons were inconclusive at the individual 95% level. This supports an environment-dependent interpretation without establishing a statistically tested interaction between environments. The observed advantage was not monotonic in budget.

### Tree retention

| Environment | Budget | Reuse rate | Mean retained visits | Mean effective root visits |
|---|---:|---:|---:|---:|
| Number Board Game | 100 | 67.23% | 30.44 | 130.44 |
| Number Board Game | 500 | 87.75% | 182.25 | 682.25 |
| Number Board Game | 1,000 | 94.81% | 397.75 | 1,397.75 |
| Connect Four | 100 | 91.96% | 9.14 | 109.14 |
| Connect Four | 500 | 93.72% | 85.45 | 585.45 |
| Connect Four | 1,000 | 93.86% | 212.24 | 1,212.24 |

![Tree retention rates](results/plots/tree_reuse_rates.png)

Higher retention did not consistently correspond to a higher competitive advantage. No truncated rollouts were recorded in the formal MCTS experiments.

### Computational cost

Number Board Game direct MCTS comparisons (milliseconds per decision):

| Budget | Standard median | Reuse median | Standard p95 | Reuse p95 |
|---:|---:|---:|---:|---:|
| 100 | 50.91 | 50.47 | 325.69 | 325.85 |
| 500 | 244.00 | 241.65 | 1,512.70 | 1,508.16 |
| 1,000 | 515.84 | 505.77 | 3,157.55 | 3,150.42 |

![Latency at 1,000 simulations](results/plots/final-reuse-1000-latency.png)

At 1,000 simulations, standard MCTS created 4,791,815 new nodes over 5,549 decisions; reusable MCTS created 4,610,721 new nodes over 5,586 decisions. Both executed 1,000 new simulations per decision, for 5,549,000 and 5,586,000 simulations respectively. Fewer new nodes does not imply lower peak memory or fewer total simulations. The observed timing differences are small and do not establish end-to-end time savings.

### Alpha-beta pruning

| Depth | Mean nodes without pruning | Mean nodes with pruning | Mean per-board reduction |
|---:|---:|---:|---:|
| 1 | 26.80 | 26.80 | 0.00% |
| 2 | 695.60 | 77.60 | 88.20% |
| 3 | 16,196.07 | 829.67 | 94.29% |

![Alpha-beta pruning node counts](results/plots/alpha_beta_nodes.png)

All 90 paired comparisons returned equal Minimax evaluations. At depth 3, mean measured latency decreased from 626.75 ms to 32.11 ms (approximately 19.5× ratio). Because concurrent workloads may have influenced timing, the node-count reduction provides the more direct evidence of pruning effectiveness.

## Reproducing the experiments

The original formal datasets are archived in commit `a82584f`. Reproducing them requires substantial computation, particularly the 1,000-simulation Number Board Game condition. For a quick demonstration, use the local dashboard or the small pilot scripts instead.

**Preserve the archived results.** For a complete independent reproduction, work in a separate clone. The following commands move the archived result directory aside in that clone, then recreate the formal datasets with the original experiment names recognized by the analysis scripts. Do not run the move command in your main submission working copy. If `results-archived` already exists, choose a fresh clone instead.

```bash
mv results results-archived
mkdir -p results/raw results/processed results/plots
```

Run from the repository root, one experiment at a time to minimize competing workloads:

```bash
node benchmarks/experiment.js --name final-greedy-minimax --a greedy --b minimax --trials 100 --rows 8 --depth 2 --seed 2000
node benchmarks/experiment.js --name final-greedy-mcts --a greedy --b mcts --trials 100 --rows 8 --iterations 100 --seed 2000
node benchmarks/experiment.js --name final-greedy-reuse --a greedy --b mctsReuse --trials 100 --rows 8 --iterations 100 --seed 2000
node benchmarks/experiment.js --name final-reuse-100 --a mcts --b mctsReuse --trials 100 --rows 8 --iterations 100 --seed 2000
node benchmarks/experiment.js --name final-reuse-500 --a mcts --b mctsReuse --trials 100 --rows 8 --iterations 500 --seed 2000
node benchmarks/experiment.js --name final-reuse-1000 --a mcts --b mctsReuse --trials 100 --rows 8 --iterations 1000 --seed 2000
node benchmarks/connectFourBenchmark.js --name connect-four-100 --trials 100 --iterations 100 --seed 3000
node benchmarks/connectFourBenchmark.js --name connect-four-500 --trials 100 --iterations 500 --seed 3000
node benchmarks/connectFourBenchmark.js --name connect-four-1000 --trials 100 --iterations 1000 --seed 3000
node benchmarks/pruning.js
```

The MCTS rollout limit defaults to 100, and the Number Board Game action cap defaults to 2,000. The formal runner records each completed game as a JSONL line and refuses to overwrite an existing named experiment. The pruning script writes a fixed filename, so keep the original data separate. Timing can vary across runs and hardware. On macOS, `caffeinate -i` can be prefixed to a long Node command to prevent idle system sleep while it runs.

### Regenerate statistical summaries and plots

The following commands can also be run directly against the archived datasets without repeating the experiments:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r analysis/requirements.txt
python analysis/analyze.py
python analysis/supplementary.py
```

Expected archived-data totals:

```text
Loaded games: 1800
Paired games analyzed: 1800
Paired decisions analyzed: 82055
Analysis complete.
```

The analysis excludes pilot runs and `final-reuse-500-part2.jsonl`, checks duplicate experiment/seed/order keys, and analyzes complete matched pairs. A new reproduction can have different timing values. The `reproduction-*` filename convention is useful for isolated tests, but those files are not automatically included in the formal analysis.

## Data and figures

| Path | Contents |
|---|---|
| `results/raw/*.jsonl` | Individual games, seeds, scores, outcomes, decision records |
| `results/raw/*-metadata.json` | Configurations and runtime provenance |
| `results/raw/*-summary.json` | Per-experiment summaries |
| `results/raw/minimax-pruning.json` | Paired pruning records |
| `results/processed/games.csv` | Game-level data |
| `results/processed/decisions.csv` | Decision-level data |
| `results/processed/game_summary.csv` | Outcomes, score differences and confidence intervals |
| `results/processed/decision_summary.csv` | Latency, search effort and retention |
| `results/processed/pruning_summary.csv` | Pruning summaries |
| `results/plots/` | 14 generated research figures |

The full dataset includes pilot and recovery files for transparency. Do not count them as additional formal games.

## Limitations and future work

- Number Board Game benchmarks stop at a single level rather than full multi-level play.
- The experiments compare equal new-simulation budgets, not equal time or equal memory budgets. Higher budgets were not tested against a fixed opponent at every setting, so absolute strength changes are not isolated.
- Timing is hardware-dependent. Number Board Game decision measurements exclude some tree-observation overhead; Connect Four records combined observation overhead separately. Concurrent processes may affect timings.
- Only two game environments were evaluated. Random rollouts, limited search budgets, and fixed reward policies constrain the conclusions.
- Confidence intervals are unadjusted for multiple comparisons, and seeds are shared across budgets. Five Connect Four pilot seeds overlap the formal seed range; pilot records are excluded.
- The original 500-simulation run completed, so the redundant 72-game recovery run was excluded. Some Connect Four metadata records the commit preceding the benchmark-source commit because the code was executed before being committed.
- Retained-node counts do not directly measure peak memory consumption. Selected automated tests and manual browser testing do not establish exhaustive correctness. The later UX enhancement has not been evaluated through a formal usability study; the softer ownership styling is a design choice, not an experimentally established improvement.

Future work includes heuristic-guided rollouts, adaptive simulation budgets, learned value functions, memory-constrained reuse, seeded multi-level evaluation, additional standardized games, equal-time and fixed-opponent comparisons, and background browser execution using Web Workers.

## Contribution and references

**Author:** Carmela Dangale. Individual CS 480 project. The pre-existing Number Board Game is prior work; the course contribution comprises the independent simulation architecture, advanced AI extensions, generalized MCTS, secondary benchmark, testing, experimental analysis, and documentation. The browser UX extension and local visualization were added after formal data collection and are not part of the measured experiments.

**Repository:** https://github.com/carmelad/NumberBoardGame  
**Research branch:** https://github.com/carmelad/NumberBoardGame/tree/cs480-ai-upgrade  
**Archived experimental data:** commit `a82584f`  
**Original game:** https://carmelad.github.io/NumberBoardGame/

Research background (references carried over from the approved proposal):

1. Silver et al. (2018), *A General Reinforcement Learning Algorithm That Masters Chess, Shogi, and Go Through Self-Play*. Science. https://doi.org/10.1126/science.aar6404
2. Soemers et al. (2016), *Enhancements for Real-Time Monte-Carlo Tree Search in General Video Game Playing*. IEEE CIG. https://doi.org/10.1109/CIG.2016.7860448
3. Soemers et al. (2024), *Towards a Characterisation of Monte-Carlo Tree Search Performance in Different Games*. https://arxiv.org/abs/2406.09242
4. *Speculative Monte-Carlo Tree Search*. NeurIPS 2024. https://proceedings.neurips.cc/paper_files/paper/2024/hash/a19940b01b77b6acd41ff8b32b334e7c-Abstract-Conference.html
5. Lanctot et al. (2019), *OpenSpiel: A Framework for Reinforcement Learning in Games*. https://arxiv.org/abs/1908.09453
6. Dangale, C., *Number Board Game*. https://github.com/carmelad/NumberBoardGame

The implementation is independent of AlphaZero, Speculative MCTS, and OpenSpiel; those works provide research context rather than claims of reproduced systems or published benchmark scores.
