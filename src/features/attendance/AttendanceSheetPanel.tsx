import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, Field, Input, Select } from '@/components/ui';
import { attendanceApi, departmentsApi } from '@/services/api';
import { ApiError, getErrorMessage } from '@/services/api-client';
import { getCurrentMonth } from '@/utils/format';

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const TOO_LARGE = 'The file is too large. At most 4 MB is allowed.';
const MAX_CELL_ERRORS = 100; // the server stops listing after this many

const CODES = [
  ['P', 'Present'],
  ['WFH', 'Work from home'],
  ['HD', 'Half day'],
  ['HD-WFH', 'Half day from home'],
  ['A', 'Absent'],
  ['L', 'Leave (balance stays)'],
  ['H', 'Holiday or weekend'],
];

function getLastMonth(): string {
  const [year, month] = getCurrentMonth().split('-');
  return `${Number(year) + 1}-${month}`;
}

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function AttendanceSheetPanel() {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [month, setMonth] = useState(getCurrentMonth());
  const [departmentId, setDepartmentId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');

  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => departmentsApi.list({ active: true, size: 100 }),
  });
  const departments = departmentsQuery.data?.items ?? [];

  const downloadMut = useMutation({
    mutationFn: async () => {
      const blob = await attendanceApi.downloadSheet(
        month,
        departmentId ? Number(departmentId) : undefined,
      );
      saveFile(blob, `attendance-${month}.xlsx`);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const uploadMut = useMutation({
    mutationFn: (sheet: File) => attendanceApi.uploadSheet(sheet),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Attendance sheet uploaded');
    },
    // A file that is changed on disk must be chosen again to be readable.
    onSettled: () => setFile(null),
  });

  const chooseFile = (next: File | undefined) => {
    // The same file can then be chosen again
    if (inputRef.current) inputRef.current.value = '';
    if (!next) return;
    uploadMut.reset();
    const problem = !next.name.toLowerCase().endsWith('.xlsx')
      ? 'Choose an Excel file that ends with .xlsx.'
      : next.size > MAX_FILE_BYTES
        ? TOO_LARGE
        : '';
    setFileError(problem);
    setFile(problem ? null : next);
  };

  const uploadError = uploadMut.error;
  const cellErrors =
    uploadError instanceof ApiError
      ? Object.entries(uploadError.errors ?? {})
      : [];
  const errorText =
    fileError ||
    (uploadError instanceof ApiError && uploadError.status === 413
      ? TOO_LARGE
      : uploadError
        ? getErrorMessage(uploadError)
        : '');
  const result = uploadMut.data;

  return (
    <div className="animate-enter space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. Download the sheet
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              One Excel sheet for the month, with a row for each person.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Month" required>
              <Input
                type="month"
                min="2000-01"
                max={getLastMonth()}
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              />
            </Field>
            {departments.length > 0 && (
              <Field label="Department">
                <Select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                >
                  <option value="">All departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </div>
          <Button
            icon={<Download className="h-4 w-4" />}
            disabled={!month}
            loading={downloadMut.isPending}
            onClick={() => downloadMut.mutate()}
          >
            Download sheet
          </Button>
        </Card>

        <Card className="space-y-4 p-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              2. Upload the filled sheet
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Empty cells change nothing. If one cell is wrong, nothing is
              saved.
            </p>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx"
            className="hidden"
            aria-label="Attendance sheet"
            onChange={(e) => chooseFile(e.target.files?.[0])}
          />
          <div className="flex min-w-0 items-center gap-2 rounded-xl border border-dashed border-slate-300 p-3 text-xs dark:border-slate-700">
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="min-w-0 flex-1 truncate text-slate-600 dark:text-slate-300">
              {file?.name ?? 'No file chosen (.xlsx, at most 4 MB)'}
            </span>
            <Button
              variant="secondary"
              size="xs"
              disabled={uploadMut.isPending}
              onClick={() => inputRef.current?.click()}
            >
              Choose file
            </Button>
          </div>
          <Button
            icon={<Upload className="h-4 w-4" />}
            disabled={!file}
            loading={uploadMut.isPending}
            onClick={() => file && uploadMut.mutate(file)}
          >
            Upload sheet
          </Button>
        </Card>
      </div>

      {errorText && (
        <Card className="p-5">
          <p
            role="alert"
            className="flex items-start gap-2 text-sm font-medium text-rose-700 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {errorText}
          </p>
          {cellErrors.length > 0 && (
            <>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Nothing was saved. Correct these cells and choose the file
                again.
                {cellErrors.length >= MAX_CELL_ERRORS &&
                  ` Only the first ${MAX_CELL_ERRORS} are listed.`}
              </p>
              <ul className="mt-3 max-h-72 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800/70">
                {cellErrors.map(([cell, message]) => (
                  <li key={cell} className="flex gap-3 py-2">
                    <span className="w-12 shrink-0 font-mono font-semibold text-slate-900 dark:text-white">
                      {cell}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {message}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      )}

      {result && (
        <Card className="p-5">
          <p
            role="status"
            className="flex items-start gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            Sheet for {result.month} saved
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            People in the sheet: {result.usersInSheet} • People changed:{' '}
            {result.usersChanged} • Days changed: {result.daysChanged}
          </p>
        </Card>
      )}

      <Card className="p-5">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          Codes for the sheet
        </h3>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-4">
          {CODES.map(([code, meaning]) => (
            <div key={code} className="flex items-baseline gap-2">
              <dt className="font-mono font-semibold text-slate-900 dark:text-white">
                {code}
              </dt>
              <dd className="text-slate-500 dark:text-slate-400">{meaning}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          Times like 09:30 are optional and only allowed with the first four
          codes. A check-out earlier than the check-in counts for the next day.
          A future day can only be L or H.
        </p>
      </Card>
    </div>
  );
}
