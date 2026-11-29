import json
from pathlib import Path

import numpy as np
import pandas as pd
import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt


RAW = Path("results/raw")
PROCESSED = Path("results/processed")
PLOTS = Path("results/plots")

PROCESSED.mkdir(parents=True, exist_ok=True)
PLOTS.mkdir(parents=True, exist_ok=True)

BOOTSTRAP_SAMPLES = 10000

games = []
decisions = []

LABELS = {
    "greedy": "Greedy",
    "minimax": "Minimax",
    "mcts": "Standard MCTS",
    "mctsReuse": "MCTS Tree Reuse"
}


def normalize_experiment(name):
    if name == "final-reuse-500-part2":
        return "final-reuse-500"

    return name


def load_results():

    files = sorted(RAW.glob("*.jsonl"))

    seen = set()

    for file in files:
        # Exclude redundant recovery experiment.
        if file.name == "final-reuse-500-part2.jsonl":
            continue

        if not (
            file.name.startswith("final-")
            or file.name.startswith("connect-four-")
        ):
            continue

        if "pilot" in file.name:
            continue

        print(f"Reading {file.name}")

        with file.open() as source:

            for line_number, line in enumerate(source, 1):

                if not line.strip():
                    continue

                try:
                    record = json.loads(line)

                except json.JSONDecodeError:
                    raise ValueError(
                        f"Invalid JSON: {file}, "
                        f"line {line_number}"
                    )

                if not record.get("completed"):
                    print(
                        f"WARNING: Incomplete game "
                        f"in {file.name}"
                    )
                    continue

                experiment = normalize_experiment(
                    record["experiment"]
                )

                config = record.get("config", {})

                game = record.get(
                    "game",
                    "Number Board Game"
                )

                seed = record.get(
                    "pairSeed",
                    record.get("seed")
                )

                reversed_order = record["reversed"]

                key = (
                    experiment,
                    seed,
                    reversed_order
                )

                if key in seen:
                    raise ValueError(
                        f"Duplicate game detected: {key}"
                    )

                seen.add(key)

                human_agent = record.get(
                    "humanAgent",
                    config.get("humanAgent")
                )

                ai_agent = record.get(
                    "aiAgent",
                    config.get("aiAgent")
                )

                budget = record.get(
                    "iterations",
                    config.get("iterations")
                )

                winner = record["winner"]

                winning_agent = (
                    "draw" if winner == "draw"
                    else human_agent if winner == "human"
                    else ai_agent
                )

                human_score = record.get("humanScore")
                ai_score = record.get("aiScore")

                game_id = (
                    f"{experiment}-{seed}-"
                    f"{int(reversed_order)}"
                )

                games.append({

                    "game_id": game_id,

                    "experiment": experiment,

                    "game": game,

                    "seed": seed,

                    "reversed": reversed_order,

                    "budget": budget,

                    "human_agent": human_agent,

                    "ai_agent": ai_agent,

                    "winner": winning_agent,

                    "human_score": human_score,

                    "ai_score": ai_score,

                    "actions": record["totalActions"],

                    "runtime_ms": record["elapsedMs"]

                })

                for decision in record["decisions"]:

                    decisions.append({

                        "game_id": game_id,

                        "experiment": experiment,

                        "game": game,

                        "seed": seed,

                        "budget": budget,

                        "agent": decision["agent"],

                        "turn": decision["turn"],

                        "action": decision.get(
                            "action", "drop"
                        ),

                        "latency_ms": decision["elapsedMs"],

                        "nodes_visited": decision.get(
                            "nodesExpanded", 0
                        ),

                        "nodes_created": decision.get(
                            "nodesCreated", 0
                        ),

                        "simulations": decision.get(
                            "simulations", 0
                        ),

                        "rollout_steps": decision.get(
                            "rolloutSteps", 0
                        ),

                        "truncated_rollouts": decision.get(
                            "truncatedRollouts", 0
                        ),

                        "retained_nodes": decision.get(
                            "retainedNodes", 0
                        ),

                        "retained_visits": decision.get(
                            "retainedVisits", 0
                        ),

                        "root_visits": decision.get(
                            "totalRootVisits", 0
                        ),

                        "reused": decision.get(
                            "reusedTree", False
                        ),

                        "observation_ms": decision.get(
                            "observationMs", np.nan
                        )

                    })


def paired_bootstrap(values):

    values = np.asarray(values, dtype=float)

    if len(values) < 2:
        return np.nan, np.nan

    rng = np.random.default_rng(42)

    samples = rng.choice(
        values,
        size=(BOOTSTRAP_SAMPLES, len(values)),
        replace=True
    )

    means = samples.mean(axis=1)

    return tuple(
        np.percentile(means, [2.5, 97.5])
    )


def summarize_games(game_df):

    rows = []

    for experiment, group in game_df.groupby(
        "experiment"
    ):

        valid_pairs = []

        for seed, pair in group.groupby("seed"):

            if (
                len(pair) == 2
                and set(pair["reversed"]) == {False, True}
            ):

                first = pair.loc[
                    pair["reversed"] == False
                ].iloc[0]

                second = pair.loc[
                    pair["reversed"] == True
                ].iloc[0]

                if (
                    first["human_agent"] != second["ai_agent"]
                    or first["ai_agent"] != second["human_agent"]
                ):
                    raise ValueError(
                        f"Incorrect reversal: "
                        f"{experiment}, {seed}"
                    )

                valid_pairs.append(seed)

        paired = group[
            group["seed"].isin(valid_pairs)
        ]

        print(
            f"{experiment}: {len(valid_pairs)} "
            f"complete pairs / "
            f"{len(paired)} paired games"
        )

        if paired.empty:
            continue

        agents = sorted(
            set(paired["human_agent"])
            | set(paired["ai_agent"])
        )

        for agent in agents:

            wins = int(
                (paired["winner"] == agent).sum()
            )

            draws = int(
                (paired["winner"] == "draw").sum()
            )

            losses = len(paired) - wins - draws

            win_values = (
                paired["winner"] == agent
            ).astype(float)

            outcomes = paired.assign(
                win_value=win_values
            )

            pair_rates = outcomes.groupby(
                "seed"
            )["win_value"].mean()

            low, high = paired_bootstrap(
                pair_rates
            )

            pair_advantage = outcomes.assign(

                advantage=np.where(

                    outcomes["winner"] == agent,
                    1,

                    np.where(
                        outcomes["winner"] == "draw",
                        0,
                        -1
                    )
                )

            ).groupby("seed")["advantage"].mean()

            adv_low, adv_high = paired_bootstrap(
                pair_advantage
            )

            score_difference = np.where(

                paired["human_agent"] == agent,

                paired["human_score"]
                - paired["ai_score"],

                paired["ai_score"]
                - paired["human_score"]

            ) if paired["human_score"].notna().all() else None

            rows.append({

                "experiment": experiment,

                "game": paired["game"].iloc[0],

                "budget": paired["budget"].iloc[0],

                "agent": agent,

                "pairs": len(valid_pairs),

                "games": len(paired),

                "wins": wins,

                "losses": losses,

                "draws": draws,

                "win_rate": wins / len(paired),

                "win_ci_low": low,

                "win_ci_high": high,

                "win_advantage": (
                    wins - losses
                ) / len(paired),

                "advantage_ci_low": adv_low,

                "advantage_ci_high": adv_high,

                "mean_score_difference": (
                    np.mean(score_difference)
                    if score_difference is not None
                    else np.nan
                ),

                "mean_game_runtime_ms":
                    paired["runtime_ms"].mean()

            })

    return pd.DataFrame(rows)


def summarize_decisions(decision_df):

    rows = []

    for (experiment, agent), group in (
        decision_df.groupby(["experiment", "agent"])
    ):

        simulations = group["simulations"].sum()

        rows.append({

            "experiment": experiment,

            "agent": agent,

            "decisions": len(group),

            "median_latency_ms":
                group["latency_ms"].median(),

            "p95_latency_ms":
                group["latency_ms"].quantile(0.95),

            "mean_latency_ms":
                group["latency_ms"].mean(),

            "total_nodes_visited":
                group["nodes_visited"].sum(),

            "total_nodes_created":
                group["nodes_created"].sum(),

            "total_new_simulations": simulations,

            "mean_simulations":
                group["simulations"].mean(),

            "total_rollout_steps":
                group["rollout_steps"].sum(),

            "reuse_rate":
                group["reused"].mean(),

            "mean_retained_nodes":
                group["retained_nodes"].mean(),

            "mean_retained_visits":
                group["retained_visits"].mean(),

            "mean_root_visits":
                group["root_visits"].mean(),

            "mean_observation_ms":
                group["observation_ms"].mean(),

            "truncated_rollout_rate": (
                group["truncated_rollouts"].sum()
                / simulations
                if simulations > 0 else np.nan
            )

        })

    return pd.DataFrame(rows)


def plot_win_rates(summary):

    reuse = summary[
        summary["agent"] == "mctsReuse"
    ]

    reuse = reuse[
        reuse["experiment"].str.startswith(
            ("final-reuse-", "connect-four-")
        )
    ]

    if reuse.empty:
        return

    fig, ax = plt.subplots(figsize=(9, 5))

    for game, group in reuse.groupby("game"):

        group = group.sort_values("budget")

        ax.errorbar(

            group["budget"],

            group["win_rate"] * 100,

            yerr=[

                (group["win_rate"]
                 - group["win_ci_low"]) * 100,

                (group["win_ci_high"]
                 - group["win_rate"]) * 100

            ],

            marker="o",

            capsize=5,

            label=game

        )

    ax.axhline(
        50,
        linestyle="--",
        label="50% absolute win rate"
    )

    ax.set_xticks([100, 500, 1000])

    ax.set_xlabel("New simulations per decision")

    ax.set_ylabel("Tree reuse win rate (%)")

    ax.set_title(
        "MCTS Tree Reuse: Win Rate by Search Budget"
    )

    ax.legend()

    fig.tight_layout()

    fig.savefig(
        PLOTS / "reuse_win_rates.png",
        dpi=300
    )

    plt.close(fig)


def plot_latency(summary):

    for experiment, group in summary.groupby(
        "experiment"
    ):

        fig, ax = plt.subplots(figsize=(7, 5))

        positions = np.arange(len(group))

        ax.bar(

            positions - 0.18,

            group["median_latency_ms"],

            width=0.36,

            label="Median"

        )

        ax.bar(

            positions + 0.18,

            group["p95_latency_ms"],

            width=0.36,

            label="95th percentile"

        )

        ax.set_xticks(positions)

        ax.set_xticklabels(
            group["agent"].map(LABELS),
            rotation=15
        )

        ax.set_ylabel("Decision latency (ms)")

        ax.set_title(experiment)

        ax.legend()

        fig.tight_layout()

        fig.savefig(

            PLOTS / f"{experiment}-latency.png",

            dpi=300

        )

        plt.close(fig)


def plot_retention(summary):

    reuse = summary[
        summary["agent"] == "mctsReuse"
    ]

    if reuse.empty:
        return

    fig, ax = plt.subplots(figsize=(11, 5))

    ax.bar(

        reuse["experiment"],

        reuse["reuse_rate"] * 100

    )

    ax.set_ylabel("Decisions reusing a tree (%)")

    ax.set_title(
        "Search Tree Retention Across Experiments"
    )

    ax.set_ylim(0, 100)

    plt.xticks(rotation=35, ha="right")

    fig.tight_layout()

    fig.savefig(
        PLOTS / "tree_reuse_rates.png",
        dpi=300
    )

    plt.close(fig)


def main():

    load_results()

    if not games:
        raise RuntimeError(
            "No formal experiment files found."
        )

    game_df = pd.DataFrame(games)

    decision_df = pd.DataFrame(decisions)

    game_summary = summarize_games(game_df)

    # Analyze decisions from complete matched pairs only.
    valid_ids = set()

    for experiment, group in game_df.groupby("experiment"):

        for seed, pair in group.groupby("seed"):

            if (
                len(pair) == 2
                and set(pair["reversed"]) == {False, True}
            ):
                valid_ids.update(pair["game_id"])

    decision_df = decision_df[
        decision_df["game_id"].isin(valid_ids)
    ]

    decision_summary = summarize_decisions(
        decision_df
    )

    game_df.to_csv(
        PROCESSED / "games.csv",
        index=False
    )

    decision_df.to_csv(
        PROCESSED / "decisions.csv",
        index=False
    )

    game_summary.to_csv(
        PROCESSED / "game_summary.csv",
        index=False
    )

    decision_summary.to_csv(
        PROCESSED / "decision_summary.csv",
        index=False
    )

    plot_win_rates(game_summary)

    plot_latency(decision_summary)

    plot_retention(decision_summary)

    print("\nGAME RESULTS")

    print(
        game_summary.round(4).to_string(
            index=False
        )
    )

    print("\nDECISION PERFORMANCE")

    print(
        decision_summary.round(4).to_string(
            index=False
        )
    )

    print(f"\nLoaded games: {len(game_df)}")

    print(f"Paired games analyzed: {len(valid_ids)}")

    print(
        f"Paired decisions analyzed: {len(decision_df)}"
    )

    print("\nAnalysis complete.")

    print("Tables: results/processed/")

    print("Graphs: results/plots/")


if __name__ == "__main__":
    main()