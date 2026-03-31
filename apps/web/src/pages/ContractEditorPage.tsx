import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Save, Send } from 'lucide-react';
import type { ContractFieldInput, ContractFieldType } from '@contract-signing/shared';
import { useContract, useCreateContract, useUpdateContract, useSendContract } from '@/hooks/useContracts';
import { TipTapEditor } from '@/components/contract/TipTapEditor';
import { ContractFieldRow } from '@/components/contract/ContractFieldRow';
import { SendDialog } from '@/components/contract/SendDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import type { SendContractInput } from '@contract-signing/shared';

type FieldWithId = ContractFieldInput & { _id: string };

let fieldCounter = 0;
function makeFieldId() {
  return `field-${++fieldCounter}`;
}

export function ContractEditorPage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const isEdit = !!id;

  const { data: existingContract } = useContract(id ?? '');
  const createMutation = useCreateContract();
  const updateMutation = useUpdateContract();
  const sendMutation = useSendContract(id ?? '');

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('<p></p>');
  const [fields, setFields] = useState<FieldWithId[]>([]);
  const [showSendDialog, setShowSendDialog] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (existingContract) {
      setTitle(existingContract.title);
      setContent(existingContract.content);
      setFields(
        existingContract.fields.map((f) => ({
          _id: makeFieldId(),
          signerIndex: f.signerIndex,
          fieldType: f.fieldType,
          label: f.label,
          required: f.required,
          sortOrder: f.sortOrder,
        })),
      );
    }
  }, [existingContract]);

  const addField = (fieldType: ContractFieldType) => {
    setFields((prev) => [
      ...prev,
      {
        _id: makeFieldId(),
        fieldType,
        signerIndex: 0,
        required: true,
        sortOrder: prev.length,
        label: undefined,
      },
    ]);
  };

  const handleSave = async () => {
    setSaveError(null);
    setIsSaving(true);
    try {
      const fieldsPayload = fields.map(({ _id: _unused, ...f }) => f);
      if (isEdit) {
        await updateMutation.mutateAsync({ id: id!, title, content, fields: fieldsPayload });
      } else {
        const created = await createMutation.mutateAsync({ title, content });
        await updateMutation.mutateAsync({ id: created.id, fields: fieldsPayload });
        navigate(`/contracts/${created.id}/edit`);
        return;
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : '저장에 실패했습니다. 다시 시도해주세요.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSend = async (sendData: SendContractInput) => {
    if (!isEdit) return;
    await handleSave();
    await sendMutation.mutateAsync(sendData);
    setShowSendDialog(false);
    navigate(`/contracts/${id}`);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Top action bar */}
      <div className="border-b p-4 flex items-center justify-between gap-4">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="계약서 제목"
          className="text-lg font-medium border-0 shadow-none focus-visible:ring-0 max-w-md"
        />
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            onClick={handleSave}
            disabled={isSaving || !title.trim()}
            className="gap-2"
          >
            <Save className="h-4 w-4" />
            저장
          </Button>
          {isEdit && (
            <Button
              onClick={() => setShowSendDialog(true)}
              disabled={!title.trim()}
              className="gap-2"
            >
              <Send className="h-4 w-4" />
              서명 요청 발송
            </Button>
          )}
        </div>
      </div>

      {/* Error banner */}
      {saveError && (
        <div className="bg-destructive/10 border-b border-destructive/20 px-4 py-2 text-sm text-destructive">
          {saveError}
        </div>
      )}

      {/* Main editor area + sidebars */}
      <div className="flex flex-1 overflow-hidden">
        {/* Editor */}
        <div className="flex-1 overflow-auto p-6">
          <TipTapEditor
            content={content}
            onChange={setContent}
            className="min-h-[500px]"
          />
        </div>

        {/* Right sidebar: fields + signers */}
        <div className="w-72 border-l overflow-auto p-4 space-y-6 shrink-0">
          {/* Fields panel */}
          <div>
            <h3 className="text-sm font-semibold mb-3">서명 필드</h3>
            <div className="space-y-2 mb-3">
              {fields.map((field) => (
                <ContractFieldRow
                  key={field._id}
                  field={field}
                  onLabelChange={(label) =>
                    setFields((prev) =>
                      prev.map((f) => (f._id === field._id ? { ...f, label } : f)),
                    )
                  }
                  onDelete={() =>
                    setFields((prev) => prev.filter((f) => f._id !== field._id))
                  }
                />
              ))}
              {fields.length === 0 && (
                <p className="text-xs text-muted-foreground">필드를 추가하세요</p>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-7 gap-1"
                onClick={() => addField('signature')}
              >
                <Plus className="h-3 w-3" />
                서명
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-7 gap-1"
                onClick={() => addField('date')}
              >
                <Plus className="h-3 w-3" />
                날짜
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-7 gap-1"
                onClick={() => addField('text')}
              >
                <Plus className="h-3 w-3" />
                텍스트
              </Button>
            </div>
          </div>

          <Separator />

          {/* Info */}
          {!isEdit && (
            <div className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
              먼저 저장한 후 서명자를 추가하고 발송할 수 있습니다.
            </div>
          )}
        </div>
      </div>

      <SendDialog
        open={showSendDialog}
        onOpenChange={setShowSendDialog}
        onSend={handleSend}
        isPending={sendMutation.isPending}
      />
    </div>
  );
}
