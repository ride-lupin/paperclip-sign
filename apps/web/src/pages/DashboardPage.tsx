import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, FileText } from 'lucide-react';
import type { ContractStatus } from '@contract-signing/shared';
import { useContracts } from '@/hooks/useContracts';
import { ContractCard } from '@/components/contract/ContractCard';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

const TABS: { value: 'all' | ContractStatus; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'draft', label: '초안' },
  { value: 'sent', label: '서명 대기' },
  { value: 'completed', label: '완료' },
  { value: 'expired', label: '만료' },
];

export function DashboardPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'all' | ContractStatus>('all');

  const { data, isLoading, isError } = useContracts(
    activeTab !== 'all' ? { status: activeTab } : {},
  );

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">계약서 관리</h1>
          <p className="text-muted-foreground text-sm mt-1">작성한 계약서를 관리하세요</p>
        </div>
        <Button onClick={() => navigate('/contracts/new')} className="hidden md:flex gap-2">
          <Plus className="h-4 w-4" />
          새 계약서
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
        <TabsList className="mb-6">
          {TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {TABS.map((tab) => (
          <TabsContent key={tab.value} value={tab.value}>
            {isLoading ? (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-36 rounded-xl border bg-muted animate-pulse" />
                ))}
              </div>
            ) : isError ? (
              <div className="text-center py-16 text-muted-foreground">
                데이터를 불러오지 못했습니다. 새로고침해 주세요.
              </div>
            ) : !data?.contracts.length ? (
              <div className="text-center py-16">
                <FileText className="h-12 w-12 text-muted-foreground/40 mx-auto mb-4" />
                <h3 className="font-medium text-muted-foreground">계약서가 없습니다</h3>
                <p className="text-sm text-muted-foreground/60 mt-1">새 계약서를 작성해보세요</p>
                <Button className="mt-4 gap-2" onClick={() => navigate('/contracts/new')}>
                  <Plus className="h-4 w-4" />
                  새 계약서 작성
                </Button>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {data.contracts.map((contract) => (
                  <ContractCard key={contract.id} contract={contract} />
                ))}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
