import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

export function usePlatformData() {
  return useQuery({
    queryKey: ['platform_data_all'],
    queryFn: async () => {
      const res = await base44.functions.invoke('listarDadosPlataforma', {});
      return res.data;
    },
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
  });
}