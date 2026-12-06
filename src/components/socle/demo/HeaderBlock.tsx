"use client";

import { useState } from "react";
import { Flame, Heart, LogOut, Settings, Star } from "lucide-react";
import { PageSection } from "@/components/common";
import { Checkbox } from "@/components/ui/checkbox";
import { HL_SECTIONS, type TabGroup } from "@/lib/sidebar-config";
import { PerpetualsIcon } from "@/components/navigation/section-icons";
import { SignedInControls } from "../AccountControls";
import { PERPETUALS_PHOTO } from "../photos/perpetuals";
import { useReportReadTime } from "../page-chrome";
import { SectionHeader } from "../SectionHeader";
import { TopBarView } from "../TopBar";
import { ViewModeSwitch } from "../ViewModeSwitch";
import { DemoGroup } from "./DemoGroup";

/** Three tabs that point back at this page, plus one that is decided but not built. */
const DEMO_SECTION: TabGroup = {
  id: "demo",
  name: "Demo",
  href: "/socle",
  tabs: [
    { label: "Overview", href: "/socle" },
    { label: "Markets", href: "/socle?tab=b" },
    { label: "Funding", href: "/socle?tab=c" },
    { label: "Liquidity", href: "/socle?tab=d", off: true },
  ],
};

/** A reading time of the demo, fixed: it stands for a page's data, not for now. */
const DEMO_READ_AT = Date.UTC(2026, 10, 21, 9, 43, 25);

const HYPE_SECTION = HL_SECTIONS.find((section) => section.id === "hype");

/** What the demo bars show where the real one has the account controls. */
function DemoConnect() {
  return (
    <span aria-hidden className="inline-flex h-9 items-center rounded-control bg-primary-btn px-4 text-[13px] font-semibold text-primary-btn-fg">
      Connect
    </span>
  );
}

/**
 * Stand-ins of every control of a signed-in top bar, with the sizes of the real
 * ones (read in `UserAccountCompact`, `DonateButton`, `SettingsSelector`, `XpBadge`,
 * `DailyTasksPopover`): they let this page show the bar at 390 and 360 px with no
 * login. They go through the same `SignedInControls` layout as the real bar.
 */
function DemoSignedIn() {
  const chip = "inline-flex h-8 items-center gap-1.5 rounded-md border border-border-subtle bg-surface-2 px-2.5";
  const square = "inline-flex h-8 w-8 items-center justify-center rounded-md border border-border-subtle bg-surface-2 text-text-secondary";
  return (
    <SignedInControls
      donate={
        <button type="button" aria-label="Donate to Liquid Terminal" className="inline-flex h-9 items-center gap-2 rounded-control border border-border-strong px-3 text-[13px] font-medium text-text-secondary">
          <Heart className="h-3.5 w-3.5 text-down" />
          <span className="hidden sm:inline">Donate</span>
        </button>
      }
      settings={
        <button type="button" aria-label="Display settings" className="inline-flex h-9 w-9 items-center justify-center rounded-control border border-border-strong bg-base text-text-secondary">
          <Settings className="h-3.5 w-3.5" />
        </button>
      }
      xp={
        <button type="button" aria-label="Your progress" className={chip}>
          <Star className="h-3 w-3 fill-series-1 text-series-1" />
          <span className="mono text-[12px] font-medium">12</span>
          <Flame className="h-3 w-3 text-warning" />
          <span className="mono text-[12px] font-medium">5</span>
        </button>
      }
      tasks={
        <button type="button" aria-label="Daily tasks" className={chip}>
          <span className="mono text-[12px] font-medium text-text-secondary">2/3</span>
          <span className="mono text-[12px] font-medium text-brand">+50</span>
        </button>
      }
      telegram={
        <button type="button" aria-label="Telegram" className={square}>
          <span aria-hidden className="h-3.5 w-3.5 rounded-full bg-text-secondary" />
        </button>
      }
      avatar={
        <span aria-label="Profile" role="img" className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-brand/30 bg-brand/10 text-[12px] font-semibold text-brand">
          Y
        </span>
      }
      logout={
        <button type="button" aria-label="Log out" className={square}>
          <LogOut className="h-3.5 w-3.5" />
        </button>
      }
    />
  );
}

/** Publishes the moment it mounts to the real top bar, like a page that has just read its data. */
function ReadTimePublisher() {
  const [readAt] = useState(() => new Date());
  useReportReadTime(readAt);
  return null;
}

/**
 * Block 3 of the demo page: the top bar and its states, the header band (with
 * the dotted photograph, and compact), and the Screen / Report switch.
 */
export function HeaderBlock({ activeTab }: { activeTab: string }) {
  const [published, setPublished] = useState(false);
  const [helpPressed, setHelpPressed] = useState(false);

  return (
    <PageSection title="Top bar, header band, Screen and Report" className="space-y-8">
      <DemoGroup title="Top bar: the page publishes nothing, then a read time, then a Report">
        <div className="space-y-2">
          {[
            { label: "No read time, no Report", readAt: null, switchShown: false },
            { label: "Read time published (demo time)", readAt: DEMO_READ_AT, switchShown: false },
            { label: "Read time and a Report (the switch follows the address)", readAt: DEMO_READ_AT, switchShown: true },
          ].map((state) => (
            <div key={state.label} className="space-y-1">
              <p className="text-[12px] text-text-tertiary">{state.label}</p>
              <div className="overflow-hidden rounded-panel border border-border-subtle">
                <TopBarView
                  location={{ name: "Perpetuals", IconComponent: PerpetualsIcon }}
                  readAt={state.readAt}
                  showViewSwitch={state.switchShown}
                >
                  <DemoConnect />
                </TopBarView>
              </div>
            </div>
          ))}
        </div>
        <label className="mt-3 flex items-center gap-2 text-[13px] text-text-secondary">
          <Checkbox checked={published} onCheckedChange={(checked) => setPublished(checked === true)} />
          Publish the time of this click to the real top bar of this page
        </label>
        {published && <ReadTimePublisher />}
      </DemoGroup>

      <DemoGroup title="Top bar, signed in (stand-ins of every control: all in the bar from 761 px, under it the XP chip and the avatar stay and the rest sit in the ... menu)">
        <div className="overflow-hidden rounded-panel border border-border-subtle" data-demo="signed-in-bar">
          <TopBarView location={{ name: "Perpetuals", IconComponent: PerpetualsIcon }} readAt={DEMO_READ_AT} showViewSwitch onOpenMenu={() => undefined}>
            <DemoSignedIn />
          </TopBarView>
        </div>
      </DemoGroup>

      <DemoGroup title="Header band with the dotted photograph (title, ?, tabs, credit; one tab not built)">
        <div className="overflow-hidden rounded-panel border border-border-subtle">
          <SectionHeader
            section={DEMO_SECTION}
            title="Perpetuals"
            onHelp={() => setHelpPressed(true)}
            photo={PERPETUALS_PHOTO}
            activeHref={activeTab}
          />
        </div>
        {helpPressed && <p className="text-[12px] text-text-tertiary">The tutorial arrives in a later change.</p>}
      </DemoGroup>

      <DemoGroup title="Header band without a photograph (title only)">
        <div className="overflow-hidden rounded-panel border border-border-subtle">
          <SectionHeader section={DEMO_SECTION} title="Perpetuals" activeHref={activeTab} />
        </div>
      </DemoGroup>

      {HYPE_SECTION && (
        <DemoGroup title="Compact band: the tab bar alone, which every page not yet rebuilt gets">
          <div className="overflow-hidden rounded-panel border border-border-subtle">
            <SectionHeader section={HYPE_SECTION} activeHref="/hype/capital" counts={{ "/hype/capital": "12" }} />
          </div>
        </DemoGroup>
      )}

      <DemoGroup title="Screen / Report switch (top bar on a desktop, under the title on a phone)">
        <div className="flex flex-wrap items-center gap-6">
          <ViewModeSwitch placement="top-bar" />
          <ViewModeSwitch placement="band" />
        </div>
        <p className="text-[12px] text-text-tertiary">
          Each one shows only where the other does not: this page shows the first on a desktop, the second on a phone.
        </p>
      </DemoGroup>
    </PageSection>
  );
}
