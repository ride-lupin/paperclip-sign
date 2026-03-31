import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, Edit } from 'lucide-react';
import type { SignerStatus } from '@contract-signing/shared';
import { useContract } from '@/hooks/useContracts';
import { TipTapEditor } from '@/components/contract/TipTapEditor';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api } from '@/lib/api';

const SIGNER_STATUS_LABELS: Record<SignerStatus, string> = {
  pending: '대기',
  viewed: '열람',
  signed: '서명 완료',
  declined: '거절',
};

const SIGNER_STATUS_VARIANTS: Record<SignerStatus, 'muted' | 'info' | 'success' | 'destructive'> = {
  pending: 'muted',
  viewed: 'info',
  signed: 'success',
  declined: 'destructive',
};

export function ContractDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: contract, isLoading, isError } = useContract(id!);

  const handleDownloadPdf = async () => {
    const blob = await api.get(`api/contracts/${id}/pdf`).blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `contract-${id}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-4">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        <div className="h-64 bg-muted animate-pulse rounded-xl" />
      </div>
    );
  }

  if (isError || !contract) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        계약서를 불러오지 못했습니다.
      </div>
    );
  }

  const STATUS_LABELS: Record<string, string> = {
    draft: '초안', sent: '서명 대기', completed: '완료', expired: '만료',
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold">{contract.title}</h1>
            <div className="flex items-center gap-2 mt-1">
              <Badge>{STATUS_LABELS[contract.status]}</Badge>
              <span className="text-sm text-muted-foreground">
                {new Date(contract.createdAt).toLocaleDateString('ko-KR')} 생성
              </span>
            </div>
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          {contract.status === 'draft' && (
            <Button variant="outline" onClick={() => navigate(`/contracts/${id}/edit`)} className="gap-2">
              <Edit className="h-4 w-4" />
              편집
            </Button>
          )}
          {contract.status === 'completed' && (
            <Button onClick={handleDownloadPdf} className="gap-2">
              <Download className="h-4 w-4" />
              PDF 다운로드
            </Button>
          )}
        </div>
      </div>

      <Separator />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Contract content */}
        <div className="lg:col-span-2">
          <TipTapEditor
            content={contract.content}
            onChange={() => {}}
            editable={false}
            className="bg-white"
          />
        </div>

        {/* Signers sidebar */}
        <div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">서명자 현황</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {contract.signers.length === 0 ? (
                <p className="text-sm text-muted-foreground">서명자가 없습니다.</p>
              ) : (
                contract.signers.map((signer) => (
                  <div key={signer.id} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{signer.name ?? signer.email}</p>
                      {signer.name && (
                        <p className="text-xs text-muted-foreground truncate">{signer.email}</p>
                      )}
                      {signer.status === 'signed' && (
                        <p className="text-xs text-muted-foreground">
                          {new Date(signer.updatedAt).toLocaleDateString('ko-KR')} 서명
                        </p>
                      )}
                    </div>
                    <Badge variant={SIGNER_STATUS_VARIANTS[signer.status]} className="shrink-0">
                      {SIGNER_STATUS_LABELS[signer.status]}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {contract.expiresAt && (
            <Card className="mt-4">
              <CardContent className="pt-4">
                <p className="text-sm text-muted-foreground">만료일</p>
                <p className="text-sm font-medium">
                  {new Date(contract.expiresAt).toLocaleDateString('ko-KR')}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
