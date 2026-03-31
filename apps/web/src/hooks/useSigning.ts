import { useQuery, useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { ContractStatus, ContractField } from '@contract-signing/shared';

interface SigningContext {
  contract: {
    id: string;
    title: string;
    content: string;
    fields: ContractField[];
    senderName: string;
  };
  signer: {
    id: string;
    email: string;
    name?: string;
    status: string;
  };
}

export function useSigningContext(token: string) {
  return useQuery({
    queryKey: ['signing', token],
    queryFn: async () => {
      return api.get(`api/sign/${token}`).json<SigningContext>();
    },
    enabled: !!token,
    retry: false,
  });
}

export function useMarkViewed(token: string) {
  return useMutation({
    mutationFn: async () => {
      await api.post(`api/sign/${token}/view`);
    },
  });
}

export function useSubmitSignature(token: string) {
  return useMutation({
    mutationFn: async (input: {
      signerName: string;
      signatures: Array<{
        contractFieldId: string;
        signatureType: 'drawn' | 'typed';
        signatureData: string;
      }>;
    }) => {
      return api
        .post(`api/sign/${token}/sign`, { json: input })
        .json<{ ok: true; contractStatus: ContractStatus }>();
    },
  });
}

export function useDeclineContract(token: string) {
  return useMutation({
    mutationFn: async (input: { reason?: string }) => {
      await api.post(`api/sign/${token}/decline`, { json: input });
    },
  });
}
