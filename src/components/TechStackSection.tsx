"use client";

import React, { useMemo, useState } from "react";
import { usePointerSpotlight } from "@/hooks/usePointerSpotlight";
import { SKILL_CATEGORIES, type Skill } from "@/types/portfolio";

interface TechStackSectionProps {
  skills: Skill[];
}

export default function TechStackSection({ skills }: TechStackSectionProps) {
  const { onPointerMove, onPointerLeave } = usePointerSpotlight<HTMLDivElement>(
    ".spotlight-card"
  );

  const categories = useMemo(() => {
    const present = new Set<string>();
    for (const skill of skills) {
      const cat = skill.category?.trim();
      if (cat) present.add(cat);
    }

    const ordered: string[] = [];
    for (const known of SKILL_CATEGORIES) {
      if (present.has(known)) {
        ordered.push(known);
        present.delete(known);
      }
    }
    for (const extra of present) {
      ordered.push(extra);
    }
    return ordered;
  }, [skills]);

  const hasGroupedTabs = categories.length >= 2;
  const tabs = useMemo(
    () => (hasGroupedTabs ? ["All", ...categories] : []),
    [hasGroupedTabs, categories]
  );

  const [selectedTab, setSelectedTab] = useState<string>("All");
  const activeTab = tabs.includes(selectedTab) ? selectedTab : "All";

  const visibleSkills = useMemo(() => {
    if (!hasGroupedTabs || activeTab === "All") return skills;
    return skills.filter((s) => s.category?.trim() === activeTab);
  }, [skills, hasGroupedTabs, activeTab]);

  const getTabCount = (tab: string): number => {
    if (tab === "All") return skills.length;
    return skills.filter((s) => s.category?.trim() === tab).length;
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!hasGroupedTabs || tabs.length === 0) return;

    const currentIndex = tabs.indexOf(activeTab);
    let nextIndex = -1;

    if (e.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (e.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = tabs.length - 1;
    } else {
      return;
    }

    e.preventDefault();
    const nextTab = tabs[nextIndex];
    setSelectedTab(nextTab);
    document.getElementById(`stack-tab-${nextIndex}`)?.focus();
  };

  return (
    <div>
      {hasGroupedTabs && (
        <div
          role="tablist"
          aria-label="Tech stack categories"
          onKeyDown={handleTabKeyDown}
          className="mb-7 flex flex-wrap gap-2"
        >
          {tabs.map((tab, index) => {
            const isSelected = activeTab === tab;
            return (
              <button
                key={tab}
                id={`stack-tab-${index}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls="stack-panel"
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setSelectedTab(tab)}
                className={`inline-flex items-center gap-2 rounded-full border min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  isSelected
                    ? "border-cyan-400/40 bg-cyan-400/15 text-cyan-300"
                    : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25 hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                <span>{tab}</span>
                <span
                  className={`font-mono text-[11px] ${
                    isSelected ? "text-cyan-300/90" : "text-zinc-500"
                  }`}
                >
                  {getTabCount(tab)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div
        id="stack-panel"
        role={hasGroupedTabs ? "tabpanel" : undefined}
        aria-labelledby={
          hasGroupedTabs ? `stack-tab-${Math.max(0, tabs.indexOf(activeTab))}` : undefined
        }
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        className="flex flex-wrap justify-start gap-3"
      >
        {visibleSkills.map((skill, index) => (
          <div
            key={`${skill.name}-${index}`}
            className="spotlight-card bg-[#0b0f14]/90 hover:bg-white/[0.06] border border-white/10 hover:border-cyan-400/40 rounded-xl px-4 py-2.5 flex items-center gap-2.5 transition-colors"
          >
            {skill.logo && (
              // eslint-disable-next-line @next/next/no-img-element -- Skill icons may come from local SVGs or external CDN URLs outside next.config.ts remotePatterns
              <img
                src={skill.logo}
                alt={skill.name}
                width={20}
                height={20}
                loading="lazy"
                decoding="async"
                className="w-5 h-5 object-contain shrink-0"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            )}
            <span className="text-sm font-medium text-zinc-200">{skill.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
