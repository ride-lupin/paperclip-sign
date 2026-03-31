import { useState } from 'react';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

interface DeclineDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDecline: (reason?: string) => Promise<void>;
  isPending: boolean;
}

export function DeclineDialog({ open, onOpenChange, onDecline, isPending }: DeclineDialogProps) {
  const [reason, setReason] = useState('');

  const handleDecline = async () => {
    await onDecline(reason.trim() || undefined);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>서명 거절</DialogTitle>
          <DialogDescription>계약서 서명을 거절하시겠습니까? 발송인에게 알림이 전송됩니다.</DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <Label htmlFor="reason">거절 사유 (선택)</Label>
          <Textarea
            id="reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="거절 사유를 입력하세요..."
            className="mt-2"
            rows={3}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            취소
          </Button>
          <Button variant="destructive" onClick={handleDecline} disabled={isPending}>
            {isPending ? '처리 중...' : '서명 거절'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
