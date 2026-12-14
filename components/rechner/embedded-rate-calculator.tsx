"use client";

import { useMemo, useState, useTransition } from "react";
import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { factorTierLabels } from "@/lib/labels";
import { calculateFromHourlyRate, calculateFromSalary, bruttoToNetto, type FactorTier } from "@/lib/calculator";
import { cn, formatCurrency } from "@/lib/utils";
import { saveOfferCalculation } from "@/app/(app)/rechner/actions";
import {
  applyRateToOfferEmailBody,
  formatOfferFromCalculator,
} from "@/lib/offers/billing-rate-offer";

export type CalculatorCandidate = { id: string; label: string; hourlyRateNet: number | null };

export function EmbeddedRateCalculator({
  vacancyId,
  companyId,
  requestedRate,
  initialLocation,
  initialDurationMonths,
  candidates,
  disabled,
  onApplied,
}: {
  vacancyId: string;
  companyId: string | null;
  requestedRate: string | null;
  initialLocation: string | null;
  initialDurationMonths: string | null;
  candidates: CalculatorCandidate[];
  disabled?: boolean;
  onApplied: (input: {
    offerDetails: string;
    bodyUpdater: (body: string) => string;
    candidateId: string | null;
    offerCalculationId: string;
    pdf?: { fileName: string; mimeType: string; sizeBytes: number; contentBase64: string };
  }) => void;
}) {
  const [mode, setMode] = useState<"stundensatz" | "gehalt">("stundensatz");
  const [rateInputType, setRateInputType] = useState<"netto" | "brutto">("netto");
  const [hourlyRateInput, setHourlyRateInput] = useState(() => {
    const first = candidates.find((item) => item.hourlyRateNet && item.hourlyRateNet > 0);
    return first?.hourlyRateNet ? String(first.hourlyRateNet) : "";
  });
  const [monthlySalary, setMonthlySalary] = useState("6000");
  const [currency, setCurrency] = useState("EUR");
  const [durationMonths, setDurationMonths] = useState(initialDurationMonths || "6");
  const [location, setLocation] = useState(initialLocation || "");
  const [factorTier, setFactorTier] = useState<FactorTier>("standard");
  const [candidateId, setCandidateId] = useState(candidates[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const factorValue = factorTierLabels[factorTier].factor;
  const hourlyRateNet = useMemo(() => {
    const raw = Number(hourlyRateInput.replace(",", ".")) || 0;
    return rateInputType === "brutto" ? bruttoToNetto(raw) : raw;
  }, [hourlyRateInput, rateInputType]);

  const result = useMemo(() => {
    if (mode === "stundensatz") return calculateFromHourlyRate(hourlyRateNet, factorValue);
    return calculateFromSalary(Number(monthlySalary.replace(",", ".")) || 0, factorValue);
  }, [mode, hourlyRateNet, monthlySalary, factorValue]);

  function handleCandidateSelect(id: string) {
    setCandidateId(id);
    const candidate = candidates.find((item) => item.id === id);
    if (candidate?.hourlyRateNet) {
      setMode("stundensatz");
      setRateInputType("netto");
      setHourlyRateInput(String(candidate.hourlyRateNet));
    }
  }

  function handleApply() {
    if (result.recommendedHourlyRate <= 0) {
      setError("Bitte zuerst einen Stundensatz oder ein Gehalt angeben.");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const offer = formatOfferFromCalculator({
          recommendedHourlyRate: result.recommendedHourlyRate,
          currency,
          factorLabel: factorTierLabels[factorTier].label,
          factorValue,
          requestedRate,
        });
        const id = await saveOfferCalculation({
          mode,
          vacancyId,
          candidateId: candidateId || undefined,
          companyId: companyId || undefined,
          candidateHourlyRateNet: mode === "stundensatz" ? hourlyRateNet : result.candidateHourlyRateNet,
          candidateMonthlySalary: mode === "gehalt" ? Number(monthlySalary.replace(",", ".")) || undefined : undefined,
          currency,
          assignmentDurationMonths: durationMonths ? Number(durationMonths.replace(",", ".")) : undefined,
          assignmentLocation: location || undefined,
          factorTier,
          factorValue,
          result,
        });
        let pdf:
          | { fileName: string; mimeType: string; sizeBytes: number; contentBase64: string }
          | undefined;
        try {
          const response = await fetch(`/rechner/pdf/${id}?download=1`);
          if (response.ok) {
            const bytes = new Uint8Array(await response.arrayBuffer());
            let binary = "";
            bytes.forEach((byte) => {
              binary += String.fromCharCode(byte);
            });
            pdf = {
              fileName: "Angebot-Verrechnungssatz.pdf",
              mimeType: "application/pdf",
              sizeBytes: bytes.length,
              contentBase64: btoa(binary),
            };
          }
        } catch {
          pdf = undefined;
        }
        onApplied({
          offerDetails: offer.details,
          bodyUpdater: (body) => applyRateToOfferEmailBody(body, offer.rate),
          candidateId: candidateId || null,
          offerCalculationId: id,
          pdf,
        });
      } catch (applyError) {
        setError(applyError instanceof Error ? applyError.message : "Kalkulation konnte nicht übernommen werden.");
      }
    });
  }

  if (disabled) return null;

  return (
    <div className="border border-[#E8E4DC] bg-[#F7F4EE] p-3">
      <div className="mb-2 flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#C85A32]">
            Verrechnungssatzrechner
          </p>
          {requestedRate ? (
            <p className="mt-0.5 text-[11px] text-ink-muted">Kundenwunsch: {requestedRate}</p>
          ) : null}
        </div>
        <p className="text-right text-sm font-semibold text-ink">
          {formatCurrency(result.recommendedHourlyRate, currency)}
          <span className="ml-1 text-[11px] font-medium text-ink-muted">/ Std. netto</span>
        </p>
      </div>

      {candidates.length > 0 ? (
        <div className="mb-2">
          <Select value={candidateId} onValueChange={handleCandidateSelect}>
            <SelectTrigger className="h-8 bg-white text-sm">
              <SelectValue placeholder="Kandidat auswählen…" />
            </SelectTrigger>
            <SelectContent>
              {candidates.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}

      <div className="mb-2 grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={() => setMode("stundensatz")}
          className={cn(
            "h-7 text-[10px] font-semibold uppercase tracking-[0.08em]",
            mode === "stundensatz" ? "bg-[#C85A32] text-white" : "bg-white text-ink"
          )}
        >
          Stundensatz
        </button>
        <button
          type="button"
          onClick={() => setMode("gehalt")}
          className={cn(
            "h-7 text-[10px] font-semibold uppercase tracking-[0.08em]",
            mode === "gehalt" ? "bg-[#C85A32] text-white" : "bg-white text-ink"
          )}
        >
          Gehalt
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {mode === "stundensatz" ? (
          <div className="col-span-2 flex gap-2 sm:col-span-1">
            <Input
              type="number"
              className="h-8 bg-white"
              value={hourlyRateInput}
              onChange={(event) => setHourlyRateInput(event.target.value)}
              placeholder="Kandidaten-Satz"
            />
            <Select value={rateInputType} onValueChange={(value) => setRateInputType(value as "netto" | "brutto")}>
              <SelectTrigger className="h-8 w-24 bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="netto">Netto</SelectItem>
                <SelectItem value="brutto">Brutto</SelectItem>
              </SelectContent>
            </Select>
          </div>
        ) : (
          <Input
            type="number"
            className="h-8 bg-white"
            value={monthlySalary}
            onChange={(event) => setMonthlySalary(event.target.value)}
            placeholder="Monatsgehalt"
          />
        )}
        <Input
          type="number"
          className="h-8 bg-white"
          value={durationMonths}
          onChange={(event) => setDurationMonths(event.target.value)}
          placeholder="Monate"
        />
        <Input
          className="col-span-2 h-8 bg-white sm:col-span-1"
          value={location}
          onChange={(event) => setLocation(event.target.value)}
          placeholder="Einsatzort"
        />
      </div>

      <div className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-4">
        {(Object.entries(factorTierLabels) as [FactorTier, (typeof factorTierLabels)[FactorTier]][]).map(
          ([tier, meta]) => (
            <button
              key={tier}
              type="button"
              onClick={() => setFactorTier(tier)}
              className={cn(
                "flex h-8 items-center justify-center gap-1 px-1 text-[10px] font-semibold",
                factorTier === tier ? "bg-[#C85A32] text-white" : "bg-white text-ink"
              )}
            >
              {factorTier === tier ? <Check className="h-3 w-3" /> : null}
              {meta.label} {meta.factor.toFixed(1)}×
            </button>
          )
        )}
      </div>

      {error ? <p className="mt-2 text-xs text-red-700">{error}</p> : null}

      <button
        type="button"
        onClick={handleApply}
        disabled={isPending}
        className="mt-3 inline-flex min-h-8 w-full items-center justify-center bg-[#0A111B] px-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-white disabled:opacity-50"
      >
        {isPending ? "Übernimmt…" : "Kalkulation ins Angebot übernehmen"}
      </button>
    </div>
  );
}
