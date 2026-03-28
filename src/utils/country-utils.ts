import { countries } from "country-data";

export type CountryOption = {
  name: string;
  code: string;
  currency: string;
};

export const COUNTRY_OPTIONS: CountryOption[] = Object.values(countries)
  .map((c: any) => ({
    name: c.name,
    code: c.alpha2,
    currency: c.currencies?.[0] ?? "USD",
  }))
  .filter((c) => c.code && c.currency)
  .sort((a, b) => a.name.localeCompare(b.name));

export const getCurrencyFromCountry = (countryCode: string): string => {
  const found = COUNTRY_OPTIONS.find((c) => c.code === countryCode);
  return found?.currency ?? "USD";
};