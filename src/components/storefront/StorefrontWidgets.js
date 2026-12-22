import { storefrontStrings } from "@/lib/storefront-i18n";

// The goal and recent purchases sections. Both take the view the server built (goalView and recentView in
// src/lib/store-widgets.js), which holds only what the buyer may see.

export function StoreGoal({ goal, locale = "en" }) {
  if (!goal) return null;
  const t = storefrontStrings(locale);
  const title = goal.title || t("goalTitle");
  return (
    <div className="qs-goal">
      <div className="qs-goal-head">
        <h2>{title}</h2>
        <span className="qs-goal-value">
          {goal.mode === "amount" && goal.raised && goal.target ? (
            <>
              <b>{goal.raised}</b> / {goal.target}
            </>
          ) : (
            <b>{t("goalPercent", { percent: goal.percent })}</b>
          )}
        </span>
      </div>
      <div
        className="qs-goal-bar"
        role="progressbar"
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={goal.bar}
        aria-valuetext={t("goalPercent", { percent: goal.percent })}
      >
        <span className="qs-goal-fill" style={{ width: `${goal.bar}%` }} />
      </div>
    </div>
  );
}

export function RecentPurchases({ recent, locale = "en" }) {
  if (!recent?.length) return null;
  const t = storefrontStrings(locale);
  return (
    <div className="qs-recent">
      <h2>{t("recentPurchases")}</h2>
      <ul className="qs-recent-list">
        {recent.map((item, index) => (
          <li key={index} className="qs-recent-item">
            <span>{item.name ? t("recentBought", { name: item.name, product: item.product }) : t("recentBoughtAnon", { product: item.product })}</span>
            <span className="qs-recent-ago">{item.ago}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
