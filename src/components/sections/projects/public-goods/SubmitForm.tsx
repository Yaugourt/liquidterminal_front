"use client";

import { useRef, useState, type ReactNode } from "react";
import { Panel } from "@/components/socle/Panel";
import { CATEGORIES } from "@/lib/publicgoods-helpers";
import { cn } from "@/lib/utils";
import { createPublicGood } from "@/services/ecosystem/publicgood/api";
import type { CreatePublicGoodInput } from "@/services/ecosystem/publicgood/types";
import { DEVELOPMENT_STAGES } from "@/services/projects";
import { STAGE_LABEL } from "./labels";

/** The fixed bar at the top of the page is 52 px: anything scrolled to stops this far below the top. */
const UNDER_TOP_BAR_PX = 64;

const TARGET_USERS = ["developers", "traders", "investors", "market makers", "quant researchers", "liquidity providers", "retail users", "institutions"] as const;
const TEAM_SIZES = [
  { value: "SOLO", label: "Solo (1 person)" },
  { value: "SMALL", label: "Small (2 to 3)" },
  { value: "LARGE", label: "Large (4 or more)" },
] as const;
const EXPERIENCE = [
  { value: "BEGINNER", label: "Beginner" },
  { value: "INTERMEDIATE", label: "Intermediate" },
  { value: "EXPERT", label: "Expert" },
] as const;
const SUPPORT = [
  { value: "PROMOTION", label: "Promotion" },
  { value: "SERVICES", label: "Services" },
  { value: "FUNDING", label: "Funding" },
  { value: "CONTRIBUTOR", label: "Contributors" },
] as const;
const CONTRIBUTORS = [
  { value: "DEVELOPERS", label: "Developers" },
  { value: "DESIGNERS", label: "Designers" },
  { value: "MARKETING_COMMUNITY", label: "Marketing and community" },
  { value: "TECHNICAL_WRITERS", label: "Technical writers" },
  { value: "QA_TESTERS", label: "QA and testers" },
] as const;
const BUDGETS = [
  { value: "", label: "Not said" },
  { value: "RANGE_0_5K", label: "$0 to $5K" },
  { value: "RANGE_5_15K", label: "$5K to $15K" },
  { value: "RANGE_15_30K", label: "$15K to $30K" },
  { value: "RANGE_30_50K", label: "$30K to $50K" },
  { value: "RANGE_50K_PLUS", label: "$50K or more" },
] as const;

interface FormState {
  name: string;
  description: string;
  githubUrl: string;
  demoUrl: string;
  websiteUrl: string;
  category: string;
  problemSolved: string;
  targetUsers: string[];
  hlIntegration: string;
  developmentStatus: string;
  leadDeveloperName: string;
  leadDeveloperContact: string;
  discordContact: string;
  telegramContact: string;
  teamSize: string;
  experienceLevel: string;
  technologies: string;
  supportTypes: string[];
  contributorTypes: string[];
  budgetRange: string;
}

const EMPTY: FormState = {
  name: "",
  description: "",
  githubUrl: "",
  demoUrl: "",
  websiteUrl: "",
  category: "",
  problemSolved: "",
  targetUsers: [],
  hlIntegration: "",
  developmentStatus: "",
  leadDeveloperName: "",
  leadDeveloperContact: "",
  discordContact: "",
  telegramContact: "",
  teamSize: "",
  experienceLevel: "",
  technologies: "",
  supportTypes: [],
  contributorTypes: [],
  budgetRange: "",
};

type Field = keyof FormState;

const LABELS: Record<Field, string> = {
  name: "Name",
  description: "Description",
  githubUrl: "Code repository",
  demoUrl: "Demo address",
  websiteUrl: "Website",
  category: "Category",
  problemSolved: "Problem solved",
  targetUsers: "Who it is for",
  hlIntegration: "How it uses Hyperliquid",
  developmentStatus: "Stage",
  leadDeveloperName: "Lead developer",
  leadDeveloperContact: "Lead developer email",
  discordContact: "Discord",
  telegramContact: "Telegram",
  teamSize: "Team size",
  experienceLevel: "Experience",
  technologies: "Technologies",
  supportTypes: "Support asked",
  contributorTypes: "Contributors wanted",
  budgetRange: "Budget",
};

const isWebUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};

/** The same rules as the back (`publicGoodCreateSchema`), so a refusal is caught before sending. */
function validate(form: FormState): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  const name = form.name.trim();
  if (name.length < 3 || name.length > 255) errors.name = "3 to 255 characters.";
  if (form.description.trim().length < 100) errors.description = `At least 100 characters (${form.description.trim().length} now).`;
  if (!isWebUrl(form.githubUrl) || !/github\.com/i.test(form.githubUrl)) errors.githubUrl = "A github.com address, for example https://github.com/team/tool.";
  if (form.demoUrl.trim() && !isWebUrl(form.demoUrl.trim())) errors.demoUrl = "A full address starting with https://.";
  if (form.websiteUrl.trim() && !isWebUrl(form.websiteUrl.trim())) errors.websiteUrl = "A full address starting with https://.";
  if (!form.category) errors.category = "Choose one.";
  if (form.problemSolved.trim().length < 50) errors.problemSolved = `At least 50 characters (${form.problemSolved.trim().length} now).`;
  if (form.targetUsers.length === 0) errors.targetUsers = "Choose at least one.";
  if (form.hlIntegration.trim().length < 50) errors.hlIntegration = `At least 50 characters (${form.hlIntegration.trim().length} now).`;
  if (!form.developmentStatus) errors.developmentStatus = "Choose one.";
  const lead = form.leadDeveloperName.trim();
  if (lead.length < 2 || lead.length > 255) errors.leadDeveloperName = "2 to 255 characters.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.leadDeveloperContact.trim())) errors.leadDeveloperContact = "An email address.";
  if (!form.teamSize) errors.teamSize = "Choose one.";
  if (!form.experienceLevel) errors.experienceLevel = "Choose one.";
  if (techList(form.technologies).length === 0) errors.technologies = "At least one, separated by commas.";
  return errors;
}

const techList = (text: string) => text.split(",").map((value) => value.trim()).filter(Boolean);

const inputClass = (error: boolean) =>
  cn("focus-ring w-full rounded-control border bg-surface-2 px-3 py-2 text-[14px] leading-5 text-text-primary placeholder:text-text-tertiary", error ? "border-down" : "border-border-subtle hover:border-border-strong");

/** Who sees a field: written on each one. */
function Visibility({ visible }: { visible: "public" | "private" }) {
  return <span className="text-[12px] font-normal text-text-tertiary">{visible === "public" ? "Public" : "Private, moderators only"}</span>;
}

function FieldBox({ id, label, required, visible, hint, error, children }: { id: Field; label: string; required?: boolean; visible: "public" | "private"; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <label htmlFor={`pg-${id}`} className="text-[13px] font-medium leading-5">
          {label}
          {required ? <span className="text-text-secondary"> (required)</span> : <span className="text-text-tertiary"> (optional)</span>}
        </label>
        <Visibility visible={visible} />
      </div>
      {children}
      {hint && !error && <p className="text-[12px] leading-4 text-text-secondary">{hint}</p>}
      {error && (
        <p id={`pg-${id}-error`} className="text-[12px] leading-4 text-down">
          {error}
        </p>
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4 border-t border-border-subtle pt-5 first:border-t-0 first:pt-0">
      <legend className="mb-1 text-[15px] font-semibold leading-6">{title}</legend>
      {children}
    </fieldset>
  );
}

function Choices({ name, options, values, onToggle, multiple, invalid }: { name: Field; options: ReadonlyArray<{ value: string; label: string }>; values: readonly string[]; onToggle: (value: string) => void; multiple: boolean; invalid: boolean }) {
  return (
    <div id={`pg-${name}`} role="group" aria-describedby={invalid ? `pg-${name}-error` : undefined} className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const on = values.includes(option.value);
        return (
          <label
            key={option.value}
            className={cn(
              "inline-flex min-h-8 cursor-pointer items-center gap-2 rounded-control border px-2.5 text-[13px] max-[760px]:min-h-11",
              on ? "border-text-primary bg-surface-3" : "border-border-subtle bg-surface-2 hover:border-border-strong"
            )}
          >
            <input type={multiple ? "checkbox" : "radio"} name={`pg-${name}`} checked={on} onChange={() => onToggle(option.value)} className="accent-current" />
            {option.label}
          </label>
        );
      })}
    </div>
  );
}

/**
 * The submission form of a public good: six groups, the rules of the back checked before sending, public or private
 * written on every field. The developer's email, Discord and Telegram are private: the back strips them from every
 * public answer. A failed send lists the fields to fix at the top, scrolled to below the fixed top bar.
 */
export function SubmitForm({ onSent }: { onSent: () => void }) {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [logo, setLogo] = useState<File | null>(null);
  const summaryRef = useRef<HTMLDivElement>(null);

  const set = <K extends Field>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));
  const toggle = (key: "targetUsers" | "supportTypes" | "contributorTypes", value: string) =>
    setForm((current) => ({ ...current, [key]: current[key].includes(value) ? current[key].filter((item) => item !== value) : [...current[key], value] }));

  const showSummary = () => {
    const box = summaryRef.current;
    if (!box) return;
    window.scrollTo({ top: box.getBoundingClientRect().top + window.scrollY - UNDER_TOP_BAR_PX });
    box.focus({ preventScroll: true });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const found = validate(form);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) {
      window.requestAnimationFrame(showSummary);
      return;
    }
    setSending(true);
    try {
      const input: CreatePublicGoodInput = {
        name: form.name.trim(),
        description: form.description.trim(),
        githubUrl: form.githubUrl.trim(),
        demoUrl: form.demoUrl.trim() || undefined,
        websiteUrl: form.websiteUrl.trim() || undefined,
        category: form.category,
        discordContact: form.discordContact.trim() || undefined,
        telegramContact: form.telegramContact.trim() || undefined,
        problemSolved: form.problemSolved.trim(),
        targetUsers: form.targetUsers,
        hlIntegration: form.hlIntegration.trim(),
        developmentStatus: form.developmentStatus as CreatePublicGoodInput["developmentStatus"],
        leadDeveloperName: form.leadDeveloperName.trim(),
        leadDeveloperContact: form.leadDeveloperContact.trim(),
        teamSize: form.teamSize as CreatePublicGoodInput["teamSize"],
        experienceLevel: form.experienceLevel as CreatePublicGoodInput["experienceLevel"],
        technologies: techList(form.technologies),
        supportTypes: form.supportTypes as CreatePublicGoodInput["supportTypes"],
        contributorTypes: form.supportTypes.includes("CONTRIBUTOR") ? (form.contributorTypes as CreatePublicGoodInput["contributorTypes"]) : [],
        budgetRange: (form.budgetRange || undefined) as CreatePublicGoodInput["budgetRange"],
        logo: logo ?? undefined,
      };
      await createPublicGood(input);
      setForm(EMPTY);
      setLogo(null);
      onSent();
    } catch (error) {
      const message = (error as { message?: string } | null)?.message;
      setFailure(message && message.length < 200 ? message : "The entry was not sent. Nothing was saved; try again.");
      window.requestAnimationFrame(showSummary);
    } finally {
      setSending(false);
    }
  };

  const errorList = (Object.keys(errors) as Field[]).filter((key) => errors[key]);
  const describedBy = (key: Field) => (errors[key] ? `pg-${key}-error` : undefined);
  const text = (key: Field, props: { multiline?: boolean; placeholder?: string; type?: string } = {}) =>
    props.multiline ? (
      <textarea id={`pg-${key}`} rows={4} value={form[key] as string} onChange={(event) => set(key, event.target.value)} placeholder={props.placeholder} aria-invalid={Boolean(errors[key])} aria-describedby={describedBy(key)} className={inputClass(Boolean(errors[key]))} />
    ) : (
      <input id={`pg-${key}`} type={props.type ?? "text"} value={form[key] as string} onChange={(event) => set(key, event.target.value)} placeholder={props.placeholder} aria-invalid={Boolean(errors[key])} aria-describedby={describedBy(key)} className={inputClass(Boolean(errors[key]))} />
    );

  return (
    <Panel id="public-goods-submit" title="Submit a public good" suffix="read by a moderator before it is listed" capture={false} source="liquidterminal" readAt={null} status="ready">
      <form noValidate onSubmit={submit} className="max-w-[760px] space-y-6">
        <div ref={summaryRef} tabIndex={-1} role={errorList.length > 0 || failure ? "alert" : undefined} style={{ scrollMarginTop: UNDER_TOP_BAR_PX }} className="outline-none">
          {errorList.length > 0 && (
            <div className="rounded-panel border border-down px-4 py-3">
              <p className="text-[14px] font-semibold leading-5">{`${errorList.length} ${errorList.length === 1 ? "field needs" : "fields need"} attention`}</p>
              <ul className="mt-1 space-y-0.5 text-[13px] leading-5">
                {errorList.map((key) => (
                  <li key={key}>
                    <a href={`#pg-${key}`} className="underline underline-offset-2">{`${LABELS[key]}: ${errors[key]}`}</a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {failure && <p className="rounded-panel border border-down px-4 py-3 text-[13px] leading-5">{failure}</p>}
        </div>

        <Group title="The project">
          <FieldBox id="name" label={LABELS.name} required visible="public" error={errors.name}>{text("name")}</FieldBox>
          <FieldBox id="description" label={LABELS.description} required visible="public" hint="What it does, in at least 100 characters." error={errors.description}>{text("description", { multiline: true })}</FieldBox>
          <FieldBox id="category" label={LABELS.category} required visible="public" error={errors.category}>
            <Choices name="category" options={CATEGORIES.map((value) => ({ value, label: value }))} values={[form.category]} onToggle={(value) => set("category", value)} multiple={false} invalid={Boolean(errors.category)} />
          </FieldBox>
        </Group>

        <Group title="Links">
          <FieldBox id="githubUrl" label={LABELS.githubUrl} required visible="public" hint="Only github.com repositories are accepted." error={errors.githubUrl}>{text("githubUrl", { placeholder: "https://github.com/team/tool", type: "url" })}</FieldBox>
          <FieldBox id="websiteUrl" label={LABELS.websiteUrl} visible="public" error={errors.websiteUrl}>{text("websiteUrl", { placeholder: "https://", type: "url" })}</FieldBox>
          <FieldBox id="demoUrl" label={LABELS.demoUrl} visible="public" error={errors.demoUrl}>{text("demoUrl", { placeholder: "https://", type: "url" })}</FieldBox>
        </Group>

        <Group title="Impact on Hyperliquid">
          <FieldBox id="problemSolved" label={LABELS.problemSolved} required visible="public" hint="At least 50 characters." error={errors.problemSolved}>{text("problemSolved", { multiline: true })}</FieldBox>
          <FieldBox id="hlIntegration" label={LABELS.hlIntegration} required visible="public" hint="At least 50 characters." error={errors.hlIntegration}>{text("hlIntegration", { multiline: true })}</FieldBox>
          <FieldBox id="targetUsers" label={LABELS.targetUsers} required visible="public" error={errors.targetUsers}>
            <Choices name="targetUsers" options={TARGET_USERS.map((value) => ({ value, label: value }))} values={form.targetUsers} onToggle={(value) => toggle("targetUsers", value)} multiple invalid={Boolean(errors.targetUsers)} />
          </FieldBox>
          <FieldBox id="developmentStatus" label={LABELS.developmentStatus} required visible="public" error={errors.developmentStatus}>
            <Choices name="developmentStatus" options={DEVELOPMENT_STAGES.map((value) => ({ value, label: STAGE_LABEL[value] }))} values={[form.developmentStatus]} onToggle={(value) => set("developmentStatus", value)} multiple={false} invalid={Boolean(errors.developmentStatus)} />
          </FieldBox>
        </Group>

        <Group title="Team">
          <FieldBox id="leadDeveloperName" label={LABELS.leadDeveloperName} required visible="public" error={errors.leadDeveloperName}>{text("leadDeveloperName")}</FieldBox>
          <FieldBox id="leadDeveloperContact" label={LABELS.leadDeveloperContact} required visible="private" error={errors.leadDeveloperContact}>{text("leadDeveloperContact", { type: "email" })}</FieldBox>
          <FieldBox id="discordContact" label={LABELS.discordContact} visible="private">{text("discordContact")}</FieldBox>
          <FieldBox id="telegramContact" label={LABELS.telegramContact} visible="private">{text("telegramContact")}</FieldBox>
          <FieldBox id="teamSize" label={LABELS.teamSize} required visible="public" error={errors.teamSize}>
            <Choices name="teamSize" options={TEAM_SIZES} values={[form.teamSize]} onToggle={(value) => set("teamSize", value)} multiple={false} invalid={Boolean(errors.teamSize)} />
          </FieldBox>
          <FieldBox id="experienceLevel" label={LABELS.experienceLevel} required visible="public" error={errors.experienceLevel}>
            <Choices name="experienceLevel" options={EXPERIENCE} values={[form.experienceLevel]} onToggle={(value) => set("experienceLevel", value)} multiple={false} invalid={Boolean(errors.experienceLevel)} />
          </FieldBox>
          <FieldBox id="technologies" label={LABELS.technologies} required visible="public" hint="Separated by commas: TypeScript, Rust." error={errors.technologies}>{text("technologies")}</FieldBox>
        </Group>

        <Group title="Support asked">
          <FieldBox id="supportTypes" label={LABELS.supportTypes} visible="public">
            <Choices name="supportTypes" options={SUPPORT} values={form.supportTypes} onToggle={(value) => toggle("supportTypes", value)} multiple invalid={false} />
          </FieldBox>
          {form.supportTypes.includes("CONTRIBUTOR") && (
            <FieldBox id="contributorTypes" label={LABELS.contributorTypes} visible="public">
              <Choices name="contributorTypes" options={CONTRIBUTORS} values={form.contributorTypes} onToggle={(value) => toggle("contributorTypes", value)} multiple invalid={false} />
            </FieldBox>
          )}
          <FieldBox id="budgetRange" label={LABELS.budgetRange} visible="public">
            <select id="pg-budgetRange" value={form.budgetRange} onChange={(event) => set("budgetRange", event.target.value)} className={inputClass(false)}>
              {BUDGETS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FieldBox>
        </Group>

        <Group title="Logo">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <label htmlFor="pg-logo" className="text-[13px] font-medium leading-5">
                Logo <span className="text-text-tertiary">(optional)</span>
              </label>
              <Visibility visible="public" />
            </div>
            <input id="pg-logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setLogo(event.target.files?.[0] ?? null)} className="block text-[13px] text-text-secondary" />
          </div>
        </Group>

        <div className="flex flex-wrap items-center gap-3 border-t border-border-subtle pt-5">
          <button type="submit" disabled={sending} className="focus-ring h-9 rounded-control bg-primary-btn px-4 text-[13px] font-semibold text-primary-btn-fg hover:bg-primary-btn-hover disabled:opacity-45 max-[760px]:h-11 max-[760px]:w-full">
            {sending ? "Sending" : "Send for review"}
          </button>
          <p className="text-[12px] leading-4 text-text-secondary">A moderator reads the entry and its repository. It is listed only once approved.</p>
        </div>
      </form>
    </Panel>
  );
}
