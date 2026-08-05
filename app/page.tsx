"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { BarChart } from "@/components/ui/bar-chart";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MeterRing } from "@/components/ui/meter-ring";
import { Pill } from "@/components/ui/pill";
import { Sparkline } from "@/components/ui/sparkline";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-eyebrow text-text-secondary">{title}</h2>
      <div className="flex flex-wrap items-center gap-4">{children}</div>
    </section>
  );
}

export default function ComponentCatalogPage() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [selected, setSelected] = useState<string | null>("brunch");

  useEffect(() => {
    if (theme === "light") {
      document.documentElement.setAttribute("data-theme", "light");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }, [theme]);

  return (
    <main className="panel-padding flex flex-col gap-10">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-eyebrow text-text-secondary">Story 8.1</p>
          <h1 className="text-2xl font-semibold text-text-primary">
            Design Token & Core Component Library
          </h1>
        </div>
        <Button variant="secondary" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
          Switch to {theme === "dark" ? "light" : "dark"} mode
        </Button>
      </header>

      <Section title="Buttons">
        <Button variant="primary">Create Trip</Button>
        <Button variant="secondary" selected={selected === "brunch"} onClick={() => setSelected("brunch")}>
          Brunch at 10am
        </Button>
        <Button variant="secondary" selected={selected === "hike"} onClick={() => setSelected("hike")}>
          Coastal hike
        </Button>
        <Button variant="primary" disabled>
          Disabled
        </Button>
      </Section>

      <Section title="Cards">
        <div className="nav-card-gap flex">
          <Card className="w-56 p-4">
            <p className="text-eyebrow text-text-secondary">TRIP SECTIONS</p>
            <p className="text-data-lg">4</p>
          </Card>
          <Card interactive className="w-56 p-4">
            <p className="text-eyebrow text-text-secondary">CONFIRMATIONS</p>
            <p className="text-data-lg">3/5</p>
          </Card>
        </div>
      </Section>

      <Section title="Pills">
        <Pill tone="success" label="CONFIRMED" />
        <Pill tone="warning" label="PENDING" />
        <Pill tone="danger" label="DISRUPTED" />
        <Pill tone="neutral" label="3/4 confirmed" />
      </Section>

      <Section title="Meter Ring">
        <MeterRing value={3} max={5} ariaLabel="3 of 5 confirmations" />
      </Section>

      <Section title="Bar Chart">
        <div className="w-80">
          <BarChart
            data={[
              { label: "Lodging", value: 1240 },
              { label: "Flights", value: 2380 },
              { label: "Food", value: 410 },
              { label: "Activities", value: 620 },
            ]}
          />
        </div>
      </Section>

      <Section title="Sparkline">
        <div className="flex flex-col gap-4">
          <Sparkline history={[420, 405, 398, 390]} current={378} state="fresh" />
          <Sparkline history={[420, 405, 398]} current={430} state="fresh" />
          <Sparkline history={[420]} current={378} state="unavailable" />
        </div>
      </Section>

      <Section title="Avatar">
        <Avatar initials="KW" variant="member" />
        <Avatar initials="JD" variant="member" />
        <Avatar initials="AI" variant="ai" />
      </Section>
    </main>
  );
}
