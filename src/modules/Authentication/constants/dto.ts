import { z } from 'zod';

export const UserSchema = z
  .object({
    accessToken: z.string(),
    refreshToken: z.string(),
    user: z.object({
      email: z.string(),
      id: z.number().or(z.string()),
      role: z.string().optional(),
      name: z.string().optional(),
      status: z.string().optional(),
    }),
  })
  .partial();

export type IUser = z.infer<typeof UserSchema>;

export class UserDTO {
  email?;
  id?;
  role?;
  name?: string;
  status?: string;

  constructor(response?: any) {
    const { email, id, role, status, name } = response || {};

    this.email = email;
    this.id = id;
    this.role = role;
    this.status = status;
    this.name = name;
  }
}
