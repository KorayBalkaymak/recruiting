import { requireCandidate } from "@/lib/auth";
import {
  getOwnCandidateCertificateMeta,
  getOwnCandidateCvMeta,
} from "@/lib/candidate/cv-upload";
import { getCandidatePortalView } from "@/lib/candidate/portal-service";
import { CandidateProfileForm } from "@/components/candidate/profile-form";
import { CandidateDocumentUploadForm } from "@/components/candidate/cv-upload-form";
import { DeleteCandidateAccountForm } from "@/components/candidate/delete-account-form";

export default async function CandidateProfilePage({
  searchParams,
}: {
  searchParams: { error?: string };
}) {
  const candidate = await requireCandidate();
  const [profile, cv, certificate] = await Promise.all([
    getCandidatePortalView(candidate),
    getOwnCandidateCvMeta(candidate).catch(() => null),
    getOwnCandidateCertificateMeta(candidate).catch(() => null),
  ]);

  if (!profile) {
    return <p className="text-sm text-red-600">Profil konnte nicht geladen werden.</p>;
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#E4572E]">Profil</p>
        <h1 className="mt-2 font-heading text-[1.85rem] font-normal tracking-tight text-[#0A111B]">
          Angaben zur Prüfung
        </h1>
        <p className="mt-2 max-w-[48ch] text-sm leading-6 text-[#0A111B]/60">
          Lebenslauf und Qualifikationen sind Pflicht. Danach Angaben speichern oder zur Prüfung
          einreichen.
        </p>
        {searchParams.error ? (
          <p className="mt-3 text-sm text-red-600">{searchParams.error}</p>
        ) : null}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <CandidateDocumentUploadForm kind="cv" currentFileName={cv?.fileName} />
        <CandidateDocumentUploadForm
          kind="certificate"
          currentFileName={certificate?.fileName}
        />
      </div>
      <div className="border border-[#E8E4DC] bg-[#F7F4EE] p-5">
        <CandidateProfileForm
          profile={profile}
          hasCv={Boolean(cv?.fileName)}
          hasQualifications={Boolean(certificate?.fileName)}
        />
      </div>
      <div className="pt-1">
        <DeleteCandidateAccountForm variant="page" />
      </div>
    </div>
  );
}
