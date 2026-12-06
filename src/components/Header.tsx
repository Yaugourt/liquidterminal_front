"use client"

import { SettingsSelector } from "@/components/common"
import { UserAccountCompact, DonateButton } from "@/components/common"
import { SectionNav } from "@/components/navigation/SectionNav"

export function Header() {
    return (
        <header className="sticky top-0 z-30 bg-base/80 backdrop-blur-xl">
            {/* Network switch and search live in the side menu. On a phone the
                menu button floats at the left of this row, hence the right alignment. */}
            <div className="flex items-center justify-end w-full max-w-[1920px] mx-auto px-2 sm:px-4 lg:px-6 xl:px-8 py-2.5 gap-2">
                <DonateButton />
                <UserAccountCompact />
                <SettingsSelector />
            </div>
            {/* Section tabs ride in the sticky header, so they stay in reach on long pages. */}
            <SectionNav />
        </header>
    )
}
