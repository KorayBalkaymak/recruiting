const REQUIRED = ["projectStart", "projectDuration", "billingRateBudget", "location", "remotePercent", "onsitePercent"];

export function marketplaceProjectFieldsMissing(data: FormData) {
  return REQUIRED.some((name) => !String(data.get(name) ?? "").trim());
}

export function MarketplaceProjectBriefFields({
  compact = false,
  fieldClass,
}: {
  compact?: boolean;
  fieldClass: string;
}) {
  const labelClass = compact ? "flex flex-col gap-0.5 text-[11px]" : "flex flex-col gap-1 text-sm";
  const gridClass = compact ? "grid grid-cols-2 gap-1.5" : "grid gap-3 sm:grid-cols-2";

  return (
    <>
      <div className={gridClass}>
        <label className={labelClass}>
          <span className="font-medium text-white">Projektstart *</span>
          <input name="projectStart" type="date" required aria-required="true" className={fieldClass} />
        </label>
        <label className={labelClass}>
          <span className="font-medium text-white">Projektlaufzeit *</span>
          <input
            name="projectDuration"
            required
            minLength={2}
            aria-required="true"
            placeholder="z. B. 6 Monate"
            className={fieldClass}
          />
        </label>
      </div>
      <label className={labelClass}>
        <span className="font-medium text-white">Verrechnungssatz / Budget *</span>
        <input
          name="billingRateBudget"
          required
          minLength={2}
          aria-required="true"
          placeholder="z. B. 95 EUR/Std. oder 120.000 EUR"
          className={fieldClass}
        />
      </label>
      <label className={labelClass}>
        <span className="font-medium text-white">Standort *</span>
        <input
          name="location"
          required
          minLength={2}
          aria-required="true"
          placeholder="z. B. München"
          className={fieldClass}
        />
      </label>
      <div className={gridClass}>
        <label className={labelClass}>
          <span className="font-medium text-white">Remote % *</span>
          <input
            name="remotePercent"
            type="number"
            required
            aria-required="true"
            min={0}
            max={100}
            step={1}
            placeholder="z. B. 40"
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          <span className="font-medium text-white">Onsite % *</span>
          <input
            name="onsitePercent"
            type="number"
            required
            aria-required="true"
            min={0}
            max={100}
            step={1}
            placeholder="z. B. 60"
            className={fieldClass}
          />
        </label>
      </div>
    </>
  );
}
