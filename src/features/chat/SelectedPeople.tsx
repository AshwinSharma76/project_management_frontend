import { X } from 'lucide-react';
import type { ChatPerson } from '@/types/api';

export function SelectedPeople({
  people,
  onRemove,
}: {
  people: ChatPerson[];
  onRemove: (person: ChatPerson) => void;
}) {
  if (people.length === 0) return null;
  return (
    <div className="flex max-h-20 flex-wrap gap-1.5 overflow-y-auto">
      {people.map((person) => (
        <span
          key={person.id}
          className="inline-flex max-w-full items-center gap-1 rounded-full bg-brand-50 py-1 pl-2.5 pr-1 text-xs font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
        >
          <span className="truncate">{person.fullName}</span>
          <button
            type="button"
            onClick={() => onRemove(person)}
            aria-label={`Remove ${person.fullName}`}
            className="rounded-full p-0.5 hover:bg-brand-100 dark:hover:bg-brand-500/25"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
    </div>
  );
}
