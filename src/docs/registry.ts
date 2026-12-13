import type { OpenApiDocFragment } from "./shared.js";
import { authOpenApiDoc } from "../core/Modules/Auth/v1/docs.js";

export const openApiDocs: OpenApiDocFragment[] = [authOpenApiDoc];
