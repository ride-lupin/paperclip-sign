import { Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

interface SignerRowProps {
  index: number;
  email: string;
  name: string;
  onEmailChange: (email: string) => void;
  onNameChange: (name: string) => void;
  onDelete: () => void;
  canDelete: boolean;
}

export function SignerRow({ index, email, name, onEmailChange, onNameChange, onDelete, canDelete }: SignerRowProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground w-5 shrink-0">{index + 1}.</span>
      <Input
        type="email"
        value={email}
        onChange={(e) => onEmailChange(e.target.value)}
        placeholder="이메일"
        className="h-8 text-sm"
      />
      <Input
        value={name}
        onChange={(e) => onNameChange(e.target.value)}
        placeholder="이름 (선택)"
        className="h-8 text-sm"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
        onClick={onDelete}
        disabled={!canDelete}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
