"use client";

import { useState } from "react";

const REQUIRED = ["projectStart", "projectDuration", "billingRateBudget", "location", "workMode", "workModeShare"];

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
  const [workMode, setWorkMode] = useState<"remote" | "onsite" | "">("");
  const [pdfNames, setPdfNames] = useState("");
  const labelClass = compact ? "flex flex-col gap-0.5 text-[11px]" : "flex flex-col gap-1 text-sm";
  const gridClass = compact ? "grid grid-cols-2 gap-1.5" : "grid gap-3 sm:grid-cols-2";
  const choiceClass = compact
    ? "inline-flex min-h-8 items-center justify-center border-2 px-3 text-[11px] font-semibold uppercase tracking-[0.06em]"
    : "inline-flex min-h-10 items-center justify-center border-2 px-4 text-[12px] font-semibold uppercase tracking-[0.06em]";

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
      <fieldset className={labelClass}>
        <legend className="font-medium text-white">Remote / Onsite *</legend>
        <input type="hidden" name="workMode" value={workMode} required aria-required="true" />
        <div className={gridClass}>
          <button
            type="button"
            className={`${choiceClass} ${
              workMode === "remote" ? "border-white bg-white text-[#0A111B]" : "border-white/70 bg-transparent text-white"
            }`}
            onClick={() => setWorkMode("remote")}
          >
            Remote
          </button>
          <button
            type="button"
            className={`${choiceClass} ${
              workMode === "onsite" ? "border-white bg-white text-[#0A111B]" : "border-white/70 bg-transparent text-white"
            }`}
            onClick={() => setWorkMode("onsite")}
          >
            Onsite
          </button>
        </div>
      </fieldset>
      {workMode ? (
        <label className={labelClass}>
          <span className="font-medium text-white">
            {workMode === "remote" ? "Wie viel Remote? *" : "Wie viel Onsite? *"}
          </span>
          <input
            name="workModeShare"
            type="number"
            required
            aria-required="true"
            min={0}
            max={100}
            step={1}
            placeholder="Anteil in % (z. B. 80)"
            className={fieldClass}
          />
        </label>
      ) : null}
      <div className={labelClass}>
        <span className="font-medium text-white">PDF hochladen</span>
        <div className="flex flex-wrap items-center gap-2">
          <label
            className={`relative inline-flex cursor-pointer items-center justify-center bg-[#0a131c] font-medium text-white ${
              compact ? "h-5 px-2 text-[9px]" : "h-6 px-2.5 text-[10px]"
            }`}
          >
            Datei auswählen
            <input
              name="pdfs"
              type="file"
              accept="application/pdf,.pdf"
              multiple
              className="absolute inset-0 cursor-pointer opacity-0"
              onChange={(event) => {
                const names = Array.from(event.target.files ?? [])
                  .map((file) => file.name)
                  .join(", ");
                setPdfNames(names);
              }}
            />
          </label>
          {pdfNames ? <span className="min-w-0 truncate text-[11px] text-white/90">{pdfNames}</span> : null}
        </div>
        <span className={compact ? "text-[10px] text-white/75" : "text-xs text-white/75"}>
          Optional, nur PDF, maximal 3 Dateien.
        </span>
      </div>
    </>
  );
}
