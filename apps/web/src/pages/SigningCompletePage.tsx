import { useLocation } from 'react-router-dom';
import { CheckCircle, XCircle, Mail } from 'lucide-react';

interface LocationState {
  declined?: boolean;
  contractStatus?: string;
}

export function SigningCompletePage() {
  const location = useLocation();
  const state = (location.state as LocationState) ?? {};
  const declined = state.declined === true;

  if (declined) {
    return (
      <div className="text-center py-16 space-y-4">
        <XCircle className="h-16 w-16 text-muted-foreground mx-auto" />
        <h1 className="text-2xl font-bold">서명을 거절하셨습니다</h1>
        <p className="text-muted-foreground">발송인에게 거절 알림이 전송되었습니다.</p>
      </div>
    );
  }

  return (
    <div className="text-center py-16 space-y-4">
      <CheckCircle className="h-16 w-16 text-green-500 mx-auto" />
      <h1 className="text-2xl font-bold">서명이 완료되었습니다!</h1>
      <p className="text-muted-foreground">
        {state.contractStatus === 'completed'
          ? '모든 서명자가 서명을 완료했습니다. 계약서 사본이 이메일로 전송됩니다.'
          : '서명이 제출되었습니다. 다른 서명자의 서명을 기다리는 중입니다.'}
      </p>
      <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground pt-4">
        <Mail className="h-4 w-4" />
        <span>이메일로 확인 메일이 발송됩니다</span>
      </div>
    </div>
  );
}
