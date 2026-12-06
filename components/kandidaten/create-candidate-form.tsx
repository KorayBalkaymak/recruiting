"use client";

import { useState, useTransition } from "react";
import { createStaffCandidateAction } from "@/app/(app)/kandidaten/actions";
import {
  KeywordCatalogPicker,
  QualificationCatalogPicker,
} from "@/components/candidate/catalog-picker";

export function CreateCandidateForm() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [desiredRole, setDesiredRole] = useState("");
  const [summary, setSummary] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("Deutschland");
  const [hourlyRateNet, setHourlyRateNet] = useState("");
  const [availabilityDate, setAvailabilityDate] = useState("");
  const [keywords, setKeywords] = useState<string[]>([]);
  const [qualifications, setQualifications] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        const rate = hourlyRateNet.trim() ? Number(hourlyRateNet.replace(",", ".")) : null;
        if (hourlyRateNet.trim() && (rate == null || Number.isNaN(rate) || rate <= 0)) {
          setError("Stundensatz ist ungültig.");
          return;
        }
        startTransition(async () => {
          const result = await createStaffCandidateAction({
            firstName,
            lastName,
            email,
            phone,
            desiredRole,
            summary,
            city,
            postalCode,
            country,
            hourlyRateNet: rate,
            availabilityDate: availabilityDate || null,
            keywords,
            qualifications,
          });
          if (result?.error) setError(result.error);
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Vorname" value={firstName} onChange={setFirstName} required />
        <Field label="Nachname" value={lastName} onChange={setLastName} required />
        <Field label="E-Mail" value={email} onChange={setEmail} type="email" required />
        <Field label="Telefon" value={phone} onChange={setPhone} />
        <Field label="Gewünschte Rolle" value={desiredRole} onChange={setDesiredRole} />
        <Field label="Stadt" value={city} onChange={setCity} />
        <Field label="PLZ" value={postalCode} onChange={setPostalCode} />
        <Field label="Land" value={country} onChange={setCountry} />
        <Field
          label="Stundensatz netto"
          value={hourlyRateNet}
          onChange={setHourlyRateNet}
          hint="z. B. 85"
        />
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-[#0A111B]">Verfügbar ab</span>
          <input
            type="date"
            value={availabilityDate}
            onChange={(event) => setAvailabilityDate(event.target.value)}
            className="h-11 border border-[#E8E4DC] bg-white px-3 text-sm text-[#0A111B] outline-none focus:border-[#C85A32]"
          />
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium text-[#0A111B]">Kurzprofil</span>
        <textarea
          value={summary}
          onChange={(event) => setSummary(event.target.value)}
          rows={4}
          className="border border-[#E8E4DC] bg-white px-3 py-2 text-sm text-[#0A111B] outline-none focus:border-[#C85A32]"
        />
      </label>

      <KeywordCatalogPicker selected={keywords} onChange={setKeywords} />
      <QualificationCatalogPicker selected={qualifications} onChange={setQualifications} />

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <p className="text-sm leading-6 text-[#0A111B]/55">
        Nach dem Anlegen kannst du das überarbeitete PDF hinterlegen und das Profil fürs
        Kandidatenportal / den Marktplatz freigeben.
      </p>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 w-fit items-center bg-[#C85A32] px-5 text-[12px] font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#B04E2B] disabled:opacity-50"
      >
        {pending ? "Wird angelegt…" : "Kandidat anlegen"}
      </button>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  hint?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-[#0A111B]">
        {label}
        {required ? " *" : ""}
      </span>
      <input
        type={type}
        value={value}
        required={required}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 border border-[#E8E4DC] bg-white px-3 text-sm text-[#0A111B] outline-none focus:border-[#C85A32]"
      />
      {hint ? <span className="text-xs text-[#0A111B]/45">{hint}</span> : null}
    </label>
  );
}
