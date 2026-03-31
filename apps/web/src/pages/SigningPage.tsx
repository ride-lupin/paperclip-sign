import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import type { ContractFieldType } from '@contract-signing/shared';
import {
  useSigningContext, useMarkViewed, useSubmitSignature, useDeclineContract,
} from '@/hooks/useSigning';
import { TipTapEditor } from '@/components/contract/TipTapEditor';
import { SignatureCanvas } from '@/components/signing/SignatureCanvas';
import { DeclineDialog } from '@/components/signing/DeclineDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

const FIELD_LABELS: Record<ContractFieldType, string> = {
  signature: '서명',
  date: '날짜',
  text: '텍스트 입력',
};

interface FieldValue {
  contractFieldId: string;
  signatureType: 'drawn' | 'typed';
  signatureData: string;
}

export function SigningPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();

  const { data, isLoading, isError, error } = useSigningContext(token!);
  const markViewedMutation = useMarkViewed(token!);
  const submitMutation = useSubmitSignature(token!);
  const declineMutation = useDeclineContract(token!);

  const [signerName, setSignerName] = useState('');
  const [fieldValues, setFieldValues] = useState<Record<string, FieldValue>>({});
  const [showDeclineDialog, setShowDeclineDialog] = useState(false);

  // Mark as viewed on load
  useEffect(() => {
    if (data && data.signer.status === 'pending') {
      markViewedMutation.mutate();
    }
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSignature = useCallback(
    (fieldId: string, data: string, type: 'drawn' | 'typed') => {
      setFieldValues((prev) => ({
        ...prev,
        [fieldId]: { contractFieldId: fieldId, signatureType: type, signatureData: data },
      }));
    },
    [],
  );

  const handleSubmit = async () => {
    if (!data) return;
    const signatures = Object.values(fieldValues);
    const result = await submitMutation.mutateAsync({ signerName, signatures });
    navigate(`/sign/${token}/complete`, {
      state: { contractStatus: result.contractStatus },
    });
  };

  const handleDecline = async (reason?: string) => {
    await declineMutation.mutateAsync({ reason });
    setShowDeclineDialog(false);
    navigate(`/sign/${token}/complete`, { state: { declined: true } });
  };

  // Error state
  if (isError) {
    const httpStatus = (error as { response?: { status?: number } })?.response?.status;
    return (
      <div className="text-center py-16">
        <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
        <h2 className="text-xl font-semibold mb-2">
          {httpStatus === 410 ? '링크가 만료되었습니다' : '계약서를 찾을 수 없습니다'}
        </h2>
        <p className="text-muted-foreground text-sm">
          {httpStatus === 410
            ? '이 서명 링크는 이미 사용되었거나 만료되었습니다.'
            : '올바른 서명 링크를 확인해주세요.'}
        </p>
      </div>
    );
  }

  if (isLoading || !data) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (data.signer.status === 'signed') {
    return (
      <div className="text-center py-16">
        <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
        <h2 className="text-xl font-semibold">이미 서명이 완료되었습니다</h2>
      </div>
    );
  }

  const requiredFields = data.contract.fields.filter((f) => f.required);
  const allFieldsFilled = requiredFields.every((f) => !!fieldValues[f.id]?.signatureData);
  const canSubmit = signerName.trim() && allFieldsFilled;

  return (
    <div className="space-y-6">
      {/* Contract header */}
      <div>
        <h1 className="text-2xl font-bold">{data.contract.title}</h1>
        <p className="text-muted-foreground text-sm mt-1">발송인: {data.contract.senderName}</p>
      </div>

      <Separator />

      {/* Contract content */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">계약 내용</CardTitle>
        </CardHeader>
        <CardContent>
          <TipTapEditor
            content={data.contract.content}
            onChange={() => {}}
            editable={false}
          />
        </CardContent>
      </Card>

      {/* Signature fields */}
      {data.contract.fields.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">서명 항목</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {data.contract.fields.map((field) => (
              <div key={field.id}>
                <Label className="mb-2 block">
                  {field.label ?? FIELD_LABELS[field.fieldType]}
                  {field.required && <span className="text-destructive ml-1">*</span>}
                </Label>
                {field.fieldType === 'signature' ? (
                  <SignatureCanvas
                    onSignature={(signData, type) => handleSignature(field.id, signData, type)}
                  />
                ) : field.fieldType === 'date' ? (
                  <Input
                    type="text"
                    value={new Date().toLocaleDateString('ko-KR')}
                    readOnly
                    className="bg-muted"
                    onChange={() => {
                      setFieldValues((prev) => ({
                        ...prev,
                        [field.id]: {
                          contractFieldId: field.id,
                          signatureType: 'typed',
                          signatureData: new Date().toLocaleDateString('ko-KR'),
                        },
                      }));
                    }}
                    onFocus={() => {
                      // Auto-fill date field
                      if (!fieldValues[field.id]) {
                        setFieldValues((prev) => ({
                          ...prev,
                          [field.id]: {
                            contractFieldId: field.id,
                            signatureType: 'typed',
                            signatureData: new Date().toLocaleDateString('ko-KR'),
                          },
                        }));
                      }
                    }}
                  />
                ) : (
                  <Input
                    placeholder={field.label ?? '입력'}
                    onChange={(e) => {
                      if (e.target.value) {
                        setFieldValues((prev) => ({
                          ...prev,
                          [field.id]: {
                            contractFieldId: field.id,
                            signatureType: 'typed',
                            signatureData: e.target.value,
                          },
                        }));
                      }
                    }}
                  />
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Auto-fill date fields on render */}
      <DateFieldAutoFill
        fields={data.contract.fields}
        fieldValues={fieldValues}
        setFieldValues={setFieldValues}
      />

      {/* Signer name */}
      <Card>
        <CardContent className="pt-6">
          <Label htmlFor="signerName" className="mb-2 block">
            서명인 이름 <span className="text-destructive">*</span>
          </Label>
          <Input
            id="signerName"
            value={signerName}
            onChange={(e) => setSignerName(e.target.value)}
            placeholder="이름을 입력하세요"
          />
        </CardContent>
      </Card>

      {/* Action bar */}
      <div className="flex justify-between gap-4 py-4">
        <Button
          variant="outline"
          className="text-destructive border-destructive hover:bg-destructive/10"
          onClick={() => setShowDeclineDialog(true)}
        >
          서명 거절
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={!canSubmit || submitMutation.isPending}
          className="px-8"
        >
          {submitMutation.isPending ? '처리 중...' : '서명 완료'}
        </Button>
      </div>

      <DeclineDialog
        open={showDeclineDialog}
        onOpenChange={setShowDeclineDialog}
        onDecline={handleDecline}
        isPending={declineMutation.isPending}
      />
    </div>
  );
}

// Helper component to auto-fill date fields on mount
function DateFieldAutoFill({
  fields,
  fieldValues,
  setFieldValues,
}: {
  fields: { id: string; fieldType: string }[];
  fieldValues: Record<string, FieldValue>;
  setFieldValues: React.Dispatch<React.SetStateAction<Record<string, FieldValue>>>;
}) {
  useEffect(() => {
    const dateFields = fields.filter((f) => f.fieldType === 'date');
    const today = new Date().toLocaleDateString('ko-KR');
    const updates: Record<string, FieldValue> = {};
    for (const f of dateFields) {
      if (!fieldValues[f.id]) {
        updates[f.id] = { contractFieldId: f.id, signatureType: 'typed', signatureData: today };
      }
    }
    if (Object.keys(updates).length > 0) {
      setFieldValues((prev) => ({ ...prev, ...updates }));
    }
  }, [fields]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
