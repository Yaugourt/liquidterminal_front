"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Header } from "@/components/Header";
import { Sidebar } from "@/components/Sidebar";
import { ExplorerSearchBar } from "@/components/explorer/ExplorerSearchBar";
import { SidebarToggle, DonatePrompt } from "@/components/common";
import { HlNamesPrompt } from "@/components/names/HlNamesPrompt";
import { useWindowSize } from "@/hooks/use-window-size";
import { useSidebarUi } from "@/store/use-sidebar-ui";
// Direct paths (not the barrels): the barrels also re-export the lazy-loaded
// tour / widget, which would pull them back into the shell.
import { OnboardingGate } from "@/components/onboarding/OnboardingGate";
import { MissionsGate } from "@/components/missions/MissionsGate";
import { cn } from "@/lib/utils";

/**
 * Interactive frame of the app routes (sidebar, header, mobile menu). The
 * `(app)` layout is a server component that renders it; static parts come in
 * already rendered through `footer` and `children`.
 */
export function AppShell({ children, footer }: { children: React.ReactNode; footer: React.ReactNode }) {
    const { width } = useWindowSize();
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const { collapsed } = useSidebarUi();
    const [hasMounted, setHasMounted] = useState(false);
    // Transitions stay disabled on first paint so a persisted collapsed
    // state doesn't replay the collapse animation on every page load.
    const [animReady, setAnimReady] = useState(false);

    useEffect(() => {
        setHasMounted(true);
        const t = setTimeout(() => setAnimReady(true), 150);
        return () => clearTimeout(t);
    }, []);

    // The drawer only exists on a phone: growing past it closes it.
    useEffect(() => {
        if (width && width >= 761) {
            setIsSidebarOpen(false);
        }
    }, [width]);

    // Closing the drawer hands the focus back to the button that opened it.
    const burgerRef = useRef<HTMLButtonElement>(null);
    const closeDrawer = useCallback(() => {
        setIsSidebarOpen(false);
        burgerRef.current?.focus();
    }, []);

    // Content offset follows the menu width (64px rail / 240px panel); `data-rail`
    // also drives the menu's own `rail:` styles. Gated on hasMounted so SSR
    // markup matches the first client render.
    const isCollapsed = hasMounted && collapsed;

    return (
        <div data-rail={isCollapsed} className="group/shell min-h-screen bg-base text-text-primary font-inter">
            {/* First focusable element of the page: jumps over the menu to the content. */}
            <a
                href="#main"
                className="absolute -top-[60px] left-3 z-[100] rounded-control bg-primary-btn px-3 py-2 font-semibold text-primary-btn-fg focus:top-3"
            >
                Skip to content
            </a>

            {/* Phone menu button, centred on the header row (py-2.5, 36px controls). */}
            <div className="fixed top-2.5 left-2 z-50 min-[761px]:hidden">
                <SidebarToggle
                    ref={burgerRef}
                    onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                    aria-expanded={isSidebarOpen}
                    aria-controls="menu"
                />
            </div>

            <Sidebar isOpen={isSidebarOpen} onClose={closeDrawer} />

            {/* While the drawer is open the page behind it is out of reach of the keyboard. */}
            <div inert={isSidebarOpen} className={cn(
                "relative z-10 transition-[padding] duration-200 ease-out",
                !animReady && "sidebar-no-anim",
                "min-[761px]:pl-16 min-[1181px]:pl-60 min-[1181px]:group-data-[rail=true]/shell:pl-16"
            )}>
                <Header />

                {/* Mobile SearchBar */}
                <div className="p-2 lg:hidden">
                    <ExplorerSearchBar placeholder="Search..." />
                </div>

                <main id="main" tabIndex={-1} className="px-6 py-8 space-y-8 max-w-[1600px] mx-auto overflow-x-clip outline-none">
                    {children}
                </main>

                {footer}
            </div>

            <OnboardingGate />
            <MissionsGate />
            {/* The Cmd+K palette is mounted once in the root layout. */}
            <DonatePrompt />
            <HlNamesPrompt />
        </div>
    );
}
