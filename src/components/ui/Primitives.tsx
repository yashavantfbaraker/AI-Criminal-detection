import React from 'react';
import {
  createPaginatedRowModel,
  createSortedRowModel,
  flexRender,
  rowPaginationFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

export const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns,
});

export type DataTableColumnDef<T extends RowData> = ColumnDef<typeof dataTableFeatures, T>;

export function Panel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('bg-[#111A2E] border border-slate-800/90 rounded-lg', className)}>
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-800/80">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-50">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>}
    </div>
  );
}

export function ActionButton({
  children,
  variant = 'secondary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
}) {
  const variants = {
    primary: 'bg-blue-600 hover:bg-blue-500 text-white border border-blue-500/60',
    secondary: 'bg-slate-800/90 hover:bg-slate-700 text-slate-100 border border-slate-700',
    danger: 'bg-red-950/60 hover:bg-red-900/70 text-red-200 border border-red-800/70',
    ghost: 'bg-transparent hover:bg-slate-800/60 text-slate-300 border border-transparent',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
  };
  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
        variants[variant],
        sizes[size],
        className
      )}
    >
      {children}
    </button>
  );
}

export function TextInput({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        'w-full bg-[#0B1120] border border-slate-800 rounded-md px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500',
        className
      )}
    />
  );
}

export function SelectInput({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn(
        'bg-[#0B1120] border border-slate-800 rounded-md px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500',
        className
      )}
    >
      {children}
    </select>
  );
}

export function SemanticText({
  level,
  label,
}: {
  level: 'Critical' | 'High' | 'Medium' | 'Low' | 'Nominal' | string;
  label?: string;
}) {
  const colorMap: Record<string, string> = {
    Critical: 'text-red-400 font-semibold',
    High: 'text-amber-400 font-semibold',
    Medium: 'text-sky-400 font-medium',
    Low: 'text-slate-400 font-medium',
    Nominal: 'text-emerald-400 font-medium',
    Confirmed: 'text-emerald-400 font-semibold',
    Active: 'text-emerald-400 font-medium',
    'Attention Needed': 'text-amber-400 font-semibold',
    'False positive': 'text-slate-400',
    New: 'text-red-400 font-semibold',
    Reviewing: 'text-amber-400 font-medium',
  };
  return (
    <span className={cn('text-xs whitespace-nowrap', colorMap[level] || 'text-slate-300')}>
      {label ?? level}
    </span>
  );
}

export function DataTable<T extends RowData>({
  data,
  columns,
  pageSize = 12,
  onRowClick,
}: {
  data: T[];
  columns: DataTableColumnDef<T>[];
  pageSize?: number;
  onRowClick?: (row: T) => void;
}) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [pagination, setPagination] = React.useState({ pageIndex: 0, pageSize });

  const table = useTable<typeof dataTableFeatures, T>({
    features: dataTableFeatures,
    data,
    columns,
    state: { sorting, pagination },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
  });

  if (data.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-slate-400 border border-slate-800/80 rounded-lg bg-[#111A2E]">
        No matching records found. Adjust filters or search query.
      </div>
    );
  }

  const rows = table.getRowModel().rows;

  return (
    <div className="border border-slate-800/90 rounded-lg bg-[#111A2E] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="border-b border-slate-800 bg-[#0D1526]">
                {hg.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  return (
                    <th
                      key={header.id}
                      onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                      className={cn(
                        'px-4 py-3 text-xs font-semibold text-slate-400 whitespace-nowrap',
                        canSort && 'cursor-pointer hover:text-slate-200 select-none'
                      )}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {canSort && <ArrowUpDown className="w-3 h-3 text-slate-500" />}
                      </span>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {rows.map((row) => (
              <tr
                key={row.id}
                onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                className={cn(
                  'h-10 hover:bg-slate-800/40 transition-colors',
                  onRowClick && 'cursor-pointer'
                )}
              >
                {row.getAllCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-2.5 text-sm text-slate-200 whitespace-nowrap">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between px-4 py-2.5 border-t border-slate-800 bg-[#0D1526] text-xs text-slate-400 tabular-nums">
        <span>
          Showing {rows.length} of {data.length} records · Page{' '}
          {table.store.state.pagination.pageIndex + 1} of {Math.max(1, table.getPageCount())}
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            className="p-1.5 rounded border border-slate-800 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            aria-label="Previous page"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            className="p-1.5 rounded border border-slate-800 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            aria-label="Next page"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
