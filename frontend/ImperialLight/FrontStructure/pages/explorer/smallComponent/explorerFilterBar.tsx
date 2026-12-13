// Lets the user pick the start date, the end date, the sector and a company of that sector.
import { Select } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import type { Company } from "../../../../../../backend/Shared/types/domain/CompanyTypes.ts";
import type { Sector } from "../../../../../../backend/Shared/types/domain/SectorTypes.ts";
import type { ExplorerFiltersType } from "../../../../types/explorerTypes.ts";
import { useLayoutChoice } from "../../../layouts/layoutChoice.tsx";

interface Props {
  filters: ExplorerFiltersType;
  sectors: Sector[];
  companies: Company[];
  onChange: (filters: ExplorerFiltersType) => void;
}

export default function ExplorerFilterBar({ filters, sectors, companies, onChange }: Props) {
  const { layout } = useLayoutChoice();
  const size = layout.controlSize;
  const companiesOfSector = companies.filter((company) => company.sector === filters.sector);

  return (
    <div className="explorerFilterBar">
      <DatePickerInput
        size={size}
        label="Start date"
        value={filters.days.startDate}
        maxDate={filters.days.endDate}
        onChange={(value) => {
          if (value !== null) onChange({ ...filters, days: { ...filters.days, startDate: String(value) } });
        }}
      />
      <DatePickerInput
        size={size}
        label="End date"
        value={filters.days.endDate}
        minDate={filters.days.startDate}
        onChange={(value) => {
          if (value !== null) onChange({ ...filters, days: { ...filters.days, endDate: String(value) } });
        }}
      />
      <Select
        size={size}
        label="Sector"
        placeholder="Pick a sector"
        data={sectors}
        value={filters.sector}
        onChange={(value) => onChange({ ...filters, sector: value as Sector | null, companyId: null })}
      />
      <Select
        size={size}
        label="Company"
        placeholder={filters.sector === null ? "Pick a sector first" : "Pick a company"}
        searchable
        disabled={filters.sector === null}
        data={companiesOfSector.map((company) => ({ value: company.companyId, label: `${company.name} (${company.ticker})` }))}
        value={filters.companyId}
        onChange={(value) => onChange({ ...filters, companyId: value })}
      />
    </div>
  );
}
