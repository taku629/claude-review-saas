import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db";
import { authConfig } from "@/lib/auth.config";

export const { auth, handlers, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === "github" && profile) {
        await prisma.user.update({
          where: { id: user.id! },
          data: {
            githubId: profile.id?.toString(),
            githubLogin: typeof profile.login === "string" ? profile.login : null,
          },
        });
      }
      return true;
    },
    async session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
        const dbUser = await prisma.user.findUnique({
          where: { id: user.id },
          select: { githubLogin: true, githubId: true },
        });
        if (dbUser) {
          (session.user as typeof session.user & { githubLogin?: string | null; githubId?: string | null }).githubLogin = dbUser.githubLogin;
          (session.user as typeof session.user & { githubLogin?: string | null; githubId?: string | null }).githubId = dbUser.githubId;
        }
      }
      return session;
    },
  },
});

export const { GET, POST } = handlers;
