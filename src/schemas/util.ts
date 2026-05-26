import { z } from 'zod';

export const dateSchema = (message: string) =>
  z
    .string({ required_error: message, invalid_type_error: message })
    .min(1, { message })
    .or(
      z.date({
        required_error: message,
        invalid_type_error: message,
      }),
    );
