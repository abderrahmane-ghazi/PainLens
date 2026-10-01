import argparse
import warnings
from pathlib import Path

import joblib
import matplotlib

matplotlib.use("Agg")  # no display needed
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy.stats import randint, uniform
from sklearn.ensemble import (
    GradientBoostingRegressor,
    HistGradientBoostingRegressor,
    RandomForestRegressor,
)
from sklearn.inspection import permutation_importance
from sklearn.linear_model import RidgeCV
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import (
    KFold,
    RandomizedSearchCV,
    cross_validate,
    train_test_split,
)
from sklearn.pipeline import Pipeline, make_pipeline
from sklearn.preprocessing import StandardScaler

warnings.filterwarnings("ignore")

TARGET = "pain_score_10"
RANDOM_STATE = 42


# --------------------------------------------------------------------------- #
# Data
# --------------------------------------------------------------------------- #
def load_data(path: str) -> pd.DataFrame:
    df = pd.read_csv(path)

    if TARGET not in df.columns:
        raise ValueError(f"Target column '{TARGET}' not found in {path}")

    n_before = len(df)
    df = df.dropna(subset=[TARGET]).drop_duplicates()
    if len(df) < n_before:
        print(f"Dropped {n_before - len(df)} rows (missing target / duplicates)")

    print(f"Loaded {len(df)} rows, {df.shape[1] - 1} features")
    print(f"Missing feature values: {int(df.drop(columns=TARGET).isna().sum().sum())}")
    return df


# --------------------------------------------------------------------------- #
# Metrics
# --------------------------------------------------------------------------- #
def to_pain_scale(pred: np.ndarray) -> np.ndarray:
    """Clip to the valid 0-10 range."""
    return np.clip(pred, 0, 10)


def evaluate(y_true, y_pred) -> dict:
    y_pred = to_pain_scale(np.asarray(y_pred))
    y_round = np.rint(y_pred)
    return {
        "MAE": mean_absolute_error(y_true, y_pred),
        "RMSE": np.sqrt(mean_squared_error(y_true, y_pred)),
        "R2": r2_score(y_true, y_pred),
        "Exact (rounded)": np.mean(y_round == y_true),
        "Within ±1": np.mean(np.abs(y_round - y_true) <= 1),
        "Within ±2": np.mean(np.abs(y_round - y_true) <= 2),
    }


def print_metrics(title: str, metrics: dict) -> None:
    print(f"\n{title}")
    print("-" * len(title))
    for k, v in metrics.items():
        if k in ("MAE", "RMSE", "R2"):
            print(f"  {k:<16}{v:.3f}")
        else:
            print(f"  {k:<16}{v:.1%}")


# --------------------------------------------------------------------------- #
# Models
# --------------------------------------------------------------------------- #
def candidate_models() -> dict:
    return {
        "Ridge (baseline)": make_pipeline(
            StandardScaler(), RidgeCV(alphas=np.logspace(-3, 3, 20))
        ),
        "Random Forest": RandomForestRegressor(
            n_estimators=300, random_state=RANDOM_STATE, n_jobs=-1
        ),
        "Gradient Boosting": GradientBoostingRegressor(random_state=RANDOM_STATE),
        "HistGradientBoosting": HistGradientBoostingRegressor(
            random_state=RANDOM_STATE
        ),
    }


def compare_models(X_train, y_train) -> pd.DataFrame:
    cv = KFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)
    rows = []
    for name, model in candidate_models().items():
        res = cross_validate(
            model,
            X_train,
            y_train,
            cv=cv,
            scoring=("r2", "neg_mean_absolute_error"),
            n_jobs=-1,
        )
        rows.append(
            {
                "model": name,
                "R2_mean": res["test_r2"].mean(),
                "R2_std": res["test_r2"].std(),
                "MAE_mean": -res["test_neg_mean_absolute_error"].mean(),
            }
        )
    table = pd.DataFrame(rows).sort_values("R2_mean", ascending=False)
    print("\n5-fold CV on training set")
    print(table.round(3).to_string(index=False))
    return table


def tune_best(X_train, y_train) -> Pipeline:
    """Randomized search over HistGradientBoosting (fast + strong here)."""
    search = RandomizedSearchCV(
        HistGradientBoostingRegressor(
            early_stopping=True, random_state=RANDOM_STATE
        ),
        param_distributions={
            "learning_rate": uniform(0.02, 0.18),
            "max_iter": randint(150, 600),
            "max_depth": [None, 3, 4, 6],
            "max_leaf_nodes": randint(8, 40),
            "min_samples_leaf": randint(10, 60),
            "l2_regularization": uniform(0.0, 2.0),
        },
        n_iter=40,
        scoring="neg_mean_absolute_error",
        cv=KFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE),
        random_state=RANDOM_STATE,
        n_jobs=-1,
    )
    search.fit(X_train, y_train)
    print(f"\nBest CV MAE after tuning: {-search.best_score_:.3f}")
    print(f"Best params: {search.best_params_}")
    return search.best_estimator_


# --------------------------------------------------------------------------- #
# Plots
# --------------------------------------------------------------------------- #
def make_plots(model, X_test, y_test, y_pred, out_dir: Path) -> pd.DataFrame:
    y_pred = to_pain_scale(y_pred)

    # Predicted vs actual
    fig, ax = plt.subplots(figsize=(5.5, 5.5))
    jitter = np.random.default_rng(0).normal(0, 0.12, len(y_test))
    ax.scatter(y_test + jitter, y_pred, alpha=0.35, s=14)
    ax.plot([0, 10], [0, 10], "r--", lw=1, label="Perfect prediction")
    ax.set_xlabel("Actual pain score")
    ax.set_ylabel("Predicted pain score")
    ax.set_title("Predicted vs actual (test set)")
    ax.legend()
    fig.tight_layout()
    fig.savefig(out_dir / "predicted_vs_actual.png", dpi=150)
    plt.close(fig)

    # Residuals
    fig, ax = plt.subplots(figsize=(6, 4))
    ax.hist(y_test - y_pred, bins=30, edgecolor="white")
    ax.axvline(0, color="r", ls="--", lw=1)
    ax.set_xlabel("Residual (actual - predicted)")
    ax.set_ylabel("Count")
    ax.set_title("Residual distribution")
    fig.tight_layout()
    fig.savefig(out_dir / "residuals.png", dpi=150)
    plt.close(fig)

    # Permutation importance
    imp = permutation_importance(
        model,
        X_test,
        y_test,
        n_repeats=20,
        random_state=RANDOM_STATE,
        scoring="neg_mean_absolute_error",
        n_jobs=-1,
    )
    imp_df = (
        pd.DataFrame(
            {
                "feature": X_test.columns,
                "importance": imp.importances_mean,
                "std": imp.importances_std,
            }
        )
        .sort_values("importance", ascending=True)
        .reset_index(drop=True)
    )
    fig, ax = plt.subplots(figsize=(7, 4))
    ax.barh(imp_df["feature"], imp_df["importance"], xerr=imp_df["std"])
    ax.set_xlabel("Increase in MAE when feature is shuffled")
    ax.set_title("Permutation importance (test set)")
    fig.tight_layout()
    fig.savefig(out_dir / "feature_importance.png", dpi=150)
    plt.close(fig)

    print("\nFeature importance (higher = more useful)")
    print(imp_df.sort_values("importance", ascending=False).round(3).to_string(index=False))
    return imp_df


# --------------------------------------------------------------------------- #
# Inference helper
# --------------------------------------------------------------------------- #
def predict_pain(df_new: pd.DataFrame, model_path: str, rounded: bool = False):
    """Load the saved model and predict pain scores for new rows.

    df_new must contain the same feature columns used in training.
    """
    bundle = joblib.load(model_path)
    X = df_new[bundle["features"]]
    pred = to_pain_scale(bundle["model"].predict(X))
    return np.rint(pred).astype(int) if rounded else pred


# --------------------------------------------------------------------------- #
# Main
# --------------------------------------------------------------------------- #
def main(data_path: str, out_dir: str) -> None:
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)

    df = load_data(data_path)
    X = df.drop(columns=TARGET)
    y = df[TARGET]

    # Stratify on the score so every pain level appears in train and test
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=RANDOM_STATE, stratify=y
    )
    print(f"Train: {len(X_train)} | Test: {len(X_test)}")

    # Baseline reference: always predict the training mean
    baseline = np.full(len(y_test), y_train.mean())
    print_metrics("Naive baseline (predict the mean)", evaluate(y_test, baseline))

    compare_models(X_train, y_train)
    best = tune_best(X_train, y_train)

    y_pred = best.predict(X_test)
    print_metrics("Tuned model - TEST SET", evaluate(y_test, y_pred))

    make_plots(best, X_test, y_test, y_pred, out)

    # Refit on all data for the final saved model
    best.fit(X, y)
    joblib.dump({"model": best, "features": list(X.columns)}, out / "pain_model.joblib")
    print(f"\nSaved model and plots to: {out.resolve()}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train a pain score regressor")
    parser.add_argument("--data", default="pain_score_dataset.csv")
    parser.add_argument("--out", default="outputs")
    args, unknown = parser.parse_known_args()
    main(args.data, args.out)
