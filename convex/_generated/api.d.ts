/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as auth_config from "../auth.config.js";
import type * as landlords from "../landlords.js";
import type * as lib_access from "../lib/access.js";
import type * as lib_publicShape from "../lib/publicShape.js";
import type * as lib_reviewFields from "../lib/reviewFields.js";
import type * as reviews from "../reviews.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  "auth.config": typeof auth_config;
  landlords: typeof landlords;
  "lib/access": typeof lib_access;
  "lib/publicShape": typeof lib_publicShape;
  "lib/reviewFields": typeof lib_reviewFields;
  reviews: typeof reviews;
  users: typeof users;
}>;

export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
