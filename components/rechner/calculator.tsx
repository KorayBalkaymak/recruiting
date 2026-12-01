"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Check, Download, Save } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RevenueDonutChart } from "@/components/rechner/revenue-donut-chart";
import { factorTierLabels } from "@/lib/labels";
import { calculateFromHourlyRate, calculateFromSalary, bruttoToNetto } from "@/lib/calculator";
import { cn, formatCurrency } from "@/lib/utils";
import { saveOfferCalculation } from "@/app/(app)/rechner/actions";
import type { FactorTier } from "@/lib/calculator";

type Option = { id: string; label: string };

export function Calculator({
  companies,
  candidates,
}: {
  companies: Option[];
  candidates: (Option & { hourlyRateNet: number | null })[];
}) {
  const [mode, setMode] = useState<"stundensatz" | "gehalt">("stundensatz");
  const [rateInputType, setRateInputType] = useState<"netto" | "brutto">("netto");
  const [hourlyRateInput, setHourlyRateInput] = useState("");
  const [monthlySalary, setMonthlySalary] = useState("6000");
  const [currency, setCurrency] = useState("EUR");
  const [durationMonths, setDurationMonths] = useState("6");
  const [location, setLocation] = useState("");
  const [factorTier, setFactorTier] = useState<FactorTier>("standard");

  const [companyId, setCompanyId] = useState("");
  const [candidateId, setCandidateId] = useState("");

  const [isPending, startTransition] = useTransition();
  const [savedOfferId, setSavedOfferId] = useState<string | null>(null);

  const factorValue = factorTierLabels[factorTier].factor;

  const hourlyRateNet = useMemo(() => {
    const raw = Number(hourlyRateInput) || 0;
    return rateInputType === "brutto" ? bruttoToNetto(raw) : raw;
  }, [hourlyRateInput, rateInputType]);

  const result = useMemo(() => {
    if (mode === "stundensatz") {
      return calculateFromHourlyRate(hourlyRateNet, factorValue);
    }
    return calculateFromSalary(Number(monthlySalary) || 0, factorValue);
  }, [mode, hourlyRateNet, monthlySalary, factorValue]);

  function handleCandidateSelect(id: string) {
    setCandidateId(id);
    const candidate = candidates.find((c) => c.id === id);
    if (candidate?.hourlyRateNet) {
      setMode("stundensatz");
      setRateInputType("netto");
      setHourlyRateInput(String(candidate.hourlyRateNet));
    }
  }

  function handleSave() {
    startTransition(async () => {
      const id = await saveOfferCalculation({
        mode,
        vacancyId: undefined,
        candidateId: candidateId || undefined,
        companyId: companyId || undefined,
        candidateHourlyRateNet: mode === "stundensatz" ? hourlyRateNet : result.candidateHourlyRateNet,
        candidateMonthlySalary: mode === "gehalt" ? Number(monthlySalary) : undefined,
        currency,
        assignmentDurationMonths: durationMonths ? Number(durationMonths) : undefined,
        assignmentLocation: location || undefined,
        factorTier,
        factorValue,
        result,
      });
      setSavedOfferId(id);
    });
  }

  return (
    <div className="grid grid-cols-1 gap-5 overflow-x-hidden xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="overflow-hidden rounded-lg border border-[#E8E4DC] bg-white">
        <div className="flex border-b border-[#E8E4DC]">
          <button
            type="button"
            onClick={() => setMode("stundensatz")}
            className={cn(
              "flex-1 px-4 py-3 text-[12px] font-semibold uppercase tracking-[0.08em]",
              mode === "stundensatz" ? "bg-[#E4572E] text-white" : "bg-[#F7F4EE] text-[#0A111B]/70"
            )}
          >
            Stundensatz
          </button>
          <button
            type="button"
            onClick={() => setMode("gehalt")}
            className={cn(
              "flex-1 px-4 py-3 text-[12px] font-semibold uppercase tracking-[0.08em]",
              mode === "gehalt" ? "bg-[#E4572E] text-white" : "bg-[#F7F4EE] text-[#0A111B]/70"
            )}
          >
            Gehalt
          </button>
        </div>

        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Kunde">
              <Select value={companyId} onValueChange={setCompanyId}>
                <SelectTrigger>
                  <SelectValue placeholder="Kunde auswählen…" />
                </SelectTrigger>
                <SelectContent>
                  {companies.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Kandidat">
              <Select value={candidateId} onValueChange={handleCandidateSelect}>
                <SelectTrigger>
                  <SelectValue placeholder="Kandidat auswählen…" />
                </SelectTrigger>
                <SelectContent>
                  {candidates.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          {mode === "stundensatz" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Kandidaten-Stundensatz">
                <div className="flex gap-2">
                  <Input
                    type="number"
                    value={hourlyRateInput}
                    onChange={(e) => setHourlyRateInput(e.target.value)}
                    placeholder="z. B. 85"
                  />
                  <Select value={rateInputType} onValueChange={(v) => setRateInputType(v as "netto" | "brutto")}>
                    <SelectTrigger className="w-28">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="netto">Netto</SelectItem>
                      <SelectItem value="brutto">Brutto</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {rateInputType === "brutto" && (
                  <p className="text-xs text-ink-muted">
                    Entspricht {formatCurrency(hourlyRateNet, currency)} netto (Faktor 1,2).
                  </p>
                )}
              </Field>
              <Field label="Währung">
                <Input value={currency} onChange={(e) => setCurrency(e.target.value)} />
              </Field>
              <Field label="Einsatzdauer (Monate)">
                <Input type="number" value={durationMonths} onChange={(e) => setDurationMonths(e.target.value)} />
              </Field>
              <Field label="Einsatzort">
                <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="z. B. Berlin" />
              </Field>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Gewünschtes Monatsgehalt">
                <Input type="number" value={monthlySalary} onChange={(e) => setMonthlySalary(e.target.value)} />
              </Field>
              <Field label="Währung">
                <Input value={currency} onChange={(e) => setCurrency(e.target.value)} />
              </Field>
              <p className="col-span-2 text-xs leading-5 text-ink-muted">
                Automatische Stundensatz-Basis: {formatCurrency(result.candidateHourlyRateNet, currency)} / Std.
                (160 Std./Monat)
              </p>
            </div>
          )}

          <div>
            <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A111B]/55">
              Faktor
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(Object.entries(factorTierLabels) as [FactorTier, (typeof factorTierLabels)[FactorTier]][]).map(
                ([tier, meta]) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setFactorTier(tier)}
                    className={cn(
                      "border p-3 text-left transition-colors",
                      factorTier === tier
                        ? "border-[#E4572E] bg-[#E4572E] text-white"
                        : "border-[#E8E4DC] bg-[#F7F4EE] text-[#0A111B] hover:border-[#E4572E]/50"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-semibold">{meta.label}</span>
                      {factorTier === tier ? <Check className="h-3.5 w-3.5" /> : null}
                    </div>
                    <span className={cn("text-xs", factorTier === tier ? "text-white/80" : "text-ink-muted")}>
                      {meta.factor.toFixed(1)}×
                    </span>
                    <p className={cn("mt-1 text-[11px] leading-snug", factorTier === tier ? "text-white/75" : "text-ink-muted")}>
                      {meta.description}
                    </p>
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      <aside className="flex min-w-0 flex-col gap-3 overflow-hidden xl:sticky xl:top-4">
        <div className="bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] p-5 text-white">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#E4572E]">
            Empfohlener Satz
          </p>
          <p className="mt-2 font-heading text-[2rem] font-normal tracking-tight">
            {formatCurrency(result.recommendedHourlyRate, currency)}
          </p>
          <p className="mt-1 text-[12px] text-white/55">Netto, pro Stunde</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <KpiCard label="Umsatz / Monat" value={formatCurrency(result.monthlyRevenue, currency)} />
          <KpiCard label="DB / Std." value={formatCurrency(result.marginPerHour, currency)} />
          <KpiCard label="DB / Monat" value={formatCurrency(result.marginPerMonth, currency)} />
          <KpiCard label="DB / Jahr" value={formatCurrency(result.marginPerYear, currency)} />
        </div>

        <div className="min-w-0 overflow-hidden border border-[#E8E4DC] bg-white p-4">
          <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A111B]/55">
            Verteilung pro Stunde
          </p>
          <RevenueDonutChart
            candidateShare={result.candidateHourlyRateNet}
            marginShare={result.marginPerHour}
            currency={currency}
          />
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={isPending}
          className="inline-flex min-h-11 items-center justify-center gap-2 bg-[#E4572E] px-4 text-[12px] font-semibold uppercase tracking-[0.06em] text-white hover:bg-[#c94a26] disabled:opacity-50"
        >
          <Save className="h-4 w-4" strokeWidth={2} />
          {isPending ? "Speichert…" : "Angebot übernehmen"}
        </button>
        {savedOfferId ? (
          <Link
            href={`/rechner/pdf/${savedOfferId}?download=1`}
            target="_blank"
            className="inline-flex min-h-11 items-center justify-center gap-2 border border-[#0A111B] px-4 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#0A111B] hover:bg-[#0A111B] hover:text-white"
          >
            <Download className="h-4 w-4" strokeWidth={2} />
            Als PDF exportieren
          </Link>
        ) : null}
        {savedOfferId ? (
          <p className="text-center text-[12px] text-[#0F7A4A]">Angebot als Entwurf gespeichert.</p>
        ) : null}
      </aside>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#0A111B]/55">{label}</label>
      {children}
    </div>
  );
}

function KpiCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-[#E8E4DC] bg-[#F7F4EE] p-3">
      <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#0A111B]/50">{label}</p>
      <p className="mt-1 text-[15px] font-semibold tracking-tight text-[#0A111B]">{value}</p>
    </div>
  );
}
