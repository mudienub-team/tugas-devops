import { databaseOperations, databaseDuration } from "@/lib/metrics";

export async function measureDatabase<T>(
  operation: string,
  callback: () => Promise<T>,
): Promise<T> {
  const end = databaseDuration.startTimer({ operation });

  try {
    const result = await callback();

    databaseOperations.inc({
      operation,
      status: "success",
    });

    return result;
  } catch (error) {
    databaseOperations.inc({
      operation,
      status: "error",
    });

    throw error;
  } finally {
    end();
  }
}
