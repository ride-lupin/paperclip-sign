import { useNavigate } from 'react-router-dom';
import { FileText, Users, Calendar, Trash2, Edit } from 'lucide-react';
import type { ContractSummary, ContractStatus } from '@contract-signing/shared';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useDeleteContract } from '@/hooks/useContracts';

const STATUS_LABELS: Record<ContractStatus, string> = {
  draft: '초안',
  sent: '서명 대기',
  completed: '완료',
  expired: '만료',
};

const STATUS_VARIANTS: Record<ContractStatus, 'muted' | 'info' | 'success' | 'warning'> = {
  draft: 'muted',
  sent: 'info',
  completed: 'success',
  expired: 'warning',
};

interface ContractCardProps {
  contract: ContractSummary;
}

export function ContractCard({ contract }: ContractCardProps) {
  const navigate = useNavigate();
  const deleteMutation = useDeleteContract();

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('이 계약서를 삭제하시겠습니까?')) {
      deleteMutation.mutate(contract.id);
    }
  };

  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(`/contracts/${contract.id}/edit`);
  };

  return (
    <Card
      className="cursor-pointer hover:shadow-md transition-shadow"
      onClick={() => navigate(`/contracts/${contract.id}`)}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
            <span className="font-medium truncate">{contract.title}</span>
          </div>
          <Badge variant={STATUS_VARIANTS[contract.status]}>{STATUS_LABELS[contract.status]}</Badge>
        </div>
      </CardHeader>
      <CardContent className="pb-3">
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <Users className="h-3.5 w-3.5" />
            {contract.signedCount}/{contract.signerCount} 서명
          </span>
          <span className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {new Date(contract.createdAt).toLocaleDateString('ko-KR')}
          </span>
        </div>
      </CardContent>
      {contract.status === 'draft' && (
        <CardFooter className="pt-0 gap-2">
          <Button variant="outline" size="sm" onClick={handleEdit} className="gap-1">
            <Edit className="h-3.5 w-3.5" />
            편집
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDelete}
            className="gap-1 text-destructive hover:text-destructive"
            disabled={deleteMutation.isPending}
          >
            <Trash2 className="h-3.5 w-3.5" />
            삭제
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}
