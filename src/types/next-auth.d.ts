import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      githubId?: string | null;
      githubLogin?: string | null;
    };
  }
}
