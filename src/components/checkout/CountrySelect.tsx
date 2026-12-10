"use client";

import { useMemo } from "react";
import { useLocale } from "next-intl";

/** ISO 3166-1 alpha-2 codes (shippable regions). */
const CODES =
  "AD AE AF AG AI AL AM AO AR AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FO FR GA GB GD GE GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IS IT JE JM JO JP KE KG KH KM KN KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MK ML MM MN MO MQ MR MT MU MV MW MX MY MZ NA NC NE NG NI NL NO NP NZ OM PA PE PF PG PH PK PL PR PS PT PY QA RE RO RS RW SA SB SC SE SG SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TL TM TN TO TR TT TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WS XK YE YT ZA ZM ZW".split(
    " ",
  );

function names(locale: string) {
  try {
    const local = new Intl.DisplayNames([locale], { type: "region" });
    const en = new Intl.DisplayNames(["en"], { type: "region" });
    return CODES.map((c) => ({ code: c, value: en.of(c) ?? c, label: local.of(c) ?? c }));
  } catch {
    return CODES.map((c) => ({ code: c, value: c, label: c }));
  }
}

/**
 * Country picker for the shipping address: the label is in the shopper's
 * language, the stored value is the English name (so the admin reads every
 * order the same way). The visitor's own country is listed first.
 */
export function CountrySelect({
  value,
  onChange,
  firstCode,
  className,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  firstCode?: string | null;
  className?: string;
  placeholder: string;
}) {
  const locale = useLocale();
  const list = useMemo(() => {
    const all = names(locale).sort((a, b) => a.label.localeCompare(b.label, locale));
    const first = all.find((c) => c.code === firstCode);
    return first ? [first, ...all.filter((c) => c !== first)] : all;
  }, [locale, firstCode]);
  // Keep an old free-text value (e.g. saved before) selectable.
  const known = !value || list.some((c) => c.value === value);
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} autoComplete="country-name" className={className}>
      <option value="">{placeholder}</option>
      {!known && <option value={value}>{value}</option>}
      {list.map((c) => (
        <option key={c.code} value={c.value}>
          {c.label}
        </option>
      ))}
    </select>
  );
}
