"use client";

import { useCallback, useEffect, useState } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import type { PanelStatus } from "@/components/socle/panel-state";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { useAuthContext } from "@/contexts/auth.context";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useApprovedPublicGoods, useMyPublicGoods, usePublicGoodsSummary, type PublicGoodsQuery } from "@/services/projects";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { PUBLIC_GOODS_FAQ } from "./faq";
import { ListPanel } from "./ListPanel";
import { MySubmissionsPanel } from "./MySubmissionsPanel";
import { ReviewPanel } from "./ReviewPanel";
import { SubmitForm } from "./SubmitForm";

const PROJECTS = HL_SECTIONS.find((section) => section.id === "projects");

export type PublicGoodsTab = "list" | "submit" | "mine";
const TABS: ReadonlyArray<{ value: PublicGoodsTab; label: string }> = [
  { value: "list", label: "Approved" },
  { value: "submit", label: "Submit" },
  { value: "mine", label: "My submissions" },
];

const SEARCH_DELAY_MS = 250;

const statusOf = (hook: { data: unknown; isLoading: boolean; error: unknown; isStale: boolean }): PanelStatus =>
  hook.data === null ? (hook.error ? "error" : "loading") : hook.isStale ? "stale" : "ready";

/** Sign in first: the form and the own list need an account. */
function SignInLine({ what }: { what: string }) {
  const { login } = useAuthContext();
  return (
    <StatusLine title={`Sign in to ${what}`} action={{ label: "Sign in", onClick: () => void login() }}>
      An account keeps your entries and tells you where each one stands.
    </StatusLine>
  );
}

/**
 * The Public goods tab: the approved entries (paginated by the back, for any number), how review works, the form and
 * the visitor's own entries. The tab is in the address (`?tab=submit`).
 */
export function PublicGoodsPage({ initialTab }: { initialTab: PublicGoodsTab }) {
  const [tab, setTab] = useState<PublicGoodsTab>(initialTab);
  const [query, setQuery] = useState<PublicGoodsQuery>({ search: "", category: null, stage: null, sort: "submittedAt", page: 1 });
  const [search, setSearch] = useState("");
  const [sent, setSent] = useState(false);
  const { authenticated } = useAuthContext();
  const summary = usePublicGoodsSummary();
  const list = useApprovedPublicGoods(query);
  // Asked once the tab is first opened, then kept: switching tabs does not read it again.
  const [mineOpened, setMineOpened] = useState(initialTab === "mine");
  useEffect(() => {
    if (tab === "mine") setMineOpened(true);
  }, [tab]);
  const mine = useMyPublicGoods(1, authenticated && mineOpened);
  useReportReadTime(summary.data?.readAt ?? null);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery((current) => (current.search === search ? current : { ...current, search, page: 1 })), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const href = tab === "list" ? "/projects/public-goods" : `/projects/public-goods?tab=${tab}`;
    if (`${window.location.pathname}${window.location.search}` !== href) window.history.replaceState(window.history.state, "", href);
  }, [tab]);

  const onQuery = useCallback((patch: Partial<PublicGoodsQuery>) => {
    if (patch.search !== undefined) {
      setSearch(patch.search);
      return;
    }
    setQuery((current) => ({ ...current, ...patch, page: patch.page ?? 1 }));
  }, []);

  const section = PROJECTS ? rebuiltGroup(PROJECTS) : undefined;
  if (!section) return null;
  const listStatus: PanelStatus = summary.data === null ? statusOf(summary) : statusOf(list);
  const toSubmit = () => setTab("submit");

  return (
    <>
      <SectionHeader section={section} title="Projects" photo={PERPETUALS_PHOTO} activeHref="/projects/public-goods" />
      <PanelStack>
        <div className="max-[760px]:[&>*]:w-full">
          <PanelSegment label="Public goods view" options={TABS} value={tab} onChange={(value) => { setSent(false); setTab(value); }} />
        </div>
        {tab === "list" && (
          <>
            <PanelRow variant="full">
              <ListPanel
                summary={summary.data}
                page={list.data}
                status={listStatus}
                readAt={summary.data?.readAt ?? null}
                onRetry={() => {
                  summary.refetch();
                  list.refetch();
                }}
                query={{ ...query, search }}
                onQuery={onQuery}
                onSubmit={toSubmit}
              />
            </PanelRow>
            <PanelRow variant="full">
              <ReviewPanel />
            </PanelRow>
          </>
        )}
        {tab === "submit" &&
          (!authenticated ? (
            <SignInLine what="submit a public good" />
          ) : sent ? (
            <StatusLine title="Entry sent for review" action={{ label: "See my submissions", onClick: () => setTab("mine") }}>
              A moderator reads it and its repository. It is listed once approved.
            </StatusLine>
          ) : (
            <PanelRow variant="full">
              <SubmitForm onSent={() => setSent(true)} />
            </PanelRow>
          ))}
        {tab === "mine" &&
          (!authenticated ? (
            <SignInLine what="see your submissions" />
          ) : (
            <PanelRow variant="full">
              <MySubmissionsPanel page={mine.data} status={statusOf(mine)} readAt={mine.dataUpdatedAt ?? null} onRetry={mine.refetch} onSubmit={toSubmit} />
            </PanelRow>
          ))}
        <Faq items={PUBLIC_GOODS_FAQ} />
      </PanelStack>
    </>
  );
}
