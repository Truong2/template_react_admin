import unset from 'lodash/unset';
import type { ZodType } from 'zod';

export class DTO {
  constructor() {}

  public safeParseResponse<T>(schema: ZodType<T>, response: unknown): T {
    const parsedResult = schema.safeParse(response);

    if (!parsedResult.success && response && typeof response === 'object') {
      parsedResult.error.issues.map(({ path }) => {
        unset(response as Record<string, unknown>, path.join('.'));
      });
    }

    return parsedResult.success ? parsedResult.data : (response as T);
  }
}
