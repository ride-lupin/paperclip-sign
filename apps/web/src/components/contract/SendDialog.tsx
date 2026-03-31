import { useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { SendContractInputSchema, type SendContractInput } from '@contract-signing/shared';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SignerRow } from './SignerRow';

interface SendDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSend: (data: SendContractInput) => Promise<void>;
  isPending: boolean;
}

export function SendDialog({ open, onOpenChange, onSend, isPending }: SendDialogProps) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SendContractInput>({
    resolver: zodResolver(SendContractInputSchema),
    defaultValues: {
      signers: [{ email: '', name: '' }],
      expiresInDays: 30,
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'signers' });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>서명 요청 발송</DialogTitle>
          <DialogDescription>서명자 정보를 입력하고 계약서를 발송하세요.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSend)}>
          <div className="space-y-4 py-4">
            <div>
              <Label className="mb-2 block">서명자 목록</Label>
              <div className="space-y-2">
                {fields.map((field, index) => (
                  <SignerRow
                    key={field.id}
                    index={index}
                    email={field.email}
                    name={field.name ?? ''}
                    onEmailChange={(email) => {
                      /* controlled via register */
                    }}
                    onNameChange={() => {}}
                    onDelete={() => remove(index)}
                    canDelete={fields.length > 1}
                  />
                ))}
                {/* Use register for controlled inputs */}
                <div className="space-y-2">
                  {fields.map((field, index) => (
                    <div key={`${field.id}-inputs`} className="hidden">
                      <input {...register(`signers.${index}.email`)} />
                      <input {...register(`signers.${index}.name`)} />
                    </div>
                  ))}
                </div>
              </div>
              {errors.signers && (
                <p className="text-sm text-destructive mt-1">
                  {typeof errors.signers.message === 'string'
                    ? errors.signers.message
                    : '서명자를 한 명 이상 추가해주세요.'}
                </p>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2 gap-1"
                onClick={() => append({ email: '', name: '' })}
              >
                <Plus className="h-3.5 w-3.5" />
                서명자 추가
              </Button>
            </div>
            <div>
              <Label htmlFor="expiresInDays">만료 기간 (일)</Label>
              <Input
                id="expiresInDays"
                type="number"
                min={1}
                max={365}
                {...register('expiresInDays', { valueAsNumber: true })}
                className="mt-1"
              />
              {errors.expiresInDays && (
                <p className="text-sm text-destructive mt-1">{errors.expiresInDays.message}</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              취소
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? '발송 중...' : '서명 요청 발송'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
