import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type {
  ContractSummary,
  Contract,
  ContractStatus,
  SendContractInput,
  ContractFieldInput,
} from '@contract-signing/shared';

interface ContractListResponse {
  contracts: ContractSummary[];
  total: number;
  page: number;
  limit: number;
}

interface ContractFilters {
  status?: ContractStatus;
  page?: number;
  limit?: number;
}

export function useContracts(filters: ContractFilters = {}) {
  return useQuery({
    queryKey: ['contracts', filters],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (filters.status) searchParams.set('status', filters.status);
      if (filters.page) searchParams.set('page', String(filters.page));
      if (filters.limit) searchParams.set('limit', String(filters.limit));
      const qs = searchParams.toString();
      return api.get(qs ? `api/contracts?${qs}` : 'api/contracts').json<ContractListResponse>();
    },
  });
}

export function useContract(id: string) {
  return useQuery({
    queryKey: ['contract', id],
    queryFn: async () => {
      const data = await api.get(`api/contracts/${id}`).json<{ contract: Contract }>();
      return data.contract;
    },
    enabled: !!id,
  });
}

export function useCreateContract() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { title: string; content: string }) => {
      const data = await api.post('api/contracts', { json: input }).json<{ contract: Contract }>();
      return data.contract;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contracts'] });
    },
  });
}

export function useUpdateContract() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...input
    }: {
      id: string;
      title?: string;
      content?: string;
      fields?: ContractFieldInput[];
    }) => {
      const data = await api
        .patch(`api/contracts/${id}`, { json: input })
        .json<{ contract: Contract }>();
      return data.contract;
    },
    onSuccess: (_, { id }) => {
      void queryClient.invalidateQueries({ queryKey: ['contract', id] });
      void queryClient.invalidateQueries({ queryKey: ['contracts'] });
    },
  });
}

export function useDeleteContract() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`api/contracts/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contracts'] });
    },
  });
}

export function useSendContract(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: SendContractInput) => {
      const data = await api
        .post(`api/contracts/${id}/send`, { json: input })
        .json<{ contract: Contract }>();
      return data.contract;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contract', id] });
      void queryClient.invalidateQueries({ queryKey: ['contracts'] });
    },
  });
}
