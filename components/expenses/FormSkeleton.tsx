import { Skeleton } from "@/components/ui/Skeleton";

export function FormSkeleton() {
  return (
    <div className="bg-surface min-h-dvh">
      <div className="mx-auto flex max-w-md flex-col gap-5 px-5 pt-20">
        <Skeleton className="h-16 w-48" />
        <Skeleton className="h-13 rounded-full" />
        <Skeleton className="h-13 rounded-full" />
        <Skeleton className="h-24" />
      </div>
    </div>
  );
}
