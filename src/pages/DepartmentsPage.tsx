import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Pencil, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useDebounce } from '@/hooks/useDebounce';
import { departmentsApi } from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  SearchInput,
  Skeleton,
  Switch,
} from '@/components/ui';
import type { DepartmentItem } from '@/types/api';

export function DepartmentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DepartmentItem | null>(null);
  const [name, setName] = useState('');

  const query = useQuery({
    queryKey: ['departments', { search: debouncedSearch }],
    queryFn: () =>
      departmentsApi.list({
        search: debouncedSearch || undefined,
        size: 100,
      }),
  });

  const saveMut = useMutation({
    mutationFn: () =>
      editing
        ? departmentsApi.rename(editing.id, name.trim())
        : departmentsApi.create(name.trim()),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success(editing ? 'Department renamed' : 'Department created');
      setModalOpen(false);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      departmentsApi.changeStatus(id, active),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success('Department status updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    saveMut.mutate();
  };

  return (
    <div>
      <PageHeader
        title="Departments"
        description="Organize employees into departments for leave policies."
        actions={
          <Button
            icon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setEditing(null);
              setName('');
              setModalOpen(true);
            }}
          >
            New Department
          </Button>
        }
      />

      <Card className="mb-5 p-3.5">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search departments..."
          className="max-w-xs"
        />
      </Card>

      {query.isLoading ? (
        <Skeleton className="h-52" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : (query.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="No departments yet"
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {query.data?.items.map((d) => (
            <Card key={d.id} className="flex items-center justify-between p-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {d.name}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {d.active ? 'Active' : 'Inactive'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="xs"
                  icon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setEditing(d);
                    setName(d.name);
                    setModalOpen(true);
                  }}
                />
                <Switch
                  checked={d.active}
                  onChange={(next) =>
                    statusMut.mutate({ id: d.id, active: next })
                  }
                  label={`Toggle ${d.name}`}
                />
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Rename Department' : 'New Department'}
        size="sm"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Department name" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              required
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveMut.isPending}>
              {editing ? 'Save' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
