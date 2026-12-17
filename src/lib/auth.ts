import "server-only";

import { APIError, betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { isLocalAuthHost, localAuthHosts } from "./auth-host";
import { db } from "./mongo";

function createAuth(local: boolean) {
  return betterAuth({
    database: mongodbAdapter(db),
    session: {
      expiresIn: 180 * 24 * 60 * 60,
      disableSessionRefresh: true,
    },
    baseURL: {
      allowedHosts: local ? localAuthHosts : ["bypixel.dev", "*.vercel.app", "www.bypixel.dev"],
      protocol: local ? "http" : "https",
    },
    advanced: {
      database: {
        joins: true,
      },
    },
    emailAndPassword: {
      enabled: false,
    },
    socialProviders: {
      discord: {
        clientId: process.env.DISCORD_CLIENT_ID || "",
        clientSecret: process.env.DISCORD_CLIENT_SECRET || "",
      },
    },
    user: {
      additionalFields: {
        admin: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: false,
        },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (!user.email) {
              throw new APIError("BAD_REQUEST", {
                message: "no_email",
              });
            }

            const isFirstUser = (await db.collection("user").countDocuments()) === 0;

            if (!isFirstUser) {
              throw new APIError("FORBIDDEN", {
                message: "disabled",
              });
            }

            return {
              data: {
                ...user,
                admin: true,
              },
            };
          },
        },
      },
    },
  });
}

// Better Auth derives both OAuth URLs and cookie security from this protocol.
const instances: Partial<Record<"http" | "https", ReturnType<typeof createAuth>>> = {};

export function getAuth(headers: Pick<Headers, "get">) {
  const local = isLocalAuthHost(headers.get("host"));
  return (instances[local ? "http" : "https"] ??= createAuth(local));
}
