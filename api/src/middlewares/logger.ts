import pino from "pino";

const isProd = process.env.NODE_ENV === "production";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? (isProd ? "info" : "debug"),
  redact: {
    paths: [
      // common sensitive fields
      "req.headers.authorization",
      "req.headers.cookie",
      "password",
      "credentials.*",
      "token",
      "refreshToken",
    ],
    remove: true,
  },
  //   ...(isProd
  //     ? {}
  //     : {
  //         transport: {
  //           target: "pino-pretty",
  //           options: {
  //             translateTime: "SYS:standard",
  //             ignore: "pid,hostname",
  //           },
  //         },
  //       }),
});
