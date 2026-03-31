import { Trash2, PenLine, Calendar, Type } from 'lucide-react';
import type { ContractFieldInput, ContractFieldType } from '@contract-signing/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

const FIELD_ICONS: Record<ContractFieldType, React.ReactNode> = {
  signature: <PenLine className="h-4 w-4" />,
  date: <Calendar className="h-4 w-4" />,
  text: <Type className="h-4 w-4" />,
};

const FIELD_LABELS: Record<ContractFieldType, string> = {
  signature: '서명',
  date: '날짜',
  text: '텍스트',
};

interface ContractFieldRowProps {
  field: ContractFieldInput & { _id: string };
  onLabelChange: (label: string) => void;
  onDelete: () => void;
}

export function ContractFieldRow({ field, onLabelChange, onDelete }: ContractFieldRowProps) {
  return (
    <div className="flex items-center gap-2 p-2 border rounded-lg bg-background">
      <div className="flex items-center gap-2 text-muted-foreground shrink-0">
        {FIELD_ICONS[field.fieldType]}
        <Badge variant="secondary" className="text-xs">
          {FIELD_LABELS[field.fieldType]}
        </Badge>
      </div>
      <Input
        value={field.label ?? ''}
        onChange={(e) => onLabelChange(e.target.value)}
        placeholder={`${FIELD_LABELS[field.fieldType]} 레이블 (선택)`}
        className="h-7 text-sm"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
        onClick={onDelete}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
