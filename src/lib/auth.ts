import "server-only";

import { APIError, betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { db } from "./mongo";

function createAuth() {
  return betterAuth({
    database: mongodbAdapter(db),
    session: {
      expiresIn: 180 * 24 * 60 * 60,
      disableSessionRefresh: true,
    },
    baseURL: {
      allowedHosts: [
        "localhost:3000",
        "127.0.0.1:3000",
        "bypixel.dev",
        "*.vercel.app",
        "www.bypixel.dev",
      ],
      protocol: process.env.NODE_ENV === "development" ? "http" : "https",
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

let authInstance: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  return (authInstance ??= createAuth());
}
