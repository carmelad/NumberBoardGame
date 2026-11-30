from pathlib import Path

import numpy as np
import pandas as pd
import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt

RAW = Path("results/raw")
PROCESSED = Path("results/processed")
PLOTS = Path("results/plots")

PLOTS.mkdir(parents=True, exist_ok=True)
PROCESSED.mkdir(parents=True, exist_ok=True)

# -----------------------------------
# Figure 1: Alpha-beta node reduction
# -----------------------------------

pruning = pd.read_json(
    RAW / "minimax-pruning.json"
)

summary = pruning.groupby("depth").agg(
    trials=("seed", "count"),
    standard_nodes=("standardNodes", "mean"),
    pruned_nodes=("prunedNodes", "mean"),
    node_reduction=("nodeReduction", "mean"),
    standard_latency=("standardLatencyMs", "mean"),
    pruned_latency=("prunedLatencyMs", "mean"),
    equal_evaluations=("equalEvaluation", "all")
).reset_index()

summary.to_csv(
    PROCESSED / "pruning_summary.csv",
    index=False
)

positions = np.arange(len(summary))

fig, ax = plt.subplots(figsize=(8, 5))

ax.bar(
    positions - 0.18,
    summary["standard_nodes"],
    width=0.36,
    label="Without pruning"
)

ax.bar(
    positions + 0.18,
    summary["pruned_nodes"],
    width=0.36,
    label="With alpha-beta pruning"
)

ax.set_yscale("log")
ax.set_xticks(positions)
ax.set_xticklabels(summary["depth"])

ax.set_xlabel("Search depth")
ax.set_ylabel("Mean nodes visited (log scale)")
ax.set_title("Effect of Alpha-Beta Pruning")
ax.legend()

fig.tight_layout()

fig.savefig(
    PLOTS / "alpha_beta_nodes.png",
    dpi=300
)

plt.close(fig)

# -----------------------------------
# Figure 2: Algorithm win rates
# -----------------------------------

games = pd.read_csv(
    PROCESSED / "game_summary.csv"
)

baseline = games[
    games["experiment"].str.startswith(
        "final-greedy-"
    )
    & (games["agent"] != "greedy")
].copy()

labels = {
    "minimax": "Minimax",
    "mcts": "Standard MCTS",
    "mctsReuse": "MCTS Tree Reuse"
}

baseline["label"] = baseline["agent"].map(
    labels
)

baseline = baseline.sort_values("win_rate")

fig, ax = plt.subplots(figsize=(8, 5))

rates = baseline["win_rate"] * 100

ax.bar(
    baseline["label"],
    rates,
    yerr=[
        (
            baseline["win_rate"]
            - baseline["win_ci_low"]
        ) * 100,
        (
            baseline["win_ci_high"]
            - baseline["win_rate"]
        ) * 100
    ],
    capsize=5
)

ax.axhline(
    50,
    linestyle="--",
    label="50% absolute win rate"
)

ax.set_ylim(0, 105)
ax.set_ylabel("Win rate against Greedy (%)")
ax.set_title("Advanced AI Algorithms vs. Greedy")
ax.legend()

fig.tight_layout()

fig.savefig(
    PLOTS / "algorithms_vs_greedy.png",
    dpi=300
)

plt.close(fig)

# -----------------------------------
# Figure 3: Tree reuse advantage
# -----------------------------------

reuse = games[
    (games["agent"] == "mctsReuse")
    & games["experiment"].str.startswith(
        ("final-reuse-", "connect-four-")
    )
].copy()

reuse = reuse.sort_values(["game", "budget"])

reuse["label"] = (
    reuse["game"]
    + " - "
    + reuse["budget"].astype(str)
)

fig, ax = plt.subplots(figsize=(10, 6))

positions = np.arange(len(reuse))

ax.errorbar(
    reuse["win_advantage"] * 100,
    positions,
    xerr=[
        (
            reuse["win_advantage"]
            - reuse["advantage_ci_low"]
        ) * 100,
        (
            reuse["advantage_ci_high"]
            - reuse["win_advantage"]
        ) * 100
    ],
    fmt="o",
    capsize=5
)

ax.axvline(0, linestyle="--")

ax.set_yticks(positions)
ax.set_yticklabels(reuse["label"])

ax.set_xlabel(
    "Win-rate advantage (percentage points)"
)

ax.set_title(
    "Tree Reuse Advantage with Paired 95% CI"
)

fig.tight_layout()

fig.savefig(
    PLOTS / "reuse_advantage_ci.png",
    dpi=300
)

plt.close(fig)

print("\nSUPPLEMENTARY ANALYSIS COMPLETE\n")

print(summary.round(4).to_string(index=False))

print("\nGenerated:")
print("alpha_beta_nodes.png")
print("algorithms_vs_greedy.png")
print("reuse_advantage_ci.png")
print("pruning_summary.csv")