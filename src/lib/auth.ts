import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db";

export const { auth, handlers, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers: [
    GitHub({
      clientId: process.env.GITHUB_ID!,
      clientSecret: process.env.GITHUB_SECRET!,
      profile(profile) {
        return {
          id: profile.id.toString(),
          name: profile.name ?? profile.login,
          email: profile.email,
          image: profile.avatar_url,
          githubId: profile.id.toString(),
          githubLogin: profile.login,
        };
      },
    }),
  ],
  callbacks: {
    async session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
        // Fetch githubLogin from DB since it's not in the default session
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
  pages: {
    signIn: "/",
  },
});
