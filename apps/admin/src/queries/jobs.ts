import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { jobsService } from "@/services/jobs";

const failedJobsKey = ["jobs", "failed"] as const;

export function useFailedJobs() {
  return useQuery({
    queryKey: failedJobsKey,
    queryFn: () => jobsService.getFailed(),
    // Un envoi peut échouer à tout moment : on relit à chaque visite
    staleTime: 0,
  });
}

export function useRetryJob() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (id) => jobsService.retry(id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: failedJobsKey }),
  });
}
