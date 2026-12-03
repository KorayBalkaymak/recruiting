import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CreateCandidateForm } from "@/components/kandidaten/create-candidate-form";

export default function NewCandidatePage() {
  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/kandidaten"
        className="flex items-center gap-1.5 text-sm text-[#0A111B]/55 hover:text-[#0A111B]"
      >
        <ArrowLeft className="h-4 w-4" />
        Zurück zur Kandidatenliste
      </Link>

      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#E4572E]">Pipeline</p>
        <h1 className="mt-2 font-heading text-[1.85rem] font-normal tracking-tight text-[#0A111B]">
          Kandidat hinzufügen
        </h1>
        <p className="mt-2 max-w-[52ch] text-sm leading-6 text-[#0A111B]/60">
          Internes Profil anlegen, Keywords und Qualifikationen setzen. Danach PDF hochladen und fürs
          Portal freigeben.
        </p>
      </div>

      <div className="border border-[#E8E4DC] bg-[#F7F4EE] p-5 sm:p-7">
        <CreateCandidateForm />
      </div>
    </div>
  );
}
