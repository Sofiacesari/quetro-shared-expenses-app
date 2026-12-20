"use client";

import { useState } from "react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

export function SegmentedDemo() {
  const [value, setValue] = useState<"equal" | "exact" | "percent">("equal");
  return (
    <SegmentedControl
      label="Split type"
      value={value}
      onChange={setValue}
      options={[
        { value: "equal", label: "Equal" },
        { value: "exact", label: "Custom" },
        { value: "percent", label: "Percent" },
      ]}
    />
  );
}
